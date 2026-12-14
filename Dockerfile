# syntax=docker/dockerfile:1
#
# Production image for SyncBoard, in three stages. Each stage starts from a clean
# base image; only what a later stage explicitly COPYs from it survives. So the final
# image has no compilers, no dev packages and no source files it doesn't need.
#
#   docker build -t syncboard .
#   docker run -p 3000:3000 -e DATABASE_URL=... -e NEXTAUTH_URL=... -e NEXTAUTH_SECRET=... syncboard

# ---- 1. deps: install every package (building needs the dev tools too) ------------
FROM node:22-alpine AS deps
# Prisma's query engine needs OpenSSL, which the small Alpine image doesn't include
RUN apk add --no-cache openssl
WORKDIR /app
# Only the package files first: Docker caches this layer, so `npm ci` (the slow part)
# re-runs only when the dependencies change, not on every code change.
COPY package.json package-lock.json ./
# "postinstall" runs `prisma generate`, which needs the schema
COPY prisma ./prisma
RUN npm ci

# ---- 2. build: compile Next.js and the custom server, then drop dev packages ------
FROM node:22-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# After building we remove what only the BUILD needed:
#  - dev packages (TypeScript, Tailwind, esbuild...)
#  - .next/cache: the compiler's cache, useless at runtime
#  - @next/swc-*: the Next.js compiler itself (~150 MB); the server only runs compiled code
RUN npm run build \
 && npm prune --omit=dev \
 && rm -rf .next/cache node_modules/@next/swc-*

# ---- 3. run: only what's needed at runtime ---------------------------------------
FROM node:22-alpine AS run
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000

COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/prisma ./prisma
# Next.js writes its cache inside .next at runtime, so that folder must belong to our user
COPY --from=build --chown=node:node /app/.next ./.next

# Don't run as root: if the app were ever exploited, the attacker gets a powerless user
USER node
EXPOSE 3000

# Docker (and some platforms) call this every 30 s; 3 failures in a row = "unhealthy"
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"

# 1. bring the database up to date (does nothing when there's no new migration;
#    several instances starting at once is safe: Prisma takes a lock)
# 2. `exec` REPLACES the shell with node, so node receives SIGTERM directly and can
#    shut down gracefully (a shell in between would not pass the signal on)
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]

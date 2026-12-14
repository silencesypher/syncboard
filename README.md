# SyncBoard

Real-time collaborative Kanban boards. Several people work on the same board at once:
every change, chat message and membership change appears for everyone instantly,
even when they are connected to different servers.

**Stack:** Next.js 14 (App Router) · TypeScript · PostgreSQL + Prisma · Socket.IO · Redis · NextAuth · Tailwind CSS · Docker

## Features

- **Kanban boards**: columns and tasks with drag and drop (mouse and keyboard), priorities, labels, due dates and assignees
- **Live collaboration**: changes appear in every open browser immediately, with a live/connecting/offline indicator and who is online
- **Team chat** per board: paged history, unread badge, optimistic sending
- **Members and roles**: owners and admins add people by email, change roles and remove them; removed users lose live access immediately
- **Accounts**: email and password sign-up and sign-in; GitHub and Google sign-in when their keys are configured
- **Scales out**: run several app instances behind a load balancer; Redis shares live updates and presence between them
- **Abuse protection**: Redis rate limits on sign-in, sign-up, chat and adding members

## Architecture

```mermaid
flowchart LR
    B1["Browser"] -- "HTTP + WebSocket" --> LB["Load balancer"]
    B2["Browser"] -- "HTTP + WebSocket" --> LB
    LB --> A1["App instance 1<br/>Next.js + Socket.IO"]
    LB --> A2["App instance 2<br/>Next.js + Socket.IO"]
    A1 --> PG[("PostgreSQL<br/>source of truth")]
    A2 --> PG
    A1 <-- "pub/sub, rate-limit counters" --> R[("Redis")]
    A2 <-- "pub/sub, rate-limit counters" --> R
```

Each instance is **one Node.js process** (`server/index.ts`) serving both the Next.js app and
Socket.IO on the same port. That's why it needs a host that runs long-lived servers (not a
serverless platform).

### How a change reaches everyone

```mermaid
sequenceDiagram
    participant A as Alice's browser
    participant S1 as Instance 1
    participant DB as PostgreSQL
    participant R as Redis
    participant S2 as Instance 2
    participant B as Bob's browser
    A->>A: update the screen at once (optimistic)
    A->>S1: PUT /api/boards/:id/tasks/:taskId
    S1->>S1: check login, board role, input (Zod)
    S1->>DB: save (in a transaction)
    S1-->>A: 200 + saved task
    S1->>R: publish "task:updated" to the board's room
    R->>S2: deliver
    S2->>B: "task:updated" over WebSocket
    B->>B: apply the event to the board store
```

The API saves first and broadcasts second, so a broadcast always describes a saved
change. The browser that made the change is skipped (it already shows it), and if a save
fails the browser reloads the board from the server.

## Design decisions

| Decision | Why |
|---|---|
| Broadcast from the API after saving, not from the browser | Everyone sees only changes the server accepted; one permission check in one place |
| Socket rooms per board, joined only after a membership check | A connection only ever receives events for boards its user belongs to |
| One reducer (`applyEvent`) with an exhaustiveness check | Every event type must be handled, or TypeScript fails the build; events are idempotent, so applying one twice is harmless |
| Re-fetch the board after every (re)connect | Events missed while disconnected are never lost |
| Socket.IO Redis adapter, WebSocket transport only | Several instances share rooms and presence; no sticky sessions needed |
| Rate limits fail open | If Redis is down the app keeps working without limits instead of locking everyone out |
| Cursor pagination for chat | New messages can't shift pages and cause duplicates or gaps |
| Role rule: you can only manage people below you | One rule covers adding, promoting and removing; shared by the API (enforced) and the UI (buttons hidden) |
| Removing a member also removes their connections from the board's room | Deleting the database row alone would leave an open connection receiving updates |
| Health check: database down returns 503, Redis down returns 200 "degraded" | The platform restarts the app only when restarting can help |

## Getting started

Requirements: Node.js 20 or newer, Docker.

```bash
git clone https://github.com/silencesypher/syncboard.git
cd syncboard
npm install
cp .env.example .env          # then set NEXTAUTH_SECRET (the file explains how)
docker compose up -d          # PostgreSQL and Redis
npm run db:deploy             # create the tables
npm run dev                   # http://localhost:3000
```

### Run the production build in Docker

```bash
docker compose --profile app up --build    # app + PostgreSQL + Redis, http://localhost:3000
```

The image runs database migrations on start, runs as a non-root user and reports its
health at `GET /api/health`.

### Deploy for free (Render + Neon)

`render.yaml` is a Render Blueprint: it creates the app (from the Dockerfile) and a Redis
instance on Render's free plan. PostgreSQL comes from [Neon](https://neon.com)'s free plan.

1. Create a Neon project and copy its **direct** (not pooled) connection string. Add
   `&connect_timeout=15` so a sleeping database has time to wake up.
2. In Render: **New → Blueprint**, pick this repository, then fill in `DATABASE_URL` (from Neon)
   and `NEXTAUTH_URL` (the site's exact address, e.g. `https://syncboard-xrua.onrender.com`).
   Add `TRUSTED_CLIENT_IP_HEADER=true-client-ip` so rate limits count each visitor separately.
3. The first deploy runs the database migrations automatically.

On the free plan the app sleeps after 15 minutes without visitors; the next visit takes
about a minute while it wakes up.

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` | Builds Next.js and compiles the custom server to `dist/server.js` |
| `npm start` | Runs the production build |
| `npm run typecheck` | TypeScript check |
| `npm run db:migrate` | Creates a migration after you change `prisma/schema.prisma` (development) |
| `npm run db:deploy` | Applies pending migrations (production) |
| `npm run db:studio` | Browse the database |

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `NEXTAUTH_SECRET` | yes | Long random string used to sign login cookies |
| `NEXTAUTH_URL` | yes | The public URL of the app, e.g. `https://syncboard.example.com` |
| `REDIS_URL` | no | Enables multi-instance live updates and rate limiting. Without it the app runs as a single instance |
| `TRUSTED_CLIENT_IP_HEADER` | no | Header holding the visitor's IP, set by your host's proxy (Render: `true-client-ip`, Railway: `x-real-ip`). Used for rate limiting. Leave empty when the app is reached directly |
| `TRUSTED_PROXY_HOPS` | no | Alternative for hosts that use `X-Forwarded-For`: number of proxies in front of the app. `0` when reached directly |
| `PORT` | no | Defaults to `3000` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | no | Enables GitHub sign-in |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | no | Enables Google sign-in |

## API

All routes need a signed-in user, and every board route checks the caller's role on that board.

| Method | Route | Who |
|---|---|---|
| `GET` `POST` | `/api/boards` | any user |
| `GET` / `PUT` / `DELETE` | `/api/boards/:id` | member / admin / owner |
| `POST` `PUT` | `/api/boards/:id/columns` (create, reorder) | member |
| `PUT` / `DELETE` | `/api/boards/:id/columns/:columnId` | member / admin |
| `POST` | `/api/boards/:id/tasks` | member |
| `PUT` `DELETE` | `/api/boards/:id/tasks/:taskId` | member |
| `GET` `POST` | `/api/boards/:id/messages` (`?before=` for older) | member |
| `GET` / `POST` | `/api/boards/:id/members` | member / admin |
| `PUT` / `DELETE` | `/api/boards/:id/members/:userId` | above the target's role (or yourself, to leave) |
| `POST` | `/api/auth/register` | anyone |
| `GET` | `/api/health` | anyone |

## Project structure

```
app/            pages (landing, auth, dashboard, board) and API routes
components/     UI: Kanban board, columns, cards, task modal, chat, members
hooks/          useBoardSocket (live connection), useChat
store/          Zustand board store and the applyEvent reducer
lib/            auth, validation, role rules, realtime broadcasts, Redis, rate limiting
server/         the custom server: Next.js + Socket.IO
types/          shared types, including the typed socket events
prisma/         schema and migrations
```

## License

[MIT](LICENSE)

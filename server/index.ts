// Our own server, instead of `next dev` / `next start`.
// Why: WebSockets need a long-running server that can hold connections open.
// One Node.js process now serves BOTH the Next.js app and Socket.IO, on ONE port.
//   http://localhost:3000/...          -> Next.js (pages and API routes)
//   ws://localhost:3000/socket.io/...  -> Socket.IO
//
// Development: `npm run dev` runs this TypeScript file directly (tsx).
// Production:  `npm run build` also compiles it to dist/server.js (esbuild), and
//              `npm start` runs that plain JavaScript file with node.
import { createServer } from 'node:http';
import next from 'next';
import { CLIENT_IP_HEADER, resolveClientIp } from '@/lib/clientIp';
import { createSocketServer } from './socket';

const dev = process.env.NODE_ENV !== 'production'; // `npm start` and the Docker image set NODE_ENV=production
const port = Number(process.env.PORT) || 3000;
const hostname = 'localhost';

// Some libraries start a promise and never handle its failure (the Redis adapter does
// this when Redis is briefly down). Node.js would then STOP the whole server.
// We log those errors instead: a temporary Redis outage shouldn't take the site down.
process.on('unhandledRejection', (reason) => {
  console.error('[server] unhandled promise rejection:', reason instanceof Error ? reason.message : reason);
});

const app = next({ dev, hostname, port });
const handleRequest = app.getRequestHandler();

app
  .prepare() // in dev: start the compiler; in production: load the .next build
  .then(async () => {
    // Every normal HTTP request goes to Next.js...
    const httpServer = createServer((req, res) => {
      // ...with the visitor's real IP attached (overwriting any value the browser sent)
      req.headers[CLIENT_IP_HEADER] = resolveClientIp(req);
      // Temporary diagnostic for a new host: which headers carry the visitor's IP?
      // Set DEBUG_CLIENT_IP=1, open the site, read the logs, then remove the variable.
      // (Logs only these address headers, never cookies or other request data.)
      if (process.env.DEBUG_CLIENT_IP === '1' && req.url === '/api/health?ip') {
        const { 'x-forwarded-for': xff, 'x-real-ip': realIp, 'true-client-ip': trueClientIp, 'cf-connecting-ip': cfIp } = req.headers;
        console.log('[client-ip]', JSON.stringify({ remoteAddress: req.socket.remoteAddress, xff, realIp, trueClientIp, cfIp, used: req.headers[CLIENT_IP_HEADER] }));
      }
      handleRequest(req, res);
    });
    // ...and Socket.IO listens on the same server for its own WebSocket connections
    const io = await createSocketServer(httpServer); // waits for Redis, if configured

    httpServer.listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port} (${dev ? 'development' : 'production'})`);
    });

    // Graceful shutdown. When a new version is deployed (or the app is scaled down),
    // the platform sends SIGTERM and waits a little before force-killing the process.
    // We use that time to stop accepting new connections and close the open ones
    // properly, so browsers notice at once and reconnect (to another server), instead
    // of waiting for a timeout. Ctrl+C in a terminal sends SIGINT: same thing.
    let shuttingDown = false;
    const shutdown = (signal: NodeJS.Signals) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`> ${signal} received, shutting down...`);
      // io.close() disconnects every socket AND closes the HTTP server
      io.close(() => {
        console.log('> Closed. Bye!');
        process.exit(0);
      });
      // Don't hang for ever (e.g. a slow request): give up after 10 seconds
      setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  })
  .catch((error) => {
    // e.g. REDIS_URL is set but Redis isn't running. Better to stop than to start
    // a server whose live updates silently don't reach the other servers.
    console.error(error);
    process.exit(1);
  });

// Our own server, instead of `next dev` / `next start`.
// Why: WebSockets need a long-running server that can hold connections open.
// One Node.js process now serves BOTH the Next.js app and Socket.IO, on ONE port.
//   http://localhost:3000/...          -> Next.js (pages and API routes)
//   ws://localhost:3000/socket.io/...  -> Socket.IO
import { createServer } from 'node:http';
import next from 'next';
import { CLIENT_IP_HEADER, resolveClientIp } from '@/lib/clientIp';
import { createSocketServer } from './socket';

const dev = process.env.NODE_ENV !== 'production'; // `npm start` sets NODE_ENV=production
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
      handleRequest(req, res);
    });
    // ...and Socket.IO listens on the same server for its own WebSocket connections
    await createSocketServer(httpServer); // waits for Redis, if configured

    httpServer.listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port} (${dev ? 'development' : 'production'})`);
    });
  })
  .catch((error) => {
    // e.g. REDIS_URL is set but Redis isn't running. Better to stop than to start
    // a server whose live updates silently don't reach the other servers.
    console.error(error);
    process.exit(1);
  });

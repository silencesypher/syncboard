// Our own server, instead of `next dev` / `next start`.
// Why: WebSockets need a long-running server that can hold connections open.
// One Node.js process now serves BOTH the Next.js app and Socket.IO, on ONE port.
//   http://localhost:3000/...          -> Next.js (pages and API routes)
//   ws://localhost:3000/socket.io/...  -> Socket.IO
import { createServer } from 'node:http';
import next from 'next';
import { createSocketServer } from './socket';

const dev = process.env.NODE_ENV !== 'production'; // `npm start` sets NODE_ENV=production
const port = Number(process.env.PORT) || 3000;
const hostname = 'localhost';

const app = next({ dev, hostname, port });
const handleRequest = app.getRequestHandler();

app
  .prepare() // in dev: start the compiler; in production: load the .next build
  .then(() => {
    // Every normal HTTP request goes to Next.js...
    const httpServer = createServer((req, res) => handleRequest(req, res));
    // ...and Socket.IO listens on the same server for its own WebSocket connections
    createSocketServer(httpServer);

    httpServer.listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port} (${dev ? 'development' : 'production'})`);
    });
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { getToken } from 'next-auth/jwt';
import prisma from '@/lib/prisma';
import { createRedisClient } from '@/lib/redis';
import { fetchSocketsSafely } from '@/lib/realtime';
import {
  boardRoom,
  type ClientToServerEvents,
  type InterServerEvents,
  type ServerToClientEvents,
  type SocketData,
} from '@/types/socket';

export type IOServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

/** "a=1; b=2" -> { a: '1', b: '2' } (what getToken() expects) */
function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const part of header?.split(';') ?? []) {
    const index = part.indexOf('=');
    if (index > 0) cookies[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return cookies;
}

/** Tells everyone in the board's room who is online (each user once, even with several tabs open). */
async function broadcastPresence(io: IOServer, boardId: string) {
  const onlineUserIds = await getOnlineUserIds(io, boardId);
  io.to(boardRoom(boardId)).emit('presence', { boardId, onlineUserIds });
}

/** Unique user ids of everyone in the board's room, on all servers */
async function getOnlineUserIds(io: IOServer, boardId: string) {
  const sockets = await fetchSocketsSafely(io, boardRoom(boardId));
  return Array.from(new Set(sockets.map((s) => s.data.userId)));
}

export async function createSocketServer(httpServer: HttpServer): Promise<IOServer> {
  const io: IOServer = new Server(httpServer, {
    // Same origin as the website, so no CORS settings are needed.
    // Leave other WebSocket upgrades alone: Next.js's hot reload uses one too.
    destroyUpgrade: false,
    // WebSocket only (no HTTP long-polling fallback). With several servers behind a
    // load balancer, polling needs "sticky sessions" (every request of one client
    // must reach the same server); a single WebSocket connection doesn't.
    transports: ['websocket'],
  });

  // ---------------------------------------------------------------------------
  // 0. Scaling out: the Redis adapter.
  //    Normally io.to(room).emit() only reaches sockets connected to THIS server.
  //    With the adapter, every server also PUBLISHES the message to Redis, and every
  //    other server (SUBSCRIBED to Redis) delivers it to its own sockets in that room.
  //    fetchSockets() then also asks the other servers, so presence stays correct.
  // ---------------------------------------------------------------------------
  if (process.env.REDIS_URL) {
    // Pub/sub needs two connections: a subscribed connection can't send normal commands
    const [pubClient, subClient] = await Promise.all([
      createRedisClient('socket-pub'),
      createRedisClient('socket-sub'),
    ]);
    io.adapter(createAdapter(pubClient, subClient));
    console.log('> Socket.IO: Redis adapter on (live updates are shared between servers)');
  } else {
    console.log('> Socket.IO: no REDIS_URL, single-server mode');
  }

  // ---------------------------------------------------------------------------
  // 1. Authentication: runs once per connection, BEFORE 'connection'.
  //    The browser sends its cookies with the handshake, including NextAuth's
  //    session cookie, so we can read the same login the website uses.
  //    The user id comes from the signed token, never from what the client says.
  // ---------------------------------------------------------------------------
  io.use(async (socket, next) => {
    const req = socket.request;
    const token = await getToken({
      req: { headers: req.headers, cookies: parseCookies(req.headers.cookie) } as never,
      secret: process.env.NEXTAUTH_SECRET,
    });

    if (!token?.id) return next(new Error('Unauthorized')); // the client gets a 'connect_error'

    socket.data = { userId: token.id as string, userName: token.name ?? null, boardId: null };
    next();
  });

  io.on('connection', (socket) => {
    // -------------------------------------------------------------------------
    // 2. Joining a board: only members get into its room (authorization).
    // -------------------------------------------------------------------------
    socket.on('join-board', async (boardId, ack) => {
      if (typeof ack !== 'function') return; // a well-behaved client always asks for an answer
      if (typeof boardId !== 'string' || boardId.length > 100) return ack({ ok: false, error: 'Invalid board id' });

      try {
        const membership = await prisma.boardMember.findUnique({
          where: { userId_boardId: { userId: socket.data.userId, boardId } },
        });
        if (!membership) return ack({ ok: false, error: 'Board not found' });

        // One board per connection: leave the previous one first
        await leaveCurrentBoard();

        socket.join(boardRoom(boardId));
        socket.data.boardId = boardId;

        await broadcastPresence(io, boardId); // tells everyone, including this socket
        ack({ ok: true, onlineUserIds: await getOnlineUserIds(io, boardId) });
      } catch (error) {
        console.error('[socket] join-board failed:', error);
        ack({ ok: false, error: 'Server error' });
      }
    });

    socket.on('leave-board', () => {
      leaveCurrentBoard().catch((error) => console.error('[socket] leave-board failed:', error));
    });

    // 'disconnect': tab closed, network lost, signed out... Socket.IO has already
    // removed the socket from its rooms, so the presence list will no longer include it.
    socket.on('disconnect', () => {
      const boardId = socket.data.boardId;
      if (boardId) broadcastPresence(io, boardId).catch((error) => console.error('[socket] presence failed:', error));
    });

    async function leaveCurrentBoard() {
      const boardId = socket.data.boardId;
      if (!boardId) return;
      socket.leave(boardRoom(boardId));
      socket.data.boardId = null;
      await broadcastPresence(io, boardId);
    }
  });

  // Make it reachable from the API routes (see lib/realtime.ts)
  globalThis.socketServer = io;

  return io;
}

// Sends a board change to everyone who has the board open. Used by the API routes.
//
// How an API route reaches Socket.IO: our custom server (server/index.ts) runs
// Next.js and Socket.IO in the SAME Node.js process, and server/socket.ts stores
// the Socket.IO server on `globalThis` (one object shared by all code in a process).
import type { IOServer } from '@/server/socket'; // a type only: no server code ends up here
import { boardRoom, SOCKET_ID_HEADER, type BoardEvent } from '@/types/socket';

declare global {
  // eslint-disable-next-line no-var
  var socketServer: IOServer | undefined;
}

interface BroadcastOptions {
  boardId: string;
  event: BoardEvent;
  /** The request that made the change, and who made it */
  req: Request;
  userId: string;
}

/**
 * Fire-and-forget: the API response doesn't wait for the broadcast.
 * (Finding the sender may ask other servers through Redis, which takes a moment.)
 */
export function broadcastToBoard(options: BroadcastOptions): void {
  send(options).catch((error) => console.error('[realtime] broadcast failed:', error));
}

/**
 * Someone lost access to a board (removed, or left). Two things, in this order:
 *  1. tell everyone (including that person, whose page then shows "no access")
 *  2. take that person's connections OUT of the board's room on every server, so
 *     they get no more updates even if their browser ignores step 1.
 *     (Saving the change in the database isn't enough: an open connection that
 *     already joined the room would otherwise keep receiving everything.)
 */
export function revokeLiveAccess({ removedUserId, ...options }: Omit<BroadcastOptions, 'event'> & { removedUserId: string }): void {
  (async () => {
    await send({ ...options, event: { type: 'member:removed', userId: removedUserId } });

    const io = globalThis.socketServer;
    if (!io) return;
    const room = boardRoom(options.boardId);
    const sockets = await fetchSocketsSafely(io, room);
    for (const socket of sockets) {
      if (socket.data.userId === removedUserId) socket.leave(room); // works across servers via Redis
    }
    await broadcastPresence(io, options.boardId);
  })().catch((error) => console.error('[realtime] revoking access failed:', error));
}

async function send({ boardId, event, req, userId }: BroadcastOptions) {
  const io = globalThis.socketServer;
  if (!io) return; // e.g. started with plain `next dev`: no live updates, but saving still works

  let target = io.to(boardRoom(boardId));

  // The browser that made the change already shows it (optimistic update), so it
  // sends its own socket id and we skip it. We only accept the id if that
  // connection really belongs to the same user, so nobody can mute someone else.
  // Every socket is also in a room named after its own id, and fetchSockets()
  // searches ALL servers (via Redis): the connection may live on another server
  // than the one handling this HTTP request.
  const senderSocketId = req.headers.get(SOCKET_ID_HEADER);
  if (senderSocketId) {
    const [sender] = await fetchSocketsSafely(io, senderSocketId);
    if (sender?.data.userId === userId) target = target.except(senderSocketId);
  }

  target.emit('board:event', { boardId, event });
}

/**
 * The sockets in a room on ALL servers. Asking the other servers goes through
 * Redis; if that fails (Redis down), fall back to the sockets on THIS server
 * rather than failing completely.
 */
export async function fetchSocketsSafely(io: IOServer, room: string) {
  try {
    return await io.in(room).fetchSockets();
  } catch (error) {
    console.error('[realtime] could not reach the other servers, using this one only:', (error as Error).message);
    return io.local.in(room).fetchSockets();
  }
}

/** Tells everyone in the board's room who is online (each user once, even with several tabs open). */
export async function broadcastPresence(io: IOServer, boardId: string) {
  const onlineUserIds = await getOnlineUserIds(io, boardId);
  io.to(boardRoom(boardId)).emit('presence', { boardId, onlineUserIds });
}

/** Unique user ids of everyone in the board's room, on all servers */
export async function getOnlineUserIds(io: IOServer, boardId: string) {
  const sockets = await fetchSocketsSafely(io, boardRoom(boardId));
  return Array.from(new Set(sockets.map((s) => s.data.userId)));
}

/**
 * What travels over the network is JSON: Prisma's Date objects become ISO strings.
 * This does that conversion for real, so the result truly matches our frontend
 * types (where dates are strings) and the type assertion is honest.
 */
export function toWire<T>(value: unknown): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

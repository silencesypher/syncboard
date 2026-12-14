// The "contract" between the browser and the socket server: every event name
// and the exact data it carries. Socket.IO uses these types to check both sides,
// so a typo in an event name or a wrong payload becomes a TypeScript error.
import type { BoardMemberWithUser, ChatMessage, Column, Role, Task } from '@/types';

/** The answer the server sends back for 'join-board' (an "acknowledgement") */
export type JoinBoardResult = { ok: true; onlineUserIds: string[] } | { ok: false; error: string };

/**
 * Everything that can change on a board, as a "discriminated union":
 * the `type` field tells TypeScript (and the code) which other fields exist.
 * The server sends these AFTER a change has been saved to the database.
 */
export type BoardEvent =
  | { type: 'board:updated'; title: string; description: string | null }
  | { type: 'board:deleted' }
  | { type: 'column:created'; column: Column }
  | { type: 'column:renamed'; columnId: string; title: string }
  | { type: 'columns:reordered'; columnIds: string[] }
  | { type: 'column:deleted'; columnId: string }
  | { type: 'task:created'; task: Task }
  | { type: 'task:updated'; task: Task } // includes its (possibly new) columnId and order
  | { type: 'task:deleted'; taskId: string }
  | { type: 'message:created'; message: ChatMessage } // team chat (not part of the board itself)
  | { type: 'member:added'; member: BoardMemberWithUser }
  | { type: 'member:updated'; userId: string; role: Role }
  | { type: 'member:removed'; userId: string }; // removed, or left; their tasks become unassigned

/** Events the BROWSER sends to the server */
export interface ClientToServerEvents {
  'join-board': (boardId: string, ack: (result: JoinBoardResult) => void) => void;
  'leave-board': () => void;
}

/** Events the SERVER sends to browsers */
export interface ServerToClientEvents {
  /** Who is looking at this board right now (unique user ids) */
  presence: (data: { boardId: string; onlineUserIds: string[] }) => void;
  /** Someone else changed the board */
  'board:event': (data: { boardId: string; event: BoardEvent }) => void;
}

/** Server-to-server events (used later with several servers + Redis). None yet. */
export type InterServerEvents = Record<string, never>;

/** What the server remembers about each connection (`socket.data`) */
export interface SocketData {
  userId: string;
  userName: string | null;
  boardId: string | null; // the board this connection has joined, if any
}

/** The request header a browser uses to say "this change came from my connection" */
export const SOCKET_ID_HEADER = 'x-socket-id';

/** Each board gets its own "room". Emitting to a room reaches only the sockets in it. */
export const boardRoom = (boardId: string) => `board:${boardId}`;

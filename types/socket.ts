// The "contract" between the browser and the socket server: every event name
// and the exact data it carries. Socket.IO uses these types to check both sides,
// so a typo in an event name or a wrong payload becomes a TypeScript error.

/** The answer the server sends back for 'join-board' (an "acknowledgement") */
export type JoinBoardResult = { ok: true; onlineUserIds: string[] } | { ok: false; error: string };

/** Events the BROWSER sends to the server */
export interface ClientToServerEvents {
  'join-board': (boardId: string, ack: (result: JoinBoardResult) => void) => void;
  'leave-board': () => void;
}

/** Events the SERVER sends to browsers */
export interface ServerToClientEvents {
  /** Who is looking at this board right now (unique user ids) */
  presence: (data: { boardId: string; onlineUserIds: string[] }) => void;
}

/** Server-to-server events (used later with several servers + Redis). None yet. */
export type InterServerEvents = Record<string, never>;

/** What the server remembers about each connection (`socket.data`) */
export interface SocketData {
  userId: string;
  userName: string | null;
  boardId: string | null; // the board this connection has joined, if any
}

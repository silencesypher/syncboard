'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@/types/socket';

type BoardSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export type ConnectionStatus = 'connecting' | 'live' | 'offline';

/**
 * Opens a live connection for one board and keeps track of who else is viewing it.
 * Pass enabled=false until the board has loaded (no point connecting to a board we can't see).
 */
export function useBoardSocket(boardId: string, enabled: boolean) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  useEffect(() => {
    if (!enabled) return;

    // No URL: connect to the same server the page came from. The browser sends
    // the login cookie automatically, which is how the server knows who we are.
    const socket: BoardSocket = io();

    const joinBoard = () => {
      socket.emit('join-board', boardId, (result) => {
        if (result.ok) {
          setOnlineUserIds(result.onlineUserIds);
          setStatus('live');
        } else {
          setStatus('offline');
        }
      });
    };

    // 'connect' fires on the first connection AND after every automatic reconnect,
    // and a fresh connection is in no rooms, so we (re)join the board each time.
    socket.on('connect', joinBoard);
    socket.on('disconnect', () => setStatus('connecting')); // Socket.IO retries by itself
    socket.on('connect_error', () => {
      // socket.active is false when the SERVER refused us (e.g. not logged in): no retries then
      setStatus(socket.active ? 'connecting' : 'offline');
    });
    socket.on('presence', (data) => {
      if (data.boardId === boardId) setOnlineUserIds(data.onlineUserIds);
    });

    // Cleanup: leaving the page (or switching board) closes the connection,
    // and the server tells everyone else we've gone.
    return () => {
      socket.disconnect();
      setStatus('connecting');
      setOnlineUserIds([]);
    };
  }, [boardId, enabled]);

  return { status, onlineUserIds };
}

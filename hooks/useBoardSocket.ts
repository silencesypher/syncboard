'use client';

import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { setCurrentSocketId } from '@/lib/sendJson';
import { useBoardStore } from '@/store/boardStore';
import type { ChatMessage } from '@/types';
import type { ClientToServerEvents, ServerToClientEvents } from '@/types/socket';

type BoardSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
export type ConnectionStatus = 'connecting' | 'live' | 'offline';

interface BoardSocketHandlers {
  /** We (re)joined the board: changes may have happened while we weren't listening */
  onJoined: () => void;
  /** Someone deleted the board */
  onBoardDeleted: () => void;
  /** Someone sent a chat message */
  onMessage: (message: ChatMessage) => void;
  /** Someone was removed from the board (or left it). Maybe us! */
  onMemberRemoved: (userId: string) => void;
}

/**
 * Opens a live connection for one board: keeps track of who else is viewing it,
 * and applies everyone else's changes to the board store as they happen.
 * Pass enabled=false until the board has loaded (no point connecting to a board we can't see).
 */
export function useBoardSocket(boardId: string, enabled: boolean, handlers: BoardSocketHandlers) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);

  // The handlers are new functions on every render. Keeping the latest ones in a
  // ref lets the effect below call them WITHOUT listing them as dependencies,
  // which would otherwise disconnect and reconnect on every render.
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;

    // No URL: connect to the same server the page came from. The browser sends
    // the login cookie automatically, which is how the server knows who we are.
    // WebSocket only, matching the server (see server/socket.ts)
    const socket: BoardSocket = io({ transports: ['websocket'] });

    const joinBoard = () => {
      socket.emit('join-board', boardId, (result) => {
        if (!result.ok) {
          setStatus('offline');
          return;
        }
        setCurrentSocketId(socket.id ?? null);
        setOnlineUserIds(result.onlineUserIds);
        setStatus('live');
        // Anything that changed between loading the page (or losing the connection)
        // and joining the room was never sent to us, so we fetch the board once more.
        handlersRef.current.onJoined();
      });
    };

    // 'connect' fires on the first connection AND after every automatic reconnect,
    // and a fresh connection is in no rooms, so we (re)join the board each time.
    socket.on('connect', joinBoard);
    socket.on('disconnect', () => {
      setCurrentSocketId(null);
      setStatus('connecting'); // Socket.IO retries by itself
    });
    socket.on('connect_error', () => {
      // socket.active is false when the SERVER refused us (e.g. not logged in): no retries then
      setStatus(socket.active ? 'connecting' : 'offline');
    });
    socket.on('presence', (data) => {
      if (data.boardId === boardId) setOnlineUserIds(data.onlineUserIds);
    });

    // Someone else changed the board
    socket.on('board:event', ({ boardId: eventBoardId, event }) => {
      if (eventBoardId !== boardId) return;
      if (event.type === 'board:deleted') handlersRef.current.onBoardDeleted();
      else if (event.type === 'message:created') handlersRef.current.onMessage(event.message);
      else {
        useBoardStore.getState().applyEvent(event); // getState(): read the store outside React
        if (event.type === 'member:removed') handlersRef.current.onMemberRemoved(event.userId);
      }
    });

    // Cleanup: leaving the page (or switching board) closes the connection,
    // and the server tells everyone else we've gone.
    return () => {
      socket.disconnect();
      setCurrentSocketId(null);
      setStatus('connecting');
      setOnlineUserIds([]);
    };
  }, [boardId, enabled]);

  return { status, onlineUserIds };
}

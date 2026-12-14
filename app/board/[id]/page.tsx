'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { AnimatePresence } from 'framer-motion';
import { MessageSquare, X } from 'lucide-react';
import ChatPanel from '@/components/ChatPanel';
import Header from '@/components/Header';
import KanbanBoard from '@/components/KanbanBoard';
import MembersModal from '@/components/MembersModal';
import TaskModal from '@/components/TaskModal';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { useBoardSocket, type ConnectionStatus } from '@/hooks/useBoardSocket';
import { useChat } from '@/hooks/useChat';
import { useBoardStore } from '@/store/boardStore';
import { cn } from '@/lib/utils';
import type { Board } from '@/types';

type Status = 'loading' | 'ready' | 'not-found' | 'deleted' | 'removed' | 'error';

// Pages get the URL's dynamic segments as `params`: /board/abc123 -> params.id = 'abc123'
export default function BoardPage({ params }: { params: { id: string } }) {
  const boardId = params.id;
  const router = useRouter();
  const { data: session } = useSession();
  const board = useBoardStore((s) => s.board);
  const setBoard = useBoardStore((s) => s.setBoard);

  const [status, setStatus] = useState<Status>('loading');
  const [syncError, setSyncError] = useState('');
  const [openTaskId, setOpenTaskId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const chat = useChat(boardId, status === 'ready');

  const loadBoard = useCallback(async () => {
    try {
      const res = await fetch(`/api/boards/${boardId}`);
      if (res.status === 404) {
        setStatus('not-found');
        return;
      }
      if (!res.ok) throw new Error();
      setBoard((await res.json()) as Board);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [boardId, setBoard]);

  useEffect(() => {
    loadBoard();
    // Cleanup when leaving the page: forget this board, so the next board
    // page doesn't flash the old one for a moment.
    return () => setBoard(null);
  }, [loadBoard, setBoard]);

  // Something we showed optimistically was rejected by the server.
  // The server is the source of truth, so we simply download the board again.
  const handleSyncError = useCallback(
    (message: string) => {
      setSyncError(message);
      loadBoard();
    },
    [loadBoard]
  );

  // Live connection: only once the board has loaded (hooks must still be called on every render)
  const { status: connection, onlineUserIds } = useBoardSocket(boardId, status === 'ready', {
    onJoined: () => {
      loadBoard();
      chat.loadLatest(); // messages sent while we weren't connected
    },
    onBoardDeleted: () => {
      setOpenTaskId(null);
      setStatus('deleted');
    },
    onMessage: (message) => {
      chat.receive(message);
      // Handlers are kept in a ref that is updated on every render, so chatOpen is current here
      if (!chatOpen) setUnreadCount((n) => n + 1);
    },
    onMemberRemoved: (userId) => {
      // Someone removed US (or we left in another tab): the board isn't ours to see anymore.
      // Changing the status also closes the live connection (enabled becomes false).
      if (userId !== session?.user?.id) return;
      setOpenTaskId(null);
      setChatOpen(false);
      setMembersOpen(false);
      setStatus('removed');
    },
  });

  const toggleChat = () => {
    setChatOpen((open) => !open);
    setUnreadCount(0);
  };

  if (status === 'loading' || (status === 'ready' && !board)) {
    return (
      <PageShell>
        <div className="flex-1 flex items-center justify-center">
          <Spinner size="lg" />
        </div>
      </PageShell>
    );
  }

  if (status !== 'ready' || !board) {
    const notFound = status === 'not-found';
    const deleted = status === 'deleted';
    const removed = status === 'removed';
    return (
      <PageShell>
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
          <h1 className="text-xl font-bold mb-2">
            {deleted
              ? 'This board was deleted'
              : removed
                ? 'You no longer have access to this board'
                : notFound
                  ? 'Board not found'
                  : 'Could not load this board'}
          </h1>
          <p className="text-surface-400 mb-6">
            {deleted
              ? 'Its owner deleted it while you had it open.'
              : removed
                ? 'You were removed from it, or left it in another tab.'
                : notFound
                ? "This board doesn't exist, or you're not a member of it."
                : 'Please try again.'}
          </p>
          {notFound || deleted || removed ? (
            <Link href="/dashboard" className="text-brand-400 hover:text-brand-300 font-medium">
              Back to your boards
            </Link>
          ) : (
            <Button variant="secondary" onClick={loadBoard}>
              Try again
            </Button>
          )}
        </div>
      </PageShell>
    );
  }

  // Everything below is calculated from the store's board on every render
  const myRole = board.members.find((m) => m.userId === session?.user?.id)?.role;
  const canDeleteColumns = myRole === 'OWNER' || myRole === 'ADMIN'; // hides the button; the API enforces it
  const openColumn = board.columns.find((c) => c.tasks.some((t) => t.id === openTaskId));
  const openTask = openColumn?.tasks.find((t) => t.id === openTaskId);
  // Me, as the chat needs it (to show my messages before the server confirms them)
  const currentUser = session?.user?.id
    ? { id: session.user.id, name: session.user.name ?? null, email: session.user.email ?? '', image: session.user.image ?? null }
    : null;

  return (
    <PageShell boardTitle={board.title}>
      <div className="px-6 py-3 border-b border-surface-800/50 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold truncate">{board.title}</h1>
          {board.description && <p className="text-sm text-surface-400 truncate">{board.description}</p>}
        </div>
        <div className="flex items-center gap-4 flex-shrink-0">
          <ConnectionBadge status={connection} />
          <button
            onClick={toggleChat}
            aria-pressed={chatOpen}
            aria-label={unreadCount ? `Team chat, ${unreadCount} unread` : 'Team chat'}
            className={cn(
              'relative p-2 rounded-lg border transition-colors',
              chatOpen
                ? 'bg-brand-500/15 border-brand-500/40 text-brand-300'
                : 'border-surface-700/50 text-surface-400 hover:text-white hover:bg-surface-800'
            )}
          >
            <MessageSquare className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setMembersOpen(true)}
            title="Board members"
            aria-label={`Board members: ${board.members.length}, ${onlineUserIds.length} online`}
            className="flex items-center -space-x-2 rounded-full p-0.5 hover:ring-2 hover:ring-surface-700 transition-shadow"
          >
            {/* Online members first */}
            {[...board.members]
              .sort((a, b) => Number(onlineUserIds.includes(b.userId)) - Number(onlineUserIds.includes(a.userId)))
              .slice(0, 5)
              .map((m) => {
                const isOnline = onlineUserIds.includes(m.userId);
                return (
                  <div key={m.userId} title={`${m.user.name ?? m.user.email} (${m.role.toLowerCase()})${isOnline ? ' · online' : ''}`} aria-hidden>
                    <Avatar
                      name={m.user.name}
                      image={m.user.image}
                      size="sm"
                      showOnlineIndicator={isOnline}
                      className={cn('ring-2 ring-surface-950 rounded-full', !isOnline && 'opacity-50')}
                    />
                  </div>
                );
              })}
            {board.members.length > 5 && (
              <span className="w-8 h-8 rounded-full bg-surface-800 ring-2 ring-surface-950 flex items-center justify-center text-xs text-surface-300">
                +{board.members.length - 5}
              </span>
            )}
          </button>
        </div>
      </div>

      {syncError && (
        <div role="alert" className="mx-6 mt-3 flex items-center justify-between gap-3 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2 text-sm text-red-400">
          <span>{syncError} — the board was reloaded from the server.</span>
          <button onClick={() => setSyncError('')} aria-label="Dismiss" className="p-1 rounded hover:bg-red-500/20">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex">
        {/* min-w-0: lets the board shrink (and scroll sideways) when the chat takes space */}
        <main className="flex-1 min-w-0">
          <KanbanBoard
            board={board}
            canDeleteColumns={canDeleteColumns}
            onOpenTask={setOpenTaskId}
            onSyncError={handleSyncError}
          />
        </main>
        {chatOpen && currentUser && <ChatPanel chat={chat} currentUser={currentUser} onClose={toggleChat} />}
      </div>

      {/* The modal gets the task FROM THE STORE, so it always shows the latest version.
          If the task disappears (deleted), openTask becomes undefined and the modal closes. */}
      <AnimatePresence>
        {openTask && openColumn && (
          <TaskModal
            key={openTask.id}
            task={openTask}
            columnTitle={openColumn.title}
            members={board.members}
            boardId={board.id}
            onClose={() => setOpenTaskId(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {membersOpen && myRole && session?.user?.id && (
          <MembersModal
            boardId={board.id}
            members={board.members}
            myId={session.user.id}
            myRole={myRole}
            onClose={() => setMembersOpen(false)}
            onLeft={() => router.push('/dashboard')}
          />
        )}
      </AnimatePresence>
    </PageShell>
  );
}

const connectionLabels: Record<ConnectionStatus, string> = {
  connecting: 'Connecting...',
  live: 'Live',
  offline: 'Offline',
};

// Shows whether other people's changes can reach us right now
function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  return (
    <span
      title={status === 'offline' ? 'Not connected. Reload the page to see the latest changes.' : undefined}
      className={cn(
        'hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-full border',
        status === 'live' && 'text-green-400 border-green-500/30 bg-green-500/10',
        status === 'connecting' && 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10',
        status === 'offline' && 'text-surface-400 border-surface-700 bg-surface-800/50'
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full bg-current', status === 'connecting' && 'animate-pulse')} />
      {connectionLabels[status]}
    </span>
  );
}

// Full-height page: header on top, the rest fills the screen (the board scrolls inside it)
function PageShell({ boardTitle, children }: { boardTitle?: string; children: React.ReactNode }) {
  return (
    <div className="h-screen flex flex-col">
      <Header boardTitle={boardTitle} />
      {children}
    </div>
  );
}

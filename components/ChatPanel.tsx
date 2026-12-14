'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { differenceInMinutes, format, isSameDay, isToday, isYesterday, parseISO } from 'date-fns';
import { ArrowDown, Send, X } from 'lucide-react';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Spinner from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import type { Chat, ChatEntry } from '@/hooks/useChat';
import type { User } from '@/types';

const MAX_LENGTH = 2000;
/** Closer than this to the bottom counts as "reading the newest messages" */
const BOTTOM_THRESHOLD_PX = 80;

interface ChatPanelProps {
  chat: Chat;
  currentUser: User;
  onClose: () => void;
}

export default function ChatPanel({ chat, currentUser, onClose }: ChatPanelProps) {
  const { messages, draft, setDraft } = chat;
  const [error, setError] = useState('');
  const [showNewPill, setShowNewPill] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const atBottomRef = useRef(true); // a ref: changes while scrolling must not re-render
  const previous = useRef<{ firstId?: string; lastId?: string; height: number }>({ height: 0 });

  // ---------------------------------------------------------------------------
  // Scrolling. useLayoutEffect runs after React changed the DOM but BEFORE the
  // browser paints, so the user never sees the list jump.
  // ---------------------------------------------------------------------------
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const first = messages[0];
    const last = messages[messages.length - 1];
    const prev = previous.current;

    if (prev.firstId && first && first.id !== prev.firstId && last?.id === prev.lastId) {
      // Older messages were added ABOVE: keep the message the user was reading in place
      list.scrollTop += list.scrollHeight - prev.height;
    } else if (last && last.id !== prev.lastId) {
      // A new message at the bottom
      const mine = last.userId === currentUser.id;
      if (atBottomRef.current || mine) list.scrollTop = list.scrollHeight;
      else setShowNewPill(true); // reading older messages: don't yank them away, just tell them
    }
    previous.current = { firstId: first?.id, lastId: last?.id, height: list.scrollHeight };
  }, [messages, currentUser.id]);

  const handleScroll = () => {
    const list = listRef.current;
    if (!list) return;
    atBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < BOTTOM_THRESHOLD_PX;
    if (atBottomRef.current) setShowNewPill(false);
  };

  const scrollToBottom = () => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    setShowNewPill(false);
  };

  // The text box grows with its text, up to about 5 lines
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    // scrollHeight is the text only; offsetHeight - clientHeight adds the border back
    const border = input.offsetHeight - input.clientHeight;
    input.style.height = `${Math.min(input.scrollHeight + border, 120)}px`;
  }, [draft]);

  useEffect(() => inputRef.current?.focus(), []);

  const handleSend = async () => {
    const content = draft.trim();
    if (!content || content.length > MAX_LENGTH) return;
    setDraft('');
    setError('');
    atBottomRef.current = true;

    const failure = await chat.send(content, currentUser);
    if (failure) {
      setError(failure);
      // Give the text back, unless they've already started typing something new
      setDraft((current) => (current ? current : content));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift+Enter is a new line. isComposing: Enter that confirms a
    // character in Chinese/Japanese/Korean input must not send the message.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const tooLong = draft.length > MAX_LENGTH;

  return (
    <aside
      aria-label="Team chat"
      className="fixed inset-0 z-40 sm:static sm:z-auto w-full sm:w-80 flex flex-col bg-surface-950 sm:bg-surface-900/40 border-l border-surface-800/50"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-surface-800/50">
        <h2 className="font-semibold text-sm">Team chat</h2>
        <button onClick={onClose} aria-label="Close chat" className="p-1 rounded-md text-surface-400 hover:text-white hover:bg-surface-800">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="relative flex-1 min-h-0">
        {/* role="log": screen readers announce new messages as they arrive */}
        <div ref={listRef} onScroll={handleScroll} role="log" aria-label="Chat messages" className="h-full overflow-y-auto px-4 py-3">
          {chat.status === 'loading' && (
            <div className="h-full flex items-center justify-center">
              <Spinner />
            </div>
          )}
          {chat.status === 'error' && (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-sm text-surface-400">
              Could not load the chat.
              <Button size="sm" variant="secondary" onClick={chat.loadLatest}>
                Try again
              </Button>
            </div>
          )}
          {chat.status === 'ready' && messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center text-sm">
              <p className="text-surface-400">No messages yet</p>
              <p className="text-surface-500 text-xs mt-1">Say hello to your team</p>
            </div>
          )}

          {chat.hasMore && (
            <div className="flex justify-center mb-3">
              <Button size="sm" variant="ghost" onClick={chat.loadOlder} disabled={chat.loadingOlder}>
                {chat.loadingOlder ? 'Loading...' : 'Load earlier messages'}
              </Button>
            </div>
          )}

          {messages.map((message, index) => (
            <MessageRow
              key={message.id}
              message={message}
              previous={messages[index - 1]}
              isOwn={message.userId === currentUser.id}
            />
          ))}
        </div>

        {showNewPill && (
          <button
            onClick={scrollToBottom}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-brand-600 text-white shadow-lg hover:bg-brand-500"
          >
            <ArrowDown className="w-3 h-3" /> New messages
          </button>
        )}
      </div>

      <div className="p-3 border-t border-surface-800/50">
        {error && (
          <p role="alert" className="text-xs text-red-400 mb-2">
            {error}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Message your team..."
            aria-label="Message"
            className="flex-1 resize-none bg-surface-800/60 border border-surface-700/50 rounded-lg px-3 py-2 text-sm placeholder:text-surface-500 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          />
          <Button size="sm" onClick={handleSend} disabled={!draft.trim() || tooLong} aria-label="Send message" className="h-9">
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <p className={cn('text-[11px] mt-1.5', tooLong ? 'text-red-400' : 'text-surface-500')}>
          {draft.length > MAX_LENGTH - 200 ? `${draft.length} / ${MAX_LENGTH} characters` : 'Enter to send, Shift+Enter for a new line'}
        </p>
      </div>
    </aside>
  );
}

/** "Today" / "Yesterday" / "Mon, Dec 8" */
function dayLabel(date: Date) {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEE, MMM d');
}

function MessageRow({ message, previous, isOwn }: { message: ChatEntry; previous?: ChatEntry; isOwn: boolean }) {
  const date = parseISO(message.createdAt);
  const previousDate = previous && parseISO(previous.createdAt);
  const newDay = !previousDate || !isSameDay(date, previousDate);
  // Several messages in a row from one person (within 5 minutes) share one name and avatar
  const continues = !newDay && previous?.userId === message.userId && differenceInMinutes(date, previousDate!) < 5;
  const author = message.user.name ?? message.user.email;

  return (
    <>
      {newDay && (
        <div className="flex items-center gap-3 my-3 text-[11px] text-surface-500">
          <div className="flex-1 h-px bg-surface-800" />
          {dayLabel(date)}
          <div className="flex-1 h-px bg-surface-800" />
        </div>
      )}
      <div className={cn('flex gap-2', isOwn && 'flex-row-reverse', continues ? 'mt-1' : 'mt-3')}>
        {!isOwn && (
          <div className="w-6 flex-shrink-0">{!continues && <Avatar name={message.user.name} image={message.user.image} size="xs" />}</div>
        )}
        <div className={cn('max-w-[80%] flex flex-col', isOwn ? 'items-end' : 'items-start')}>
          {!continues && (
            <div className="flex items-baseline gap-2 mb-0.5 text-[11px]">
              {!isOwn && <span className="font-medium text-surface-300">{author}</span>}
              <time dateTime={message.createdAt} className="text-surface-500">
                {format(date, 'p')}
              </time>
            </div>
          )}
          <div
            title={format(date, 'PPpp')}
            className={cn(
              // pre-wrap keeps the user's line breaks; break-words stops long links from overflowing
              'px-3 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]',
              isOwn ? 'bg-brand-600 text-white rounded-br-md' : 'bg-surface-800 text-surface-100 rounded-bl-md',
              message.pending && 'opacity-60'
            )}
          >
            {message.content}
          </div>
          {message.pending && <span className="text-[10px] text-surface-500 mt-0.5">Sending...</span>}
        </div>
      </div>
    </>
  );
}

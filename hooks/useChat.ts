'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { sendJson } from '@/lib/sendJson';
import type { ChatMessage, User } from '@/types';

/** A message on screen. `pending`: shown already, but the server hasn't confirmed it yet */
export type ChatEntry = ChatMessage & { pending?: boolean };

type Page = { messages: ChatMessage[]; hasMore: boolean };
export type ChatStatus = 'loading' | 'ready' | 'error';

/** Oldest first; ties broken by id (the same order the API uses); unconfirmed ones last */
function sortEntries(entries: ChatEntry[]): ChatEntry[] {
  const confirmed = entries.filter((m) => !m.pending);
  const pending = entries.filter((m) => m.pending);
  confirmed.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  return [...confirmed, ...pending];
}

/** Adds `incoming` to `current`, never twice (a message can arrive by socket AND by fetch) */
function mergeEntries(current: ChatEntry[], incoming: ChatEntry[]): ChatEntry[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return sortEntries(Array.from(byId.values()));
}

/**
 * The team chat of one board: loads messages (newest first, older ones on request),
 * sends new ones optimistically, and takes in messages that arrive live.
 */
export function useChat(boardId: string, enabled: boolean) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [status, setStatus] = useState<ChatStatus>('loading');
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  // What the user is typing. Kept here (not in the panel) so closing the panel doesn't lose it.
  const [draft, setDraft] = useState('');

  // The newest list, readable inside async code without waiting for a re-render.
  // Every change goes through commit(), so the ref and the state never disagree.
  const listRef = useRef<ChatEntry[]>([]);
  const commit = useCallback((next: ChatEntry[]) => {
    listRef.current = next;
    setMessages(next);
  }, []);

  // Answers for a board we've already left must be ignored
  const boardRef = useRef(boardId);
  boardRef.current = boardId;

  /** (Re)loads the newest page. Also used after (re)connecting, to catch up on missed messages. */
  const loadLatest = useCallback(async () => {
    const requestedFor = boardId;
    try {
      const res = await fetch(`/api/boards/${boardId}/messages`);
      if (!res.ok) throw new Error();
      const page = (await res.json()) as Page;
      if (boardRef.current !== requestedFor) return;

      const current = listRef.current;
      const confirmed = current.filter((m) => !m.pending);
      const newestKnown = confirmed[confirmed.length - 1];
      // Were we away so long that more than a page was missed? Then merging would leave
      // a hole in the middle of the conversation, so we start again from this page.
      const gap = !newestKnown || (page.hasMore && !page.messages.some((m) => m.id === newestKnown.id));

      if (gap) {
        commit(sortEntries([...page.messages, ...current.filter((m) => m.pending)]));
        setHasMore(page.hasMore);
      } else {
        commit(mergeEntries(current, page.messages));
      }
      setStatus('ready');
    } catch {
      if (boardRef.current === requestedFor && listRef.current.length === 0) setStatus('error');
    }
  }, [boardId, commit]);

  /** Loads the page of messages just before the oldest one we have */
  const loadOlder = useCallback(async () => {
    const oldest = listRef.current.find((m) => !m.pending);
    if (!oldest || loadingOlder) return;
    const requestedFor = boardId;

    setLoadingOlder(true);
    try {
      const res = await fetch(`/api/boards/${boardId}/messages?before=${encodeURIComponent(oldest.id)}`);
      if (!res.ok) throw new Error();
      const page = (await res.json()) as Page;
      if (boardRef.current !== requestedFor) return;
      commit(mergeEntries(listRef.current, page.messages));
      setHasMore(page.hasMore);
    } catch {
      // Nothing to undo: the button stays, so the user can simply try again
    } finally {
      setLoadingOlder(false);
    }
  }, [boardId, commit, loadingOlder]);

  /** A message that arrived live (from someone else) */
  const receive = useCallback(
    (message: ChatMessage) => {
      if (message.boardId === boardRef.current) commit(mergeEntries(listRef.current, [message]));
    },
    [commit]
  );

  /**
   * Shows the message at once (optimistic), then saves it.
   * Returns null on success, or the error message (the message is then taken off screen).
   */
  const send = useCallback(
    async (content: string, author: User): Promise<string | null> => {
      const tempId = `temp-${crypto.randomUUID()}`;
      const pendingEntry: ChatEntry = {
        id: tempId,
        content,
        boardId,
        userId: author.id,
        user: author,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      commit(mergeEntries(listRef.current, [pendingEntry]));

      const result = await sendJson<ChatMessage>(`/api/boards/${boardId}/messages`, 'POST', { content });
      const withoutTemp = listRef.current.filter((m) => m.id !== tempId);

      if (!result.ok) {
        commit(withoutTemp);
        return result.error;
      }
      // Swap the temporary entry for the real, saved message (real id and server time)
      commit(mergeEntries(withoutTemp, [result.data]));
      return null;
    },
    [boardId, commit]
  );

  // A different board (or chat switched on): start empty and load its newest messages
  useEffect(() => {
    commit([]);
    setHasMore(false);
    setStatus('loading');
    setDraft('');
    if (enabled) loadLatest();
  }, [enabled, loadLatest, commit]);

  return { messages, status, hasMore, loadingOlder, draft, setDraft, loadLatest, loadOlder, receive, send };
}

export type Chat = ReturnType<typeof useChat>;

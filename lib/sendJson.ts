// A small wrapper around fetch() for calling our own API from the browser.
// It never throws: you always get back either { ok: true, data } or { ok: false, error }.
// TypeScript knows that `data` only exists when ok is true (a "discriminated union").
import { SOCKET_ID_HEADER } from '@/types/socket';

// The id of this tab's live connection (set by useBoardSocket). Sent with every
// change, so the server can skip this tab when it broadcasts the change:
// we already show it, because we updated the screen before saving.
let currentSocketId: string | null = null;
export function setCurrentSocketId(id: string | null) {
  currentSocketId = id;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function sendJson<T = unknown>(
  url: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (currentSocketId) headers[SOCKET_ID_HEADER] = currentSocketId;

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    // 204 No Content: success, nothing to read
    const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);

    if (!res.ok) return { ok: false, error: data?.error ?? 'Something went wrong' };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: 'Could not reach the server. Check your connection.' };
  }
}

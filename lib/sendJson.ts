// A small wrapper around fetch() for calling our own API from the browser.
// It never throws: you always get back either { ok: true, data } or { ok: false, error }.
// TypeScript knows that `data` only exists when ok is true (a "discriminated union").

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function sendJson<T = unknown>(
  url: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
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

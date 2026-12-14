import type { IncomingMessage } from 'node:http';

/**
 * Our server (server/index.ts) works out each visitor's IP address and puts it
 * in this header, REPLACING anything the browser sent under the same name,
 * so the value can be trusted by the API routes.
 */
export const CLIENT_IP_HEADER = 'x-syncboard-client-ip';

/**
 * The visitor's IP address.
 * - Reached directly: the address of the TCP connection.
 * - Behind proxies (hosting platforms, nginx): the connection comes from the proxy,
 *   and each proxy APPENDS the address it saw to X-Forwarded-For. Anyone can send
 *   a fake X-Forwarded-For, so we count TRUSTED_PROXY_HOPS entries from the RIGHT
 *   (the ones our own proxies added) and ignore everything to the left of that.
 */
export function resolveClientIp(req: IncomingMessage): string {
  const hops = Number(process.env.TRUSTED_PROXY_HOPS) || 0;
  const forwardedFor = req.headers['x-forwarded-for'];

  if (hops > 0 && typeof forwardedFor === 'string') {
    const addresses = forwardedFor.split(',').map((a) => a.trim()).filter(Boolean);
    const address = addresses[addresses.length - hops];
    if (address) return address;
  }
  return req.socket.remoteAddress ?? 'unknown';
}

/** Reads the IP our server stored (works for plain header objects and Headers) */
export function readClientIp(headers: Headers | Record<string, unknown> | undefined): string {
  const value = headers instanceof Headers ? headers.get(CLIENT_IP_HEADER) : headers?.[CLIENT_IP_HEADER];
  return typeof value === 'string' && value ? value : 'unknown';
}

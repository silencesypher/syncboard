import type { IncomingMessage } from 'node:http';

/**
 * Our server (server/index.ts) works out each visitor's IP address and puts it
 * in this header, REPLACING anything the browser sent under the same name,
 * so the value can be trusted by the API routes.
 */
export const CLIENT_IP_HEADER = 'x-syncboard-client-ip';

/**
 * The visitor's IP address, in order of preference:
 * 1. TRUSTED_CLIENT_IP_HEADER (e.g. "x-real-ip"): some hosts (Railway, nginx setups)
 *    put the visitor's IP in one header that their proxy always OVERWRITES. Only set
 *    this when that's true for your host: when the app is reached directly, anyone
 *    could send that header and pretend to be any IP.
 * 2. TRUSTED_PROXY_HOPS: other proxies APPEND the address they saw to X-Forwarded-For.
 *    Anyone can send a fake X-Forwarded-For, so we count that many entries from the
 *    RIGHT (the ones our own proxies added) and ignore everything to the left.
 * 3. Otherwise (reached directly): the address of the TCP connection.
 */
export function resolveClientIp(req: IncomingMessage): string {
  const trustedHeader = process.env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  if (trustedHeader) {
    const value = req.headers[trustedHeader];
    const address = (Array.isArray(value) ? value[0] : value)?.split(',')[0].trim();
    if (address) return address;
  }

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

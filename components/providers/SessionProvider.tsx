'use client';

import { SessionProvider as NextAuthSessionProvider } from 'next-auth/react';

// NextAuth's provider uses React context, which only works in client components.
// Wrapping it in our own small 'use client' file lets the (server) root layout use it.
export function SessionProvider({ children }: { children: React.ReactNode }) {
  return <NextAuthSessionProvider>{children}</NextAuthSessionProvider>;
}

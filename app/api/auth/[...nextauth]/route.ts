import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth';

// One handler serves every NextAuth URL: /api/auth/signin, /api/auth/session,
// /api/auth/callback/github, /api/auth/csrf, ...
const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };

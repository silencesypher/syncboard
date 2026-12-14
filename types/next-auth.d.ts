import type { DefaultSession } from 'next-auth';

// "Module augmentation": we add the `id` field to NextAuth's own types,
// so `session.user.id` and `token.id` are known to TypeScript.

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
    } & DefaultSession['user'];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
  }
}

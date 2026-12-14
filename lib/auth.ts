import type { NextAuthOptions } from 'next-auth';
import type { Provider } from 'next-auth/providers/index';
import CredentialsProvider from 'next-auth/providers/credentials';
import GitHubProvider from 'next-auth/providers/github';
import GoogleProvider from 'next-auth/providers/google';
import { PrismaAdapter } from '@next-auth/prisma-adapter';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { readClientIp } from '@/lib/clientIp';
import { formatRetryAfter, hitRateLimit, resetRateLimit } from '@/lib/rateLimit';

// Sign-in limits: per email (stops guessing one person's password) and per IP
// (stops one machine trying many emails). Both: within 15 minutes.
const LOGIN_WINDOW_SECONDS = 15 * 60;
const MAX_ATTEMPTS_PER_EMAIL = 5;
const MAX_ATTEMPTS_PER_IP = 20;

// 1. Email + password sign-in, checked against our own User table
const providers: Provider[] = [
  CredentialsProvider({
    name: 'credentials',
    credentials: {
      email: { label: 'Email', type: 'email' },
      password: { label: 'Password', type: 'password' },
    },
    async authorize(credentials, req) {
      if (!credentials?.email || !credentials?.password) {
        throw new Error('Email and password are required');
      }
      // Sign-up saves emails in lowercase, so sign-in must look them up the same way
      const email = credentials.email.trim().toLowerCase();

      // Count this attempt BEFORE checking the password (and skip the slow bcrypt
      // check entirely when blocked). The message is the same whether or not the
      // account exists, so it doesn't reveal which emails are registered.
      const emailKey = `login:email:${email}`;
      const [byEmail, byIp] = await Promise.all([
        hitRateLimit(emailKey, MAX_ATTEMPTS_PER_EMAIL, LOGIN_WINDOW_SECONDS),
        hitRateLimit(`login:ip:${readClientIp(req?.headers)}`, MAX_ATTEMPTS_PER_IP, LOGIN_WINDOW_SECONDS),
      ]);
      const blocked = byEmail.limited ? byEmail : byIp.limited ? byIp : null;
      if (blocked) {
        throw new Error(`Too many sign-in attempts. Please try again ${formatRetryAfter(blocked.retryAfterSeconds)}.`);
      }

      const user = await prisma.user.findUnique({
        where: { email },
      });

      // Same message for "no such user" and "wrong password",
      // so attackers can't use the form to find out which emails exist.
      if (!user || !user.password) {
        throw new Error('Invalid email or password');
      }

      const isPasswordValid = await bcrypt.compare(credentials.password, user.password);
      if (!isPasswordValid) {
        throw new Error('Invalid email or password');
      }

      // Correct password: the owner of this account gets a fresh set of attempts
      await resetRateLimit(emailKey);

      // Whatever we return here becomes `user` in the jwt callback below.
      // Never return the password hash.
      return { id: user.id, email: user.email, name: user.name, image: user.image };
    },
  }),
];

// 2. GitHub / Google sign-in — only switched on when their keys are in .env
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  providers.push(
    GitHubProvider({
      clientId: process.env.GITHUB_CLIENT_ID,
      clientSecret: process.env.GITHUB_CLIENT_SECRET,
    })
  );
}

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

export const authOptions: NextAuthOptions = {
  // The adapter saves GitHub/Google users and their linked accounts in Postgres
  adapter: PrismaAdapter(prisma),
  providers,
  session: {
    // Credentials sign-in only works with JWT sessions (a signed cookie),
    // not with database sessions.
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    // Runs when the token is created (sign-in) and every time it's read.
    // `user` is only present on sign-in, so we copy its id into the token then.
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    // Shapes what the app sees from useSession() / getServerSession().
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
      }
      return session;
    },
  },
  pages: {
    // Our own pages (built in step 6) instead of NextAuth's default ones
    signIn: '/auth/signin',
    error: '/auth/signin',
  },
  secret: process.env.NEXTAUTH_SECRET,
};

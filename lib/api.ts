import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import type { Prisma, Role } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';

// ---------------------------------------------------------------------------
// Small helpers shared by every API route, so each route stays short and
// all routes answer errors in the same shape: { "error": "message" }.
// ---------------------------------------------------------------------------

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** The logged-in user's id, or null when nobody is signed in. */
export async function getCurrentUserId(): Promise<string | null> {
  const session = await getServerSession(authOptions);
  return session?.user?.id ?? null;
}

/** Reads the JSON body; returns null if it isn't valid JSON (instead of crashing). */
export async function readJson(req: Request): Promise<unknown> {
  return req.json().catch(() => null);
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

// Higher number = more power. OWNER can do everything an ADMIN can, and more.
const roleRank: Record<Role, number> = { MEMBER: 1, ADMIN: 2, OWNER: 3 };

export function hasRole(role: Role, minimum: Role): boolean {
  return roleRank[role] >= roleRank[minimum];
}

/** The user's membership row for this board, or null if they aren't a member. */
export function getMembership(boardId: string, userId: string) {
  return prisma.boardMember.findUnique({
    // `userId_boardId` is the name Prisma gives the @@id([userId, boardId]) pair
    where: { userId_boardId: { userId, boardId } },
  });
}

// ---------------------------------------------------------------------------
// Reusable Prisma query pieces
// ---------------------------------------------------------------------------

/** The user fields that are safe to send to the browser (never the password hash!). */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
} satisfies Prisma.UserSelect;

/** Everything the frontend needs to draw a board: columns → tasks → assignee, plus members. */
export const fullBoardInclude = {
  columns: {
    orderBy: { order: 'asc' },
    include: {
      tasks: {
        orderBy: { order: 'asc' },
        include: { assignee: { select: publicUserSelect } },
      },
    },
  },
  members: {
    orderBy: { joinedAt: 'asc' },
    include: { user: { select: publicUserSelect } },
  },
  createdBy: { select: publicUserSelect },
} satisfies Prisma.BoardInclude;

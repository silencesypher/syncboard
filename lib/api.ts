import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import type { Prisma, Role } from '@prisma/client';
import { authOptions } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { hasRole } from '@/lib/roles';

export { hasRole, outranks } from '@/lib/roles';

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

// (The role rules themselves live in lib/roles.ts, so the browser can use them too.)

/** The user's membership row for this board, or null if they aren't a member. */
export function getMembership(boardId: string, userId: string) {
  return prisma.boardMember.findUnique({
    // `userId_boardId` is the name Prisma gives the @@id([userId, boardId]) pair
    where: { userId_boardId: { userId, boardId } },
  });
}

export type BoardAccess = { userId: string; role: Role };

/**
 * The checks every board route starts with, in one place:
 *   not logged in              -> 401
 *   not a member of the board  -> 404 (we don't reveal that the board exists)
 *   role lower than `minimum`  -> 403
 * Returns either the caller's access info, or the error response to send back.
 *
 * Usage in a route:
 *   const access = await requireBoardAccess(params.id);
 *   if (access instanceof NextResponse) return access;
 */
export async function requireBoardAccess(
  boardId: string,
  minimum: Role = 'MEMBER',
  forbiddenMessage = 'You do not have permission to do this'
): Promise<BoardAccess | NextResponse> {
  const userId = await getCurrentUserId();
  if (!userId) return jsonError('Unauthorized', 401);

  const membership = await getMembership(boardId, userId);
  if (!membership) return jsonError('Board not found', 404);
  if (!hasRole(membership.role, minimum)) return jsonError(forbiddenMessage, 403);

  return { userId, role: membership.role };
}

/**
 * Marks the board as "just changed", so the dashboard (sorted by updatedAt)
 * shows boards with recent task/column activity first.
 * `db` can be the normal client or a transaction client.
 */
export function touchBoard(db: Prisma.TransactionClient, boardId: string) {
  return db.board.update({ where: { id: boardId }, data: { updatedAt: new Date() } });
}

/**
 * Gives the items `order` = 0, 1, 2, ... in the order of `ids`,
 * writing only the rows whose order actually changed.
 */
export async function renumber(
  ids: string[],
  currentOrder: Map<string, number>,
  update: (id: string, order: number) => Promise<unknown>
) {
  for (const [index, id] of ids.entries()) {
    if (currentOrder.get(id) !== index) await update(id, index);
  }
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

/** A board member with their public user details */
export const memberInclude = {
  user: { select: publicUserSelect },
} satisfies Prisma.BoardMemberInclude;

/** A task as the frontend wants it: with the assignee's public details. */
export const taskInclude = {
  assignee: { select: publicUserSelect },
} satisfies Prisma.TaskInclude;

/** Everything the frontend needs to draw a board: columns → tasks → assignee, plus members. */
export const fullBoardInclude = {
  columns: {
    orderBy: { order: 'asc' },
    include: {
      tasks: {
        orderBy: { order: 'asc' },
        include: taskInclude,
      },
    },
  },
  members: {
    orderBy: { joinedAt: 'asc' },
    include: memberInclude,
  },
  createdBy: { select: publicUserSelect },
} satisfies Prisma.BoardInclude;

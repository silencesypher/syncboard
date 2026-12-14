import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { broadcastToBoard, toWire } from '@/lib/realtime';
import { hitRateLimit } from '@/lib/rateLimit';
import { addMemberSchema } from '@/lib/validations';
import { jsonError, memberInclude, outranks, readJson, requireBoardAccess } from '@/lib/api';
import type { BoardMemberWithUser } from '@/types';

type RouteContext = { params: { id: string } };

// At most 20 add attempts per 10 minutes per person. "No account with this email"
// tells the caller whether an email is registered; the limit stops someone from
// using this form to test thousands of emails.
const MAX_ADDS = 20;
const ADD_WINDOW_SECONDS = 10 * 60;

// GET /api/boards/:id/members — everyone on the board, oldest member first
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const members = await prisma.boardMember.findMany({
      where: { boardId: params.id },
      orderBy: { joinedAt: 'asc' },
      include: memberInclude,
    });
    return NextResponse.json(members);
  } catch (error) {
    console.error('Failed to fetch members:', error);
    return jsonError('Internal server error', 500);
  }
}

// POST /api/boards/:id/members — add someone who already has an account.
// Body: { email, role?: 'ADMIN' | 'MEMBER' }. Owners and admins only.
export async function POST(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id, 'ADMIN', 'Only the owner and admins can add members');
    if (access instanceof NextResponse) return access;

    const limit = await hitRateLimit(`members:add:${access.userId}`, MAX_ADDS, ADD_WINDOW_SECONDS);
    if (limit.limited) return jsonError('Too many attempts. Please wait a few minutes.', 429);

    const validation = addMemberSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);
    const { email, role } = validation.data;

    if (!outranks(access.role, role)) return jsonError('Only the owner can add admins', 403);

    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) {
      return jsonError('No SyncBoard account uses this email. Ask them to sign up first, then add them.', 404);
    }

    let member;
    try {
      member = await prisma.boardMember.create({
        data: { boardId: params.id, userId: user.id, role },
        include: memberInclude,
      });
    } catch (error) {
      // P2002 = "unique constraint failed": this (user, board) pair already exists.
      // We just TRY the insert and let the database say no, instead of checking first:
      // "check, then insert" can let two requests at the same moment both pass the check.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return jsonError('This person is already a member of this board', 409);
      }
      throw error;
    }

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'member:added', member: toWire<BoardMemberWithUser>(member) },
    });
    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    console.error('Failed to add member:', error);
    return jsonError('Internal server error', 500);
  }
}

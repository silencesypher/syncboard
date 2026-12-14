import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createBoardSchema } from '@/lib/validations';
import { fullBoardInclude, getCurrentUserId, jsonError, readJson } from '@/lib/api';

// GET /api/boards — every board the logged-in user is a member of
export async function GET() {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return jsonError('Unauthorized', 401);

    const boards = await prisma.board.findMany({
      // "boards that have SOME member row with my userId"
      where: { members: { some: { userId } } },
      include: fullBoardInclude,
      orderBy: { updatedAt: 'desc' }, // most recently changed first
    });

    return NextResponse.json(boards);
  } catch (error) {
    console.error('Failed to fetch boards:', error);
    return jsonError('Internal server error', 500);
  }
}

// POST /api/boards — create a board. Body: { title, description? }
export async function POST(req: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return jsonError('Unauthorized', 401);

    const validation = createBoardSchema.safeParse(await readJson(req));
    if (!validation.success) {
      return jsonError(validation.error.errors[0].message, 400);
    }

    // A "nested create": the board, its 3 starting columns and the creator's
    // OWNER membership are all saved in ONE database transaction —
    // either all of it is saved, or (if anything fails) none of it.
    const board = await prisma.board.create({
      data: {
        ...validation.data,
        createdById: userId,
        columns: {
          create: [
            { title: 'To Do', order: 0 },
            { title: 'In Progress', order: 1 },
            { title: 'Done', order: 2 },
          ],
        },
        members: {
          create: { userId, role: 'OWNER' },
        },
      },
      include: fullBoardInclude,
    });

    return NextResponse.json(board, { status: 201 });
  } catch (error) {
    console.error('Failed to create board:', error);
    return jsonError('Internal server error', 500);
  }
}

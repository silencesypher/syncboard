import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createBoardSchema } from '@/lib/validations';
import { BOARD_TEMPLATES } from '@/lib/boardTemplates';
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

// POST /api/boards — create a board. Body: { title, description?, template? }
export async function POST(req: NextRequest) {
  try {
    const userId = await getCurrentUserId();
    if (!userId) return jsonError('Unauthorized', 401);

    const validation = createBoardSchema.safeParse(await readJson(req));
    if (!validation.success) {
      return jsonError(validation.error.errors[0].message, 400);
    }

    const { template, ...boardData } = validation.data;
    const columnTitles = BOARD_TEMPLATES[template].columns;

    // A "nested create": the board, its starting columns and the creator's
    // OWNER membership are all saved in ONE database transaction —
    // either all of it is saved, or (if anything fails) none of it.
    const board = await prisma.board.create({
      data: {
        ...boardData,
        createdById: userId,
        columns: {
          create: columnTitles.map((title, order) => ({ title, order })),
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

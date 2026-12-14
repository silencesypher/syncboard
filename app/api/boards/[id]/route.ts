import { NextRequest, NextResponse } from 'next/server';
import { broadcastToBoard } from '@/lib/realtime';
import prisma from '@/lib/prisma';
import { updateBoardSchema } from '@/lib/validations';
import { fullBoardInclude, jsonError, readJson, requireBoardAccess } from '@/lib/api';

// The folder name [id] is a "dynamic segment": for /api/boards/abc123,
// Next.js passes { params: { id: 'abc123' } } as the second argument.
type RouteContext = { params: { id: string } };

// GET /api/boards/:id — one board with all its columns, tasks and members
export async function GET(_req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const board = await prisma.board.findUnique({
      where: { id: params.id },
      include: fullBoardInclude,
    });
    if (!board) return jsonError('Board not found', 404);

    return NextResponse.json(board);
  } catch (error) {
    console.error('Failed to fetch board:', error);
    return jsonError('Internal server error', 500);
  }
}

// PUT /api/boards/:id — rename / change description. ADMIN or OWNER only.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id, 'ADMIN', 'Only admins can edit this board');
    if (access instanceof NextResponse) return access;

    const validation = updateBoardSchema.safeParse(await readJson(req));
    if (!validation.success) {
      return jsonError(validation.error.errors[0].message, 400);
    }

    const board = await prisma.board.update({
      where: { id: params.id },
      data: validation.data, // only the fields that were sent are changed
      include: fullBoardInclude,
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'board:updated', title: board.title, description: board.description },
    });
    return NextResponse.json(board);
  } catch (error) {
    console.error('Failed to update board:', error);
    return jsonError('Internal server error', 500);
  }
}

// DELETE /api/boards/:id — OWNER only. Columns, tasks, messages and
// memberships disappear too, thanks to onDelete: Cascade in the schema.
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id, 'OWNER', 'Only the owner can delete this board');
    if (access instanceof NextResponse) return access;

    await prisma.board.delete({ where: { id: params.id } });
    // Everyone else on the board is told, so their page can say it's gone
    broadcastToBoard({ boardId: params.id, req, userId: access.userId, event: { type: 'board:deleted' } });

    // 204 No Content: "it worked, and there's nothing to send back"
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Failed to delete board:', error);
    return jsonError('Internal server error', 500);
  }
}

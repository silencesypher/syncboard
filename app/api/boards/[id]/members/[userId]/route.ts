import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { broadcastToBoard, revokeLiveAccess } from '@/lib/realtime';
import { updateMemberSchema } from '@/lib/validations';
import { getMembership, jsonError, memberInclude, outranks, readJson, requireBoardAccess } from '@/lib/api';

type RouteContext = { params: { id: string; userId: string } };

// PUT /api/boards/:id/members/:userId — change someone's role. Body: { role }
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id, 'ADMIN', 'Only the owner and admins can change roles');
    if (access instanceof NextResponse) return access;

    const validation = updateMemberSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);
    const { role } = validation.data;

    const target = await getMembership(params.id, params.userId);
    if (!target) return jsonError('This person is not a member of this board', 404);
    if (target.userId === access.userId) return jsonError("You can't change your own role", 400);

    // Both the person's CURRENT role and the NEW role must be below yours
    if (!outranks(access.role, target.role) || !outranks(access.role, role)) {
      return jsonError('You can only manage people below your own role', 403);
    }

    const updated = await prisma.boardMember.update({
      where: { userId_boardId: { userId: params.userId, boardId: params.id } },
      data: { role },
      include: memberInclude,
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'member:updated', userId: params.userId, role },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Failed to change role:', error);
    return jsonError('Internal server error', 500);
  }
}

// DELETE /api/boards/:id/members/:userId — remove someone, or leave (your own id)
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const target = await getMembership(params.id, params.userId);
    if (!target) return jsonError('This person is not a member of this board', 404);

    const leaving = target.userId === access.userId;
    if (leaving && target.role === 'OWNER') {
      // A board must always have an owner
      return jsonError("The owner can't leave the board. Delete the board instead.", 400);
    }
    if (!leaving && !outranks(access.role, target.role)) {
      return jsonError('You can only remove people below your own role', 403);
    }

    await prisma.$transaction([
      // Their tasks on THIS board become unassigned (a task assigned to someone
      // who can't see the board anymore would never get done)
      prisma.task.updateMany({
        where: { assigneeId: params.userId, column: { boardId: params.id } },
        data: { assigneeId: null },
      }),
      prisma.boardMember.delete({ where: { userId_boardId: { userId: params.userId, boardId: params.id } } }),
    ]);

    // Tell everyone, then disconnect the person from the board's live updates
    revokeLiveAccess({ boardId: params.id, req, userId: access.userId, removedUserId: params.userId });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Failed to remove member:', error);
    return jsonError('Internal server error', 500);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { broadcastToBoard } from '@/lib/realtime';
import prisma from '@/lib/prisma';
import { updateColumnSchema } from '@/lib/validations';
import { jsonError, readJson, renumber, requireBoardAccess, taskInclude, touchBoard } from '@/lib/api';

type RouteContext = { params: { id: string; columnId: string } };

// Finds the column only if it belongs to THIS board — a column id from
// another board is treated as "not found".
function findColumnInBoard(boardId: string, columnId: string) {
  return prisma.column.findFirst({ where: { id: columnId, boardId } });
}

// PUT /api/boards/:id/columns/:columnId — rename. Body: { title }
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    if (!(await findColumnInBoard(params.id, params.columnId))) {
      return jsonError('Column not found', 404);
    }

    const validation = updateColumnSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);

    const [column] = await prisma.$transaction([
      prisma.column.update({
        where: { id: params.columnId },
        data: { title: validation.data.title },
        include: { tasks: { orderBy: { order: 'asc' }, include: taskInclude } },
      }),
      touchBoard(prisma, params.id),
    ]);

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'column:renamed', columnId: column.id, title: column.title },
    });
    return NextResponse.json(column);
  } catch (error) {
    console.error('Failed to rename column:', error);
    return jsonError('Internal server error', 500);
  }
}

// DELETE /api/boards/:id/columns/:columnId — removes the column AND its tasks.
// That destroys other people's work, so it needs ADMIN or OWNER.
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id, 'ADMIN', 'Only admins can delete columns');
    if (access instanceof NextResponse) return access;

    if (!(await findColumnInBoard(params.id, params.columnId))) {
      return jsonError('Column not found', 404);
    }

    await prisma.$transaction(async (tx) => {
      await tx.column.delete({ where: { id: params.columnId } }); // tasks go too (onDelete: Cascade)

      // Close the gap: 0, 1, 3  ->  0, 1, 2
      const remaining = await tx.column.findMany({
        where: { boardId: params.id },
        orderBy: { order: 'asc' },
        select: { id: true, order: true },
      });
      await renumber(
        remaining.map((c) => c.id),
        new Map(remaining.map((c) => [c.id, c.order])),
        (id, order) => tx.column.update({ where: { id }, data: { order } })
      );
      await touchBoard(tx, params.id);
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'column:deleted', columnId: params.columnId },
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Failed to delete column:', error);
    return jsonError('Internal server error', 500);
  }
}

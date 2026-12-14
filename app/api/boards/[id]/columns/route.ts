import { NextRequest, NextResponse } from 'next/server';
import { broadcastToBoard, toWire } from '@/lib/realtime';
import type { Column } from '@/types';
import prisma from '@/lib/prisma';
import { createColumnSchema, reorderColumnsSchema } from '@/lib/validations';
import { jsonError, readJson, renumber, requireBoardAccess, taskInclude, touchBoard } from '@/lib/api';

type RouteContext = { params: { id: string } };

// POST /api/boards/:id/columns — add a column at the right end. Body: { title }
export async function POST(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const validation = createColumnSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);

    const column = await prisma.$transaction(async (tx) => {
      // How many columns are there already? The new one goes after them.
      const count = await tx.column.count({ where: { boardId: params.id } });
      const created = await tx.column.create({
        data: { title: validation.data.title, order: count, boardId: params.id },
        include: { tasks: { include: taskInclude } },
      });
      await touchBoard(tx, params.id);
      return created;
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'column:created', column: toWire<Column>(column) },
    });
    return NextResponse.json(column, { status: 201 });
  } catch (error) {
    console.error('Failed to create column:', error);
    return jsonError('Internal server error', 500);
  }
}

// PUT /api/boards/:id/columns — reorder the columns. Body: { columnIds: [...] }
// `columnIds` must contain every column of THIS board exactly once, in the new order.
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const validation = reorderColumnsSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);
    const { columnIds } = validation.data;

    await prisma.$transaction(async (tx) => {
      const existing = await tx.column.findMany({
        where: { boardId: params.id },
        select: { id: true, order: true },
      });

      // Same ids, same count, no duplicates — otherwise someone sent another
      // board's column ids, or a stale list. Reject instead of guessing.
      const existingIds = new Set(existing.map((c) => c.id));
      const isSameSet =
        columnIds.length === existing.length &&
        new Set(columnIds).size === columnIds.length &&
        columnIds.every((id) => existingIds.has(id));
      if (!isSameSet) throw new InvalidOrderError();

      const currentOrder = new Map(existing.map((c) => [c.id, c.order]));
      await renumber(columnIds, currentOrder, (id, order) =>
        tx.column.update({ where: { id }, data: { order } })
      );
      await touchBoard(tx, params.id);
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'columns:reordered', columnIds },
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof InvalidOrderError) {
      return jsonError('columnIds must list every column of this board exactly once', 400);
    }
    console.error('Failed to reorder columns:', error);
    return jsonError('Internal server error', 500);
  }
}

// Throwing inside $transaction rolls everything back; this class lets us
// tell "bad input" (400) apart from real failures (500) afterwards.
class InvalidOrderError extends Error {}

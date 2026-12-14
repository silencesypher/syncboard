import { NextRequest, NextResponse } from 'next/server';
import { broadcastToBoard, toWire } from '@/lib/realtime';
import type { Task } from '@/types';
import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { updateTaskSchema } from '@/lib/validations';
import {
  getMembership,
  jsonError,
  readJson,
  renumber,
  requireBoardAccess,
  taskInclude,
  touchBoard,
} from '@/lib/api';

type RouteContext = { params: { id: string; taskId: string } };

// The task only counts as found if its column is on THIS board.
// Without this check, a member of board A could edit tasks on board B
// just by putting B's task id into the URL.
function findTaskInBoard(boardId: string, taskId: string) {
  return prisma.task.findFirst({ where: { id: taskId, column: { boardId } } });
}

/** The ids of a column's tasks, top to bottom, plus their current `order` values. */
async function loadColumn(tx: Prisma.TransactionClient, columnId: string) {
  const tasks = await tx.task.findMany({
    where: { columnId },
    orderBy: { order: 'asc' },
    select: { id: true, order: true },
  });
  return { ids: tasks.map((t) => t.id), currentOrder: new Map(tasks.map((t) => [t.id, t.order])) };
}

// PUT /api/boards/:id/tasks/:taskId — edit fields and/or move the task.
// Body: any of { title, description, priority, assigneeId, labels, dueDate, columnId, order }
export async function PUT(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const task = await findTaskInBoard(params.id, params.taskId);
    if (!task) return jsonError('Task not found', 404);

    const validation = updateTaskSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);
    const { columnId, order, dueDate, assigneeId, ...fields } = validation.data;

    const targetColumnId = columnId ?? task.columnId;
    if (columnId && columnId !== task.columnId) {
      const column = await prisma.column.findFirst({ where: { id: columnId, boardId: params.id } });
      if (!column) return jsonError('Column not found in this board', 404);
    }
    if (assigneeId && !(await getMembership(params.id, assigneeId))) {
      return jsonError('The assignee must be a member of this board', 400);
    }

    const isMove = columnId !== undefined || order !== undefined;

    // Everything happens in ONE transaction: if any step fails, nothing changes,
    // so the orders can never be left half-updated.
    const updated = await prisma.$transaction(async (tx) => {
      if (isMove) {
        // 1. Take the task out of its current column, and close the gap
        const source = await loadColumn(tx, task.columnId);
        const sourceIds = source.ids.filter((id) => id !== task.id);

        // 2. Put it into the target column at the requested position
        const sameColumn = targetColumnId === task.columnId;
        const target = sameColumn ? { ids: sourceIds, currentOrder: source.currentOrder } : await loadColumn(tx, targetColumnId);
        const position = Math.min(order ?? target.ids.length, target.ids.length); // clamp: "position 99" = bottom
        const targetIds = [...target.ids];
        targetIds.splice(position, 0, task.id);

        // 3. Renumber: 0, 1, 2, ... in both columns (only rows that changed are written)
        if (!sameColumn) {
          await renumber(sourceIds, source.currentOrder, (id, o) => tx.task.update({ where: { id }, data: { order: o } }));
          // Move the task first, with a temporary order; renumber gives it the right one
          await tx.task.update({ where: { id: task.id }, data: { columnId: targetColumnId, order: -1 } });
          target.currentOrder.set(task.id, -1);
        }
        await renumber(targetIds, target.currentOrder, (id, o) => tx.task.update({ where: { id }, data: { order: o } }));
      }

      // 4. Apply the normal field changes (undefined fields are ignored by Prisma)
      const result = await tx.task.update({
        where: { id: task.id },
        data: {
          ...fields,
          assigneeId,
          dueDate: dueDate === undefined ? undefined : dueDate === null ? null : new Date(dueDate),
        },
        include: taskInclude,
      });
      await touchBoard(tx, params.id);
      return result;
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'task:updated', task: toWire<Task>(updated) },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Failed to update task:', error);
    return jsonError('Internal server error', 500);
  }
}

// DELETE /api/boards/:id/tasks/:taskId
export async function DELETE(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const task = await findTaskInBoard(params.id, params.taskId);
    if (!task) return jsonError('Task not found', 404);

    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id: task.id } });
      // Close the gap left in the column
      const column = await loadColumn(tx, task.columnId);
      await renumber(column.ids, column.currentOrder, (id, o) => tx.task.update({ where: { id }, data: { order: o } }));
      await touchBoard(tx, params.id);
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'task:deleted', taskId: task.id },
    });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error('Failed to delete task:', error);
    return jsonError('Internal server error', 500);
  }
}

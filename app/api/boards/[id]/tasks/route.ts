import { NextRequest, NextResponse } from 'next/server';
import { broadcastToBoard, toWire } from '@/lib/realtime';
import type { Task } from '@/types';
import prisma from '@/lib/prisma';
import { createTaskSchema } from '@/lib/validations';
import { getMembership, jsonError, readJson, requireBoardAccess, taskInclude, touchBoard } from '@/lib/api';

type RouteContext = { params: { id: string } };

// POST /api/boards/:id/tasks — add a task to the bottom of a column.
// Body: { title, columnId, description?, priority?, assigneeId?, labels?, dueDate? }
export async function POST(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const validation = createTaskSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);
    const { columnId, assigneeId, dueDate, ...fields } = validation.data;

    // The column must belong to THIS board (not just exist somewhere)
    const column = await prisma.column.findFirst({ where: { id: columnId, boardId: params.id } });
    if (!column) return jsonError('Column not found in this board', 404);

    // Tasks can only be assigned to people on the board
    if (assigneeId && !(await getMembership(params.id, assigneeId))) {
      return jsonError('The assignee must be a member of this board', 400);
    }

    const task = await prisma.$transaction(async (tx) => {
      const count = await tx.task.count({ where: { columnId } });
      const created = await tx.task.create({
        data: {
          ...fields,
          columnId,
          order: count, // bottom of the column
          assigneeId: assigneeId ?? null,
          dueDate: dueDate ? new Date(dueDate) : null,
        },
        include: taskInclude,
      });
      await touchBoard(tx, params.id);
      return created;
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'task:created', task: toWire<Task>(task) },
    });
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error('Failed to create task:', error);
    return jsonError('Internal server error', 500);
  }
}

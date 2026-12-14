import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { broadcastToBoard, toWire } from '@/lib/realtime';
import { hitRateLimit } from '@/lib/rateLimit';
import { createMessageSchema } from '@/lib/validations';
import { jsonError, publicUserSelect, readJson, requireBoardAccess } from '@/lib/api';
import type { ChatMessage } from '@/types';

type RouteContext = { params: { id: string } };

/** How many messages one request returns */
const PAGE_SIZE = 30;

// Anti-flood: at most 10 messages per 10 seconds per person (counted in Redis)
const MAX_MESSAGES = 10;
const WINDOW_SECONDS = 10;

const messageInclude = { user: { select: publicUserSelect } };

// GET /api/boards/:id/messages            -> the newest 30 messages
// GET /api/boards/:id/messages?before=ID  -> the 30 messages just before message ID
// Answer: { messages (oldest first), hasMore }
export async function GET(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const before = req.nextUrl.searchParams.get('before');
    // The cursor must be a message of THIS board. (Never trust an id from the URL:
    // the same "IDOR" check as for tasks and columns.)
    if (before) {
      const cursor = await prisma.message.findFirst({ where: { id: before, boardId: params.id }, select: { id: true } });
      if (!cursor) return jsonError('Unknown message', 400);
    }

    // "Cursor pagination": start right after the cursor message and go back in time.
    // Unlike ?page=3 (OFFSET), new messages arriving meanwhile can't shift the pages
    // and make us show a message twice or skip one.
    const rows = await prisma.message.findMany({
      where: { boardId: params.id },
      // Two messages can have the same createdAt, so the id breaks ties: a stable order
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(before ? { cursor: { id: before }, skip: 1 } : {}), // skip: 1 = not the cursor itself
      take: PAGE_SIZE + 1, // one extra, only to find out whether there are more
      include: messageInclude,
    });

    const hasMore = rows.length > PAGE_SIZE;
    const messages = rows.slice(0, PAGE_SIZE).reverse(); // newest-first -> oldest-first for display
    return NextResponse.json({ messages, hasMore });
  } catch (error) {
    console.error('Failed to fetch messages:', error);
    return jsonError('Internal server error', 500);
  }
}

// POST /api/boards/:id/messages — body: { content }
export async function POST(req: NextRequest, { params }: RouteContext) {
  try {
    const access = await requireBoardAccess(params.id);
    if (access instanceof NextResponse) return access;

    const limit = await hitRateLimit(`chat:user:${access.userId}`, MAX_MESSAGES, WINDOW_SECONDS);
    if (limit.limited) {
      return NextResponse.json(
        { error: "You're sending messages too fast. Please wait a few seconds." },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const validation = createMessageSchema.safeParse(await readJson(req));
    if (!validation.success) return jsonError(validation.error.errors[0].message, 400);

    // No touchBoard() here: chatting isn't a change to the board itself, so it
    // shouldn't move the board to the top of everyone's "recently updated" list.
    const message = await prisma.message.create({
      data: { content: validation.data.content, boardId: params.id, userId: access.userId },
      include: messageInclude,
    });

    broadcastToBoard({
      boardId: params.id,
      req,
      userId: access.userId,
      event: { type: 'message:created', message: toWire<ChatMessage>(message) },
    });
    return NextResponse.json(message, { status: 201 });
  } catch (error) {
    console.error('Failed to send message:', error);
    return jsonError('Internal server error', 500);
  }
}

import { NextResponse } from 'next/server';
import { connectToDatabase } from '../../../lib/mongodb';
import { DirectMessageModel } from '../../../lib/models/DirectMessage';

const memoryThreads: Map<string, any[]> = (globalThis as any).__gencraftChatThreads || new Map();
(globalThis as any).__gencraftChatThreads = memoryThreads;

function makeThreadKey(userId: string, creatorId: string): string {
  return `${userId || 'guest'}::${creatorId}`;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const creatorId = searchParams.get('creatorId');
    const userId = searchParams.get('userId') || 'user-brand-kaveri';

    if (!creatorId) {
      return NextResponse.json({ success: false, error: 'creatorId is required' }, { status: 400 });
    }

    const threadKey = makeThreadKey(userId, creatorId);
    const conn = await connectToDatabase();
    if (conn) {
      const messages = await DirectMessageModel.find({ threadKey })
        .sort({ createdAt: 1 })
        .lean();
      return NextResponse.json({ success: true, messages });
    }

    return NextResponse.json({
      success: true,
      messages: memoryThreads.get(threadKey) || [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to load messages' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      creatorId,
      userId = 'user-brand-kaveri',
      senderId,
      senderName,
      senderRole = 'brand',
      text,
    } = body;

    if (!creatorId || !text || typeof text !== 'string' || !text.trim()) {
      return NextResponse.json(
        { success: false, error: 'creatorId and non-empty text are required' },
        { status: 400 }
      );
    }

    const threadKey = makeThreadKey(userId, creatorId);
    const messagePayload = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      threadKey,
      creatorId,
      senderId: senderId || userId,
      senderName: senderName || 'Brand Partner',
      senderRole: senderRole === 'creator' ? 'creator' : 'brand',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const conn = await connectToDatabase();
    if (conn) {
      await DirectMessageModel.create(messagePayload);
    } else {
      const existing = memoryThreads.get(threadKey) || [];
      memoryThreads.set(threadKey, [...existing, messagePayload]);
    }

    return NextResponse.json({ success: true, message: messagePayload }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || 'Failed to send message' },
      { status: 500 }
    );
  }
}

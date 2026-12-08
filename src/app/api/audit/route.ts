import { NextRequest, NextResponse } from 'next/server';
import { getAuditLogs, getEngagementById, getEngagements } from '@/lib/engagementStore';
import { getAuthenticatedUser, isEngagementParticipant } from '@/lib/serverAuth';
import { connectToDatabase } from '@/lib/mongodb';
import { BriefModel } from '@/lib/models/Brief';
import { INITIAL_BRIEFS } from '@/data/mockData';

export const dynamic = 'force-dynamic';

function sanitizeAuditEntry(entry: any) {
  const details = entry?.details && typeof entry.details === 'object' ? { ...entry.details } : {};
  if ('recipientEmail' in details) {
    delete details.recipientEmail;
  }
  return {
    id: entry.id,
    engagementId: entry.engagementId,
    briefId: entry.briefId,
    action: entry.action,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    timestamp: entry.timestamp,
    details,
  };
}

export async function GET(req: NextRequest) {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required to access audit logs.' } },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const engagementId = searchParams.get('engagementId') || undefined;
    const briefId = searchParams.get('briefId') || undefined;

    if (engagementId) {
      const engagement = await getEngagementById(engagementId);
      if (!engagement) {
        return NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Engagement "${engagementId}" not found.` } },
          { status: 404 }
        );
      }
      if (!isEngagementParticipant(user, engagement)) {
        return NextResponse.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'Forbidden: You are not authorized to view audit logs for this engagement.' } },
          { status: 403 }
        );
      }
    }

    if (briefId) {
      let brief: any = null;
      const conn = await connectToDatabase();
      if (conn) {
        brief = await BriefModel.findOne({ id: briefId }).lean().catch(() => null);
      }
      if (!brief) brief = INITIAL_BRIEFS.find((b) => b.id === briefId) || null;
      if (!brief) {
        return NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: `Brief "${briefId}" not found.` } },
          { status: 404 }
        );
      }
      const creatorProfileId = (user as any).creatorProfileId;
      const isBriefOwner =
        brief.brandId === user.id ||
        brief.assignedCreatorId === user.id ||
        (Boolean(creatorProfileId) && brief.assignedCreatorId === creatorProfileId);
      if (!isBriefOwner) {
        return NextResponse.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'Forbidden: You are not authorized to view audit logs for this brief.' } },
          { status: 403 }
        );
      }
    }

    const rawLogs = await getAuditLogs(engagementId, briefId);
    let scopedLogs = rawLogs;

    if (!engagementId && !briefId) {
      const creatorProfileId = (user as any).creatorProfileId;
      const ownedEngagements = await getEngagements(
        user.role === 'brand' ? { brandId: user.id } : { creatorId: creatorProfileId || user.id }
      );
      const ownedEngIds = new Set(ownedEngagements.map((e) => e.id));

      let ownedBriefIds = new Set<string>();
      const conn = await connectToDatabase();
      if (conn) {
        const docs = await BriefModel.find(
          {
            $or: [
              { brandId: user.id },
              { assignedCreatorId: user.id },
              ...(creatorProfileId ? [{ assignedCreatorId: creatorProfileId }] : []),
            ],
          },
          { id: 1 }
        ).lean().catch(() => []);
        ownedBriefIds = new Set(docs.map((d: any) => d.id));
      }

      scopedLogs = rawLogs.filter(
        (l) =>
          l.actorId === user.id ||
          (l.engagementId && ownedEngIds.has(l.engagementId)) ||
          (l.briefId && ownedBriefIds.has(l.briefId))
      );
    }

    const logs = scopedLogs.map(sanitizeAuditEntry);
    return NextResponse.json({ success: true, count: logs.length, logs });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message }
    }, { status: 500 });
  }
}

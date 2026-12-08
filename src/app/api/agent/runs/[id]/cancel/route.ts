import { NextRequest, NextResponse } from 'next/server';
import { requireBrandAgentAccess } from '../../../../../../lib/agent/authHelper';
import { cancelAgentRun } from '../../../../../../lib/agent/orchestrator';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const run = await cancelAgentRun(params.id, auth.user.id);
    return NextResponse.json({ success: true, run });
  } catch (err: any) {
    const msg = err?.message || 'Failed to cancel campaign run.';
    const status = msg.startsWith('FORBIDDEN') ? 403 : msg.includes('not found') ? 404 : 400;
    return NextResponse.json(
      { success: false, error: { code: status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: msg } },
      { status }
    );
  }
}

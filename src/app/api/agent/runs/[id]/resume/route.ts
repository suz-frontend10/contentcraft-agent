import { NextRequest, NextResponse } from 'next/server';
import { requireBrandAgentAccess } from '../../../../../../lib/agent/authHelper';
import { resumeOrReevaluateRun } from '../../../../../../lib/agent/orchestrator';
import { isLiveAgentEmailEnabled } from '../../../../../../lib/agent/security';
import { SYNTHETIC_DEMO_CREATORS } from '../../../../../../lib/agent/demoFixtures';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json().catch(() => ({}));
    const run = await resumeOrReevaluateRun(params.id, auth.user.id, {
      fixtureCreators: body.useDemoRoster ? SYNTHETIC_DEMO_CREATORS : undefined,
      dryRunEmail: !isLiveAgentEmailEnabled(),
      reason: body.reason,
      forceReplan: Boolean(body.forceReplan),
    });

    return NextResponse.json({ success: true, run });
  } catch (err: any) {
    const msg = err?.message || 'Failed to resume campaign run.';
    const status = msg.startsWith('FORBIDDEN') ? 403 : msg.includes('not found') ? 404 : 400;
    return NextResponse.json(
      { success: false, error: { code: status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: msg } },
      { status }
    );
  }
}

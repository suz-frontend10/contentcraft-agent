import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireBrandAgentAccess } from '../../../../../../lib/agent/authHelper';
import { submitClarificationAnswers } from '../../../../../../lib/agent/orchestrator';
import { isLiveAgentEmailEnabled } from '../../../../../../lib/agent/security';
import { SYNTHETIC_DEMO_CREATORS } from '../../../../../../lib/agent/demoFixtures';

const ClarifySchema = z.object({
  answers: z.record(z.string(), z.any()),
  useDemoRoster: z.boolean().optional(),
  forceDeterministic: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = ClarifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid answers object is required.' } },
        { status: 400 }
      );
    }

    const run = await submitClarificationAnswers(params.id, auth.user.id, parsed.data.answers, {
      brandName: auth.user.companyName || auth.user.name,
      brandEmail: auth.user.email,
      fixtureCreators: parsed.data.useDemoRoster ? SYNTHETIC_DEMO_CREATORS : undefined,
      dryRunEmail: !isLiveAgentEmailEnabled(),
      forceDeterministic: parsed.data.forceDeterministic,
    });

    return NextResponse.json({ success: true, run });
  } catch (err: any) {
    const msg = err?.message || 'Clarification failed.';
    const status = msg.startsWith('FORBIDDEN') ? 403 : msg.includes('not found') ? 404 : 400;
    return NextResponse.json(
      { success: false, error: { code: status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: msg } },
      { status }
    );
  }
}

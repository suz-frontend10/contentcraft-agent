import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireBrandAgentAccess } from '../../../../lib/agent/authHelper';
import { startCampaignAgentRun } from '../../../../lib/agent/orchestrator';
import { isLiveAgentEmailEnabled } from '../../../../lib/agent/security';
import { SYNTHETIC_DEMO_CREATORS } from '../../../../lib/agent/demoFixtures';

const StartRunBodySchema = z.object({
  objective: z.string().min(5, 'Please enter a campaign objective (at least 5 characters).').max(3000),
  overrides: z.record(z.string(), z.any()).optional(),
  useDemoRoster: z.boolean().optional(),
  forceDeterministic: z.boolean().optional(),
  groqApiKey: z.string().optional(),
  geminiApiKey: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await req.json();
    const parsed = StartRunBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues.map((i) => i.message).join('; '),
          },
        },
        { status: 400 }
      );
    }

    const { objective, overrides, useDemoRoster, forceDeterministic, groqApiKey, geminiApiKey } = parsed.data;

    const run = await startCampaignAgentRun({
      brandId: auth.user.id,
      brandName: auth.user.companyName || auth.user.name,
      brandEmail: auth.user.email,
      objective,
      overrides: overrides as any,
      fixtureCreators: useDemoRoster ? SYNTHETIC_DEMO_CREATORS : undefined,
      dryRunEmail: !isLiveAgentEmailEnabled(),
      forceDeterministic,
      groqApiKey,
      geminiApiKey,
    });

    return NextResponse.json({ success: true, run }, { status: 201 });
  } catch (err: any) {
    console.error('Error in POST /api/agent/run:', err);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: err.message || 'Failed to start Campaign Agent run.' },
      },
      { status: 500 }
    );
  }
}

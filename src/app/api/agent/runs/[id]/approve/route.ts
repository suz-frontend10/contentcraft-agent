import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireBrandAgentAccess } from '../../../../../../lib/agent/authHelper';
import { processApprovalsAndExecute } from '../../../../../../lib/agent/orchestrator';
import { isLiveAgentEmailEnabled } from '../../../../../../lib/agent/security';
import { SYNTHETIC_DEMO_CREATORS } from '../../../../../../lib/agent/demoFixtures';

const DecisionSchema = z.object({
  approvalId: z.string().min(1),
  decision: z.enum(['APPROVE', 'EDIT', 'REJECT']),
  editedPayload: z.record(z.string(), z.any()).optional(),
  decisionNote: z.string().optional(),
  expectedPayloadHash: z.string().optional(),
});

const ApproveBodySchema = z.object({
  decisions: z.array(DecisionSchema).min(1),
  useDemoRoster: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = ApproveBodySchema.safeParse(body);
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

    const result = await processApprovalsAndExecute(
      params.id,
      auth.user.id,
      parsed.data.decisions,
      {
        fixtureCreators: parsed.data.useDemoRoster ? SYNTHETIC_DEMO_CREATORS : undefined,
        dryRunEmail: !isLiveAgentEmailEnabled(),
        brandEmail: auth.user.email,
      }
    );

    return NextResponse.json({
      success: true,
      executedCount: result.executedCount,
      rejectedCount: result.rejectedCount,
      errors: result.errors,
      run: result.run,
    });
  } catch (err: any) {
    const msg = err?.message || 'Approval execution failed.';
    const status = msg.startsWith('FORBIDDEN') ? 403 : msg.includes('not found') ? 404 : 400;
    return NextResponse.json(
      { success: false, error: { code: status === 403 ? 'FORBIDDEN' : 'BAD_REQUEST', message: msg } },
      { status }
    );
  }
}

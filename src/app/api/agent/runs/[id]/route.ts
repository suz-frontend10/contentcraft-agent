import { NextRequest, NextResponse } from 'next/server';
import { requireBrandAgentAccess } from '../../../../../lib/agent/authHelper';
import { getAgentRunById } from '../../../../../lib/agent/store';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  const run = await getAgentRunById(params.id);
  if (!run) {
    return NextResponse.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Agent run "${params.id}" not found.` } },
      { status: 404 }
    );
  }

  if (run.brandId !== auth.user.id) {
    return NextResponse.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'You do not have permission to view this campaign run.' } },
      { status: 403 }
    );
  }

  return NextResponse.json({ success: true, run });
}

import { NextRequest, NextResponse } from 'next/server';
import { requireBrandAgentAccess } from '../../../../lib/agent/authHelper';
import { getBrandPreferences, listAgentRunsForBrand } from '../../../../lib/agent/store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const [runs, preferences] = await Promise.all([
      listAgentRunsForBrand(auth.user.id, 30),
      getBrandPreferences(auth.user.id, auth.user.companyName || auth.user.name),
    ]);

    return NextResponse.json({
      success: true,
      count: runs.length,
      runs,
      preferences,
    });
  } catch (err: any) {
    console.error('Error in GET /api/agent/history:', err);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: err.message || 'Failed to fetch Campaign Agent history.' },
      },
      { status: 500 }
    );
  }
}

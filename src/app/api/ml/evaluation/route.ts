import { NextRequest, NextResponse } from 'next/server';
import { getAllCreators } from '@/lib/repositories/creatorRepository';
import { runOfflineModelEvaluation } from '@/lib/ml/evaluation';
import { Creator } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const allCreators: Creator[] = await getAllCreators();

    const report = await runOfflineModelEvaluation(allCreators);

    return NextResponse.json({
      success: true,
      report,
    });

  } catch (err: any) {
    console.error('Error running offline evaluation:', err);
    return NextResponse.json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message }
    }, { status: 500 });
  }
}

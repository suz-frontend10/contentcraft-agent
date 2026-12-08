import { NextRequest, NextResponse } from 'next/server';
import { generateAutoShortlistProposal } from '../../../../lib/autoShortlist';
import { getShortlistProposals, saveShortlistProposal, recordAudit } from '../../../../lib/engagementStore';
import { requireBrandAgentAccess } from '../../../../lib/agent/authHelper';
import { BriefModel } from '../../../../lib/models/Brief';
import { CreatorModel } from '../../../../lib/models/Creator';
import { INITIAL_BRIEFS, MOCK_CREATORS } from '../../../../data/mockData';
import { Brief, Creator } from '../../../../types';

export async function GET(req: NextRequest) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const briefId = searchParams.get('briefId') || undefined;

    if (briefId) {
      let targetBrief: any = await BriefModel.findOne({ id: briefId }).lean().catch(() => null);
      if (!targetBrief) targetBrief = INITIAL_BRIEFS.find((b) => b.id === briefId) || null;
      if (targetBrief && targetBrief.brandId && targetBrief.brandId !== auth.user.id) {
        return NextResponse.json(
          { success: false, error: { code: 'FORBIDDEN', message: 'You do not have permission to view shortlist proposals for this brief.' } },
          { status: 403 }
        );
      }
    }

    const proposals = await getShortlistProposals(briefId);
    // Filter proposals to those matching the authenticated brand's briefs
    const allBrandBriefIds = new Set<string>(
      (await BriefModel.find({ brandId: auth.user.id }, { id: 1 }).lean().catch(() => [])).map((b: any) => b.id)
    );
    const owned = proposals.filter((p) => !p.briefId || allBrandBriefIds.has(p.briefId));
    return NextResponse.json({ success: true, count: owned.length, proposals: owned });
  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message }
    }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireBrandAgentAccess(req);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    let { briefId, brief, maxCandidates } = body;

    if (!brief && briefId) {
      try {
        brief = await BriefModel.findOne({ id: briefId }).lean();
      } catch (e) {}
      if (!brief) brief = INITIAL_BRIEFS.find(b => b.id === briefId) || null;
    }

    if (!brief) {
      return NextResponse.json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Valid briefId or brief payload is required.' }
      }, { status: 400 });
    }

    if (brief.brandId && brief.brandId !== auth.user.id) {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Cannot generate shortlist proposals for another brand\'s brief.' } },
        { status: 403 }
      );
    }

    // Retrieve real platform creators from database
    let creators: Creator[] = [];
    try {
      const dbCreators = await CreatorModel.find({}).lean();
      if (dbCreators && dbCreators.length > 0) {
        creators = dbCreators as any[];
      }
    } catch (e) {}

    if (creators.length === 0) {
      creators = MOCK_CREATORS;
    }

    const proposal = generateAutoShortlistProposal({
      brief: brief as Brief,
      creators,
      maxCandidates: maxCandidates || 3,
    });

    const saved = await saveShortlistProposal(proposal);

    await recordAudit(
      'AUTO_SHORTLIST_PROPOSAL_GENERATED',
      auth.user.id,
      auth.user.companyName || auth.user.name,
      'brand',
      {
        briefId: brief.id,
        briefTitle: brief.title,
        candidatesCount: proposal.shortlist.length,
        excludedCount: proposal.excludedCandidates.length,
      },
      undefined,
      brief.id
    );

    return NextResponse.json({
      success: true,
      proposal: saved,
      message: `Auto-Shortlist Agent successfully evaluated ${creators.length} creators and generated ${proposal.shortlist.length} candidate recommendations.`,
    }, { status: 201 });

  } catch (err: any) {
    return NextResponse.json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: err.message }
    }, { status: 500 });
  }
}

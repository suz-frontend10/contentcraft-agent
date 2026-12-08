import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../../lib/mongodb';
import { BriefModel } from '../../../../../lib/models/Brief';
import { INITIAL_BRIEFS } from '../../../../../data/mockData';
import { handleCreatorBriefReplyEvent } from '../../../../../lib/agent/orchestrator';
import { SYNTHETIC_DEMO_CREATORS } from '../../../../../lib/agent/demoFixtures';
import { getAuthenticatedUser } from '../../../../../lib/serverAuth';

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authUser = await getAuthenticatedUser(req);
    if (!authUser) {
      return NextResponse.json(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required to apply to campaign briefs.' } },
        { status: 401 }
      );
    }
    if (authUser.role !== 'creator') {
      return NextResponse.json(
        { success: false, error: { code: 'FORBIDDEN', message: 'Only creator accounts can apply or reply to campaign briefs.' } },
        { status: 403 }
      );
    }

    const { id } = params;
    const body = await req.json();
    const { creatorId: bodyCreatorId, note, decisionStatus, quotedRateInr, useDemoRoster } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: { code: 'VALIDATION_ERROR', message: 'Brief ID is required.' } },
        { status: 400 }
      );
    }

    // Prevent creator impersonation: reject mismatched client-supplied creatorId and always derive identity from session
    if (bodyCreatorId && String(bodyCreatorId) !== authUser.id) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Creator impersonation blocked: authenticated creator does not match creatorId.',
          },
        },
        { status: 403 }
      );
    }

    const applicant = {
      creatorId: authUser.id,
      creatorName: authUser.name,
      creatorHandle: authUser.handle,
      note: note ? String(note).trim() : '',
      decisionStatus:
        decisionStatus &&
        ['INTERESTED', 'ACCEPTED', 'REJECTED', 'NEGOTIATION_REQUESTED', 'MORE_INFO_REQUIRED'].includes(
          decisionStatus
        )
          ? decisionStatus
          : undefined,
      quotedRateInr: typeof quotedRateInr === 'number' && quotedRateInr > 0 ? quotedRateInr : undefined,
      appliedAt: new Date().toISOString(),
    };

    const conn = await connectToDatabase();
    if (conn) {
      let existing: any = await BriefModel.findOne({ id });

      if (!existing) {
        const seedBrief = INITIAL_BRIEFS.find((b) => b.id === id);
        if (seedBrief) {
          existing = await BriefModel.create({
            ...seedBrief,
            createdAt: new Date(),
            updatedAt: new Date(),
            applicants: [],
          });
        }
      }

      if (existing) {
        // Private brief access guard: only the assigned creator may respond
        if (existing.visibility === 'private') {
          const matchesId = existing.assignedCreatorId === authUser.id;
          const matchesName =
            !existing.assignedCreatorId &&
            existing.assignedCreatorName &&
            String(existing.assignedCreatorName).trim().toLowerCase() === authUser.name.trim().toLowerCase();
          if (!matchesId && !matchesName) {
            return NextResponse.json(
              {
                success: false,
                error: { code: 'FORBIDDEN', message: 'You are not assigned to this private campaign invitation.' },
              },
              { status: 403 }
            );
          }
        }

        const currentApplicants = Array.isArray(existing.applicants)
          ? existing.applicants
          : [];
        const previousApp = currentApplicants.find((a: any) => a.creatorId === applicant.creatorId);
        const alreadyApplied = Boolean(previousApp);
        const isUnchangedDuplicate =
          previousApp &&
          previousApp.note === applicant.note &&
          previousApp.decisionStatus === applicant.decisionStatus &&
          previousApp.quotedRateInr === applicant.quotedRateInr;

        if (isUnchangedDuplicate) {
          return NextResponse.json({
            success: true,
            alreadyApplied: true,
            duplicatePrevented: true,
            applicant: previousApp,
            brief: existing.toObject(),
            replannedRunsCount: 0,
          });
        }

        if (!alreadyApplied) {
          existing.applicants = [...currentApplicants, applicant];
          existing.applicantsCount = Math.max(
            (existing.applicantsCount || 0) + 1,
            existing.applicants.length
          );
        } else {
          existing.applicants = currentApplicants.map((a: any) =>
            a.creatorId === applicant.creatorId ? { ...a, ...applicant } : a
          );
        }
        await existing.save();

        const updatedRuns = await handleCreatorBriefReplyEvent({
          briefId: id,
          creatorId: applicant.creatorId,
          creatorName: applicant.creatorName,
          note: applicant.note,
          decisionStatus: applicant.decisionStatus,
          quotedRateInr: applicant.quotedRateInr,
          fixtureCreators: useDemoRoster ? SYNTHETIC_DEMO_CREATORS : undefined,
        });

        return NextResponse.json({
          success: true,
          alreadyApplied,
          applicant,
          brief: existing.toObject(),
          replannedRunsCount: updatedRuns.length,
        });
      }
    }

    const fallbackBrief = INITIAL_BRIEFS.find((b) => b.id === id);
    if (!fallbackBrief) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'NOT_FOUND', message: `Brief "${id}" not found.` },
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      alreadyApplied: false,
      applicant,
      brief: {
        ...fallbackBrief,
        applicantsCount: (fallbackBrief.applicantsCount || 0) + 1,
        applicants: [applicant],
      },
    });
  } catch (err: any) {
    console.error('Error applying to brief:', err);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_ERROR', message: err.message || 'Failed to submit application.' },
      },
      { status: 500 }
    );
  }
}

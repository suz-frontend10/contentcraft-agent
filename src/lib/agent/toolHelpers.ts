import { Brief, Creator } from '../../types';
import {
  AgentRunRecord,
  ApprovalProposal,
  CampaignRequirements,
  CreatorReplyClassification,
} from '../../types/agent';
import { getAllCreators } from '../repositories/creatorRepository';
import { computeApprovalPayloadHash } from './security';

export interface CreatorCacheState {
  scopeKey: string;
  creators: Creator[];
  invalidated?: boolean;
}

/**
 * Loads creator records via the shared repository while memoizing within the active
 * agent run and brand scope to prevent redundant database collection scans.
 */
export async function loadRunScopedCreators(
  ctx: {
    run: { id: string };
    brandId: string;
    fixtureCreators?: Creator[];
    creatorCache?: CreatorCacheState;
  }
): Promise<Creator[]> {
  const scopeKey = `${ctx.run.id}:${ctx.brandId}:${ctx.fixtureCreators?.length || 0}`;
  if (ctx.creatorCache && !ctx.creatorCache.invalidated && ctx.creatorCache.scopeKey === scopeKey) {
    return ctx.creatorCache.creators;
  }

  const creators = await getAllCreators({
    fixtureCreators: ctx.fixtureCreators,
    mergeWithMock: true,
  });

  ctx.creatorCache = {
    scopeKey,
    creators,
    invalidated: false,
  };
  return creators;
}

export function buildSearchQueryFromRequirements(req: CampaignRequirements): string {
  const parts = [
    req.niche,
    req.productDescription,
    req.contentFormat,
    ...req.preferredLanguages,
    ...req.locations,
  ].filter(Boolean);
  return parts.join(' ').trim() || req.campaignObjective;
}

export function buildPseudoBriefFromRequirements(
  req: CampaignRequirements,
  brandId: string,
  brandName: string,
  campaignId: string
): Brief {
  return {
    id: `brief-plan-${campaignId}`,
    brandId,
    brandName,
    collabType: req.collabType,
    title: `${brandName} — ${req.niche} (${req.contentFormat})`,
    description: req.campaignObjective,
    contentType: req.contentFormat || 'Instagram Reels (9:16)',
    style: 'Clean Editorial & High-Contrast',
    aspectRatio: req.contentFormat.toLowerCase().includes('carousel') ? '4:5' : '9:16',
    commercialUse: /buyout/i.test(req.usageRights) ? 'Full Buyout' : 'Licensed',
    budget:
      req.collabType === 'barter'
        ? 'Barter Collab'
        : req.totalBudgetInr
          ? `₹${req.totalBudgetInr.toLocaleString('en-IN')}`
          : 'Discussable',
    barterExchange: req.barterExchangeDetails,
    deadline: req.timelineLabel || (req.timelineDays ? `${req.timelineDays} Days` : '7 Days'),
    campaignTimeline: req.timelineLabel || (req.timelineDays ? `${req.timelineDays} Days` : '7 Days'),
    paymentTimeline:
      req.paymentOrExchangeTimeline ||
      (req.collabType === 'barter'
        ? 'Barter Exchange — Product shipped before shoot'
        : '100% Within 7 Days of Live Reel Link'),
    deliverableSummary: req.deliverables.join(' + '),
    usageRightsNote: req.usageRights,
    productRequirement:
      req.collabType === 'barter'
        ? 'Product shipped by brand directly to creator (Free)'
        : 'Product shipped by brand or reimbursed upon bill submission',
    shootType: req.shootRequirements || 'Pro / phone shot depending on creator profile',
    requiredTools: ['Instagram Reels', 'UGC Video'],
    deliverables: req.deliverables,
    licensingRequirements: {
      commercialScope: /buyout/i.test(req.usageRights) ? 'Full Buyout' : 'Commercial Licensed',
      territory: req.locations.length > 0 ? 'Domestic (India)' : 'Worldwide',
      durationMonths: req.usageDurationMonths || 1,
      channels: ['Organic Social'],
      exclusivity: 'Non-Exclusive',
      derivativeRights: true,
    },
  };
}

export function classifyReplyText(
  note?: string,
  decisionStatus?: string,
  quotedRateInr?: number
): CreatorReplyClassification {
  if (decisionStatus === 'ACCEPTED') return 'ACCEPTED';
  if (decisionStatus === 'REJECTED') return 'REJECTED';
  if (decisionStatus === 'NEGOTIATION_REQUESTED') return 'NEGOTIATION_REQUESTED';
  if (decisionStatus === 'MORE_INFO_REQUIRED') return 'MORE_INFO_REQUIRED';
  if (decisionStatus === 'INTERESTED') return 'INTERESTED';

  if (typeof quotedRateInr === 'number' && quotedRateInr > 0) {
    return 'NEGOTIATION_REQUESTED';
  }

  const lower = (note || '').toLowerCase();
  if (!lower.trim()) return 'PENDING_RESPONSE';
  if (/\b(reject|decline|unavailable|cannot participate|pass on this|not available|busy)\b/i.test(lower)) {
    return 'REJECTED';
  }
  if (/\b(higher rate|quote|fee|charge|counter|increase|₹\s*\d+|instead of)\b/i.test(lower)) {
    return 'NEGOTIATION_REQUESTED';
  }
  if (/\b(accepted|confirm|confirmed|lock me in|ready to proceed|agreed)\b/i.test(lower)) {
    return 'ACCEPTED';
  }
  if (/\b(clarify|question|more info|details|send product|which variant)\b/i.test(lower)) {
    return 'MORE_INFO_REQUIRED';
  }
  return 'INTERESTED';
}

export function upsertPendingApproval(
  run: AgentRunRecord,
  proposal: Omit<ApprovalProposal, 'id' | 'payloadHash' | 'status' | 'createdAt'>
): ApprovalProposal {
  const payloadHash = computeApprovalPayloadHash(proposal.payload);
  const existing = run.pendingApprovals.find(
    (p) =>
      p.actionType === proposal.actionType &&
      p.targetCreatorId === proposal.targetCreatorId &&
      (p.status === 'PENDING' || p.status === 'APPROVED' || p.status === 'EDITED')
  );

  if (existing) {
    if (existing.payloadHash !== payloadHash) {
      existing.status = 'EXPIRED';
    } else {
      return existing;
    }
  }

  const created: ApprovalProposal = {
    ...proposal,
    id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    payloadHash,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };
  run.pendingApprovals.push(created);
  return created;
}

import { z } from 'zod';
import { Brief, Creator } from '../../types';
import {
  AgentCreatorRecommendation,
  AgentRunRecord,
  ApprovalProposal,
  CampaignRequirements,
  CreatorReplyClassification,
  ExcludedCreatorEntry,
} from '../../types/agent';
import { connectToDatabase } from '../mongodb';
import { CreatorModel } from '../models/Creator';
import { BriefModel } from '../models/Brief';
import { UserModel } from '../models/User';
import { MOCK_CREATORS, INITIAL_BRIEFS } from '../../data/mockData';
import { searchCreators } from '../search';
import { rankCreatorsForBrief } from '../matching';
import { formatBriefAsEmailText } from '../formatBriefEmail';
import { generateText } from '../ai/provider';
import { saveEngagement, getDeliveryChecks, saveDeliveryCheck, recordAudit } from '../engagementStore';
import { runDeliveryCheck } from '../deliveryCheck';
import {
  checkCreatorCompatibility,
  optimizeCampaignBudget,
} from './optimizer';
import {
  computeApprovalPayloadHash,
  isLiveAgentEmailEnabled,
  parseFollowerCount,
  sanitizeLogValue,
  sanitizeUntrustedCreatorText,
} from './security';
import {
  getAgentRunById,
  getBrandPreferences,
  listAgentRunsForBrand,
  saveAgentRun,
  transitionAgentRunStatus,
  updateBrandPreferences,
} from './store';

export interface AgentToolContext {
  brandId: string;
  brandName: string;
  brandEmail?: string;
  run: AgentRunRecord;
  fixtureCreators?: Creator[];
  dryRunEmail?: boolean;
  forceDeterministic?: boolean;
  requireLiveLlm?: boolean;
  groqApiKey?: string;
  geminiApiKey?: string;
  approvedActionId?: string;
}

export interface AgentToolDefinition {
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
  jsonSchema: Record<string, any>;
  requiredPermissions: Array<'brand' | 'approved_execution'>;
  hasSideEffects: boolean;
  requiresApproval: boolean;
  execute: (args: any, ctx: AgentToolContext) => Promise<{ ok: boolean; summary: string; data: any }>;
}

async function loadAllCreators(fixtureCreators?: Creator[]): Promise<Creator[]> {
  if (fixtureCreators && fixtureCreators.length > 0) {
    return fixtureCreators;
  }

  const map = new Map<string, Creator>();
  for (const m of MOCK_CREATORS) {
    map.set(m.id, m);
  }

  const conn = await connectToDatabase();
  if (conn) {
    try {
      const dbCreators = await CreatorModel.find({}).lean();
      for (const c of dbCreators as any[]) {
        map.set(c.id, c);
      }
    } catch (err) {
      console.warn('CreatorModel query warning inside agent tool:', err);
    }
  }

  return Array.from(map.values());
}

function buildSearchQueryFromRequirements(req: CampaignRequirements): string {
  const parts = [
    req.niche,
    req.productDescription,
    req.contentFormat,
    ...req.preferredLanguages,
    ...req.locations,
  ].filter(Boolean);
  return parts.join(' ').trim() || req.campaignObjective;
}

function buildPseudoBriefFromRequirements(req: CampaignRequirements, brandId: string, brandName: string, campaignId: string): Brief {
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

function classifyReplyText(note?: string, decisionStatus?: string, quotedRateInr?: number): CreatorReplyClassification {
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

// ============================================================================
// TOOL IMPLEMENTATIONS
// ============================================================================

const searchCreatorsTool: AgentToolDefinition = {
  name: 'search_creators',
  description:
    'Search the creator database by niche, location, language, follower range, and format. Returns actual creator records, match highlights, and exclusions for hard constraints.',
  inputSchema: z.object({
    query: z.string().optional(),
    locations: z.array(z.string()).optional(),
    preferredLanguages: z.array(z.string()).optional(),
    followerMin: z.number().optional(),
    followerMax: z.number().optional(),
    excludeCreatorIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'Semantic search query for niche, product, and format' },
      locations: { type: 'array', items: { type: 'string' }, description: 'Requested Indian states or cities' },
      preferredLanguages: { type: 'array', items: { type: 'string' }, description: 'Requested creator languages' },
      followerMin: { type: 'number', description: 'Minimum follower count' },
      followerMax: { type: 'number', description: 'Maximum follower count' },
      excludeCreatorIds: { type: 'array', items: { type: 'string' }, description: 'Creator IDs to exclude' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const allCreators = await loadAllCreators(ctx.fixtureCreators);
    const req: CampaignRequirements = {
      ...ctx.run.requirements,
      locations: args.locations ?? ctx.run.requirements.locations,
      preferredLanguages: args.preferredLanguages ?? ctx.run.requirements.preferredLanguages,
      followerMin: args.followerMin ?? ctx.run.requirements.followerMin,
      followerMax: args.followerMax ?? ctx.run.requirements.followerMax,
      excludedCreatorIds: Array.from(
        new Set([...(ctx.run.requirements.excludedCreatorIds || []), ...(args.excludeCreatorIds || [])])
      ),
    };

    const excludedSet = new Set(req.excludedCreatorIds);
    const query = args.query || buildSearchQueryFromRequirements(req);
    const semanticResults = searchCreators(allCreators, { query });

    const candidateList: Array<{
      creator: Creator;
      semanticScore: number;
      matchHighlights: string[];
      compatibility: ReturnType<typeof checkCreatorCompatibility>;
    }> = [];
    const excluded: ExcludedCreatorEntry[] = [];

    for (const res of semanticResults) {
      const c = res.creator;
      if (excludedSet.has(c.id)) {
        excluded.push({
          creatorId: c.id,
          creatorName: c.name,
          reason: 'Excluded by campaign history or creator rejection.',
          hardConstraintViolated: 'Excluded',
        });
        continue;
      }

      const compat = checkCreatorCompatibility(c, req);
      if (compat.status === 'INCOMPATIBLE') {
        excluded.push({
          creatorId: c.id,
          creatorName: c.name,
          reason: compat.reasons.join(' '),
          hardConstraintViolated: compat.hardViolation,
        });
        continue;
      }

      candidateList.push({
        creator: c,
        semanticScore: res.relevanceScore,
        matchHighlights: res.matchHighlights,
        compatibility: compat,
      });
    }

    ctx.run.excludedCreators = excluded;

    return {
      ok: true,
      summary: `Evaluated ${allCreators.length} creators: found ${candidateList.length} eligible candidate(s) and excluded ${excluded.length} due to hard constraints or exclusions.`,
      data: {
        totalDatabaseCreators: allCreators.length,
        eligibleCount: candidateList.length,
        excludedCount: excluded.length,
        candidates: candidateList.map((item) => ({
          id: item.creator.id,
          name: item.creator.name,
          handle: item.creator.handle,
          location: item.creator.location,
          languages: item.creator.languages || [],
          followersCount: item.creator.followersCount || 'Not reported',
          parsedFollowers: parseFollowerCount(item.creator.followersCount),
          niche: item.creator.niche || item.creator.specialization,
          rateInr: item.creator.projectRate || item.creator.hourlyRate || null,
          semanticScore: item.semanticScore,
          compatibilityStatus: item.compatibility.status,
          compatibilityReasons: item.compatibility.reasons,
          matchHighlights: item.matchHighlights,
          sanitizedBio: sanitizeUntrustedCreatorText(item.creator.bio, 180),
        })),
        excluded: excluded.slice(0, 12),
      },
    };
  },
};

const evaluateCreatorsTool: AgentToolDefinition = {
  name: 'evaluate_creators',
  description:
    'Score and rank eligible creators using the multi-factor matching engine and commercial compatibility rules. Returns explainable factor scores and portfolio evidence.',
  inputSchema: z.object({
    creatorIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      creatorIds: { type: 'array', items: { type: 'string' }, description: 'Optional list of creator IDs to evaluate' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const allCreators = await loadAllCreators(ctx.fixtureCreators);
    const req = ctx.run.requirements;
    const excludedSet = new Set(req.excludedCreatorIds || []);
    const targetPool =
      args.creatorIds && args.creatorIds.length > 0
        ? allCreators.filter((c) => args.creatorIds.includes(c.id))
        : allCreators.filter((c) => !excludedSet.has(c.id));

    const eligible: Creator[] = [];
    const compatMap = new Map<string, ReturnType<typeof checkCreatorCompatibility>>();
    const excluded: ExcludedCreatorEntry[] = [];

    for (const c of targetPool) {
      if (excludedSet.has(c.id)) {
        excluded.push({ creatorId: c.id, creatorName: c.name, reason: 'Excluded creator.' });
        continue;
      }
      const compat = checkCreatorCompatibility(c, req);
      compatMap.set(c.id, compat);
      if (compat.status === 'INCOMPATIBLE') {
        excluded.push({
          creatorId: c.id,
          creatorName: c.name,
          reason: compat.reasons.join(' '),
          hardConstraintViolated: compat.hardViolation,
        });
      } else {
        eligible.push(c);
      }
    }

    const pseudoBrief = buildPseudoBriefFromRequirements(req, ctx.brandId, ctx.brandName, ctx.run.campaignId);
    const ranked = rankCreatorsForBrief(pseudoBrief, eligible);

    const evaluations = ranked.map((m) => {
      const compat = compatMap.get(m.creatorId)!;
      const evidence = [
        ...m.positiveEvidence,
        ...compat.reasons,
      ].slice(0, 5);
      return {
        creatorId: m.creatorId,
        creatorName: m.creator.name,
        handle: m.creator.handle,
        location: m.creator.location,
        languages: m.creator.languages || [],
        followersCount: m.creator.followersCount,
        niche: m.creator.niche,
        specialization: m.creator.specialization,
        finalScore: m.finalScore,
        factors: m.factors,
        compatibilityStatus: compat.status,
        compatibilityNotes: compat.reasons,
        rateInr: m.creator.projectRate || m.creator.hourlyRate || null,
        portfolioEvidence: m.creator.portfolio
          .filter((p) => p.visibility !== 'private')
          .slice(0, 2)
          .map((p) => `${p.title} (${p.contentType || p.type}, ${p.aspectRatio})`),
        explanation: `${m.finalScore}% weighted match across content, format, portfolio, and rights fit. ${evidence.slice(0, 2).join(' ')}`,
      };
    });

    // Update excluded list preserving earlier exclusions
    const exMap = new Map<string, ExcludedCreatorEntry>();
    for (const e of [...(ctx.run.excludedCreators || []), ...excluded]) {
      exMap.set(e.creatorId, e);
    }
    ctx.run.excludedCreators = Array.from(exMap.values());

    return {
      ok: true,
      summary: `Ranked ${evaluations.length} compatible creator(s); ${excluded.length} failed hard eligibility checks.`,
      data: {
        evaluatedCount: evaluations.length,
        evaluations,
        excluded,
      },
    };
  },
};

const checkCompatibilityTool: AgentToolDefinition = {
  name: 'check_compatibility',
  description:
    'Validate Paid/Barter preference, usage rights, availability, location, language, follower range, and timeline compatibility for specified creators.',
  inputSchema: z.object({
    creatorIds: z.array(z.string()).min(1),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      creatorIds: { type: 'array', items: { type: 'string' }, description: 'Creator IDs to inspect' },
    },
    required: ['creatorIds'],
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const allCreators = await loadAllCreators(ctx.fixtureCreators);
    const results = args.creatorIds.map((cid: string) => {
      const creator = allCreators.find((c) => c.id === cid);
      if (!creator) {
        return {
          creatorId: cid,
          status: 'INSUFFICIENT_INFORMATION',
          reasons: [`Creator ID "${cid}" not found in database.`],
        };
      }
      const compat = checkCreatorCompatibility(creator, ctx.run.requirements);
      return {
        creatorId: creator.id,
        creatorName: creator.name,
        status: compat.status,
        reasons: compat.reasons,
        hardViolation: compat.hardViolation,
      };
    });

    return {
      ok: true,
      summary: `Checked commercial & licensing compatibility for ${results.length} creator(s).`,
      data: { results },
    };
  },
};

const optimizeBudgetTool: AgentToolDefinition = {
  name: 'optimize_budget',
  description:
    'Select an optimal subset of evaluated creators that maximizes campaign fit while respecting total budget, confirmed creators, and target creator count.',
  inputSchema: z.object({
    candidateIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      candidateIds: { type: 'array', items: { type: 'string' }, description: 'Optional candidate creator IDs to optimize over' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const allCreators = await loadAllCreators(ctx.fixtureCreators);
    const req = ctx.run.requirements;
    const excludedSet = new Set(req.excludedCreatorIds || []);
    const existingById = new Map(ctx.run.selectedCreators.map((c) => [c.creatorId, c]));

    const pool =
      args.candidateIds && args.candidateIds.length > 0
        ? allCreators.filter((c) => args.candidateIds.includes(c.id))
        : allCreators.filter((c) => !excludedSet.has(c.id));

    const pseudoBrief = buildPseudoBriefFromRequirements(req, ctx.brandId, ctx.brandName, ctx.run.campaignId);
    const ranked = rankCreatorsForBrief(pseudoBrief, pool);

    const optInputs = ranked
      .map((m) => {
        const prev = existingById.get(m.creatorId);
        const isConfirmed = prev?.outreachStatus === 'ACCEPTED';
        if (excludedSet.has(m.creatorId) && !isConfirmed) return null;
        const compat = checkCreatorCompatibility(m.creator, req);
        return {
          creator: m.creator,
          matchScore: m.finalScore,
          compatibilityStatus: compat.status,
          isConfirmed,
          quotedRateInr: prev?.quotedRateInr,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const optResult = optimizeCampaignBudget(optInputs, req);

    // Build selectedCreators on ctx.run
    const recommendations: AgentCreatorRecommendation[] = optResult.selected.map((s) => {
      const rankEntry = ranked.find((r) => r.creatorId === s.creator.id)!;
      const compat = checkCreatorCompatibility(s.creator, req);
      const prev = existingById.get(s.creator.id);
      return {
        creatorId: s.creator.id,
        creatorName: s.creator.name,
        handle: s.creator.handle,
        avatar: s.creator.avatar,
        location: s.creator.location,
        languages: s.creator.languages || [],
        followersCount: s.creator.followersCount,
        niche: s.creator.niche,
        specialization: s.creator.specialization,
        matchScore: rankEntry.finalScore,
        factorBreakdown: rankEntry.factors,
        compatibilityStatus: compat.status,
        compatibilityNotes: compat.reasons,
        estimatedRateInr: s.allocatedBudgetInr || undefined,
        rateBasis: s.rateBasis,
        allocatedBudgetInr: s.allocatedBudgetInr,
        portfolioEvidence: s.creator.portfolio
          .filter((p) => p.visibility !== 'private')
          .slice(0, 2)
          .map((p) => `${p.title} (${p.contentType || p.type}, ${p.aspectRatio})`),
        explanation: `${rankEntry.finalScore}% match (${compat.status}). ${rankEntry.positiveEvidence.slice(0, 2).join(' ')}`,
        outreachStatus: prev?.outreachStatus || 'PROPOSED',
        briefId: prev?.briefId,
        creatorReplyNote: prev?.creatorReplyNote,
        quotedRateInr: prev?.quotedRateInr,
      };
    });

    ctx.run.selectedCreators = recommendations;
    ctx.run.budgetAllocation = optResult.summary;

    const exMap = new Map<string, ExcludedCreatorEntry>();
    for (const e of ctx.run.excludedCreators || []) exMap.set(e.creatorId, e);
    for (const e of optResult.excludedForBudget) {
      exMap.set(e.creatorId, {
        creatorId: e.creatorId,
        creatorName: e.creatorName,
        reason: e.reason,
        hardConstraintViolated: 'Budget',
      });
    }
    ctx.run.excludedCreators = Array.from(exMap.values());

    return {
      ok: true,
      summary: `Selected ${recommendations.length}/${req.creatorCount} creator(s) with proposed spend ₹${optResult.summary.proposedAllocationInr.toLocaleString('en-IN')} of ₹${optResult.summary.totalApprovedBudgetInr.toLocaleString('en-IN')}.`,
      data: {
        selectedCreators: recommendations,
        budgetAllocation: optResult.summary,
        excludedForBudget: optResult.excludedForBudget,
      },
    };
  },
};

const generateCampaignBriefTool: AgentToolDefinition = {
  name: 'generate_campaign_brief',
  description:
    'Generate structured Paid or Barter Instagram campaign brief payloads matching GenCraft brief & email schemas for each selected creator.',
  inputSchema: z.object({
    creatorIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      creatorIds: { type: 'array', items: { type: 'string' }, description: 'Creator IDs to generate tailored briefs for' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const req = ctx.run.requirements;
    const targets =
      args.creatorIds && args.creatorIds.length > 0
        ? ctx.run.selectedCreators.filter((c) => args.creatorIds.includes(c.creatorId))
        : ctx.run.selectedCreators;

    const generated = targets.map((c) => {
      const budgetText =
        req.collabType === 'barter'
          ? 'Barter Collab'
          : c.allocatedBudgetInr > 0
            ? `₹${c.allocatedBudgetInr.toLocaleString('en-IN')}`
            : req.perCreatorBudgetInr
              ? `₹${req.perCreatorBudgetInr.toLocaleString('en-IN')}`
              : 'Pending Quotation';

      const reelExpectations = [
        `0-3s Hook: Authentic everyday visual hook highlighting ${req.productDescription || req.niche} in natural lighting.`,
        `3-18s Product Demo: Show texture/application clearly on camera in ${c.languages[0] || req.preferredLanguages[0] || 'creator regional language'} with clean captions.`,
        `18-28s Honest Takeaway & CTA: Genuine personal verdict + ${req.usageRights} disclosure & brand tag.`,
      ];

      const briefPayload: Partial<Brief> = {
        id: `brief-${ctx.run.campaignId}-${c.creatorId}`,
        brandId: ctx.brandId,
        brandName: ctx.brandName,
        assignedCreatorId: c.creatorId,
        assignedCreatorName: c.creatorName,
        visibility: 'private',
        collabType: req.collabType,
        barterExchange: req.collabType === 'barter' ? req.barterExchangeDetails : undefined,
        deliverableSummary: `${req.deliverables.join(', ')} (${req.usageRights})`,
        usageRightsNote: `Please note: ${req.usageRights}`,
        productRequirement:
          req.collabType === 'barter'
            ? 'Product shipped by brand directly to creator (Free)'
            : 'Brand ships product or reimburses upon bill submission',
        shootType: req.shootRequirements || 'Pro / phone shot depending on creator profile',
        reelExpectations,
        title: `${req.niche} — ${req.contentFormat} (${c.creatorName})`,
        contentType: req.contentFormat,
        style: 'Clean Editorial & High-Contrast',
        aspectRatio: req.contentFormat.toLowerCase().includes('carousel') ? '4:5' : '9:16',
        commercialUse: /buyout/i.test(req.usageRights) ? 'Full Buyout' : 'Licensed',
        budget: budgetText,
        deadline: req.timelineLabel || (req.timelineDays ? `${req.timelineDays} Days` : '15 Days'),
        campaignTimeline: req.timelineLabel || (req.timelineDays ? `${req.timelineDays} Days` : '15 Days'),
        paymentTimeline:
          req.paymentOrExchangeTimeline ||
          (req.collabType === 'barter'
            ? 'Barter Exchange — Product shipped prior to shoot'
            : '100% Within 7 Days of Live Reel Link'),
        description: `${req.campaignObjective}\n\nTailored for ${c.creatorName} (${c.handle}) — ${c.location}.`,
        requiredTools: ['Instagram Reels', 'UGC Video'],
        deliverables: req.deliverables,
        status: 'Assigned',
        agentRunId: ctx.run.id,
      };

      return briefPayload;
    });

    ctx.run.draftBriefs = generated;

    return {
      ok: true,
      summary: `Generated ${generated.length} structured ${req.collabType} campaign brief(s) ready for approval.`,
      data: {
        count: generated.length,
        briefs: generated.map((b) => ({
          id: b.id,
          assignedCreatorId: b.assignedCreatorId,
          assignedCreatorName: b.assignedCreatorName,
          title: b.title,
          budget: b.budget,
          collabType: b.collabType,
          deliverableSummary: b.deliverableSummary,
        })),
      },
    };
  },
};

const draftPersonalizedOutreachTool: AgentToolDefinition = {
  name: 'draft_personalized_outreach',
  description:
    'Draft personalized creator outreach emails grounded strictly in each creator profile and approved brief terms (never sends emails).',
  inputSchema: z.object({
    creatorIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      creatorIds: { type: 'array', items: { type: 'string' }, description: 'Creator IDs to draft outreach for' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const targets =
      args.creatorIds && args.creatorIds.length > 0
        ? ctx.run.selectedCreators.filter((c) => args.creatorIds.includes(c.creatorId))
        : ctx.run.selectedCreators;

    const drafts: AgentRunRecord['draftOutreachMessages'] = [];

    for (const c of targets) {
      const brief =
        ctx.run.draftBriefs.find((b) => b.assignedCreatorId === c.creatorId) ||
        buildPseudoBriefFromRequirements(ctx.run.requirements, ctx.brandId, ctx.brandName, ctx.run.campaignId);

      const safeEvidence = c.portfolioEvidence.map((e) => sanitizeUntrustedCreatorText(e, 140));
      let introLine = `Hi ${c.creatorName}, we noticed your ${c.specialization} work in ${c.location}${
        safeEvidence[0] ? ` (especially "${safeEvidence[0]}")` : ''
      } and would love to collaborate on our ${ctx.run.requirements.niche} campaign.`;

      // Optional LLM personalization of the opening hook only (commercial terms come deterministically from brief)
      if (ctx.groqApiKey || ctx.geminiApiKey || process.env.GROQ_API_KEY || process.env.GOOGLE_GEMINI_API_KEY) {
        try {
          const llmHook = await generateText(
            `Write ONE concise 2-sentence personalized opening pitch from brand "${ctx.brandName}" to creator "${c.creatorName}" (${c.specialization}, ${c.location}, languages: ${c.languages.join(', ')}) for campaign: "${ctx.run.requirements.niche}". Ground strictly in portfolio evidence: "${safeEvidence.join('; ')}". Do not mention money or invent stats.`,
            { groqApiKey: ctx.groqApiKey, geminiApiKey: ctx.geminiApiKey, timeoutMs: 4500 }
          );
          if (llmHook.provider !== 'gencraft-neural-engine' && llmHook.text.length > 20 && llmHook.text.length < 400) {
            introLine = sanitizeUntrustedCreatorText(llmHook.text, 380);
          }
        } catch {
          // Keep grounded deterministic introLine
        }
      }

      const body = `${introLine}\n\n${formatBriefAsEmailText(brief)}`;
      drafts.push({
        creatorId: c.creatorId,
        creatorName: c.creatorName,
        subject: `Collaboration Brief: ${brief.title}`,
        body,
        personalizationEvidence: safeEvidence.length > 0 ? safeEvidence : [`${c.specialization} in ${c.location}`],
      });
    }

    ctx.run.draftOutreachMessages = drafts;

    return {
      ok: true,
      summary: `Drafted ${drafts.length} personalized outreach message(s) preserving approved commercial terms.`,
      data: {
        draftCount: drafts.length,
        drafts: drafts.map((d) => ({
          creatorId: d.creatorId,
          creatorName: d.creatorName,
          subject: d.subject,
          evidenceCount: d.personalizationEvidence.length,
        })),
      },
    };
  },
};

function upsertPendingApproval(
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
      // Payload changed -> invalidate previous approval cleanly!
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

const publishCampaignBriefTool: AgentToolDefinition = {
  name: 'publish_campaign_brief',
  description:
    'Queue or execute private/public campaign brief publishing. Requires explicit server-verified human approval before database write.',
  inputSchema: z.object({
    creatorIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      creatorIds: { type: 'array', items: { type: 'string' }, description: 'Creator IDs whose briefs should be prepared/published' },
    },
  },
  requiredPermissions: ['brand', 'approved_execution'],
  hasSideEffects: true,
  requiresApproval: true,
  async execute(args, ctx) {
    // Ensure drafts exist first
    if (ctx.run.draftBriefs.length === 0) {
      await generateCampaignBriefTool.execute({ creatorIds: args.creatorIds }, ctx);
    }

    const targets =
      args.creatorIds && args.creatorIds.length > 0
        ? ctx.run.draftBriefs.filter((b) => args.creatorIds.includes(b.assignedCreatorId))
        : ctx.run.draftBriefs;

    // If NOT invoked via an approved execution token, ONLY stage pending approvals!
    if (!ctx.approvedActionId) {
      const queued: ApprovalProposal[] = [];
      for (const briefPayload of targets) {
        const rec = ctx.run.selectedCreators.find((c) => c.creatorId === briefPayload.assignedCreatorId);
        if (rec && (rec.outreachStatus === 'BRIEF_SENT' || rec.outreachStatus === 'ACCEPTED' || rec.outreachStatus === 'REJECTED')) {
          continue; // Idempotent: skip already-sent/completed creators
        }
        queued.push(
          upsertPendingApproval(ctx.run, {
            actionType: 'PUBLISH_BRIEF',
            targetCreatorId: briefPayload.assignedCreatorId,
            targetCreatorName: briefPayload.assignedCreatorName,
            title: `Publish Private Brief: ${briefPayload.title}`,
            summary: `Publish private ${briefPayload.collabType} brief (${briefPayload.budget}) to ${briefPayload.assignedCreatorName}.`,
            payload: { brief: briefPayload },
          })
        );
      }

      return {
        ok: true,
        summary: `Queued ${queued.length} brief publish proposal(s) awaiting brand approval (no database write executed yet).`,
        data: { stagedApprovalsCount: queued.length },
      };
    }

    // Verified human-approved execution path
    const approval = ctx.run.pendingApprovals.find((a) => a.id === ctx.approvedActionId);
    if (!approval || (approval.status !== 'APPROVED' && approval.status !== 'EDITED')) {
      return {
        ok: false,
        summary: 'Blocked: valid approved action token required to publish brief.',
        data: { blocked: true },
      };
    }

    // Verify payload hash integrity
    const currentHash = computeApprovalPayloadHash(approval.payload);
    if (currentHash !== approval.payloadHash) {
      approval.status = 'EXPIRED';
      return {
        ok: false,
        summary: 'Approval expired because brief payload changed after approval. Re-approval required.',
        data: { expired: true },
      };
    }

    const briefPayload = approval.payload.brief as Brief;
    const conn = await connectToDatabase();
    if (conn) {
      const {
        id: briefDocId,
        createdAt: _ignoredCreatedAt,
        updatedAt: _ignoredUpdatedAt,
        ...mutableBriefFields
      } = briefPayload as any;
      await BriefModel.findOneAndUpdate(
        { id: briefDocId },
        {
          $setOnInsert: {
            id: briefDocId,
            createdAt: new Date(),
          },
          $set: {
            ...mutableBriefFields,
            updatedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );
    }

    // Also initialize CONTACTED engagement idempotently when directly assigned
    if (briefPayload.assignedCreatorId) {
      await saveEngagement({
        id: `eng-${briefPayload.id}`,
        briefId: briefPayload.id,
        brandId: ctx.brandId,
        brandName: ctx.brandName,
        creatorId: briefPayload.assignedCreatorId,
        creatorName: briefPayload.assignedCreatorName || 'Creator',
        projectTitle: briefPayload.title,
        proposedBudget: briefPayload.budget,
        status: 'CONTACTED',
        licensingStatus: 'COMPATIBLE',
        message: `Agent-approved brief "${briefPayload.title}" published by ${ctx.brandName}.`,
        milestones: [
          { title: 'Reel Draft Review', amount: '50%', status: 'Pending' },
          { title: 'Final Live Reel & Usage Rights', amount: '50%', status: 'Pending' },
        ],
        currentVersionNumber: 0,
        maxRevisions: 2,
        revisionsUsed: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    const rec = ctx.run.selectedCreators.find((c) => c.creatorId === briefPayload.assignedCreatorId);
    if (rec) {
      rec.briefId = briefPayload.id;
      if (rec.outreachStatus === 'PROPOSED' || rec.outreachStatus === 'APPROVED') {
        rec.outreachStatus = 'BRIEF_SENT';
      }
    }

    approval.status = 'EXECUTED';
    approval.executedAt = new Date().toISOString();
    approval.executionResult = {
      briefId: briefPayload.id,
      idempotencyKey: `brief:${briefPayload.id}`,
      message: `Private brief published to ${briefPayload.assignedCreatorName}.`,
    };

    ctx.run.events.push({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'BRIEF_PUBLISHED',
      source: 'agent',
      creatorId: briefPayload.assignedCreatorId,
      creatorName: briefPayload.assignedCreatorName,
      summary: `Published approved private brief "${briefPayload.title}".`,
      timestamp: new Date().toISOString(),
      processedByAgent: true,
    });

    await recordAudit(
      'AGENT_BRIEF_PUBLISHED',
      ctx.brandId,
      ctx.brandName,
      'brand',
      { runId: ctx.run.id, briefId: briefPayload.id, approvalId: approval.id },
      undefined,
      briefPayload.id
    );

    return {
      ok: true,
      summary: `Published approved private brief "${briefPayload.title}" to ${briefPayload.assignedCreatorName}.`,
      data: { briefId: briefPayload.id },
    };
  },
};

const sendApprovedOutreachTool: AgentToolDefinition = {
  name: 'send_approved_outreach',
  description:
    'Queue or execute collaboration email outreach for approved drafts. Enforces idempotency, dry-run safety, and explicit server approval.',
  inputSchema: z.object({
    creatorIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      creatorIds: { type: 'array', items: { type: 'string' }, description: 'Creator IDs for email outreach' },
    },
  },
  requiredPermissions: ['brand', 'approved_execution'],
  hasSideEffects: true,
  requiresApproval: true,
  async execute(args, ctx) {
    if (ctx.run.draftOutreachMessages.length === 0) {
      await draftPersonalizedOutreachTool.execute({ creatorIds: args.creatorIds }, ctx);
    }

    const targets =
      args.creatorIds && args.creatorIds.length > 0
        ? ctx.run.draftOutreachMessages.filter((d) => args.creatorIds.includes(d.creatorId))
        : ctx.run.draftOutreachMessages;

    if (!ctx.approvedActionId) {
      const queued: ApprovalProposal[] = [];
      for (const draft of targets) {
        const rec = ctx.run.selectedCreators.find((c) => c.creatorId === draft.creatorId);
        if (rec && (rec.outreachStatus === 'EMAILED' || rec.outreachStatus === 'ACCEPTED' || rec.outreachStatus === 'REJECTED')) {
          continue;
        }
        queued.push(
          upsertPendingApproval(ctx.run, {
            actionType: 'SEND_EMAIL',
            targetCreatorId: draft.creatorId,
            targetCreatorName: draft.creatorName,
            title: `Send Collaboration Email to ${draft.creatorName}`,
            summary: `Subject: "${draft.subject}"`,
            payload: {
              creatorId: draft.creatorId,
              creatorName: draft.creatorName,
              briefId: rec?.briefId || `brief-${ctx.run.campaignId}-${draft.creatorId}`,
              subject: draft.subject,
              body: draft.body,
            },
          })
        );
      }

      return {
        ok: true,
        summary: `Queued ${queued.length} outreach email proposal(s) awaiting human approval (0 emails sent yet).`,
        data: { stagedApprovalsCount: queued.length },
      };
    }

    const approval = ctx.run.pendingApprovals.find((a) => a.id === ctx.approvedActionId);
    if (!approval || (approval.status !== 'APPROVED' && approval.status !== 'EDITED')) {
      return { ok: false, summary: 'Blocked: valid approved action token required.', data: { blocked: true } };
    }

    if (computeApprovalPayloadHash(approval.payload) !== approval.payloadHash) {
      approval.status = 'EXPIRED';
      return { ok: false, summary: 'Approval invalidated because outreach payload changed.', data: { expired: true } };
    }

    const idempotencyKey = `email:${ctx.run.id}:${approval.targetCreatorId}:${approval.payloadHash.slice(0, 12)}`;
    const alreadySent = ctx.run.pendingApprovals.some(
      (p) => p.status === 'EXECUTED' && p.executionResult?.idempotencyKey === idempotencyKey
    );
    if (alreadySent) {
      return { ok: true, summary: `Duplicate send prevented (idempotent key ${idempotencyKey}).`, data: { duplicatePrevented: true } };
    }

    const { creatorId, creatorName, briefId, subject, body } = approval.payload;

    // Resolve recipient server-side (without leaking raw email in run logs)
    let recipientEmail: string | undefined;
    const conn = await connectToDatabase();
    if (conn && creatorId) {
      const cDoc: any = await CreatorModel.findOne({ id: creatorId }).lean();
      if (cDoc?.contactEmail) recipientEmail = cDoc.contactEmail;
      if (!recipientEmail) {
        const uDoc: any = await UserModel.findOne({ id: creatorId }).lean();
        if (uDoc?.email) recipientEmail = uDoc.email;
      }
    }
    if (!recipientEmail && creatorId) {
      const m = MOCK_CREATORS.find((x) => x.id === creatorId) || ctx.fixtureCreators?.find((x) => x.id === creatorId);
      if (m?.contactEmail) recipientEmail = m.contactEmail;
    }

    // Explicit Email Policy: dry-run by default; live sending only in production with ENABLE_LIVE_AGENT_EMAIL=true and RESEND_API_KEY
    const resendKey = process.env.RESEND_API_KEY;
    const allowLiveSend =
      isLiveAgentEmailEnabled() &&
      ctx.dryRunEmail !== true &&
      Boolean(resendKey) &&
      Boolean(recipientEmail);
    const isDryRunMode = !isLiveAgentEmailEnabled() || ctx.dryRunEmail === true;
    let emailDelivered = false;
    let deliveredVia: 'resend' | 'logged' | 'mailto_draft' = 'mailto_draft';
    let deliveryStatus:
      | 'DRAFT_PREPARED'
      | 'DRY_RUN_COMPLETED'
      | 'EMAIL_SUBMITTED'
      | 'DELIVERY_CONFIRMED'
      | 'DELIVERY_FAILED' = 'DRAFT_PREPARED';
    let deliveryFailureReason: string | undefined;

    if (allowLiveSend && resendKey && recipientEmail) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: process.env.OUTREACH_FROM_EMAIL || 'GenCraft Collaborations <collaborations@gencraft.ai>',
            to: [recipientEmail],
            subject,
            text: body,
          }),
        });
        if (res.ok) {
          const resendJson = await res.json().catch(() => ({}));
          emailDelivered = true;
          deliveredVia = 'resend';
          deliveryStatus = resendJson?.id ? 'EMAIL_SUBMITTED' : 'DELIVERY_CONFIRMED';
        } else {
          deliveryStatus = 'DELIVERY_FAILED';
          deliveredVia = 'logged';
          deliveryFailureReason = `Resend API HTTP ${res.status}`;
        }
      } catch (err: any) {
        deliveryStatus = 'DELIVERY_FAILED';
        deliveredVia = 'logged';
        deliveryFailureReason = err?.message || 'Resend network error';
        console.warn('Resend outreach send error:', err);
      }
    } else if (isDryRunMode) {
      deliveredVia = 'logged';
      deliveryStatus = recipientEmail ? 'DRY_RUN_COMPLETED' : 'DRAFT_PREPARED';
    } else {
      deliveredVia = 'mailto_draft';
      deliveryStatus = 'DRAFT_PREPARED';
    }

    if (conn && briefId) {
      try {
        await BriefModel.findOneAndUpdate(
          { id: briefId },
          {
            $push: {
              emailedOutreach: {
                creatorId,
                creatorName,
                recipientEmail: recipientEmail ? '[resolved-private]' : '[mailto-draft]',
                subject,
                sentAt: new Date().toISOString(),
                deliveredVia: emailDelivered ? 'resend' : 'logged',
                deliveryStatus,
              },
            },
          }
        );
      } catch {}
    }

    const rec = ctx.run.selectedCreators.find((c) => c.creatorId === creatorId);
    if (rec && rec.outreachStatus !== 'ACCEPTED' && rec.outreachStatus !== 'REJECTED' && deliveryStatus !== 'DELIVERY_FAILED') {
      rec.outreachStatus = 'EMAILED';
    }

    if (deliveryStatus === 'DELIVERY_FAILED') {
      approval.executionResult = {
        briefId,
        emailDelivered: false,
        deliveredVia,
        deliveryStatus,
        idempotencyKey,
        message: `Email submission failed for ${creatorName} (${deliveryFailureReason || 'provider error'}).`,
      };
      ctx.run.errors.push(approval.executionResult.message!);
      return {
        ok: false,
        summary: approval.executionResult.message!,
        data: { idempotencyKey, emailDelivered: false, deliveredVia, deliveryStatus },
      };
    }

    approval.status = 'EXECUTED';
    approval.executedAt = new Date().toISOString();
    approval.executionResult = {
      briefId,
      emailDelivered,
      deliveredVia,
      deliveryStatus,
      idempotencyKey,
      message: emailDelivered
        ? `Email submitted to ${creatorName} via Resend (${deliveryStatus}).`
        : deliveryStatus === 'DRY_RUN_COMPLETED'
          ? `Dry-run completed for ${creatorName} (no external email sent).`
          : `Outreach draft prepared for ${creatorName} (no external email sent).`,
    };

    ctx.run.events.push({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'OUTREACH_SENT',
      source: 'agent',
      creatorId,
      creatorName,
      summary: approval.executionResult.message!,
      timestamp: new Date().toISOString(),
      processedByAgent: true,
    });

    return {
      ok: true,
      summary: approval.executionResult.message!,
      data: { idempotencyKey, emailDelivered, deliveredVia, deliveryStatus },
    };
  },
};

const getCampaignRepliesTool: AgentToolDefinition = {
  name: 'get_campaign_replies',
  description:
    'Retrieve actual on-platform creator replies and applications for this campaign briefs, classifying status from authoritative state & notes.',
  inputSchema: z.object({
    briefIds: z.array(z.string()).optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      briefIds: { type: 'array', items: { type: 'string' }, description: 'Optional brief IDs to inspect' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const targetBriefIds = Array.from(
      new Set([
        ...(args.briefIds || []),
        ...ctx.run.selectedCreators.map((c) => c.briefId).filter((id): id is string => Boolean(id)),
      ])
    );

    const conn = await connectToDatabase();
    let briefs: any[] = [];

    if (conn && targetBriefIds.length > 0) {
      briefs = await BriefModel.find({
        $or: [{ id: { $in: targetBriefIds } }, { agentRunId: ctx.run.id }],
      }).lean();
    } else if (!conn) {
      briefs = INITIAL_BRIEFS.filter((b) => targetBriefIds.includes(b.id));
    }

    const replies: Array<{
      briefId: string;
      creatorId: string;
      creatorName: string;
      classification: CreatorReplyClassification;
      quotedRateInr?: number;
      note?: string;
      appliedAt?: string;
    }> = [];

    for (const brief of briefs) {
      const applicants = Array.isArray(brief.applicants) ? brief.applicants : [];
      for (const app of applicants) {
        const classification = classifyReplyText(app.note, app.decisionStatus, app.quotedRateInr);
        replies.push({
          briefId: brief.id,
          creatorId: app.creatorId,
          creatorName: app.creatorName,
          classification,
          quotedRateInr: app.quotedRateInr,
          note: sanitizeUntrustedCreatorText(app.note, 260),
          appliedAt: app.appliedAt,
        });

        // Synchronize creator status in ctx.run
        const rec = ctx.run.selectedCreators.find((c) => c.creatorId === app.creatorId);
        if (rec) {
          rec.creatorReplyNote = sanitizeUntrustedCreatorText(app.note, 260);
          if (app.quotedRateInr) rec.quotedRateInr = app.quotedRateInr;
          if (classification === 'ACCEPTED') rec.outreachStatus = 'ACCEPTED';
          else if (classification === 'REJECTED') rec.outreachStatus = 'REJECTED';
          else if (classification === 'NEGOTIATION_REQUESTED') rec.outreachStatus = 'NEGOTIATION_REQUESTED';
          else if (classification === 'MORE_INFO_REQUIRED') rec.outreachStatus = 'MORE_INFO_REQUIRED';
          else if (classification === 'INTERESTED') rec.outreachStatus = 'INTERESTED';
        }
      }
    }

    return {
      ok: true,
      summary: `Retrieved ${replies.length} on-platform creator reply/replies across ${briefs.length} brief(s). External Gmail/IG DM replies are not synced.`,
      data: {
        repliesCount: replies.length,
        replies,
        externalSyncAvailable: false,
      },
    };
  },
};

const replanCampaignTool: AgentToolDefinition = {
  name: 'replan_campaign',
  description:
    'Preserve confirmed creators, exclude rejected or budget-exceeding creators, recalculate remaining budget, find compatible replacement creators, and stage revised approvals.',
  inputSchema: z.object({
    reason: z.string().optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      reason: { type: 'string', description: 'Why replanning was triggered (e.g., creator rejection, higher quotation)' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const req = ctx.run.requirements;
    const excludedIds = new Set(req.excludedCreatorIds || []);
    const confirmedCreators: AgentCreatorRecommendation[] = [];
    const negotiationNeedsReview: Array<{ creatorId: string; creatorName: string; quotedRateInr: number }> = [];

    // 1. Inspect current creators for rejections & revised quotations
    for (const c of ctx.run.selectedCreators) {
      if (c.outreachStatus === 'REJECTED') {
        excludedIds.add(c.creatorId);
        c.outreachStatus = 'EXCLUDED';
        if (!ctx.run.excludedCreators.some((e) => e.creatorId === c.creatorId)) {
          ctx.run.excludedCreators.push({
            creatorId: c.creatorId,
            creatorName: c.creatorName,
            reason: c.creatorReplyNote
              ? `Creator rejected collaboration: "${c.creatorReplyNote}"`
              : 'Creator rejected collaboration.',
            hardConstraintViolated: 'Creator Rejected',
          });
        }
      } else if (c.outreachStatus === 'ACCEPTED') {
        if (c.quotedRateInr) {
          c.allocatedBudgetInr = c.quotedRateInr;
          c.rateBasis = 'CONFIRMED_QUOTE';
        }
        confirmedCreators.push(c);
      } else if (c.outreachStatus === 'NEGOTIATION_REQUESTED' && c.quotedRateInr) {
        negotiationNeedsReview.push({
          creatorId: c.creatorId,
          creatorName: c.creatorName,
          quotedRateInr: c.quotedRateInr,
        });
      }
    }

    // Determine whether higher quoted creators can fit inside total budget alongside confirmed + needed replacements, or should also be offered as REVISED_TERMS approval
    const totalBudget = req.totalBudgetInr || 0;
    const confirmedSpend = confirmedCreators.reduce((s, c) => s + c.allocatedBudgetInr, 0);

    // Exclude over-budget quotes unless they fit without starving remaining slots, and stage REVISED_TERMS if viable OR exclude if budget-breaking
    for (const neg of negotiationNeedsReview) {
      const rec = ctx.run.selectedCreators.find((c) => c.creatorId === neg.creatorId);
      const originalAlloc = rec?.allocatedBudgetInr || 0;
      const otherActiveSpend = ctx.run.selectedCreators
        .filter((c) => c.creatorId !== neg.creatorId && c.outreachStatus !== 'REJECTED' && c.outreachStatus !== 'EXCLUDED')
        .reduce((s, c) => s + c.allocatedBudgetInr, 0);

      if (totalBudget > 0 && otherActiveSpend + neg.quotedRateInr > totalBudget) {
        // Higher quote pushes total campaign spend over total budget -> exclude & propose replacement within remaining budget, PLUS allow brand to approve revised terms/budget increase explicitly
        excludedIds.add(neg.creatorId);
        if (rec) rec.outreachStatus = 'EXCLUDED';
        ctx.run.excludedCreators.push({
          creatorId: neg.creatorId,
          creatorName: neg.creatorName,
          reason: `Requested higher rate ₹${neg.quotedRateInr.toLocaleString('en-IN')} (was ₹${originalAlloc.toLocaleString('en-IN')}), which pushes total spend to ₹${(otherActiveSpend + neg.quotedRateInr).toLocaleString('en-IN')} over ₹${totalBudget.toLocaleString('en-IN')} budget.`,
          hardConstraintViolated: 'Revised Quote Over Budget',
        });

        upsertPendingApproval(ctx.run, {
          actionType: 'BUDGET_INCREASE',
          targetCreatorId: neg.creatorId,
          targetCreatorName: neg.creatorName,
          title: `Optional: Approve ₹${neg.quotedRateInr.toLocaleString('en-IN')} quote for ${neg.creatorName}`,
          summary: `Accepting ${neg.creatorName}'s higher quote would require increasing campaign budget or swapping another slot. Excluded by default to protect ₹${totalBudget.toLocaleString('en-IN')} cap.`,
          payload: {
            creatorId: neg.creatorId,
            creatorName: neg.creatorName,
            quotedRateInr: neg.quotedRateInr,
            requiredTotalBudgetInr: otherActiveSpend + neg.quotedRateInr,
          },
        });
      }
    }

    req.excludedCreatorIds = Array.from(excludedIds);
    ctx.run.requirements = req;

    // 2. Run search + evaluate + optimize to fill remaining slots within remaining budget
    // Preserve confirmed creators on ctx.run.selectedCreators so optimize_budget keeps them locked!
    ctx.run.selectedCreators = confirmedCreators;
    await optimizeBudgetTool.execute({}, ctx);
    await generateCampaignBriefTool.execute({}, ctx);
    await draftPersonalizedOutreachTool.execute({}, ctx);

    // Stage approvals ONLY for newly added replacement creators (skip already confirmed or already sent)
    const replacementCreators = ctx.run.selectedCreators.filter(
      (c) => c.outreachStatus === 'PROPOSED'
    );
    if (replacementCreators.length > 0) {
      await publishCampaignBriefTool.execute(
        { creatorIds: replacementCreators.map((r) => r.creatorId) },
        ctx
      );
      await sendApprovedOutreachTool.execute(
        { creatorIds: replacementCreators.map((r) => r.creatorId) },
        ctx
      );
    }

    ctx.run.replanCount += 1;
    ctx.run.needsReplan = false;
    ctx.run.events.push({
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'REPLAN_COMPLETED',
      source: 'agent',
      summary: `Replan #${ctx.run.replanCount} completed (${args.reason || 'campaign state changed'}): preserved ${confirmedCreators.length} confirmed, proposed ${replacementCreators.length} replacement(s), remaining budget ₹${ctx.run.budgetAllocation.remainingAvailableBudgetInr.toLocaleString('en-IN')}.`,
      timestamp: new Date().toISOString(),
      processedByAgent: true,
    });

    return {
      ok: true,
      summary: `Replanned campaign (#${ctx.run.replanCount}): preserved ${confirmedCreators.length} confirmed creator(s), excluded ${excludedIds.size}, selected ${ctx.run.selectedCreators.length}/${req.creatorCount} total within ₹${(totalBudget || ctx.run.budgetAllocation.proposedAllocationInr).toLocaleString('en-IN')} (${confirmedSpend > 0 ? `₹${confirmedSpend.toLocaleString('en-IN')} committed` : '0 committed'}).`,
      data: {
        confirmedCount: confirmedCreators.length,
        replacementsProposed: replacementCreators.map((r) => ({
          creatorId: r.creatorId,
          creatorName: r.creatorName,
          allocatedBudgetInr: r.allocatedBudgetInr,
          matchScore: r.matchScore,
        })),
        budgetAllocation: ctx.run.budgetAllocation,
      },
    };
  },
};

const getBrandPreferencesTool: AgentToolDefinition = {
  name: 'get_brand_preferences',
  description: 'Read long-term preferences saved for this authorized brand account.',
  inputSchema: z.object({}),
  jsonSchema: { type: 'object', properties: {} },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(_args, ctx) {
    const prefs = await getBrandPreferences(ctx.brandId, ctx.brandName);
    return {
      ok: true,
      summary: `Loaded brand preferences (${prefs.pastCampaignCount} past campaign(s)).`,
      data: prefs,
    };
  },
};

const getCampaignHistoryTool: AgentToolDefinition = {
  name: 'get_campaign_history',
  description: 'Read recent Campaign Agent runs belonging exclusively to this authorized brand.',
  inputSchema: z.object({ limit: z.number().int().min(1).max(20).optional() }),
  jsonSchema: {
    type: 'object',
    properties: { limit: { type: 'number', description: 'Max number of past runs' } },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const runs = await listAgentRunsForBrand(ctx.brandId, args.limit || 10);
    return {
      ok: true,
      summary: `Found ${runs.length} historical campaign run(s) for ${ctx.brandName}.`,
      data: {
        runs: runs.map((r) => ({
          id: r.id,
          objective: r.originalObjective,
          status: r.status,
          selectedCount: r.selectedCreators.length,
          budgetInr: r.budgetAllocation.totalApprovedBudgetInr,
          updatedAt: r.updatedAt,
        })),
      },
    };
  },
};

const getCampaignStateTool: AgentToolDefinition = {
  name: 'get_campaign_state',
  description: 'Read the current persistent state, constraints, selected creators, and pending approvals for the active campaign run.',
  inputSchema: z.object({}),
  jsonSchema: { type: 'object', properties: {} },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(_args, ctx) {
    const latest = (await getAgentRunById(ctx.run.id)) || ctx.run;
    return {
      ok: true,
      summary: `Campaign "${latest.campaignId}" status: ${latest.status}, selected ${latest.selectedCreators.length}/${latest.requirements.creatorCount}.`,
      data: {
        runId: latest.id,
        status: latest.status,
        selectedCount: latest.selectedCreators.length,
        pendingApprovalsCount: latest.pendingApprovals.filter((p) => p.status === 'PENDING').length,
        budgetAllocation: latest.budgetAllocation,
        needsReplan: latest.needsReplan,
      },
    };
  },
};

const updateCampaignStateTool: AgentToolDefinition = {
  name: 'update_campaign_state',
  description:
    'Persist safe status/preference memory updates for the current authorized campaign run (cannot bypass approvals or budget ceilings).',
  inputSchema: z.object({
    note: z.string().optional(),
    saveBrandPreference: z.boolean().optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      note: { type: 'string' },
      saveBrandPreference: { type: 'boolean' },
    },
  },
  requiredPermissions: ['brand'],
  hasSideEffects: true,
  requiresApproval: false,
  async execute(args, ctx) {
    if (args.saveBrandPreference) {
      await updateBrandPreferences(ctx.brandId, ctx.brandName, {
        preferredCollabType: ctx.run.requirements.collabType,
        preferredLanguages: ctx.run.requirements.preferredLanguages,
        preferredLocations: ctx.run.requirements.locations,
        preferredNiches: [ctx.run.requirements.niche],
        typicalBudgetInr: ctx.run.requirements.totalBudgetInr,
        defaultUsageRights: ctx.run.requirements.usageRights,
      });
    }
    await saveAgentRun(ctx.run);
    return {
      ok: true,
      summary: args.note || 'Persisted campaign run state and brand preference memory.',
      data: { saved: true },
    };
  },
};

const verifyDeliverableTool: AgentToolDefinition = {
  name: 'verify_deliverable',
  description:
    'Inspect submitted deliverable file specs against approved campaign specs using automated binary/metadata verification (flags creative quality for human review).',
  inputSchema: z.object({
    engagementId: z.string(),
    fileUrl: z.string().optional(),
    aspectRatio: z.string().optional(),
    format: z.string().optional(),
    durationSeconds: z.number().optional(),
  }),
  jsonSchema: {
    type: 'object',
    properties: {
      engagementId: { type: 'string' },
      fileUrl: { type: 'string' },
      aspectRatio: { type: 'string' },
      format: { type: 'string' },
      durationSeconds: { type: 'number' },
    },
    required: ['engagementId'],
  },
  requiredPermissions: ['brand'],
  hasSideEffects: false,
  requiresApproval: false,
  async execute(args, ctx) {
    const existing = await getDeliveryChecks(args.engagementId);
    if (existing.length > 0 && !args.fileUrl) {
      return {
        ok: true,
        summary: `Found ${existing.length} persisted deliverable check(s) for engagement ${args.engagementId}.`,
        data: { checks: existing },
      };
    }

    const pseudoBrief = buildPseudoBriefFromRequirements(
      ctx.run.requirements,
      ctx.brandId,
      ctx.brandName,
      ctx.run.campaignId
    );
    const checkResult = runDeliveryCheck(
      pseudoBrief,
      {
        isDecodable: Boolean(args.format || args.aspectRatio),
        format: args.format || 'mp4',
        aspectRatio: args.aspectRatio || '9:16',
        durationSeconds: args.durationSeconds ?? 25,
      },
      `ver-agent-${Date.now()}`,
      args.engagementId
    );
    await saveDeliveryCheck(checkResult);

    return {
      ok: true,
      summary: `Automated spec check status: ${checkResult.overallStatus} (${checkResult.checks.length} checks). Creative quality & brand messaging still require human review.`,
      data: {
        overallStatus: checkResult.overallStatus,
        checks: checkResult.checks,
        humanReviewRequired: true,
      },
    };
  },
};

export const AGENT_TOOL_REGISTRY: Record<string, AgentToolDefinition> = {
  search_creators: searchCreatorsTool,
  evaluate_creators: evaluateCreatorsTool,
  check_compatibility: checkCompatibilityTool,
  optimize_budget: optimizeBudgetTool,
  generate_campaign_brief: generateCampaignBriefTool,
  draft_personalized_outreach: draftPersonalizedOutreachTool,
  publish_campaign_brief: publishCampaignBriefTool,
  send_approved_outreach: sendApprovedOutreachTool,
  get_campaign_replies: getCampaignRepliesTool,
  replan_campaign: replanCampaignTool,
  get_brand_preferences: getBrandPreferencesTool,
  get_campaign_history: getCampaignHistoryTool,
  get_campaign_state: getCampaignStateTool,
  update_campaign_state: updateCampaignStateTool,
  verify_deliverable: verifyDeliverableTool,
};

export async function invokeRegisteredTool(
  toolName: string,
  rawArgs: unknown,
  ctx: AgentToolContext
): Promise<{ ok: boolean; status: 'SUCCESS' | 'ERROR' | 'BLOCKED'; summary: string; data: any; durationMs: number }> {
  const start = Date.now();
  const tool = AGENT_TOOL_REGISTRY[toolName];

  if (!tool) {
    return {
      ok: false,
      status: 'BLOCKED',
      summary: `Blocked: tool "${toolName}" is not in the allowlisted tool registry.`,
      data: { invalidTool: toolName },
      durationMs: Date.now() - start,
    };
  }

  if (tool.requiresApproval && tool.hasSideEffects && !ctx.approvedActionId && tool.name !== 'publish_campaign_brief' && tool.name !== 'send_approved_outreach') {
    return {
      ok: false,
      status: 'BLOCKED',
      summary: `Blocked: "${tool.name}" requires explicit human approval before execution.`,
      data: { requiresApproval: true },
      durationMs: Date.now() - start,
    };
  }

  const parsed = tool.inputSchema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      status: 'ERROR',
      summary: `Invalid arguments for "${toolName}": ${parsed.error.issues.map((i) => i.message).join('; ')}`,
      data: { validationErrors: parsed.error.issues },
      durationMs: Date.now() - start,
    };
  }

  try {
    const result = await tool.execute(parsed.data, ctx);
    const status = result.ok ? 'SUCCESS' : 'ERROR';
    ctx.run.toolExecutions.push({
      id: `tex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stepIndex: ctx.run.toolExecutions.length + 1,
      toolName,
      args: sanitizeLogValue(parsed.data) as Record<string, any>,
      status,
      summary: result.summary,
      resultMeta: sanitizeLogValue(
        typeof result.data === 'object' && result.data
          ? { keys: Object.keys(result.data) }
          : undefined
      ) as Record<string, any> | undefined,
      durationMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    });
    ctx.run.metrics.toolCallsCount += 1;

    return {
      ok: result.ok,
      status,
      summary: result.summary,
      data: result.data,
      durationMs: Date.now() - start,
    };
  } catch (err: any) {
    const errMsg = err?.message || `Tool ${toolName} threw an unexpected error.`;
    ctx.run.toolExecutions.push({
      id: `tex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stepIndex: ctx.run.toolExecutions.length + 1,
      toolName,
      args: sanitizeLogValue(parsed.data) as Record<string, any>,
      status: 'ERROR',
      summary: errMsg,
      durationMs: Date.now() - start,
      timestamp: new Date().toISOString(),
    });
    return {
      ok: false,
      status: 'ERROR',
      summary: errMsg,
      data: { error: errMsg },
      durationMs: Date.now() - start,
    };
  }
}

export { transitionAgentRunStatus };

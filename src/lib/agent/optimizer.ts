import { Creator, Brief } from '../../types';
import {
  BudgetAllocationSummary,
  CampaignRequirements,
  CompatibilityStatus,
} from '../../types/agent';
import { evaluateLicensingCompatibility } from '../licensing';
import { parseFollowerCount } from './security';

export interface CompatibilityEvaluation {
  status: CompatibilityStatus;
  reasons: string[];
  hardViolation?: string;
  matchedLocations: string[];
  matchedLanguages: string[];
  parsedFollowers: number | null;
}

const LOCATION_ALIASES: Record<string, string[]> = {
  'andhra pradesh': ['andhra pradesh', 'vijayawada', 'visakhapatnam', 'vizag', 'tirupati', 'guntur', 'rajahmundry', 'amaravati'],
  telangana: ['telangana', 'hyderabad', 'warangal', 'secunderabad', 'nizamabad'],
  karnataka: ['karnataka', 'bengaluru', 'bangalore', 'mysuru', 'mysore'],
  'tamil nadu': ['tamil nadu', 'chennai', 'coimbatore', 'madurai'],
  maharashtra: ['maharashtra', 'mumbai', 'pune', 'nagpur'],
  kerala: ['kerala', 'kochi', 'thiruvananthapuram', 'kozhikode'],
  delhi: ['delhi', 'new delhi', 'gurugram', 'ncr', 'noida'],
};

function matchesLocation(creatorLocation: string, targetLocations: string[]): { matched: boolean; hits: string[] } {
  if (!targetLocations || targetLocations.length === 0) return { matched: true, hits: [] };
  const hay = (creatorLocation || '').toLowerCase();
  const hits: string[] = [];

  for (const target of targetLocations) {
    const tLower = target.toLowerCase().trim();
    if (!tLower) continue;
    const aliases = LOCATION_ALIASES[tLower] || [tLower];
    if (aliases.some((alias) => hay.includes(alias))) {
      hits.push(target);
    }
  }

  return { matched: hits.length > 0, hits };
}

function matchesLanguage(creatorLanguages: string[] | undefined, requiredLanguages: string[]): { matched: boolean; hits: string[] } {
  if (!requiredLanguages || requiredLanguages.length === 0) return { matched: true, hits: [] };
  const langs = (creatorLanguages || []).map((l) => l.toLowerCase().trim());
  if (langs.length === 0) return { matched: false, hits: [] };
  const hits = requiredLanguages.filter((req) => langs.some((l) => l.includes(req.toLowerCase())));
  return { matched: hits.length > 0, hits };
}

/**
 * Deterministic commercial, licensing, audience, location, and availability gate.
 * Never interprets missing data as confirmed compatibility.
 */
export function checkCreatorCompatibility(
  creator: Creator,
  requirements: CampaignRequirements
): CompatibilityEvaluation {
  const reasons: string[] = [];
  let hasMissingData = false;
  let requiresConfirmation = false;

  // 1. Availability check
  if (creator.availability === false && creator.availableNow === false) {
    return {
      status: 'INCOMPATIBLE',
      reasons: ['Creator is currently marked unavailable for new collaborations.'],
      hardViolation: 'Unavailable',
      matchedLocations: [],
      matchedLanguages: [],
      parsedFollowers: parseFollowerCount(creator.followersCount),
    };
  }
  if (creator.availability === undefined && creator.availableNow === undefined) {
    hasMissingData = true;
    reasons.push('Creator availability is not explicitly declared.');
  } else {
    reasons.push('Creator marked available for collaborations.');
  }

  // 2. Location constraint
  const locCheck = matchesLocation(creator.location, requirements.locations);
  if (requirements.locations.length > 0) {
    if (!creator.location) {
      hasMissingData = true;
      reasons.push(`Location missing (requested: ${requirements.locations.join(', ')}).`);
    } else if (!locCheck.matched) {
      return {
        status: 'INCOMPATIBLE',
        reasons: [`Location "${creator.location}" is outside requested regions (${requirements.locations.join(', ')}).`],
        hardViolation: `Location mismatch (${creator.location})`,
        matchedLocations: [],
        matchedLanguages: [],
        parsedFollowers: parseFollowerCount(creator.followersCount),
      };
    } else {
      reasons.push(`Matches location constraint (${locCheck.hits.join(', ')}).`);
    }
  }

  // 3. Language constraint
  const langCheck = matchesLanguage(creator.languages, requirements.preferredLanguages);
  if (requirements.preferredLanguages.length > 0) {
    if (!creator.languages || creator.languages.length === 0) {
      hasMissingData = true;
      reasons.push(`Creator languages missing (requested: ${requirements.preferredLanguages.join(', ')}).`);
    } else if (!langCheck.matched) {
      return {
        status: 'INCOMPATIBLE',
        reasons: [
          `Languages [${creator.languages.join(', ')}] do not include requested language (${requirements.preferredLanguages.join(', ')}).`,
        ],
        hardViolation: `Language mismatch`,
        matchedLocations: locCheck.hits,
        matchedLanguages: [],
        parsedFollowers: parseFollowerCount(creator.followersCount),
      };
    } else {
      reasons.push(`Speaks requested language (${langCheck.hits.join(', ')}).`);
    }
  }

  // 4. Follower range constraint
  const parsedFollowers = parseFollowerCount(creator.followersCount);
  const hasMinFollower = typeof requirements.followerMin === 'number' && requirements.followerMin > 0;
  const hasMaxFollower = typeof requirements.followerMax === 'number' && requirements.followerMax > 0;
  if (hasMinFollower || hasMaxFollower) {
    if (parsedFollowers === null) {
      hasMissingData = true;
      reasons.push('Follower count not reported; cannot verify follower range.');
    } else {
      if (hasMinFollower && parsedFollowers < requirements.followerMin!) {
        return {
          status: 'INCOMPATIBLE',
          reasons: [
            `Follower count (${creator.followersCount || parsedFollowers}) is below minimum (${requirements.followerMin!.toLocaleString('en-IN')}).`,
          ],
          hardViolation: 'Below follower minimum',
          matchedLocations: locCheck.hits,
          matchedLanguages: langCheck.hits,
          parsedFollowers,
        };
      }
      if (hasMaxFollower && parsedFollowers > requirements.followerMax!) {
        return {
          status: 'INCOMPATIBLE',
          reasons: [
            `Follower count (${creator.followersCount || parsedFollowers}) exceeds maximum (${requirements.followerMax!.toLocaleString('en-IN')}).`,
          ],
          hardViolation: 'Above follower maximum',
          matchedLocations: locCheck.hits,
          matchedLanguages: langCheck.hits,
          parsedFollowers,
        };
      }
      reasons.push(`Follower count (${creator.followersCount}) is within requested range.`);
    }
  }

  // 5. Usage rights / licensing compatibility
  const pseudoBrief: Partial<Brief> & Record<string, any> = {
    id: 'agent-eval-brief',
    title: requirements.campaignObjective,
    commercialUse: /buyout/i.test(requirements.usageRights) ? 'Full Buyout' : 'Licensed',
    licensingRequirements: {
      commercialScope: /buyout/i.test(requirements.usageRights) ? 'Full Buyout' : 'Commercial Licensed',
      territory: requirements.locations.length > 0 ? 'Domestic (India)' : 'Worldwide',
      durationMonths: requirements.usageDurationMonths || 1,
      channels: (
        requirements.usageRights.toLowerCase().includes('paid') ||
        requirements.usageRights.toLowerCase().includes('whitelisting')
          ? ['Organic Social', 'Paid Advertising']
          : ['Organic Social']
      ) as any,
      exclusivity: 'Non-Exclusive',
      derivativeRights: true,
    },
  };

  const licensingResult = evaluateLicensingCompatibility(pseudoBrief, creator);
  if (licensingResult.status === 'MISMATCH') {
    return {
      status: 'INCOMPATIBLE',
      reasons: [
        `Usage rights conflict: ${licensingResult.conflicts.join('; ') || licensingResult.summary}`,
      ],
      hardViolation: 'Usage rights mismatch',
      matchedLocations: locCheck.hits,
      matchedLanguages: langCheck.hits,
      parsedFollowers,
    };
  }
  if (licensingResult.status === 'UNKNOWN' || licensingResult.status === 'NEEDS_REVIEW') {
    hasMissingData = true;
    reasons.push('Usage rights duration/channels require explicit confirmation from creator.');
  } else {
    reasons.push('Usage rights terms compatible with creator licensing profile.');
  }

  // 6. Paid vs Barter & pricing check
  if (requirements.collabType === 'paid') {
    if (!creator.hourlyRate && !creator.projectRate) {
      hasMissingData = true;
      reasons.push('Creator cash rate is not published (quotation required).');
    }
  } else {
    if (!requirements.barterExchangeDetails || requirements.barterExchangeDetails.trim().length < 6) {
      hasMissingData = true;
      reasons.push('Barter product details require confirmation.');
    } else if (creator.pricingModel && creator.pricingModel.toLowerCase().includes('paid only')) {
      return {
        status: 'INCOMPATIBLE',
        reasons: ['Creator pricing model specifies Paid Only (declines barter collaborations).'],
        hardViolation: 'Paid-only creator',
        matchedLocations: locCheck.hits,
        matchedLanguages: langCheck.hits,
        parsedFollowers,
      };
    } else {
      requiresConfirmation = true;
      reasons.push('Barter product shipping & acceptance requires creator confirmation.');
    }
  }

  // 7. Deadline check
  if (requirements.timelineDays && creator.avgTurnaround) {
    const turnMatch = creator.avgTurnaround.match(/(\d+)\s*(hours?|days?|weeks?)/i);
    if (turnMatch) {
      const n = parseInt(turnMatch[1], 10);
      const unit = turnMatch[2].toLowerCase();
      const turnaroundDays = unit.startsWith('hour') ? n / 24 : unit.startsWith('week') ? n * 7 : n;
      if (turnaroundDays > requirements.timelineDays) {
        requiresConfirmation = true;
        reasons.push(
          `Typical turnaround (${creator.avgTurnaround}) may be tight for ${requirements.timelineDays}-day campaign deadline.`
        );
      }
    }
  }

  if (hasMissingData) {
    return {
      status: 'INSUFFICIENT_INFORMATION',
      reasons,
      matchedLocations: locCheck.hits,
      matchedLanguages: langCheck.hits,
      parsedFollowers,
    };
  }

  if (requiresConfirmation) {
    return {
      status: 'REQUIRES_CONFIRMATION',
      reasons,
      matchedLocations: locCheck.hits,
      matchedLanguages: langCheck.hits,
      parsedFollowers,
    };
  }

  return {
    status: 'COMPATIBLE',
    reasons,
    matchedLocations: locCheck.hits,
    matchedLanguages: langCheck.hits,
    parsedFollowers,
  };
}

export interface BudgetCandidateInput {
  creator: Creator;
  matchScore: number;
  compatibilityStatus: CompatibilityStatus;
  isConfirmed?: boolean;
  quotedRateInr?: number;
}

export interface BudgetOptimizationOutput {
  selected: Array<{
    creator: Creator;
    allocatedBudgetInr: number;
    rateBasis: 'KNOWN_CREATOR_RATE' | 'PENDING_QUOTATION' | 'BARTER_EXCHANGE' | 'CONFIRMED_QUOTE';
    isConfirmed: boolean;
  }>;
  excludedForBudget: Array<{ creatorId: string; creatorName: string; reason: string }>;
  summary: BudgetAllocationSummary;
}

/**
 * Deterministic constrained optimizer:
 * - Preserves confirmed commitments first (never discards confirmed creators for a higher score).
 * - Uses bounded combinatorial search over feasible subsets so budget + creator count
 *   are satisfied optimally rather than settling for suboptimal greedy picks.
 * - Handles Barter campaigns separately from cash budgets.
 */
export function optimizeCampaignBudget(
  candidates: BudgetCandidateInput[],
  requirements: CampaignRequirements
): BudgetOptimizationOutput {
  const targetCount = Math.max(1, requirements.creatorCount || 1);

  if (requirements.collabType === 'barter') {
    const confirmed = candidates.filter((c) => c.isConfirmed);
    const pool = candidates.filter((c) => !c.isConfirmed && c.compatibilityStatus !== 'INCOMPATIBLE');
    const sortedPool = [...pool].sort((a, b) => b.matchScore - a.matchScore);
    const picked = [...confirmed, ...sortedPool].slice(0, targetCount);

    const selected = picked.map((p) => ({
      creator: p.creator,
      allocatedBudgetInr: 0,
      rateBasis: 'BARTER_EXCHANGE' as const,
      isConfirmed: Boolean(p.isConfirmed),
    }));

    return {
      selected,
      excludedForBudget: [],
      summary: {
        collabType: 'barter',
        totalApprovedBudgetInr: requirements.barterProductValueInr || 0,
        proposedAllocationInr: 0,
        confirmedCommitmentInr: 0,
        remainingAvailableBudgetInr: requirements.barterProductValueInr || 0,
        pendingQuotationsCount: 0,
        targetCreatorCount: targetCount,
        selectedCreatorCount: selected.length,
        confirmedCreatorCount: confirmed.length,
        unfulfilledCount: Math.max(0, targetCount - selected.length),
        isWithinBudget: true,
        optimizationStrategy: 'Barter compatibility & match-score ranking (no cash payout)',
        notes: [
          requirements.barterExchangeDetails
            ? `Barter exchange: ${requirements.barterExchangeDetails}`
            : 'Barter product details pending confirmation.',
        ],
      },
    };
  }

  // PAID CAMPAIGN OPTIMIZATION
  const totalBudget =
    requirements.totalBudgetInr ??
    (requirements.perCreatorBudgetInr ? requirements.perCreatorBudgetInr * targetCount : 0);

  const getRate = (item: BudgetCandidateInput): { rate: number | null; basis: 'KNOWN_CREATOR_RATE' | 'PENDING_QUOTATION' | 'CONFIRMED_QUOTE' } => {
    if (typeof item.quotedRateInr === 'number' && item.quotedRateInr > 0) {
      return { rate: item.quotedRateInr, basis: item.isConfirmed ? 'CONFIRMED_QUOTE' : 'KNOWN_CREATOR_RATE' };
    }
    const base = item.creator.projectRate || item.creator.hourlyRate;
    if (typeof base === 'number' && base > 0) {
      return { rate: base, basis: item.isConfirmed ? 'CONFIRMED_QUOTE' : 'KNOWN_CREATOR_RATE' };
    }
    return { rate: null, basis: 'PENDING_QUOTATION' };
  };

  const confirmedItems = candidates.filter((c) => c.isConfirmed);
  const confirmedCost = confirmedItems.reduce((sum, c) => sum + (getRate(c).rate || 0), 0);
  const remainingBudget = Math.max(0, totalBudget - confirmedCost);
  const slotsLeft = Math.max(0, targetCount - confirmedItems.length);

  const eligiblePool = candidates
    .filter((c) => !c.isConfirmed && c.compatibilityStatus !== 'INCOMPATIBLE')
    .slice(0, 22); // bounded candidate pool for deterministic combinatorial search

  const excludedForBudget: Array<{ creatorId: string; creatorName: string; reason: string }> = [];

  const pricedCandidates: Array<{ item: BudgetCandidateInput; rate: number; basis: 'KNOWN_CREATOR_RATE' | 'PENDING_QUOTATION' | 'CONFIRMED_QUOTE' }> = [];
  const unpricedCandidates: BudgetCandidateInput[] = [];

  for (const item of eligiblePool) {
    const { rate, basis } = getRate(item);
    if (rate === null) {
      unpricedCandidates.push(item);
    } else if (rate > remainingBudget && totalBudget > 0) {
      excludedForBudget.push({
        creatorId: item.creator.id,
        creatorName: item.creator.name,
        reason: `Creator rate ₹${rate.toLocaleString('en-IN')} exceeds remaining campaign budget (₹${remainingBudget.toLocaleString('en-IN')}).`,
      });
    } else {
      pricedCandidates.push({ item, rate, basis });
    }
  }

  // Bounded exact subset search: maximize (selectedCount * 10000 + sum(matchScore) + compatBonus) subject to sum(rate) <= remainingBudget and length <= slotsLeft
  let bestIndices: number[] = [];
  let bestObjective = -1;
  let bestCost = 0;

  const compatWeight = (status: CompatibilityStatus) =>
    status === 'COMPATIBLE' ? 25 : status === 'REQUIRES_CONFIRMATION' ? 10 : 0;

  const searchSubset = (
    idx: number,
    chosen: number[],
    cost: number,
    scoreSum: number
  ) => {
    const objective = chosen.length * 10_000 + scoreSum;
    if (
      objective > bestObjective ||
      (objective === bestObjective && cost < bestCost)
    ) {
      bestObjective = objective;
      bestIndices = [...chosen];
      bestCost = cost;
    }

    if (chosen.length >= slotsLeft || idx >= pricedCandidates.length) return;

    // Upper-bound pruning
    const maxPossibleAdd = Math.min(slotsLeft - chosen.length, pricedCandidates.length - idx);
    if ((chosen.length + maxPossibleAdd) * 10_000 + scoreSum + maxPossibleAdd * 130 < bestObjective) {
      return;
    }

    const cand = pricedCandidates[idx];
    if (totalBudget <= 0 || cost + cand.rate <= remainingBudget) {
      chosen.push(idx);
      searchSubset(
        idx + 1,
        chosen,
        cost + cand.rate,
        scoreSum + cand.item.matchScore + compatWeight(cand.item.compatibilityStatus)
      );
      chosen.pop();
    }

    searchSubset(idx + 1, chosen, cost, scoreSum);
  };

  if (slotsLeft > 0 && pricedCandidates.length > 0) {
    searchSubset(0, [], 0, 0);
  }

  const chosenSet = new Set(bestIndices);
  const selectedPriced = bestIndices.map((i) => ({
    creator: pricedCandidates[i].item.creator,
    allocatedBudgetInr: pricedCandidates[i].rate,
    rateBasis: pricedCandidates[i].basis,
    isConfirmed: false,
  }));

  // Track priced candidates left out solely because a better budget combination won
  pricedCandidates.forEach((cand, idx) => {
    if (!chosenSet.has(idx) && selectedPriced.length >= slotsLeft) {
      // Only record budget exclusion if budget prevented adding more or another combination beat cost
      if (bestCost + cand.rate > remainingBudget && totalBudget > 0) {
        excludedForBudget.push({
          creatorId: cand.item.creator.id,
          creatorName: cand.item.creator.name,
          reason: `Rate ₹${cand.rate.toLocaleString('en-IN')} could not fit within remaining budget alongside higher-ranked creators.`,
        });
      }
    }
  });

  // If slots still remain and unpriced creators exist, include them explicitly marked PENDING_QUOTATION (0 committed, flagged)
  const selectedUnpriced: BudgetOptimizationOutput['selected'] = [];
  const stillNeeded = Math.max(0, slotsLeft - selectedPriced.length);
  if (stillNeeded > 0 && unpricedCandidates.length > 0) {
    for (const u of unpricedCandidates.slice(0, stillNeeded)) {
      selectedUnpriced.push({
        creator: u.creator,
        allocatedBudgetInr: 0,
        rateBasis: 'PENDING_QUOTATION',
        isConfirmed: false,
      });
    }
  }

  const confirmedSelected = confirmedItems.map((c) => {
    const r = getRate(c);
    return {
      creator: c.creator,
      allocatedBudgetInr: r.rate || 0,
      rateBasis: r.basis,
      isConfirmed: true,
    };
  });

  const selected = [...confirmedSelected, ...selectedPriced, ...selectedUnpriced];
  const proposedAllocationInr = selected.reduce((sum, s) => sum + s.allocatedBudgetInr, 0);
  const pendingQuotationsCount = selected.filter((s) => s.rateBasis === 'PENDING_QUOTATION').length;
  const unfulfilledCount = Math.max(0, targetCount - selected.length);

  const notes: string[] = [];
  if (confirmedSelected.length > 0) {
    notes.push(
      `Preserved ${confirmedSelected.length} confirmed creator(s) totaling ₹${confirmedCost.toLocaleString('en-IN')}.`
    );
  }
  if (pendingQuotationsCount > 0) {
    notes.push(
      `${pendingQuotationsCount} creator(s) have no published rate and are marked Pending Quotation (not committed).`
    );
  }
  if (unfulfilledCount > 0 && totalBudget > 0) {
    notes.push(
      `Only ${selected.length} of ${targetCount} requested creator(s) fit within the ₹${totalBudget.toLocaleString('en-IN')} budget ceiling.`
    );
  }

  return {
    selected,
    excludedForBudget,
    summary: {
      collabType: 'paid',
      totalApprovedBudgetInr: totalBudget,
      proposedAllocationInr,
      confirmedCommitmentInr: confirmedCost,
      remainingAvailableBudgetInr: Math.max(0, totalBudget - proposedAllocationInr),
      pendingQuotationsCount,
      targetCreatorCount: targetCount,
      selectedCreatorCount: selected.length,
      confirmedCreatorCount: confirmedSelected.length,
      unfulfilledCount,
      isWithinBudget: totalBudget <= 0 || proposedAllocationInr <= totalBudget,
      optimizationStrategy:
        'Bounded combinatorial knapsack over verified rates & weighted match scores (confirmed commitments locked first)',
      notes,
    },
  };
}

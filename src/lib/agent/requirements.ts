import { z } from 'zod';
import { CampaignRequirements, ClarificationPrompt } from '../../types/agent';
import { generateStructuredOutput, ProviderOptions } from '../ai/provider';

export const CampaignRequirementsSchema = z.object({
  campaignObjective: z.string().min(1),
  brandCategory: z.string().optional(),
  productDescription: z.string().optional(),
  targetAudience: z.string().optional(),
  creatorCount: z.number().int().min(1).max(50).default(3),
  niche: z.string().min(1).default('Instagram Lifestyle'),
  locations: z.array(z.string()).default([]),
  preferredLanguages: z.array(z.string()).default([]),
  followerMin: z.number().nonnegative().optional(),
  followerMax: z.number().nonnegative().optional(),
  collabType: z.enum(['paid', 'barter']).default('paid'),
  totalBudgetInr: z.number().positive().optional(),
  perCreatorBudgetInr: z.number().positive().optional(),
  barterExchangeDetails: z.string().optional(),
  barterProductValueInr: z.number().positive().optional(),
  deliverables: z.array(z.string()).default(['1 Instagram Reel (9:16)']),
  contentFormat: z.string().default('Instagram Reels (9:16)'),
  usageRights: z.string().default('30-day usage rights'),
  usageDurationMonths: z.number().nonnegative().optional(),
  shootRequirements: z.string().optional(),
  timelineDays: z.number().int().positive().optional(),
  timelineLabel: z.string().optional(),
  paymentOrExchangeTimeline: z.string().optional(),
  excludedCreatorIds: z.array(z.string()).default([]),
  hardConstraints: z.array(z.string()).default([]),
  flexiblePreferences: z.array(z.string()).default([]),
  missingMandatoryFields: z.array(z.string()).default([]),
  conflicts: z.array(z.string()).default([]),
});

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const KNOWN_LANGUAGES = [
  'Telugu',
  'Hindi',
  'English',
  'Tamil',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Bengali',
  'Punjabi',
  'Gujarati',
];

const KNOWN_LOCATIONS = [
  'Andhra Pradesh',
  'Telangana',
  'Hyderabad',
  'Vijayawada',
  'Visakhapatnam',
  'Bengaluru',
  'Bangalore',
  'Karnataka',
  'Chennai',
  'Tamil Nadu',
  'Mumbai',
  'Maharashtra',
  'New Delhi',
  'Delhi',
  'Gurugram',
  'Kochi',
  'Kerala',
  'Chandigarh',
  'India',
];

const KNOWN_NICHES: Array<{ pattern: RegExp; niche: string }> = [
  { pattern: /\b(sunscreen|skincare|skin|serum|beauty|cosmetic|cleanser|moisturizer)\b/i, niche: 'Skincare & Beauty' },
  { pattern: /\b(jewellery|jewelry|necklace|earrings|fashion|apparel|clothing|saree)\b/i, niche: 'Fashion & Jewellery' },
  { pattern: /\b(phone|smartphone|tech|gadget|app|saas|laptop|electronics)\b/i, niche: 'Tech & Gadgets' },
  { pattern: /\b(food|beverage|drink|snack|nutrition|fitness|protein|wellness)\b/i, niche: 'Food, Wellness & Fitness' },
  { pattern: /\b(auto|car|ev|bike|automotive|motor)\b/i, niche: 'Automotive & EV' },
  { pattern: /\b(travel|hotel|resort|hospitality)\b/i, niche: 'Travel & Hospitality' },
];

function parseCompactCount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim().toUpperCase();
  if (cleaned.endsWith('M')) return Math.round(parseFloat(cleaned.slice(0, -1)) * 1_000_000);
  if (cleaned.endsWith('K')) return Math.round(parseFloat(cleaned.slice(0, -1)) * 1_000);
  return Math.round(parseFloat(cleaned));
}

export function deterministicExtractRequirements(objective: string): Partial<CampaignRequirements> {
  const lower = objective.toLowerCase();

  // Collaboration type
  const isBarter =
    /\b(barter|product exchange|in exchange for|gifting|pr package|free product)\b/i.test(objective) &&
    !/\b(paid|budget\s*(?:is|of|:)?\s*₹|rupees)\b/i.test(objective);
  const collabType: 'paid' | 'barter' = isBarter ? 'barter' : 'paid';

  // Creator count
  let creatorCount: number | undefined;
  const countNumMatch = objective.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:[a-zA-Z-]+\s+){0,3}creators?\b/i);
  if (countNumMatch) {
    const token = countNumMatch[1].toLowerCase();
    creatorCount = WORD_NUMBERS[token] ?? parseInt(token, 10);
  }

  // Follower range (e.g., 20K–80K, 20k to 80k)
  let followerMin: number | undefined;
  let followerMax: number | undefined;
  const followerRangeMatch = objective.match(/(\d+(?:\.\d+)?\s*[KM]?)\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?\s*[KM]?)\s*followers?/i);
  if (followerRangeMatch) {
    followerMin = parseCompactCount(followerRangeMatch[1]);
    followerMax = parseCompactCount(followerRangeMatch[2]);
  } else {
    const minOnlyMatch = objective.match(/(?:at least|min(?:imum)?|>)\s*(\d+(?:\.\d+)?\s*[KM]?)\s*followers?/i);
    const maxOnlyMatch = objective.match(/(?:under|max(?:imum)?|<|up to)\s*(\d+(?:\.\d+)?\s*[KM]?)\s*followers?/i);
    if (minOnlyMatch) followerMin = parseCompactCount(minOnlyMatch[1]);
    if (maxOnlyMatch) followerMax = parseCompactCount(maxOnlyMatch[1]);
  }

  // Budget extraction (INR) - require explicit budget keyword or currency marker, and ignore durations/followers
  let totalBudgetInr: number | undefined;
  let perCreatorBudgetInr: number | undefined;
  const budgetCandidateRx =
    /(?:total\s+budget\s*(?:is|of|:)?|budget\s*(?:is|of|:)?|(?:₹|rs\.?|inr)\s*)([\d,]+(?:\.\d+)?)\s*(k|l|lakh|lakhs)?(\s*(?:days?|weeks?|months?|followers?|reels?))?/gi;
  for (const m of Array.from(objective.matchAll(budgetCandidateRx))) {
    if (m[3]) continue; // followed by days/weeks/months/followers/reels -> not money
    const fullSnippet = m[0];
    if (!/(?:budget|₹|rs\.?|inr|k\b|l\b|lakh)/i.test(fullSnippet)) continue;
    let val = parseFloat(m[1].replace(/,/g, ''));
    const unit = (m[2] || '').toLowerCase();
    if (unit === 'k') val *= 1000;
    if (unit.startsWith('l')) val *= 100000;
    if (!Number.isFinite(val) || val <= 0) continue;

    const afterMatch = objective.slice((m.index || 0) + fullSnippet.length, (m.index || 0) + fullSnippet.length + 20);
    const isExplicitPerCreator =
      !/total\s+budget/i.test(fullSnippet) && /^\s*per\s+creator\b/i.test(afterMatch);
    if (isExplicitPerCreator) {
      perCreatorBudgetInr = Math.round(val);
      if (creatorCount) totalBudgetInr = perCreatorBudgetInr * creatorCount;
    } else {
      totalBudgetInr = Math.round(val);
    }
    break;
  }

  // Languages
  const preferredLanguages = KNOWN_LANGUAGES.filter((lang) =>
    new RegExp(`\\b${lang}\\b`, 'i').test(objective)
  );

  // Locations
  const locations = KNOWN_LOCATIONS.filter((loc) =>
    new RegExp(`\\b${loc}\\b`, 'i').test(objective)
  );

  // Niche
  let niche = 'Instagram Lifestyle';
  for (const item of KNOWN_NICHES) {
    if (item.pattern.test(objective)) {
      niche = item.niche;
      break;
    }
  }

  // Format & Deliverables
  let contentFormat = 'Instagram Reels (9:16)';
  if (/\bcarousel\b/i.test(objective)) contentFormat = 'Instagram Carousel (4:5)';
  else if (/\bstories\b|\bstory\b/i.test(objective)) contentFormat = 'Instagram Stories (9:16)';
  else if (/\bugc\b/i.test(objective)) contentFormat = 'UGC Product Demo';

  const deliverables: string[] = [];
  if (/\breel\b/i.test(objective)) deliverables.push('1 Instagram Reel (9:16) per creator');
  if (/\bcarousel\b/i.test(objective)) deliverables.push('1 Instagram Carousel (4:5)');
  if (/\bstory\b|\bstories\b/i.test(objective)) deliverables.push('Instagram Story Frames with Link');
  if (deliverables.length === 0) deliverables.push(`1 ${contentFormat} per creator`);

  // Usage rights
  let usageRights = 'Standard Organic Brand Repost';
  let usageDurationMonths: number | undefined;
  const usageDaysMatch = objective.match(/(\d+)\s*-?\s*day(?:s)?\s+usage\s+rights?/i);
  const usageMonthsMatch = objective.match(/(\d+)\s*-?\s*month(?:s)?\s+usage\s+rights?/i);
  if (usageDaysMatch) {
    const days = parseInt(usageDaysMatch[1], 10);
    usageDurationMonths = Math.max(1, Math.round(days / 30));
    usageRights = `${days}-day Usage Rights`;
  } else if (usageMonthsMatch) {
    usageDurationMonths = parseInt(usageMonthsMatch[1], 10);
    usageRights = `${usageDurationMonths}-Month Usage Rights`;
  } else if (/full\s+buyout/i.test(objective)) {
    usageRights = 'Full Buyout';
    usageDurationMonths = 12;
  } else if (/whitelisting/i.test(objective)) {
    usageRights = 'Paid Partnership & Whitelisting Rights';
    usageDurationMonths = 3;
  }

  // Timeline
  let timelineDays: number | undefined;
  let timelineLabel: string | undefined;
  const timelineMatch = objective.match(/(?:within|in)\s+(\d+)\s*(days?|weeks?)/i);
  if (timelineMatch) {
    const num = parseInt(timelineMatch[1], 10);
    const isWeek = timelineMatch[2].toLowerCase().startsWith('week');
    timelineDays = isWeek ? num * 7 : num;
    timelineLabel = `${timelineDays} Days`;
  }

  // Barter exchange details
  const barterExchangeDetails =
    collabType === 'barter'
      ? objective.trim()
      : undefined;

  const hardConstraints: string[] = [];
  if (locations.length > 0) hardConstraints.push(`Location: ${locations.join(', ')}`);
  if (preferredLanguages.length > 0) hardConstraints.push(`Language: ${preferredLanguages.join(', ')}`);
  if (followerMin !== undefined || followerMax !== undefined) {
    hardConstraints.push(
      `Followers: ${followerMin ? `${Math.round(followerMin / 1000)}K` : 'Any'} - ${
        followerMax ? `${Math.round(followerMax / 1000)}K` : 'Any'
      }`
    );
  }
  if (collabType === 'paid' && totalBudgetInr) {
    hardConstraints.push(`Max Total Budget: ₹${totalBudgetInr.toLocaleString('en-IN')}`);
  }
  if (timelineDays) hardConstraints.push(`Completion within ${timelineDays} days`);
  if (usageRights) hardConstraints.push(usageRights);

  return {
    campaignObjective: objective.trim(),
    creatorCount: creatorCount || 3,
    niche,
    locations,
    preferredLanguages,
    followerMin,
    followerMax,
    collabType,
    totalBudgetInr,
    perCreatorBudgetInr,
    barterExchangeDetails,
    deliverables,
    contentFormat,
    usageRights,
    usageDurationMonths,
    timelineDays,
    timelineLabel,
    hardConstraints,
    flexiblePreferences: [],
    excludedCreatorIds: [],
    missingMandatoryFields: [],
    conflicts: [],
  };
}

export function buildClarificationPrompts(req: CampaignRequirements): ClarificationPrompt[] {
  const prompts: ClarificationPrompt[] = [];

  if (req.collabType === 'paid' && !req.totalBudgetInr && !req.perCreatorBudgetInr) {
    prompts.push({
      id: 'clarify-budget',
      field: 'totalBudgetInr',
      question: `What is your total campaign budget in INR (₹) for ${req.creatorCount} creator${req.creatorCount > 1 ? 's' : ''}?`,
      reason: 'Paid collaborations require an explicit budget ceiling before matching and allocation can proceed.',
      suggestedOptions: ['₹25,000', '₹30,000', '₹50,000', '₹1,00,000'],
    });
  }

  if (req.collabType === 'barter' && (!req.barterExchangeDetails || req.barterExchangeDetails.length < 8)) {
    prompts.push({
      id: 'clarify-barter',
      field: 'barterExchangeDetails',
      question: 'What exact product hamper or items will be shipped to creators in exchange for the deliverable?',
      reason: 'Creators require explicit product exchange details before barter outreach can be proposed.',
    });
  }

  if (req.followerMin && req.followerMax && req.followerMin > req.followerMax) {
    prompts.push({
      id: 'clarify-followers',
      field: 'followerRange',
      question: `Your follower range (${req.followerMin} to ${req.followerMax}) has a minimum above the maximum. Please confirm the intended follower range.`,
      reason: 'Conflicting follower range constraints cannot be evaluated.',
    });
  }

  return prompts;
}

export async function extractCampaignRequirements(
  objective: string,
  priorRequirements?: Partial<CampaignRequirements>,
  options: ProviderOptions & { forceDeterministic?: boolean } = {}
): Promise<{
  requirements: CampaignRequirements;
  clarifications: ClarificationPrompt[];
  provider: string;
  usedLlm: boolean;
}> {
  const deterministic = deterministicExtractRequirements(objective);
  let mergedRaw: Record<string, any> = {
    ...deterministic,
    ...priorRequirements,
    campaignObjective: objective.trim() || priorRequirements?.campaignObjective || '',
  };

  let providerUsed = 'deterministic-parser';
  let usedLlm = false;

  const schemaDesc = `{
  "campaignObjective": "string",
  "brandCategory": "string optional",
  "productDescription": "string optional",
  "targetAudience": "string optional",
  "creatorCount": "integer >= 1",
  "niche": "string",
  "locations": ["array of Indian cities/states explicitly mentioned"],
  "preferredLanguages": ["array of languages explicitly mentioned"],
  "followerMin": "number optional (integer, e.g. 20000 for 20K)",
  "followerMax": "number optional (integer, e.g. 80000 for 80K)",
  "collabType": "'paid' | 'barter'",
  "totalBudgetInr": "number optional (only if explicitly stated in prompt! Never invent a budget if omitted)",
  "perCreatorBudgetInr": "number optional (only if explicitly stated)",
  "barterExchangeDetails": "string optional (only if barter product details are stated)",
  "deliverables": ["array of deliverables"],
  "contentFormat": "string",
  "usageRights": "string",
  "usageDurationMonths": "number optional",
  "shootRequirements": "string optional",
  "timelineDays": "number optional",
  "timelineLabel": "string optional",
  "hardConstraints": ["array of strict mandatory constraints"],
  "flexiblePreferences": ["array of optional nice-to-have preferences"]
}`;

  if (!options.forceDeterministic && (options.groqApiKey || options.geminiApiKey || process.env.GROQ_API_KEY || process.env.GOOGLE_GEMINI_API_KEY)) {
    try {
      const llmResult = await generateStructuredOutput<Record<string, any>>(
        schemaDesc,
        `Extract structured campaign requirements from this brand request.
Rules:
- NEVER invent totalBudgetInr or perCreatorBudgetInr if the brand did not state a budget or price. Leave them undefined/null.
- Convert K/L notations cleanly (e.g. 20K -> 20000, ₹30,000 -> 30000).
- Preserve all stated locations, languages, creator counts, deadlines, and usage rights.

Brand Request:
"""${objective.trim()}"""`,
        { ...options, timeoutMs: 7000 }
      );

      if (
        llmResult.provider !== 'deterministic-template-engine' &&
        llmResult.data &&
        typeof llmResult.data === 'object' &&
        Object.keys(llmResult.data).length > 0
      ) {
        providerUsed = llmResult.provider;
        usedLlm = true;
        const d = llmResult.data;
        // Merge safely: deterministic values anchor explicit numbers when LLM omits/garbles them
        mergedRaw = {
          ...mergedRaw,
          ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== null && v !== undefined && v !== '')),
          campaignObjective: objective.trim(),
          creatorCount:
            typeof d.creatorCount === 'number' && d.creatorCount >= 1
              ? Math.round(d.creatorCount)
              : deterministic.creatorCount || 3,
          totalBudgetInr:
            deterministic.totalBudgetInr ??
            (typeof d.totalBudgetInr === 'number' && d.totalBudgetInr > 0 ? d.totalBudgetInr : undefined),
          locations:
            Array.isArray(d.locations) && d.locations.length > 0
              ? Array.from(new Set([...d.locations, ...(deterministic.locations || [])]))
              : deterministic.locations || [],
          preferredLanguages:
            Array.isArray(d.preferredLanguages) && d.preferredLanguages.length > 0
              ? Array.from(new Set([...d.preferredLanguages, ...(deterministic.preferredLanguages || [])]))
              : deterministic.preferredLanguages || [],
        };
      }
    } catch (err) {
      console.warn('LLM requirement extraction fallback used:', err);
    }
  }

  // Re-apply prior explicit clarification overrides (e.g., answered budget)
  if (priorRequirements?.totalBudgetInr) mergedRaw.totalBudgetInr = priorRequirements.totalBudgetInr;
  if (priorRequirements?.perCreatorBudgetInr) mergedRaw.perCreatorBudgetInr = priorRequirements.perCreatorBudgetInr;
  if (priorRequirements?.barterExchangeDetails) mergedRaw.barterExchangeDetails = priorRequirements.barterExchangeDetails;
  if (priorRequirements?.collabType) mergedRaw.collabType = priorRequirements.collabType;
  if (priorRequirements?.excludedCreatorIds?.length) mergedRaw.excludedCreatorIds = priorRequirements.excludedCreatorIds;
  if (priorRequirements?.followerMin !== undefined) mergedRaw.followerMin = priorRequirements.followerMin;
  if (priorRequirements?.followerMax !== undefined) mergedRaw.followerMax = priorRequirements.followerMax;

  const parsed = CampaignRequirementsSchema.safeParse(mergedRaw);
  const requirements: CampaignRequirements = parsed.success
    ? parsed.data
    : CampaignRequirementsSchema.parse({
        ...deterministic,
        ...priorRequirements,
        campaignObjective: objective.trim() || 'Instagram Creator Campaign',
      });

  // Compute missing mandatory fields & conflicts deterministically
  const missingMandatoryFields: string[] = [];
  if (requirements.collabType === 'paid' && !requirements.totalBudgetInr && !requirements.perCreatorBudgetInr) {
    missingMandatoryFields.push('totalBudgetInr');
  }
  if (requirements.collabType === 'barter' && (!requirements.barterExchangeDetails || requirements.barterExchangeDetails.length < 8)) {
    missingMandatoryFields.push('barterExchangeDetails');
  }

  const conflicts: string[] = [];
  if (
    requirements.followerMin !== undefined &&
    requirements.followerMax !== undefined &&
    requirements.followerMin > requirements.followerMax
  ) {
    conflicts.push(
      `Minimum followers (${requirements.followerMin.toLocaleString('en-IN')}) exceeds maximum followers (${requirements.followerMax.toLocaleString('en-IN')}).`
    );
  }
  if (
    requirements.collabType === 'paid' &&
    requirements.totalBudgetInr !== undefined &&
    requirements.perCreatorBudgetInr !== undefined &&
    requirements.perCreatorBudgetInr * requirements.creatorCount > requirements.totalBudgetInr
  ) {
    conflicts.push(
      `Per-creator budget (₹${requirements.perCreatorBudgetInr.toLocaleString('en-IN')} × ${requirements.creatorCount}) exceeds total budget (₹${requirements.totalBudgetInr.toLocaleString('en-IN')}).`
    );
  }

  requirements.missingMandatoryFields = missingMandatoryFields;
  requirements.conflicts = conflicts;

  const clarifications = buildClarificationPrompts(requirements);

  return {
    requirements,
    clarifications,
    provider: providerUsed,
    usedLlm,
  };
}

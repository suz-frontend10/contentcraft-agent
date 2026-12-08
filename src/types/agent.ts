export type AgentRunStatus =
  | 'DRAFT'
  | 'CLARIFICATION_REQUIRED'
  | 'PLANNING'
  | 'SEARCHING'
  | 'EVALUATING'
  | 'OPTIMIZING'
  | 'AWAITING_APPROVAL'
  | 'EXECUTING'
  | 'MONITORING'
  | 'REPLANNING'
  | 'COMPLETED'
  | 'BLOCKED'
  | 'FAILED'
  | 'CANCELLED';

export const VALID_AGENT_TRANSITIONS: Record<AgentRunStatus, AgentRunStatus[]> = {
  DRAFT: ['PLANNING', 'CLARIFICATION_REQUIRED', 'CANCELLED', 'FAILED'],
  CLARIFICATION_REQUIRED: ['PLANNING', 'SEARCHING', 'BLOCKED', 'CANCELLED', 'FAILED'],
  PLANNING: ['CLARIFICATION_REQUIRED', 'SEARCHING', 'EVALUATING', 'OPTIMIZING', 'AWAITING_APPROVAL', 'BLOCKED', 'CANCELLED', 'FAILED'],
  SEARCHING: ['EVALUATING', 'CLARIFICATION_REQUIRED', 'BLOCKED', 'REPLANNING', 'CANCELLED', 'FAILED'],
  EVALUATING: ['OPTIMIZING', 'SEARCHING', 'AWAITING_APPROVAL', 'BLOCKED', 'REPLANNING', 'CANCELLED', 'FAILED'],
  OPTIMIZING: ['AWAITING_APPROVAL', 'SEARCHING', 'BLOCKED', 'REPLANNING', 'CANCELLED', 'FAILED'],
  AWAITING_APPROVAL: ['EXECUTING', 'REPLANNING', 'MONITORING', 'CLARIFICATION_REQUIRED', 'BLOCKED', 'CANCELLED', 'FAILED'],
  EXECUTING: ['MONITORING', 'COMPLETED', 'REPLANNING', 'AWAITING_APPROVAL', 'BLOCKED', 'FAILED', 'CANCELLED'],
  MONITORING: ['REPLANNING', 'AWAITING_APPROVAL', 'COMPLETED', 'BLOCKED', 'CANCELLED', 'FAILED'],
  REPLANNING: ['SEARCHING', 'EVALUATING', 'OPTIMIZING', 'AWAITING_APPROVAL', 'BLOCKED', 'COMPLETED', 'CANCELLED', 'FAILED'],
  BLOCKED: ['CLARIFICATION_REQUIRED', 'PLANNING', 'SEARCHING', 'REPLANNING', 'AWAITING_APPROVAL', 'CANCELLED'],
  COMPLETED: ['REPLANNING', 'MONITORING'],
  FAILED: ['PLANNING', 'REPLANNING', 'CANCELLED'],
  CANCELLED: [],
};

export interface CampaignRequirements {
  campaignObjective: string;
  brandCategory?: string;
  productDescription?: string;
  targetAudience?: string;
  creatorCount: number;
  niche: string;
  locations: string[];
  preferredLanguages: string[];
  followerMin?: number;
  followerMax?: number;
  collabType: 'paid' | 'barter';
  totalBudgetInr?: number;
  perCreatorBudgetInr?: number;
  barterExchangeDetails?: string;
  barterProductValueInr?: number;
  deliverables: string[];
  contentFormat: string;
  usageRights: string;
  usageDurationMonths?: number;
  shootRequirements?: string;
  timelineDays?: number;
  timelineLabel?: string;
  paymentOrExchangeTimeline?: string;
  excludedCreatorIds: string[];
  hardConstraints: string[];
  flexiblePreferences: string[];
  missingMandatoryFields: string[];
  conflicts: string[];
}

export interface ClarificationPrompt {
  id: string;
  field: string;
  question: string;
  reason: string;
  suggestedOptions?: string[];
  answered?: boolean;
  answer?: string;
}

export interface ToolExecutionRecord {
  id: string;
  stepIndex: number;
  toolName: string;
  args: Record<string, any>;
  status: 'SUCCESS' | 'ERROR' | 'BLOCKED';
  summary: string;
  resultMeta?: Record<string, any>;
  durationMs: number;
  timestamp: string;
}

export interface ExecutionTimelineEvent {
  id: string;
  phase: AgentRunStatus | string;
  title: string;
  detail: string;
  evidence?: string[];
  timestamp: string;
}

export type CompatibilityStatus =
  | 'COMPATIBLE'
  | 'INCOMPATIBLE'
  | 'REQUIRES_CONFIRMATION'
  | 'INSUFFICIENT_INFORMATION';

export interface AgentCreatorRecommendation {
  creatorId: string;
  creatorName: string;
  handle: string;
  avatar?: string;
  location: string;
  languages: string[];
  followersCount?: string;
  niche?: string;
  specialization: string;
  matchScore: number;
  factorBreakdown: {
    contentFit: number;
    styleAndFormat: number;
    portfolioEvidence: number;
    skillsAndTools: number;
    trustSignals: number;
    commercialCompatibility: number;
  };
  compatibilityStatus: CompatibilityStatus;
  compatibilityNotes: string[];
  estimatedRateInr?: number;
  rateBasis: 'KNOWN_CREATOR_RATE' | 'PENDING_QUOTATION' | 'BARTER_EXCHANGE' | 'CONFIRMED_QUOTE';
  allocatedBudgetInr: number;
  portfolioEvidence: string[];
  explanation: string;
  outreachStatus:
    | 'PROPOSED'
    | 'APPROVED'
    | 'BRIEF_SENT'
    | 'EMAILED'
    | 'INTERESTED'
    | 'ACCEPTED'
    | 'REJECTED'
    | 'NEGOTIATION_REQUESTED'
    | 'MORE_INFO_REQUIRED'
    | 'EXCLUDED';
  briefId?: string;
  creatorReplyNote?: string;
  quotedRateInr?: number;
}

export interface ExcludedCreatorEntry {
  creatorId: string;
  creatorName: string;
  reason: string;
  hardConstraintViolated?: string;
}

export interface BudgetAllocationSummary {
  collabType: 'paid' | 'barter';
  totalApprovedBudgetInr: number;
  proposedAllocationInr: number;
  confirmedCommitmentInr: number;
  remainingAvailableBudgetInr: number;
  pendingQuotationsCount: number;
  targetCreatorCount: number;
  selectedCreatorCount: number;
  confirmedCreatorCount: number;
  unfulfilledCount: number;
  isWithinBudget: boolean;
  optimizationStrategy: string;
  notes: string[];
}

export type ApprovalActionType =
  | 'PUBLISH_BRIEF'
  | 'SEND_EMAIL'
  | 'REVISED_TERMS'
  | 'BUDGET_INCREASE'
  | 'RELAX_CONSTRAINT'
  | 'CONFIRM_COLLAB'
  | 'FOLLOW_UP_OUTREACH';

export type ApprovalStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'EDITED'
  | 'REJECTED'
  | 'EXECUTED'
  | 'EXPIRED';

export interface ApprovalProposal {
  id: string;
  actionType: ApprovalActionType;
  targetCreatorId?: string;
  targetCreatorName?: string;
  title: string;
  summary: string;
  payload: Record<string, any>;
  payloadHash: string;
  status: ApprovalStatus;
  createdAt: string;
  decidedAt?: string;
  executedAt?: string;
  decisionNote?: string;
  executionResult?: {
    briefId?: string;
    emailDelivered?: boolean;
    deliveredVia?: 'resend' | 'logged' | 'mailto_draft';
    deliveryStatus?: 'DRAFT_PREPARED' | 'DRY_RUN_COMPLETED' | 'EMAIL_SUBMITTED' | 'DELIVERY_CONFIRMED' | 'DELIVERY_FAILED';
    idempotencyKey?: string;
    message?: string;
  };
}

export type CreatorReplyClassification =
  | 'INTERESTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'NEGOTIATION_REQUESTED'
  | 'MORE_INFO_REQUIRED'
  | 'PENDING_RESPONSE';

export interface CampaignEventRecord {
  id: string;
  type:
    | 'OBJECTIVE_RECEIVED'
    | 'PLAN_CREATED'
    | 'SHORTLIST_PROPOSED'
    | 'APPROVAL_GRANTED'
    | 'APPROVAL_REJECTED'
    | 'BRIEF_PUBLISHED'
    | 'OUTREACH_SENT'
    | 'CREATOR_APPLIED'
    | 'CREATOR_REJECTED'
    | 'CREATOR_QUOTED_HIGHER'
    | 'CREATOR_CONFIRMED'
    | 'REPLAN_TRIGGERED'
    | 'REPLAN_COMPLETED'
    | 'RUN_CANCELLED'
    | 'ERROR';
  source: 'brand' | 'creator' | 'agent' | 'system';
  creatorId?: string;
  creatorName?: string;
  summary: string;
  details?: Record<string, any>;
  timestamp: string;
  processedByAgent: boolean;
}

export interface AgentExecutionMetrics {
  toolCallsCount: number;
  llmCallsCount: number;
  estimatedTokensUsed: number;
  estimatedCostUsd: number;
  providerUsed: string;
  modelUsed?: string;
  usedFallback?: boolean;
  executionLatencyMs: number;
}

export interface AgentRunRecord {
  id: string;
  brandId: string;
  brandName: string;
  campaignId: string;
  originalObjective: string;
  requirements: CampaignRequirements;
  clarifications: ClarificationPrompt[];
  executionPlan: string[];
  completedSteps: string[];
  status: AgentRunStatus;
  statusReason?: string;
  toolExecutions: ToolExecutionRecord[];
  timeline: ExecutionTimelineEvent[];
  selectedCreators: AgentCreatorRecommendation[];
  excludedCreators: ExcludedCreatorEntry[];
  budgetAllocation: BudgetAllocationSummary;
  pendingApprovals: ApprovalProposal[];
  events: CampaignEventRecord[];
  draftBriefs: Record<string, any>[];
  draftOutreachMessages: Array<{
    creatorId: string;
    creatorName: string;
    subject: string;
    body: string;
    personalizationEvidence: string[];
  }>;
  metrics: AgentExecutionMetrics;
  replanCount: number;
  needsReplan: boolean;
  errors: string[];
  createdAt: string;
  updatedAt: string;
}

export interface BrandPreferenceRecord {
  brandId: string;
  brandName: string;
  preferredCollabType?: 'paid' | 'barter';
  preferredLanguages: string[];
  preferredLocations: string[];
  preferredNiches: string[];
  typicalBudgetInr?: number;
  defaultUsageRights?: string;
  preferredCreatorIds: string[];
  excludedCreatorIds: string[];
  pastCampaignCount: number;
  updatedAt: string;
}

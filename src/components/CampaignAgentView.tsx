'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  History,
  Info,
  RefreshCw,
  Send,
  Users,
  X,
} from 'lucide-react';
import { Creator, UserAccount } from '../types';
import {
  AgentCreatorRecommendation,
  AgentRunRecord,
  ApprovalProposal,
} from '../types/agent';
import { PageHeader, StatusPill } from './ui/EditorialPrimitives';

interface CampaignAgentViewProps {
  currentUser: UserAccount | null;
  creators: Creator[];
  onSelectCreator: (creator: Creator) => void;
  onBriefPublished?: () => void;
  onSwitchToManualBrief?: () => void;
  savedCreatorIds?: string[];
  onToggleSave?: (creatorId: string) => void;
}

type GuidedStage = 1 | 2 | 3 | 4;

const EXAMPLE_CAMPAIGNS = [
  {
    label: 'Skincare launch (5 Telugu creators · ₹30,000)',
    useDemo: true,
    prompt:
      'I am launching a sunscreen for oily skin. Find five Telugu-speaking skincare creators from Andhra Pradesh and Telangana with 20K–80K followers. My total budget is ₹30,000. I need one Instagram Reel per creator, 30-day usage rights and campaign completion within 15 days.',
  },
  {
    label: 'Jewellery barter collaboration (3 creators)',
    useDemo: true,
    prompt:
      'We are launching a festive handcrafted jewellery collection on a barter basis. Find 3 lifestyle or skincare creators in Telangana and Andhra Pradesh speaking Telugu. We will ship a ₹3,500 jewellery hamper in exchange for 1 Instagram Reel per creator within 10 days.',
  },
  {
    label: 'Explore without fixed budget first',
    useDemo: false,
    prompt:
      'Find 3 beauty and lifestyle Instagram creators in India for a paid Reel launch within 10 days with 30-day usage rights.',
  },
];

const FRIENDLY_TIMELINE_MAP: Array<{ match: RegExp; text: string }> = [
  { match: /search_creators|Creator Database Searched/i, text: 'Finding suitable creators' },
  { match: /evaluate_creators|Creators Evaluated/i, text: 'Checking creator suitability' },
  { match: /optimize_budget|Budget & Creator/i, text: 'Preparing your campaign budget' },
  { match: /generate_campaign_brief|Structured Briefs/i, text: 'Preparing collaboration briefs' },
  { match: /draft_personalized_outreach|Personalized Outreach/i, text: 'Personalizing your messages' },
  { match: /publish_campaign_brief|Brief Publish/i, text: 'Preparing your campaign' },
  { match: /send_approved_outreach|Email Outreach/i, text: 'Preparing collaboration invitations' },
  { match: /replan_campaign|Campaign Replanned/i, text: 'Finding alternative creators' },
  { match: /Approved Actions Executed/i, text: 'Sending collaboration invitations' },
  { match: /Clarifications/i, text: 'Confirmed campaign budget and preferences' },
  { match: /Replies Checked/i, text: 'Checked for creator replies' },
];

function toFriendlyTimelineTitle(raw: string): string {
  for (const rule of FRIENDLY_TIMELINE_MAP) {
    if (rule.match.test(raw)) return rule.text;
  }
  if (/Received/i.test(raw)) return 'Campaign goals captured';
  if (/Human Approval/i.test(raw)) return 'Ready for your review';
  if (/Cancelled/i.test(raw)) return 'Campaign paused';
  if (/Blocked/i.test(raw)) return 'Needs your input';
  return raw.replace(/_/g, ' ');
}

function toFriendlyStatus(status: AgentRunRecord['status'], hasReplies: boolean): {
  label: string;
  tone: 'neutral' | 'accent' | 'success' | 'warning' | 'error';
} {
  switch (status) {
    case 'DRAFT':
    case 'PLANNING':
    case 'SEARCHING':
    case 'EVALUATING':
    case 'OPTIMIZING':
      return { label: 'Preparing', tone: 'neutral' };
    case 'CLARIFICATION_REQUIRED':
    case 'BLOCKED':
    case 'FAILED':
      return { label: 'Needs attention', tone: 'warning' };
    case 'AWAITING_APPROVAL':
      return { label: 'Ready to review', tone: 'accent' };
    case 'EXECUTING':
    case 'MONITORING':
      return {
        label: hasReplies ? 'In discussion' : 'Awaiting responses',
        tone: 'accent',
      };
    case 'REPLANNING':
      return { label: 'Updating plan', tone: 'warning' };
    case 'COMPLETED':
      return { label: 'Confirmed', tone: 'success' };
    case 'CANCELLED':
      return { label: 'Cancelled', tone: 'neutral' };
    default:
      return { label: 'Draft', tone: 'neutral' };
  }
}

function toFriendlyError(raw?: string | null): string | null {
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower.includes('approval expired') || lower.includes('payload changed') || lower.includes('stale')) {
    return 'Your campaign details have changed. Please review the updated brief before sending.';
  }
  if (lower.includes("conflict at 'id'") || lower.includes('mongodb') || lower.includes('publish')) {
    return "We couldn't publish your campaign right now. Your draft is saved—please try again.";
  }
  if (lower.includes('llm') || lower.includes('groq') || lower.includes('gemini')) {
    return "We couldn't prepare your recommendations right now. Please try again.";
  }
  if (lower.includes('forbidden') || lower.includes('unauthorized')) {
    return 'Please sign in with a Brand account to manage campaigns.';
  }
  return raw;
}

function buildFriendlyReason(rec: AgentCreatorRecommendation, requirements: AgentRunRecord['requirements']): string {
  const parts: string[] = [];
  if (rec.niche || rec.specialization) {
    parts.push(`Creates ${(rec.niche || rec.specialization).toLowerCase()} content`);
  }
  if (rec.languages.length > 0) {
    const matchedLang = requirements.preferredLanguages.find((l) =>
      rec.languages.some((cl) => cl.toLowerCase().includes(l.toLowerCase()))
    );
    parts.push(`in ${matchedLang || rec.languages[0]}`);
  }
  if (rec.location) {
    parts.push(`from ${rec.location}`);
  }
  if (requirements.collabType === 'paid' && rec.allocatedBudgetInr > 0) {
    parts.push('and fits your campaign budget');
  } else if (requirements.collabType === 'barter') {
    parts.push('and matches your barter campaign');
  }
  const sentence = parts.join(' ').trim();
  return sentence ? `${sentence}.` : 'Matches your campaign audience and content format.';
}

export const CampaignAgentView: React.FC<CampaignAgentViewProps> = ({
  currentUser,
  creators,
  onSelectCreator,
  onBriefPublished,
  onSwitchToManualBrief,
  savedCreatorIds = [],
  onToggleSave,
}) => {
  const [objective, setObjective] = useState(EXAMPLE_CAMPAIGNS[0].prompt);
  const [useDemoRoster, setUseDemoRoster] = useState(true);
  const [activeRun, setActiveRun] = useState<AgentRunRecord | null>(null);
  const [stage, setStage] = useState<GuidedStage>(1);
  const [historyRuns, setHistoryRuns] = useState<AgentRunRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const [isPlanning, setIsPlanning] = useState(false);
  const [progressText, setProgressText] = useState('Finding suitable creators...');
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [friendlyError, setFriendlyError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Progressive disclosure toggles (Level 2)
  const [showAdvancedTerms, setShowAdvancedTerms] = useState(false);
  const [expandedWhyIds, setExpandedWhyIds] = useState<string[]>([]);
  const [excludedSelectionIds, setExcludedSelectionIds] = useState<string[]>([]);
  const [showActivityHistory, setShowActivityHistory] = useState(false);
  const [showDemoSimulator, setShowDemoSimulator] = useState(false);

  // Clarification & Approval inline editing state
  const [clarificationAnswers, setClarificationAnswers] = useState<Record<string, string>>({});
  const [editingCreatorId, setEditingCreatorId] = useState<string | null>(null);
  const [editBriefTitle, setEditBriefTitle] = useState('');
  const [editBriefBody, setEditBriefBody] = useState('');
  const [editEmailBody, setEditEmailBody] = useState('');
  const [editedApprovalsMap, setEditedApprovalsMap] = useState<Record<string, Record<string, any>>>({});

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (currentUser?.id) h['x-user-id'] = currentUser.id;
    return h;
  }, [currentUser?.id]);

  const loadHistory = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'brand') return;
    try {
      const res = await fetch('/api/agent/history', { headers: authHeaders() });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success && Array.isArray(data.runs)) {
        setHistoryRuns(data.runs);
      }
    } catch {
      // Ignore background history fetch errors
    }
  }, [currentUser, authHeaders]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const syncStageFromRun = (run: AgentRunRecord, preferred?: GuidedStage) => {
    if (preferred) {
      setStage(preferred);
      return;
    }
    if (run.status === 'CLARIFICATION_REQUIRED' || run.status === 'BLOCKED') {
      setStage(1);
    } else if (run.status === 'AWAITING_APPROVAL') {
      setStage(2);
    } else if (run.status === 'MONITORING' || run.status === 'COMPLETED' || run.status === 'CANCELLED') {
      setStage(4);
    } else {
      setStage(1);
    }
  };

  const handleStartCampaign = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!objective.trim() || isPlanning) return;

    setIsPlanning(true);
    setProgressText('Finding suitable creators...');
    setFriendlyError(null);
    setSuccessBanner(null);
    setExcludedSelectionIds([]);
    setEditedApprovalsMap({});

    const timer1 = setTimeout(() => setProgressText('Checking creator suitability...'), 900);
    const timer2 = setTimeout(() => setProgressText('Preparing your campaign budget and briefs...'), 1900);

    try {
      const res = await fetch('/api/agent/run', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          objective: objective.trim(),
          useDemoRoster,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Unable to prepare your campaign.');
      }

      const nextRun: AgentRunRecord = data.run;
      setActiveRun(nextRun);
      setClarificationAnswers({});
      syncStageFromRun(nextRun);
      loadHistory();
    } catch (err: any) {
      setFriendlyError(toFriendlyError(err.message));
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setIsPlanning(false);
    }
  };

  const handleClarifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRun || isActionLoading) return;

    setIsActionLoading(true);
    setProgressText('Finding suitable creators...');
    setFriendlyError(null);

    try {
      const res = await fetch(`/api/agent/runs/${encodeURIComponent(activeRun.id)}/clarify`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          answers: clarificationAnswers,
          useDemoRoster,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Could not update campaign details.');
      }
      setActiveRun(data.run);
      syncStageFromRun(data.run);
      loadHistory();
    } catch (err: any) {
      setFriendlyError(toFriendlyError(err.message));
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleApproveAndSend = async () => {
    if (!activeRun || isActionLoading) return;

    const pending = activeRun.pendingApprovals.filter((p) => p.status === 'PENDING');
    if (pending.length === 0) {
      setStage(4);
      return;
    }

    setIsActionLoading(true);
    setProgressText('Sending collaboration invitations...');
    setFriendlyError(null);
    setSuccessBanner(null);

    try {
      const decisions = pending.map((apr) => {
        if (
          apr.targetCreatorId &&
          excludedSelectionIds.includes(apr.targetCreatorId) &&
          (apr.actionType === 'PUBLISH_BRIEF' || apr.actionType === 'SEND_EMAIL')
        ) {
          return { approvalId: apr.id, decision: 'REJECT' as const };
        }
        const editedPayload = editedApprovalsMap[apr.id];
        if (editedPayload) {
          return {
            approvalId: apr.id,
            decision: 'EDIT' as const,
            editedPayload,
            expectedPayloadHash: apr.payloadHash,
          };
        }
        return {
          approvalId: apr.id,
          decision: 'APPROVE' as const,
          expectedPayloadHash: apr.payloadHash,
        };
      });

      const res = await fetch(`/api/agent/runs/${encodeURIComponent(activeRun.id)}/approve`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          decisions,
          useDemoRoster,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Could not send collaboration invitations.');
      }

      setActiveRun(data.run);
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        setFriendlyError(toFriendlyError(data.errors[0]));
      } else {
        setSuccessBanner('Collaboration briefs sent. You can track creator responses below.');
        setStage(4);
        onBriefPublished?.();
      }
      loadHistory();
    } catch (err: any) {
      setFriendlyError(toFriendlyError(err.message));
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRelaxConstraint = async (approval: ApprovalProposal) => {
    if (!activeRun || isActionLoading) return;
    setIsActionLoading(true);
    setProgressText('Finding alternative creators...');
    setFriendlyError(null);

    try {
      const res = await fetch(`/api/agent/runs/${encodeURIComponent(activeRun.id)}/approve`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          decisions: [
            {
              approvalId: approval.id,
              decision: 'APPROVE',
              expectedPayloadHash: approval.payloadHash,
            },
          ],
          useDemoRoster,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Could not update search criteria.');
      }
      setActiveRun(data.run);
      syncStageFromRun(data.run, 2);
      loadHistory();
    } catch (err: any) {
      setFriendlyError(toFriendlyError(err.message));
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleCheckReplies = async (forceReplan = false) => {
    if (!activeRun || isActionLoading) return;
    setIsActionLoading(true);
    setProgressText(forceReplan ? 'Finding alternative creators...' : 'Checking for creator replies...');
    setFriendlyError(null);

    try {
      const res = await fetch(`/api/agent/runs/${encodeURIComponent(activeRun.id)}/resume`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ useDemoRoster, forceReplan }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Could not refresh campaign status.');
      }
      setActiveRun(data.run);
      if (data.run.status === 'AWAITING_APPROVAL' && forceReplan) {
        setStage(2);
      }
      loadHistory();
    } catch (err: any) {
      setFriendlyError(toFriendlyError(err.message));
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSimulateReply = async (
    rec: AgentCreatorRecommendation,
    decisionStatus: 'ACCEPTED' | 'REJECTED' | 'NEGOTIATION_REQUESTED',
    quotedRateInr?: number,
    note?: string
  ) => {
    if (!rec.briefId || isActionLoading || !activeRun) return;
    setIsActionLoading(true);
    setProgressText('Updating campaign plan...');
    setFriendlyError(null);

    try {
      const res = await fetch(`/api/briefs/${encodeURIComponent(rec.briefId)}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: rec.creatorId,
          creatorName: rec.creatorName,
          decisionStatus,
          quotedRateInr,
          note,
          useDemoRoster,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Could not record response.');
      }
      const runRes = await fetch(`/api/agent/runs/${encodeURIComponent(activeRun.id)}`, {
        headers: authHeaders(),
      });
      const runData = await runRes.json();
      if (runRes.ok && runData.run) {
        setActiveRun(runData.run);
      }
      loadHistory();
    } catch (err: any) {
      setFriendlyError(toFriendlyError(err.message));
    } finally {
      setIsActionLoading(false);
    }
  };

  const activeSelectedCreators = useMemo(() => {
    if (!activeRun) return [];
    return activeRun.selectedCreators.filter((c) => !excludedSelectionIds.includes(c.creatorId));
  }, [activeRun, excludedSelectionIds]);

  const effectiveEstimatedCost = useMemo(() => {
    if (!activeRun) return 0;
    if (activeRun.requirements.collabType === 'barter') return 0;
    return activeSelectedCreators.reduce((sum, c) => sum + (c.allocatedBudgetInr || 0), 0);
  }, [activeRun, activeSelectedCreators]);

  const beginEditForCreator = (rec: AgentCreatorRecommendation) => {
    if (!activeRun) return;
    const briefApr = activeRun.pendingApprovals.find(
      (p) => p.targetCreatorId === rec.creatorId && p.actionType === 'PUBLISH_BRIEF'
    );
    const emailApr = activeRun.pendingApprovals.find(
      (p) => p.targetCreatorId === rec.creatorId && p.actionType === 'SEND_EMAIL'
    );
    const currentBrief =
      (briefApr && editedApprovalsMap[briefApr.id]?.brief) || briefApr?.payload?.brief || {};
    const currentEmail =
      (emailApr && editedApprovalsMap[emailApr.id]) || emailApr?.payload || {};

    setEditBriefTitle(currentBrief.title || `${activeRun.requirements.niche} — ${rec.creatorName}`);
    setEditBriefBody(currentBrief.description || activeRun.requirements.campaignObjective);
    setEditEmailBody(currentEmail.body || '');
    setEditingCreatorId(rec.creatorId);
  };

  const saveEditForCreator = (rec: AgentCreatorRecommendation) => {
    if (!activeRun) return;
    const briefApr = activeRun.pendingApprovals.find(
      (p) => p.targetCreatorId === rec.creatorId && p.actionType === 'PUBLISH_BRIEF'
    );
    const emailApr = activeRun.pendingApprovals.find(
      (p) => p.targetCreatorId === rec.creatorId && p.actionType === 'SEND_EMAIL'
    );

    setEditedApprovalsMap((prev) => {
      const next = { ...prev };
      if (briefApr) {
        next[briefApr.id] = {
          ...briefApr.payload,
          brief: {
            ...briefApr.payload.brief,
            title: editBriefTitle.trim(),
            description: editBriefBody.trim(),
          },
        };
      }
      if (emailApr && editEmailBody.trim()) {
        next[emailApr.id] = {
          ...emailApr.payload,
          subject: `Collaboration Brief: ${editBriefTitle.trim()}`,
          body: editEmailBody.trim(),
        };
      }
      return next;
    });
    setEditingCreatorId(null);
  };

  // ============================================================================
  // ENTRY SCREEN (Calm, Focused Business Onboarding)
  // ============================================================================
  if (!activeRun) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2 max-w-2xl">
            <h1 className="text-[28px] sm:text-[36px] font-semibold text-[#202522] tracking-tight leading-[1.15]">
              Tell us about your next campaign.
            </h1>
            <p className="text-[15px] text-[#68716B] leading-relaxed">
              Describe your goals, budget and the creators you&apos;re looking for. GenCraft takes care of matching, briefs and follow-ups.
            </p>
          </div>

          {onSwitchToManualBrief && (
            <button
              type="button"
              onClick={onSwitchToManualBrief}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#202522] transition-colors shrink-0"
            >
              Prefer a blank brief form?
            </button>
          )}
        </div>

        <form
          onSubmit={handleStartCampaign}
          className="bg-white rounded-xl border border-[#E2E6E1] p-5 sm:p-6 shadow-subtle space-y-4"
        >
          <label htmlFor="campaign-objective" className="block text-sm font-medium text-[#202522]">
            What would you like to promote?
          </label>

          <textarea
            id="campaign-objective"
            rows={4}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            placeholder="Example: Launching an oily-skin sunscreen. Need 5 Telugu creators in Andhra Pradesh & Telangana (20K–80K followers), total budget ₹30,000, 1 Reel each with 30-day usage rights in 15 days."
            className="w-full px-4 py-3 rounded-lg bg-white border border-[#E2E6E1] text-[15px] text-[#202522] leading-relaxed placeholder:text-[#68716B] focus:outline-none focus:border-[#365B4D] resize-y"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#68716B] cursor-pointer">
              <input
                type="checkbox"
                checked={useDemoRoster}
                onChange={(e) => setUseDemoRoster(e.target.checked)}
                className="rounded border-[#C8D0C7] text-[#365B4D] focus:ring-[#365B4D]"
              />
              <span>Include regional skincare demo roster (AP &amp; Telangana)</span>
            </label>

            <button
              type="submit"
              disabled={isPlanning || !objective.trim()}
              className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0"
            >
              {isPlanning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{progressText}</span>
                </>
              ) : (
                <>
                  <span>Find Creators</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>

          {friendlyError && (
            <div className="p-3 rounded-lg bg-[#F9EBEB] border border-[#E7C6C6] text-xs font-medium text-[#B54747]">
              {friendlyError}
            </div>
          )}

          <div className="pt-3 border-t border-[#E2E6E1] flex items-center gap-2 flex-wrap">
            <span className="text-xs text-[#68716B] mr-1">Examples:</span>
            {EXAMPLE_CAMPAIGNS.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => {
                  setObjective(ex.prompt);
                  setUseDemoRoster(ex.useDemo);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#F1F3EF] hover:bg-[#E7EDE8] text-[#202522] text-xs font-medium transition-colors"
              >
                {ex.label}
              </button>
            ))}
          </div>
        </form>

        {/* Recent Campaigns (Shown cleanly only when present) */}
        {historyRuns.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#202522]">Recent campaigns</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {historyRuns.slice(0, 4).map((run) => {
                const st = toFriendlyStatus(
                  run.status,
                  run.selectedCreators.some((c) => Boolean(c.creatorReplyNote))
                );
                return (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => {
                      setActiveRun(run);
                      syncStageFromRun(run);
                    }}
                    className="p-4 rounded-xl bg-white hover:border-[#C8D0C7] border border-[#E2E6E1] text-left transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusPill label={st.label} tone={st.tone} />
                      <span className="text-xs text-[#68716B]">
                        {run.selectedCreators.length} {run.selectedCreators.length === 1 ? 'creator' : 'creators'}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#202522] line-clamp-2">
                      {run.originalObjective}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // GUIDED 4-STAGE CAMPAIGN WORKSPACE
  // ============================================================================
  const req = activeRun.requirements;
  const hasReplies = activeRun.selectedCreators.some((c) => Boolean(c.creatorReplyNote));
  const friendlyStatus = toFriendlyStatus(activeRun.status, hasReplies);
  const pendingCount = activeRun.pendingApprovals.filter(
    (p) => p.status === 'PENDING' && (p.actionType === 'PUBLISH_BRIEF' || p.actionType === 'SEND_EMAIL')
  ).length;
  const relaxApproval = activeRun.pendingApprovals.find(
    (p) => p.actionType === 'RELAX_CONSTRAINT' && p.status === 'PENDING'
  );
  const hasRejectedOrShortfall =
    activeRun.selectedCreators.some((c) => c.outreachStatus === 'REJECTED') ||
    activeRun.replanCount > 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveRun(null)}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#202522] inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>New campaign</span>
          </button>

          <StatusPill label={friendlyStatus.label} tone={friendlyStatus.tone} />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onSwitchToManualBrief && (
            <button
              type="button"
              onClick={onSwitchToManualBrief}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#68716B] hover:text-[#202522]"
            >
              Manual brief form
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#202522] inline-flex items-center gap-1.5"
          >
            <History className="w-3.5 h-3.5 text-[#365B4D]" />
            <span>Recent campaigns ({historyRuns.length})</span>
          </button>
        </div>
      </div>

      {/* Recent Campaigns Switcher */}
      {showHistory && historyRuns.length > 0 && (
        <div className="bg-white rounded-xl border border-[#E2E6E1] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#202522]">Switch campaign</h2>
            <button
              type="button"
              onClick={() => setShowHistory(false)}
              className="text-xs text-[#68716B] hover:text-[#202522]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {historyRuns.map((run) => {
              const st = toFriendlyStatus(run.status, false);
              return (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => {
                    setActiveRun(run);
                    syncStageFromRun(run);
                    setShowHistory(false);
                  }}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    run.id === activeRun.id
                      ? 'border-[#365B4D] bg-[#E7EDE8]/50'
                      : 'border-[#E2E6E1] hover:bg-[#F1F3EF]'
                  }`}
                >
                  <StatusPill label={st.label} tone={st.tone} />
                  <p className="text-xs font-medium text-[#202522] line-clamp-2 mt-1.5">
                    {run.originalObjective}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Page Title & Guided 4-Step Progress Bar */}
      <PageHeader
        title={req.niche ? `${req.niche} Campaign` : 'Your Campaign'}
        subtitle={activeRun.originalObjective}
      />

      <nav aria-label="Campaign stages" className="bg-white rounded-xl border border-[#E2E6E1] p-2">
        <ol className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {(
            [
              { step: 1 as const, label: '1. Campaign details' },
              { step: 2 as const, label: '2. Recommended creators' },
              { step: 3 as const, label: '3. Review collaboration briefs' },
              { step: 4 as const, label: '4. Send and track' },
            ]
          ).map((item) => {
            const isCurrent = stage === item.step;
            const isDone = stage > item.step;
            return (
              <li key={item.step}>
                <button
                  type="button"
                  onClick={() => setStage(item.step)}
                  className={`w-full px-3 py-2 rounded-lg text-xs sm:text-[13px] font-medium text-left flex items-center justify-between gap-2 transition-colors ${
                    isCurrent
                      ? 'bg-[#E7EDE8] text-[#202522]'
                      : isDone
                        ? 'text-[#39734F] hover:bg-[#F1F3EF]'
                        : 'text-[#68716B] hover:bg-[#F1F3EF]'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  {isDone && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Friendly Live Progress / Alerts */}
      {(isPlanning || isActionLoading) && (
        <div className="p-3.5 rounded-xl bg-[#E7EDE8] border border-[#C8D6CD] text-xs font-medium text-[#202522] flex items-center gap-2.5">
          <RefreshCw className="w-4 h-4 animate-spin text-[#365B4D] shrink-0" />
          <span>{progressText}</span>
        </div>
      )}

      {friendlyError && (
        <div className="p-3.5 rounded-xl bg-[#F9EBEB] border border-[#E7C6C6] text-xs font-medium text-[#B54747] flex items-center justify-between gap-3">
          <span>{friendlyError}</span>
          <button
            type="button"
            onClick={() => setFriendlyError(null)}
            className="text-[#B54747] hover:opacity-75"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successBanner && (
        <div className="p-3.5 rounded-xl bg-[#E7EDE8] border border-[#C5DBC9] text-xs font-medium text-[#39734F] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successBanner}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* STAGE 1: CAMPAIGN DETAILS                                            */}
      {/* ==================================================================== */}
      {stage === 1 && (
        <div className="space-y-5">
          {activeRun.status === 'CLARIFICATION_REQUIRED' && activeRun.clarifications.length > 0 && (
            <form
              onSubmit={handleClarifySubmit}
              className="bg-white rounded-xl border border-[#C8D6CD] p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#365B4D] mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-base font-semibold text-[#202522]">
                    One quick detail needed before we find creators
                  </h2>
                  <p className="text-sm text-[#68716B] mt-0.5">
                    Confirm this commercial term so recommendations match what you plan to spend.
                  </p>
                </div>
              </div>

              {activeRun.clarifications.map((c) => (
                <div key={c.id} className="space-y-2">
                  <label className="block text-sm font-medium text-[#202522]">{c.question}</label>
                  <input
                    type="text"
                    required
                    value={clarificationAnswers[c.field] || ''}
                    onChange={(e) =>
                      setClarificationAnswers((prev) => ({ ...prev, [c.field]: e.target.value }))
                    }
                    placeholder="Enter amount or exchange details..."
                    className="w-full max-w-md px-3.5 py-2 rounded-lg bg-white border border-[#E2E6E1] text-sm text-[#202522]"
                  />
                  {c.suggestedOptions && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {c.suggestedOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setClarificationAnswers((prev) => ({ ...prev, [c.field]: opt }))
                          }
                          className="px-3 py-1 rounded-lg bg-[#F1F3EF] hover:bg-[#E7EDE8] text-xs font-medium text-[#202522]"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              <button
                type="submit"
                disabled={isActionLoading}
                className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-sm font-medium inline-flex items-center gap-2"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {activeRun.status === 'BLOCKED' && activeRun.selectedCreators.length === 0 && (
            <div className="bg-[#FBF3E6] rounded-xl border border-[#EAD6B3] p-5 space-y-3">
              <h2 className="text-base font-semibold text-[#202522]">
                No creators matched every requirement
              </h2>
              <p className="text-sm text-[#68716B]">
                None of the current creators fit all of your exact filters ({req.locations.join(', ') || 'location'}, {req.preferredLanguages.join(', ') || 'language'}, and follower range).
              </p>
              {relaxApproval && (
                <button
                  type="button"
                  disabled={isActionLoading}
                  onClick={() => handleRelaxConstraint(relaxApproval)}
                  className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-xs font-medium"
                >
                  Widen follower range &amp; search again
                </button>
              )}
            </div>
          )}

          {/* Clean Editable Summary of Essentials */}
          <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 sm:p-6 space-y-5">
            <h2 className="text-lg font-semibold text-[#202522]">Campaign summary</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 text-sm">
              <div>
                <span className="text-xs text-[#68716B] block">Campaign focus</span>
                <p className="font-medium text-[#202522] mt-1">{req.niche}</p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Collaboration type</span>
                <p className="font-medium text-[#202522] mt-1 capitalize">
                  {req.collabType === 'barter' ? 'Barter exchange' : 'Paid collaboration'}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Creators needed</span>
                <p className="font-medium text-[#202522] mt-1">{req.creatorCount} creators</p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">
                  {req.collabType === 'barter' ? 'Exchange' : 'Total budget'}
                </span>
                <p className="font-medium text-[#202522] mt-1">
                  {req.collabType === 'barter'
                    ? req.barterExchangeDetails || 'Product hamper'
                    : req.totalBudgetInr
                      ? `₹${req.totalBudgetInr.toLocaleString('en-IN')}`
                      : 'Not set yet'}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Location</span>
                <p className="font-medium text-[#202522] mt-1">
                  {req.locations.join(', ') || 'Across India'}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Language</span>
                <p className="font-medium text-[#202522] mt-1">
                  {req.preferredLanguages.join(', ') || 'Any'}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Deliverables</span>
                <p className="font-medium text-[#202522] mt-1">{req.deliverables.join(', ')}</p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Timeline</span>
                <p className="font-medium text-[#202522] mt-1">
                  {req.timelineLabel || (req.timelineDays ? `${req.timelineDays} days` : 'Flexible')}
                </p>
              </div>
            </div>

            {/* Expandable Advanced Terms (Level 2) */}
            <div className="pt-3 border-t border-[#E2E6E1]">
              <button
                type="button"
                onClick={() => setShowAdvancedTerms((v) => !v)}
                className="text-xs font-medium text-[#365B4D] inline-flex items-center gap-1"
              >
                <span>{showAdvancedTerms ? 'Hide' : 'Show'} advanced commercial &amp; shoot terms</span>
                {showAdvancedTerms ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showAdvancedTerms && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#202522] bg-[#F1F3EF] p-4 rounded-lg">
                  <div>
                    <span className="text-[#68716B] block">Usage rights</span>
                    <p className="font-medium mt-0.5">{req.usageRights}</p>
                  </div>
                  <div>
                    <span className="text-[#68716B] block">Follower range</span>
                    <p className="font-medium mt-0.5">
                      {req.followerMin || req.followerMax
                        ? `${req.followerMin ? `${Math.round(req.followerMin / 1000)}K` : 'Any'} – ${req.followerMax ? `${Math.round(req.followerMax / 1000)}K` : 'Any'}`
                        : 'Any follower tier'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#68716B] block">Shoot format</span>
                    <p className="font-medium mt-0.5">{req.shootRequirements || 'Pro or natural daylight phone shoot'}</p>
                  </div>
                </div>
              )}
            </div>

            {activeRun.selectedCreators.length > 0 && (
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStage(2)}
                  className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-sm font-medium inline-flex items-center gap-2"
                >
                  <span>See recommended creators ({activeSelectedCreators.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* STAGE 2: RECOMMENDED CREATORS & SIMPLIFIED BUDGET                    */}
      {/* ==================================================================== */}
      {stage === 2 && (
        <div className="space-y-6">
          {/* Calm Financial Strip */}
          <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 space-y-3">
            {req.collabType === 'barter' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <span className="text-xs text-[#68716B] block">Proposed exchange</span>
                  <p className="text-base font-semibold text-[#202522] mt-0.5 line-clamp-1">
                    {req.barterExchangeDetails || 'Product gift hamper'}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#68716B] block">Participating creators</span>
                  <p className="text-base font-semibold text-[#202522] mt-0.5">
                    {activeSelectedCreators.length} of {req.creatorCount}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#68716B] block">Shipping &amp; fulfilment</span>
                  <p className="text-sm font-medium text-[#202522] mt-0.5">
                    Products shipped before shoot (no cash payout)
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <span className="text-xs text-[#68716B] block">Total campaign budget</span>
                  <p className="text-lg font-semibold text-[#202522] mt-0.5">
                    ₹{activeRun.budgetAllocation.totalApprovedBudgetInr.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#68716B] block">Estimated cost</span>
                  <p className="text-lg font-semibold text-[#202522] mt-0.5">
                    ₹{effectiveEstimatedCost.toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#68716B] block">Remaining budget</span>
                  <p className="text-lg font-semibold text-[#39734F] mt-0.5">
                    ₹{Math.max(0, activeRun.budgetAllocation.totalApprovedBudgetInr - effectiveEstimatedCost).toLocaleString('en-IN')}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-[#68716B] block">Creators selected</span>
                  <p className="text-lg font-semibold text-[#202522] mt-0.5">
                    {activeSelectedCreators.length} of {req.creatorCount}
                  </p>
                </div>
              </div>
            )}

            {activeRun.budgetAllocation.unfulfilledCount > 0 && req.collabType === 'paid' && (
              <div className="p-3 rounded-lg bg-[#FBF3E6] border border-[#EAD6B3] text-xs text-[#202522] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  Your current budget supports {activeSelectedCreators.length} of the {req.creatorCount} requested creators. You can adjust your budget or review alternative creators.
                </span>
                <button
                  type="button"
                  onClick={() => setStage(1)}
                  className="text-[#365B4D] font-medium hover:underline shrink-0"
                >
                  Adjust details
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#202522]">
              We found {activeRun.selectedCreators.length} creators who fit your campaign
            </h2>
            <button
              type="button"
              disabled={isActionLoading}
              onClick={() => handleCheckReplies(true)}
              className="text-xs font-medium text-[#365B4D] hover:text-[#29483C] inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Find alternatives</span>
            </button>
          </div>

          {/* Marketplace Creator Recommendation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {activeRun.selectedCreators.map((rec) => {
              const matchedCreator = creators.find((c) => c.id === rec.creatorId);
              const portfolioThumb = matchedCreator?.portfolio?.[0]?.thumbnail || matchedCreator?.portfolio?.[0]?.mediaUrl;
              const isSelected = !excludedSelectionIds.includes(rec.creatorId);
              const isWhyOpen = expandedWhyIds.includes(rec.creatorId);
              const isSaved = savedCreatorIds.includes(rec.creatorId);

              return (
                <div
                  key={rec.creatorId}
                  className={`bg-white rounded-xl border transition-colors overflow-hidden flex flex-col justify-between ${
                    isSelected ? 'border-[#E2E6E1]' : 'border-[#E2E6E1] opacity-60'
                  }`}
                >
                  <div>
                    {/* Visual Portfolio Preview Focus */}
                    {portfolioThumb && (
                      <div className="aspect-[16/9] w-full bg-[#F1F3EF] overflow-hidden">
                        <img
                          src={portfolioThumb}
                          alt={matchedCreator?.portfolio?.[0]?.title || rec.creatorName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={
                              rec.avatar ||
                              matchedCreator?.avatar ||
                              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
                            }
                            alt={rec.creatorName}
                            className="w-11 h-11 rounded-full object-cover border border-[#E2E6E1] shrink-0"
                          />
                          <div className="min-w-0">
                            <h3 className="text-sm font-semibold text-[#202522] truncate">
                              {rec.creatorName}
                            </h3>
                            <p className="text-xs text-[#68716B] truncate">{rec.handle}</p>
                          </div>
                        </div>

                        {onToggleSave && (
                          <button
                            type="button"
                            onClick={() => onToggleSave(rec.creatorId)}
                            className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                              isSaved
                                ? 'bg-[#E7EDE8] border-[#C8D6CD] text-[#365B4D]'
                                : 'border-transparent text-[#68716B] hover:bg-[#F1F3EF]'
                            }`}
                            aria-label={isSaved ? 'Remove from saved' : 'Save creator'}
                          >
                            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                          </button>
                        )}
                      </div>

                      <div className="text-xs text-[#68716B] space-y-0.5">
                        <p className="text-[#202522] font-medium">
                          {rec.niche || rec.specialization} · {rec.location}
                        </p>
                        <p>
                          {rec.followersCount ? `${rec.followersCount} followers` : 'Followers not listed'}
                          {rec.languages.length > 0 ? ` · ${rec.languages.join(', ')}` : ''}
                        </p>
                      </div>

                      <p className="text-xs text-[#202522] leading-relaxed">
                        {buildFriendlyReason(rec, req)}
                      </p>

                      {/* Rate clarity: Estimated vs Confirmed vs Pending quotation */}
                      <div className="flex items-center justify-between pt-2 border-t border-[#E2E6E1] text-xs">
                        <span className="text-[#68716B]">Collaboration rate</span>
                        <span className="font-semibold text-[#202522]">
                          {rec.rateBasis === 'BARTER_EXCHANGE'
                            ? 'Barter exchange'
                            : rec.rateBasis === 'PENDING_QUOTATION'
                              ? 'Pending quotation'
                              : `₹${rec.allocatedBudgetInr.toLocaleString('en-IN')} (${rec.rateBasis === 'CONFIRMED_QUOTE' ? 'Confirmed' : 'Estimated'})`}
                        </span>
                      </div>

                      {/* Level 2 Progressive Disclosure: "Why this creator?" */}
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedWhyIds((prev) =>
                              prev.includes(rec.creatorId)
                                ? prev.filter((id) => id !== rec.creatorId)
                                : [...prev, rec.creatorId]
                            )
                          }
                          className="text-xs font-medium text-[#365B4D] inline-flex items-center gap-1"
                        >
                          <span>Why this creator?</span>
                          {isWhyOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                        {isWhyOpen && (
                          <div className="mt-2 p-3 rounded-lg bg-[#F1F3EF] text-xs text-[#68716B] space-y-1">
                            {rec.portfolioEvidence.length > 0 && (
                              <p className="text-[#202522]">
                                Recent work: {rec.portfolioEvidence.join(' · ')}
                              </p>
                            )}
                            {rec.compatibilityNotes.slice(0, 2).map((note, idx) => (
                              <p key={idx}>• {note}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="px-4 py-3 bg-[#FAFAF7] border-t border-[#E2E6E1] flex items-center justify-between gap-2">
                    {matchedCreator ? (
                      <button
                        type="button"
                        onClick={() => onSelectCreator(matchedCreator)}
                        className="text-xs font-medium text-[#202522] hover:text-[#365B4D]"
                      >
                        View profile
                      </button>
                    ) : (
                      <span className="text-xs text-[#68716B]">Demo creator</span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setExcludedSelectionIds((prev) =>
                          prev.includes(rec.creatorId)
                            ? prev.filter((id) => id !== rec.creatorId)
                            : [...prev, rec.creatorId]
                        )
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-white border-[#E2E6E1] text-[#202522] hover:bg-[#F1F3EF]'
                          : 'bg-[#E7EDE8] border-[#C8D6CD] text-[#29483C]'
                      }`}
                    >
                      {isSelected ? 'Remove' : 'Select'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStage(1)}
              className="px-4 py-2 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#202522]"
            >
              ← Back to details
            </button>
            <button
              type="button"
              disabled={activeSelectedCreators.length === 0}
              onClick={() => setStage(3)}
              className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2"
            >
              <span>Review collaboration briefs</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* STAGE 3: REVIEW COLLABORATION BRIEFS (HUMAN APPROVAL PROPOSAL)       */}
      {/* ==================================================================== */}
      {stage === 3 && (
        <div className="space-y-6">
          {/* Mandatory Proposal Overview */}
          <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#202522]">
                  Review collaboration proposal
                </h2>
                <p className="text-sm text-[#68716B] mt-0.5">
                  Check the deliverables, commercial terms, and message for each creator before sending.
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="text-xs text-[#68716B] block">Total estimated cost</span>
                <p className="text-lg font-semibold text-[#202522]">
                  {req.collabType === 'barter'
                    ? 'Barter exchange (₹0 cash)'
                    : `₹${effectiveEstimatedCost.toLocaleString('en-IN')}`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-[#F1F3EF] text-xs">
              <div>
                <span className="text-[#68716B] block">Deliverables</span>
                <p className="font-medium text-[#202522] mt-0.5">{req.deliverables.join(', ')}</p>
              </div>
              <div>
                <span className="text-[#68716B] block">Usage rights</span>
                <p className="font-medium text-[#202522] mt-0.5">{req.usageRights}</p>
              </div>
              <div>
                <span className="text-[#68716B] block">Timeline</span>
                <p className="font-medium text-[#202522] mt-0.5">
                  {req.timelineLabel || (req.timelineDays ? `${req.timelineDays} days` : 'Flexible')}
                </p>
              </div>
            </div>
          </div>

          {/* Creator Brief & Outreach Cards */}
          <div className="space-y-3">
            {activeSelectedCreators.map((rec) => {
              const briefApr = activeRun.pendingApprovals.find(
                (p) => p.targetCreatorId === rec.creatorId && p.actionType === 'PUBLISH_BRIEF'
              );
              const emailApr = activeRun.pendingApprovals.find(
                (p) => p.targetCreatorId === rec.creatorId && p.actionType === 'SEND_EMAIL'
              );
              const briefObj =
                (briefApr && editedApprovalsMap[briefApr.id]?.brief) || briefApr?.payload?.brief;
              const emailObj =
                (emailApr && editedApprovalsMap[emailApr.id]) || emailApr?.payload;
              const isEditing = editingCreatorId === rec.creatorId;

              return (
                <div
                  key={rec.creatorId}
                  className="bg-white rounded-xl border border-[#E2E6E1] p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          rec.avatar ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
                        }
                        alt={rec.creatorName}
                        className="w-10 h-10 rounded-full object-cover border border-[#E2E6E1] shrink-0"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-[#202522]">
                          {rec.creatorName} <span className="font-normal text-[#68716B]">{rec.handle}</span>
                        </h3>
                        <p className="text-xs text-[#68716B]">
                          {req.collabType === 'barter'
                            ? 'Barter exchange'
                            : rec.allocatedBudgetInr > 0
                              ? `₹${rec.allocatedBudgetInr.toLocaleString('en-IN')}`
                              : 'Pending quotation'}{' '}
                          · {rec.location}
                        </p>
                      </div>
                    </div>

                    {briefApr?.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => (isEditing ? setEditingCreatorId(null) : beginEditForCreator(rec))}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#202522] inline-flex items-center gap-1.5 self-start sm:self-auto"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{isEditing ? 'Cancel editing' : 'Edit brief & message'}</span>
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-3 pt-2 border-t border-[#E2E6E1]">
                      <div>
                        <label className="block text-xs font-medium text-[#68716B] mb-1">
                          Campaign title
                        </label>
                        <input
                          type="text"
                          value={editBriefTitle}
                          onChange={(e) => setEditBriefTitle(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E2E6E1] text-sm text-[#202522]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#68716B] mb-1">
                          Brief overview
                        </label>
                        <textarea
                          rows={3}
                          value={editBriefBody}
                          onChange={(e) => setEditBriefBody(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#E2E6E1] text-sm text-[#202522]"
                        />
                      </div>
                      {emailApr && (
                        <div>
                          <label className="block text-xs font-medium text-[#68716B] mb-1">
                            Email invitation message
                          </label>
                          <textarea
                            rows={4}
                            value={editEmailBody}
                            onChange={(e) => setEditEmailBody(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-[#E2E6E1] text-sm text-[#202522]"
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => saveEditForCreator(rec)}
                        className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-xs font-medium"
                      >
                        Save changes
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-[#68716B] space-y-1.5 pt-1">
                      <p className="font-medium text-[#202522]">
                        {briefObj?.title || `${req.niche} — ${rec.creatorName}`}
                      </p>
                      <p className="line-clamp-2 leading-relaxed">
                        {emailObj?.body || briefObj?.description || activeRun.originalObjective}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Approval Action Footer */}
          <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#202522]">
                Ready to invite {activeSelectedCreators.length} creator{activeSelectedCreators.length === 1 ? '' : 's'}?
              </p>
              <p className="text-xs text-[#68716B]">
                Approving sends your private collaboration briefs on GenCraft and prepares your email invitations.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setStage(2)}
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-xs font-medium text-[#202522]"
              >
                Change creators
              </button>

              {pendingCount > 0 ? (
                <button
                  type="button"
                  disabled={isActionLoading || activeSelectedCreators.length === 0}
                  onClick={handleApproveAndSend}
                  className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>Approve and send</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setStage(4)}
                  className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-sm font-medium"
                >
                  Go to tracking →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* STAGE 4: SEND AND TRACK                                              */}
      {/* ==================================================================== */}
      {stage === 4 && (
        <div className="space-y-6">
          {/* Calm Business Tracking Summary */}
          <div className="bg-white rounded-xl border border-[#E2E6E1] p-5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-sm">
              <div>
                <span className="text-xs text-[#68716B] block">Status</span>
                <p className="font-semibold text-[#202522] mt-0.5">{friendlyStatus.label}</p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Creators contacted</span>
                <p className="font-semibold text-[#202522] mt-0.5">
                  {activeRun.selectedCreators.filter((c) => c.outreachStatus !== 'PROPOSED' && c.outreachStatus !== 'EXCLUDED').length}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Replies received</span>
                <p className="font-semibold text-[#202522] mt-0.5">
                  {activeRun.selectedCreators.filter((c) => Boolean(c.creatorReplyNote) || c.outreachStatus === 'ACCEPTED' || c.outreachStatus === 'REJECTED').length}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Confirmed</span>
                <p className="font-semibold text-[#39734F] mt-0.5">
                  {activeRun.selectedCreators.filter((c) => c.outreachStatus === 'ACCEPTED').length}
                </p>
              </div>
              <div>
                <span className="text-xs text-[#68716B] block">Campaign budget</span>
                <p className="font-semibold text-[#202522] mt-0.5">
                  {req.collabType === 'barter'
                    ? 'Barter'
                    : `₹${activeRun.budgetAllocation.totalApprovedBudgetInr.toLocaleString('en-IN')}`}
                </p>
              </div>
            </div>
          </div>

          {/* Friendly Adaptive Replan Prompt when a creator drops out or quotes higher */}
          {(hasRejectedOrShortfall || pendingCount > 0) && activeRun.status === 'AWAITING_APPROVAL' && (
            <div className="bg-[#FBF3E6] rounded-xl border border-[#EAD6B3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-[#202522]">
                One creator is unavailable. We&apos;ve prepared an alternative for your review.
              </p>
              <button
                type="button"
                onClick={() => setStage(3)}
                className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-xs font-medium shrink-0"
              >
                Review alternative
              </button>
            </div>
          )}

          {/* Creator Response Tracking List */}
          <div className="bg-white rounded-xl border border-[#E2E6E1] divide-y divide-[#E2E6E1]">
            <div className="p-4 sm:px-5 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#202522] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#365B4D]" />
                <span>Creator outreach ({activeRun.selectedCreators.length})</span>
              </h2>
              <button
                type="button"
                disabled={isActionLoading}
                onClick={() => handleCheckReplies(false)}
                className="px-3 py-1.5 rounded-lg bg-[#F1F3EF] hover:bg-[#E7EDE8] text-xs font-medium text-[#202522] inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isActionLoading ? 'animate-spin' : ''}`} />
                <span>Check replies</span>
              </button>
            </div>

            {activeRun.selectedCreators.map((rec) => {
              const statusLabel =
                rec.outreachStatus === 'ACCEPTED'
                  ? 'Confirmed'
                  : rec.outreachStatus === 'REJECTED'
                    ? 'Unavailable'
                    : rec.outreachStatus === 'NEGOTIATION_REQUESTED'
                      ? 'Rate discussion'
                      : rec.outreachStatus === 'BRIEF_SENT' || rec.outreachStatus === 'EMAILED'
                        ? 'Invitation sent'
                        : 'Pending review';
              const tone =
                rec.outreachStatus === 'ACCEPTED'
                  ? 'success'
                  : rec.outreachStatus === 'REJECTED' || rec.outreachStatus === 'NEGOTIATION_REQUESTED'
                    ? 'warning'
                    : 'neutral';

              return (
                <div key={rec.creatorId} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={
                        rec.avatar ||
                        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
                      }
                      alt={rec.creatorName}
                      className="w-10 h-10 rounded-full object-cover border border-[#E2E6E1] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#202522]">
                        {rec.creatorName} <span className="text-[#68716B] font-normal">{rec.handle}</span>
                      </p>
                      <p className="text-xs text-[#68716B]">
                        {rec.rateBasis === 'BARTER_EXCHANGE'
                          ? 'Barter exchange'
                          : rec.allocatedBudgetInr > 0
                            ? `₹${rec.allocatedBudgetInr.toLocaleString('en-IN')}`
                            : 'Pending quotation'}
                        {rec.creatorReplyNote ? ` · Reply: “${rec.creatorReplyNote}”` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <StatusPill label={statusLabel} tone={tone} />

                    {showDemoSimulator &&
                      rec.briefId &&
                      (rec.outreachStatus === 'BRIEF_SENT' || rec.outreachStatus === 'EMAILED') && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleSimulateReply(
                                rec,
                                'ACCEPTED',
                                rec.allocatedBudgetInr,
                                'Happy to confirm within your timeline.'
                              )
                            }
                            className="px-2 py-1 rounded bg-[#E7EDE8] text-[#29483C] text-[11px] font-medium"
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSimulateReply(
                                rec,
                                'REJECTED',
                                undefined,
                                'Unavailable this week.'
                              )
                            }
                            className="px-2 py-1 rounded bg-[#F9EBEB] text-[#B54747] text-[11px] font-medium"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSimulateReply(
                                rec,
                                'NEGOTIATION_REQUESTED',
                                (rec.allocatedBudgetInr || 5000) + 5000,
                                `Requesting ₹${((rec.allocatedBudgetInr || 5000) + 5000).toLocaleString('en-IN')}.`
                              )
                            }
                            className="px-2 py-1 rounded bg-[#FBF3E6] text-[#A66B24] text-[11px] font-medium"
                          >
                            Higher rate
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Level 2 Progressive Disclosures: Activity History & Optional Demo Simulator */}
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <button
              type="button"
              onClick={() => setShowActivityHistory((v) => !v)}
              className="font-medium text-[#365B4D] inline-flex items-center gap-1"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{showActivityHistory ? 'Hide activity history' : 'View activity history'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDemoSimulator((v) => !v)}
              className="font-medium text-[#68716B] hover:text-[#202522]"
            >
              {showDemoSimulator ? 'Hide creator response tester' : 'Test creator response (demo)'}
            </button>
          </div>

          {showActivityHistory && (
            <div className="bg-white rounded-xl border border-[#E2E6E1] p-4 space-y-2.5">
              {activeRun.timeline.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#202522] font-medium">
                    {toFriendlyTimelineTitle(item.title)}
                  </span>
                  <span className="text-[#68716B] shrink-0">
                    {new Date(item.timestamp).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

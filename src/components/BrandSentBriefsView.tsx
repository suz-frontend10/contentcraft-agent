'use client';

import React, { useMemo, useState } from 'react';
import { Brief, Creator, UserAccount } from '../types';
import { SendCollabEmailModal } from './SendCollabEmailModal';
import {
  Send,
  Users,
  MessageSquare,
  Plus,
  Clock,
  IndianRupee,
  Gift,
  ArrowRight,
  X,
  RefreshCw,
  Instagram,
  ExternalLink,
  Briefcase,
  UserCheck,
  CheckCircle2,
  Film,
  Mail,
} from 'lucide-react';

interface BrandSentBriefsViewProps {
  briefs: Brief[];
  creators: Creator[];
  currentUser?: UserAccount | null;
  onNavigateToBuilder: () => void;
  onSelectCreator: (creator: Creator) => void;
  onHireDirect: (creator: Creator) => void;
  onRefreshBriefs?: () => Promise<void> | void;
  onBriefUpdated?: (updatedBrief: Brief) => void;
}

const getCollabKind = (b: Brief): 'paid' | 'barter' => {
  if (b.collabType === 'barter' || b.budget?.toLowerCase().includes('barter')) {
    return 'barter';
  }
  return 'paid';
};

const formatDateTime = (raw?: string): string => {
  if (!raw) return 'Just now';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getInstagramDmUrl = (handle?: string): string | null => {
  if (!handle) return null;
  const clean = handle.replace(/^@/, '').trim();
  return clean ? `https://www.instagram.com/${clean}/` : null;
};

export const BrandSentBriefsView: React.FC<BrandSentBriefsViewProps> = ({
  briefs,
  creators,
  currentUser,
  onNavigateToBuilder,
  onSelectCreator,
  onHireDirect,
  onRefreshBriefs,
  onBriefUpdated,
}) => {
  const [outreachFilter, setOutreachFilter] = useState<'all' | 'direct' | 'open'>('all');
  const [collabFilter, setCollabFilter] = useState<'all' | 'paid' | 'barter'>('all');
  const [repliesOnly, setRepliesOnly] = useState(false);
  const [selectedBrief, setSelectedBrief] = useState<Brief | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [emailTarget, setEmailTarget] = useState<{
    creator: {
      id?: string;
      name: string;
      handle?: string;
      avatar?: string;
      contactEmail?: string;
    };
    brief?: Brief | null;
  } | null>(null);

  const brandBriefs = useMemo(() => {
    const userId = currentUser?.id;
    const brandNames = [currentUser?.companyName, currentUser?.name]
      .filter((n): n is string => Boolean(n && n.trim()))
      .map((n) => n.trim().toLowerCase());

    return briefs.filter((b) => {
      if (!currentUser) return false;
      if (b.brandId && userId && b.brandId === userId) return true;
      if (b.brandName && brandNames.includes(b.brandName.trim().toLowerCase())) return true;
      return false;
    });
  }, [briefs, currentUser]);

  const stats = useMemo(() => {
    const directCreatorIds = new Set<string>();
    let directCount = 0;
    let openCount = 0;
    let totalReplies = 0;
    let briefsWithReplies = 0;

    for (const b of brandBriefs) {
      if (b.assignedCreatorId || b.assignedCreatorName) {
        directCount += 1;
        directCreatorIds.add(b.assignedCreatorId || b.assignedCreatorName || b.id);
      } else {
        openCount += 1;
      }

      const replies = Array.isArray(b.applicants) ? b.applicants.length : 0;
      totalReplies += replies;
      if (replies > 0) briefsWithReplies += 1;
    }

    return {
      totalSent: brandBriefs.length,
      directCount,
      openCount,
      uniqueCreatorsApproached: directCreatorIds.size,
      totalReplies,
      briefsWithReplies,
    };
  }, [brandBriefs]);

  const filteredBriefs = useMemo(() => {
    return brandBriefs.filter((b) => {
      const isDirect = Boolean(b.assignedCreatorId || b.assignedCreatorName);
      if (outreachFilter === 'direct' && !isDirect) return false;
      if (outreachFilter === 'open' && isDirect) return false;
      if (collabFilter !== 'all' && getCollabKind(b) !== collabFilter) return false;
      const replies = Array.isArray(b.applicants) ? b.applicants.length : 0;
      if (repliesOnly && replies === 0) return false;
      return true;
    });
  }, [brandBriefs, outreachFilter, collabFilter, repliesOnly]);

  const findCreator = (creatorId?: string, creatorName?: string, creatorHandle?: string): Creator | undefined => {
    return creators.find(
      (c) =>
        (creatorId && c.id === creatorId) ||
        (creatorHandle && c.handle.toLowerCase() === creatorHandle.toLowerCase()) ||
        (creatorName && c.name.toLowerCase() === creatorName.toLowerCase())
    );
  };

  const handleRefresh = async () => {
    if (!onRefreshBriefs || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshBriefs();
    } finally {
      setIsRefreshing(false);
    }
  };

  // Keep selectedBrief synced with latest briefs state after refresh
  const activeBrief = useMemo(() => {
    if (!selectedBrief) return null;
    return briefs.find((b) => b.id === selectedBrief.id) || selectedBrief;
  }, [briefs, selectedBrief]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E6E1] pb-5">
        <div>
          <p className="text-xs font-medium text-[#365B4D] mb-1.5">
            Brand outreach
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#202522] tracking-tight">
            Sent briefs &amp; creator replies
          </h1>
          <p className="text-sm text-[#68716B] mt-1">
            Review outgoing campaign briefs, direct creator responses, and counter-quotes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {onRefreshBriefs && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] text-[#202522] font-medium text-xs flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh replies'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNavigateToBuilder}
            className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white font-medium text-xs flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post a brief</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[#E7EDE8] text-[#365B4D] flex items-center justify-center shrink-0">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#68716B] block">
              Briefs sent
            </span>
            <p className="text-2xl font-semibold text-[#202522] leading-tight mt-0.5">
              {stats.totalSent}
            </p>
            <span className="text-xs text-[#68716B]">
              {stats.directCount} direct · {stats.openCount} open
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[#F1F3EF] text-[#365B4D] flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#68716B] block">
              Creators contacted
            </span>
            <p className="text-2xl font-semibold text-[#202522] leading-tight mt-0.5">
              {stats.uniqueCreatorsApproached}
            </p>
            <span className="text-xs text-[#68716B]">
              {stats.openCount > 0 ? `+ ${stats.openCount} open campaigns` : 'Direct creator outreach'}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-[#E7EDE8] text-[#39734F] flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <span className="text-xs font-medium text-[#68716B] block">
              Creator replies
            </span>
            <p className="text-2xl font-semibold text-[#202522] leading-tight mt-0.5">
              {stats.totalReplies}
            </p>
            <span className="text-xs text-[#68716B]">
              Across {stats.briefsWithReplies} {stats.briefsWithReplies === 1 ? 'campaign' : 'campaigns'}
            </span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-[#E2E6E1] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Direct vs Open */}
          <div className="flex items-center gap-1 bg-[#F1F3EF] p-1 rounded-lg border border-[#E2E6E1]">
            {([
              { id: 'all', label: 'All sent' },
              { id: 'direct', label: 'Direct' },
              { id: 'open', label: 'Open' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOutreachFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  outreachFilter === tab.id
                    ? 'bg-[#365B4D] text-white'
                    : 'text-[#68716B] hover:text-[#202522]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Paid vs Barter */}
          <div className="flex items-center gap-1 bg-[#F1F3EF] p-1 rounded-lg border border-[#E2E6E1]">
            {([
              { id: 'all', label: 'All types' },
              { id: 'paid', label: 'Paid' },
              { id: 'barter', label: 'Barter' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollabFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  collabFilter === tab.id
                    ? 'bg-white text-[#202522] border border-[#E2E6E1] shadow-xs'
                    : 'text-[#68716B] hover:text-[#202522]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setRepliesOnly((prev) => !prev)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
            repliesOnly
              ? 'bg-[#E7EDE8] border-[#365B4D]/40 text-[#29483C]'
              : 'bg-white border-[#E2E6E1] text-[#68716B] hover:text-[#202522]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>With replies only</span>
        </button>
      </div>

      {/* Sent Briefs Grid */}
      {filteredBriefs.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E6E1] p-12 text-center space-y-3">
          <Send className="w-7 h-7 text-[#365B4D] mx-auto" />
          <h3 className="text-sm font-semibold text-[#202522]">
            {brandBriefs.length === 0 ? 'No briefs sent yet' : 'No briefs match these filters'}
          </h3>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            {brandBriefs.length === 0
              ? 'Send a direct brief from any creator profile or publish an open campaign to track creator replies here.'
              : 'Adjust the filters above or refresh to check for new creator replies.'}
          </p>
          <div className="pt-1 flex items-center justify-center gap-2.5">
            {brandBriefs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setOutreachFilter('all');
                  setCollabFilter('all');
                  setRepliesOnly(false);
                }}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition-colors"
              >
                Reset Filters
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateToBuilder}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
            >
              + Post a Brief
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredBriefs.map((brief) => {
            const kind = getCollabKind(brief);
            const applicants = Array.isArray(brief.applicants) ? brief.applicants : [];
            const isDirect = Boolean(brief.assignedCreatorId || brief.assignedCreatorName);
            const targetCreator = isDirect
              ? findCreator(brief.assignedCreatorId, brief.assignedCreatorName)
              : undefined;

            return (
              <div
                key={brief.id}
                onClick={() => setSelectedBrief(brief)}
                className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-rose-300 dark:hover:border-rose-500/40 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-3.5">
                  {/* Top Badges Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isDirect ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 text-[11px] font-bold">
                          <UserCheck className="w-3 h-3" />
                          <span>Sent to {brief.assignedCreatorName || targetCreator?.name || 'Creator'}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold">
                          <Users className="w-3 h-3" />
                          <span>Open Campaign</span>
                        </span>
                      )}

                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          kind === 'barter'
                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                            : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                        }`}
                      >
                        {kind === 'barter' ? 'Barter Collab' : `Paid · ${brief.budget}`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {Array.isArray(brief.emailedOutreach) && brief.emailedOutreach.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 text-[10px] font-bold">
                          <Mail className="w-3 h-3" />
                          <span>Emailed</span>
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                          applicants.length > 0
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                            : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        {applicants.length > 0
                          ? `${applicants.length} ${applicants.length === 1 ? 'Reply' : 'Replies'}`
                          : 'Awaiting Reply'}
                      </span>
                    </div>
                  </div>

                  {/* Title & Sent Brief Message */}
                  <div>
                    <h3 className="font-bold text-base text-zinc-950 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors leading-snug line-clamp-1">
                      {brief.title}
                    </h3>
                    <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mt-1">
                      Deliverable: {brief.deliverableSummary || brief.deliverables?.[0] || brief.contentType}
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
                      {brief.description}
                    </p>
                  </div>

                  {/* Replies Preview */}
                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 block">
                      Creator Replies
                    </span>
                    {applicants.length === 0 ? (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {isDirect
                          ? `Delivered to ${brief.assignedCreatorName || 'creator'} — waiting for their reply.`
                          : 'No creator replies yet.'}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {applicants.slice(0, 2).map((app, idx) => (
                          <div
                            key={`${app.creatorId}-${idx}`}
                            className="p-2.5 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-zinc-950 dark:text-white truncate">
                                {app.creatorName}{' '}
                                {app.creatorHandle && (
                                  <span className="font-normal text-zinc-500 dark:text-zinc-400">
                                    {app.creatorHandle}
                                  </span>
                                )}
                              </span>
                              <span className="text-[10px] text-zinc-500 shrink-0">
                                {formatDateTime(app.appliedAt)}
                              </span>
                            </div>
                            <p className="text-zinc-700 dark:text-zinc-300 mt-1 line-clamp-2">
                              {app.note?.trim()
                                ? `"${app.note.trim()}"`
                                : 'Interested in collaborating on this campaign.'}
                            </p>
                          </div>
                        ))}
                        {applicants.length > 2 && (
                          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 block">
                            +{applicants.length - 2} more {applicants.length - 2 === 1 ? 'reply' : 'replies'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="pt-3.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-zinc-600 dark:text-zinc-400">
                    <Clock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    <span>{brief.campaignTimeline || brief.deadline}</span>
                  </span>

                  <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400 group-hover:translate-x-0.5 transition-transform">
                    <span>View Brief &amp; Replies</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sent Brief & Creator Replies Modal */}
      {activeBrief && (() => {
        const kind = getCollabKind(activeBrief);
        const applicants = Array.isArray(activeBrief.applicants) ? activeBrief.applicants : [];
        const isDirect = Boolean(activeBrief.assignedCreatorId || activeBrief.assignedCreatorName);
        const approachedCreator = isDirect
          ? findCreator(activeBrief.assignedCreatorId, activeBrief.assignedCreatorName)
          : undefined;
        const notes = [activeBrief.productRequirement, activeBrief.shootType].filter(
          (n): n is string => Boolean(n && n.trim())
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
            onClick={() => setSelectedBrief(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-zinc-100 dark:border-zinc-800 flex items-start justify-between gap-3 sticky top-0 bg-white dark:bg-[#121215] z-10">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        kind === 'barter'
                          ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                          : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                      }`}
                    >
                      {kind === 'barter' ? 'Barter Collab' : `Paid · ${activeBrief.budget}`}
                    </span>
                    {isDirect && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
                        Sent to {activeBrief.assignedCreatorName || approachedCreator?.name || 'Creator'}
                      </span>
                    )}
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Sent {formatDateTime(activeBrief.createdAt)}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white leading-snug mt-1">
                    {activeBrief.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedBrief(null)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                  aria-label="Close sent brief details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-6">
                {/* Direct Approached Creator Quick Card */}
                {approachedCreator && (
                  <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={approachedCreator.avatar}
                        alt={approachedCreator.name}
                        className="w-10 h-10 rounded-full object-cover border border-rose-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                          Approached Creator: {approachedCreator.name}
                        </p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                          {approachedCreator.handle} · {approachedCreator.specialization}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {getInstagramDmUrl(approachedCreator.handle) && (
                        <a
                          href={getInstagramDmUrl(approachedCreator.handle)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Instagram className="w-3.5 h-3.5" />
                          <span>IG DM</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setEmailTarget({
                            creator: {
                              id: approachedCreator.id,
                              name: approachedCreator.name,
                              handle: approachedCreator.handle,
                              avatar: approachedCreator.avatar,
                              contactEmail: approachedCreator.contactEmail,
                            },
                            brief: activeBrief,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Mail className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        <span>Email Creator</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBrief(null);
                          onSelectCreator(approachedCreator);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold transition-colors"
                      >
                        View Profile
                      </button>
                    </div>
                  </div>
                )}

                {/* Section 1: Creator Replies */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      <span>Creator Replies ({applicants.length})</span>
                    </h4>
                  </div>

                  {applicants.length === 0 ? (
                    <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
                      {isDirect
                        ? `Your brief is live in ${activeBrief.assignedCreatorName || 'the creator'}'s Campaign Briefs feed. Their reply will appear here once they respond.`
                        : 'No creators have replied to this brief yet.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {applicants.map((app, idx) => {
                        const creatorObj = findCreator(
                          app.creatorId,
                          app.creatorName,
                          app.creatorHandle
                        );
                        const igUrl = getInstagramDmUrl(app.creatorHandle || creatorObj?.handle);

                        return (
                          <div
                            key={`${app.creatorId}-${idx}`}
                            className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {creatorObj?.avatar ? (
                                  <img
                                    src={creatorObj.avatar}
                                    alt={app.creatorName}
                                    className="w-8 h-8 rounded-full object-cover border border-zinc-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 flex items-center justify-center font-bold text-xs shrink-0">
                                    {app.creatorName.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-zinc-950 dark:text-white truncate">
                                    {app.creatorName}{' '}
                                    {app.creatorHandle && (
                                      <span className="font-normal text-zinc-500 dark:text-zinc-400">
                                        {app.creatorHandle}
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                    Replied {formatDateTime(app.appliedAt)}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                {igUrl && (
                                  <a
                                    href={igUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                                  >
                                    <Instagram className="w-3 h-3" />
                                    <span>IG DM</span>
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEmailTarget({
                                      creator: {
                                        id: app.creatorId,
                                        name: app.creatorName,
                                        handle: app.creatorHandle || creatorObj?.handle,
                                        avatar: creatorObj?.avatar,
                                        contactEmail: creatorObj?.contactEmail,
                                      },
                                      brief: activeBrief,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                                >
                                  <Mail className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                  <span>Email</span>
                                </button>
                                {creatorObj && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedBrief(null);
                                        onSelectCreator(creatorObj);
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 text-[11px] font-semibold transition-colors"
                                    >
                                      Profile
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedBrief(null);
                                        onHireDirect(creatorObj);
                                      }}
                                      className="px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors"
                                    >
                                      <Briefcase className="w-3 h-3" />
                                      <span>Collaborate</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="p-3 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line">
                              {app.note?.trim()
                                ? app.note.trim()
                                : 'Creator applied and expressed interest in collaborating on this campaign.'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Section 2: How Your Brief Appears on the Creator Side */}
                <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800 space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    <span>Brief Sent (Creator-Side View)</span>
                  </h4>

                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs sm:text-sm">
                    <p className="text-zinc-950 dark:text-white font-bold">
                      Deliverable:{' '}
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        {activeBrief.deliverableSummary ||
                          activeBrief.deliverables?.[0] ||
                          activeBrief.contentType}
                      </span>
                    </p>
                    {activeBrief.usageRightsNote && (
                      <p className="text-rose-700 dark:text-rose-300 font-semibold text-xs">
                        {activeBrief.usageRightsNote}
                      </p>
                    )}
                    {kind === 'barter' && activeBrief.barterExchange && (
                      <p className="text-amber-800 dark:text-amber-300 font-semibold text-xs">
                        Barter Exchange: {activeBrief.barterExchange}
                      </p>
                    )}
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 block mb-1.5">
                      Campaign Message
                    </span>
                    <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line">
                      {activeBrief.description}
                    </p>
                  </div>

                  {notes.length > 0 && (
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 block mb-1.5">
                        Please Note
                      </span>
                      <ul className="bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-1.5 text-xs">
                        {notes.map((n, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-zinc-900 dark:text-zinc-100 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
                            <span>{n}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeBrief.reelExpectations && activeBrief.reelExpectations.length > 0 && (
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 block mb-1.5">
                        In-Depth Reel Direction
                      </span>
                      <ul className="bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-1.5 text-xs">
                        {activeBrief.reelExpectations.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2 text-zinc-900 dark:text-zinc-100 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        Campaign Timeline
                      </span>
                      <p className="text-xs font-bold text-zinc-950 dark:text-white mt-1">
                        {activeBrief.campaignTimeline || activeBrief.deadline}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5">
                        {kind === 'barter' ? (
                          <Gift className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <IndianRupee className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {kind === 'barter' ? 'Exchange Terms' : 'Payment Timeline'}
                      </span>
                      <p className="text-xs font-bold text-zinc-950 dark:text-white mt-1">
                        {activeBrief.paymentTimeline ||
                          (kind === 'barter'
                            ? 'Barter Exchange — Product shipped free'
                            : '100% Within 7 Days of Live Reel Link')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Email Follow-up Log if Sent */}
                {Array.isArray(activeBrief.emailedOutreach) && activeBrief.emailedOutreach.length > 0 && (
                  <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Direct Email Log ({activeBrief.emailedOutreach.length})</span>
                    </span>
                    <div className="space-y-1.5">
                      {activeBrief.emailedOutreach.map((entry, idx) => (
                        <div
                          key={idx}
                          className="px-3 py-2 rounded-lg bg-indigo-50/60 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/20 text-xs flex items-center justify-between gap-2"
                        >
                          <span className="text-zinc-800 dark:text-zinc-200 truncate">
                            Sent to <strong>{entry.creatorName || 'Creator'}</strong>
                            {entry.recipientEmail ? ` (${entry.recipientEmail})` : ''}
                          </span>
                          <span className="text-[11px] text-zinc-500 shrink-0">
                            {formatDateTime(entry.sentAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {emailTarget && (
        <SendCollabEmailModal
          creator={emailTarget.creator}
          brief={emailTarget.brief}
          currentUser={currentUser}
          onClose={() => setEmailTarget(null)}
          onEmailSent={(res) => {
            if (res.updatedBrief) {
              onBriefUpdated?.(res.updatedBrief);
              setSelectedBrief(res.updatedBrief);
            } else {
              onRefreshBriefs?.();
            }
          }}
        />
      )}
    </div>
  );
};

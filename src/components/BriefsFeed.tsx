'use client';

import React, { useEffect, useState } from 'react';
import { Brief, UserAccount } from '../types';
import {
  Briefcase,
  Clock,
  IndianRupee,
  UserCheck,
  CheckCircle2,
  Plus,
  ArrowRight,
  X,
  Send,
  Gift,
  Film
} from 'lucide-react';

interface BriefsFeedProps {
  briefs: Brief[];
  currentUser?: UserAccount | null;
  onNavigateToBuilder: () => void;
  onExploreMatchingCreators: (tools: string[]) => void;
  onOpenExplainableMatch?: (brief: Brief) => void;
  onBriefUpdated?: (updatedBrief: Brief) => void;
  activeFeedTab?: 'all' | 'applied';
  onChangeFeedTab?: (tab: 'all' | 'applied') => void;
}

export const BriefsFeed: React.FC<BriefsFeedProps> = ({
  briefs,
  currentUser,
  onNavigateToBuilder,
  onBriefUpdated,
  activeFeedTab,
  onChangeFeedTab,
}) => {
  const [collabFilter, setCollabFilter] = useState<'all' | 'paid' | 'barter'>('all');
  const [filterType, setFilterType] = useState('all');
  const [scopeTab, setScopeTab] = useState<'all' | 'assigned' | 'applied'>(
    activeFeedTab === 'applied' ? 'applied' : 'all'
  );
  const [selectedBrief, setSelectedBrief] = useState<Brief | null>(null);
  const [pitchNote, setPitchNote] = useState('');
  const [decisionStatus, setDecisionStatus] = useState<'INTERESTED' | 'ACCEPTED' | 'REJECTED' | 'NEGOTIATION_REQUESTED'>('INTERESTED');
  const [quotedRateInr, setQuotedRateInr] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [locallyAppliedIds, setLocallyAppliedIds] = useState<string[]>([]);

  useEffect(() => {
    if (activeFeedTab === 'applied') {
      setScopeTab('applied');
    } else if (activeFeedTab === 'all') {
      setScopeTab((prev) => (prev === 'applied' ? 'all' : prev));
    }
  }, [activeFeedTab]);

  const hasCreatorApplied = (brief: Brief) => {
    if (locallyAppliedIds.includes(brief.id)) return true;
    if (!currentUser || !Array.isArray(brief.applicants)) return false;
    return brief.applicants.some((a) => a.creatorId === currentUser.id);
  };

  const getCollabKind = (b: Brief): 'paid' | 'barter' => {
    if (b.collabType === 'barter' || b.budget?.toLowerCase().includes('barter')) {
      return 'barter';
    }
    return 'paid';
  };

  const filteredBriefs = briefs.filter((b) => {
    if (b.visibility === 'private') {
      const isAssigned =
        currentUser &&
        (b.assignedCreatorId === currentUser.id ||
          b.assignedCreatorName?.toLowerCase() === currentUser.name?.toLowerCase());
      const isBrandAuthor =
        currentUser &&
        (b.brandId === currentUser.id ||
          b.brandName?.toLowerCase() === currentUser.name?.toLowerCase() ||
          b.brandName?.toLowerCase() === currentUser.companyName?.toLowerCase());
      if (!isAssigned && !isBrandAuthor) return false;
    }

    if (scopeTab === 'assigned') {
      const isAssigned =
        currentUser &&
        (b.assignedCreatorId === currentUser.id ||
          b.assignedCreatorName?.toLowerCase() === currentUser.name?.toLowerCase());
      if (!isAssigned) return false;
    }

    if (scopeTab === 'applied') {
      if (!hasCreatorApplied(b)) return false;
    }

    if (collabFilter !== 'all' && getCollabKind(b) !== collabFilter) {
      return false;
    }

    if (filterType !== 'all' && !b.contentType.toLowerCase().includes(filterType.toLowerCase())) {
      return false;
    }

    return true;
  });

  const handleOpenBrief = (brief: Brief) => {
    setSelectedBrief(brief);
    setPitchNote('');
    setDecisionStatus('INTERESTED');
    setQuotedRateInr('');
    setApplyError(null);
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBrief || !currentUser || isApplying) return;

    setIsApplying(true);
    setApplyError(null);

    try {
      const parsedQuote = quotedRateInr ? Number(quotedRateInr.replace(/[^\d.]/g, '')) : undefined;
      const res = await fetch(`/api/briefs/${encodeURIComponent(selectedBrief.id)}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: currentUser.id,
          creatorName: currentUser.name,
          creatorHandle: currentUser.handle,
          note: pitchNote,
          decisionStatus,
          quotedRateInr: parsedQuote && Number.isFinite(parsedQuote) ? parsedQuote : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Failed to apply to campaign.');
      }

      setLocallyAppliedIds((prev) =>
        prev.includes(selectedBrief.id) ? prev : [...prev, selectedBrief.id]
      );

      if (data.brief) {
        setSelectedBrief(data.brief);
        onBriefUpdated?.(data.brief);
      }
      setPitchNote('');
    } catch (err: any) {
      setApplyError(err.message || 'Could not submit application.');
    } finally {
      setIsApplying(false);
    }
  };

  const buildNotesList = (brief: Brief) => {
    const notes: string[] = [];
    if (brief.productRequirement) notes.push(brief.productRequirement);
    if (brief.shootType) notes.push(brief.shootType);
    return notes;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in space-y-6">
      {/* Clean Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E2E6E1] pb-5">
        <div>
          <p className="text-xs font-medium text-[#365B4D] mb-1.5">
            {scopeTab === 'applied' ? 'Creator applications' : 'Open collaborations'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[#202522] tracking-tight">
            {scopeTab === 'applied' ? 'My Applications' : 'Explore Campaigns'}
          </h1>
          <p className="text-sm text-[#68716B] mt-1">
            {scopeTab === 'applied'
              ? 'Campaign briefs you have responded to or submitted quotes for.'
              : 'Review brand campaign briefs, deliverables, and budgets, then apply directly.'}
          </p>
        </div>

        {currentUser?.role !== 'creator' && (
          <button
            onClick={onNavigateToBuilder}
            className="px-4 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white font-medium text-xs flex items-center gap-1.5 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post a brief</span>
          </button>
        )}
      </div>

      {/* Filter Bar: Paid vs Barter Collabs + Scope + Format */}
      <div className="bg-white rounded-xl border border-[#E2E6E1] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Separate Paid & Barter Tabs */}
          <div className="flex items-center gap-1 bg-[#F1F3EF] p-1 rounded-lg border border-[#E2E6E1] flex-wrap">
            <button
              type="button"
              onClick={() => setCollabFilter('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                collabFilter === 'all'
                  ? 'bg-white text-[#202522] shadow-xs border border-[#E2E6E1]'
                  : 'text-[#68716B] hover:text-[#202522]'
              }`}
            >
              All collabs
            </button>
            <button
              type="button"
              onClick={() => setCollabFilter('paid')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1 ${
                collabFilter === 'paid'
                  ? 'bg-[#365B4D] text-white'
                  : 'text-[#68716B] hover:text-[#202522]'
              }`}
            >
              <IndianRupee className="w-3 h-3" />
              <span>Paid</span>
            </button>
            <button
              type="button"
              onClick={() => setCollabFilter('barter')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1 ${
                collabFilter === 'barter'
                  ? 'bg-[#365B4D] text-white'
                  : 'text-[#68716B] hover:text-[#202522]'
              }`}
            >
              <Gift className="w-3 h-3" />
              <span>Barter</span>
            </button>
          </div>

          <span className="text-xs font-medium text-[#68716B] px-1">
            {filteredBriefs.length} {filteredBriefs.length === 1 ? 'campaign' : 'campaigns'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E2E6E1]">
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar text-xs">
            {['all', 'Reels', 'Carousel', 'Stories', 'UGC'].map((ft) => (
              <button
                key={ft}
                type="button"
                onClick={() => setFilterType(ft)}
                className={`px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  filterType === ft
                    ? 'bg-[#E7EDE8] text-[#29483C] border-[#365B4D]/30'
                    : 'bg-white text-[#68716B] border-[#E2E6E1] hover:border-[#365B4D]/40 hover:text-[#202522]'
                }`}
              >
                {ft === 'all' ? 'All formats' : ft}
              </button>
            ))}
          </div>

          {currentUser?.role === 'creator' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const next = scopeTab === 'assigned' ? 'all' : 'assigned';
                  setScopeTab(next);
                  onChangeFeedTab?.('all');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                  scopeTab === 'assigned'
                    ? 'bg-[#E7EDE8] border-[#365B4D]/40 text-[#29483C]'
                    : 'bg-white border-[#E2E6E1] text-[#68716B] hover:text-[#202522]'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Direct invitations</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = scopeTab === 'applied' ? 'all' : 'applied';
                  setScopeTab(next);
                  onChangeFeedTab?.(next === 'applied' ? 'applied' : 'all');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
                  scopeTab === 'applied'
                    ? 'bg-[#E7EDE8] border-[#365B4D]/40 text-[#29483C]'
                    : 'bg-white border-[#E2E6E1] text-[#68716B] hover:text-[#202522]'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>My applications</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Brief Cards Grid */}
      {filteredBriefs.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E6E1] p-12 text-center space-y-3">
          <Briefcase className="w-7 h-7 text-[#365B4D] mx-auto" />
          <h3 className="text-sm font-semibold text-[#202522]">
            {scopeTab === 'applied' ? 'No submitted applications yet' : 'No matching campaign briefs'}
          </h3>
          <p className="text-xs text-[#68716B] max-w-sm mx-auto">
            {scopeTab === 'applied'
              ? 'Once you apply or respond to a brand campaign, it will appear here for tracking.'
              : 'Try adjusting your format or collaboration type filters.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setCollabFilter('all');
              setScopeTab('all');
              setFilterType('all');
              onChangeFeedTab?.('all');
            }}
            className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-xs font-medium transition-colors"
          >
            Explore all campaigns
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredBriefs.map((brief) => {
            const isApplied = hasCreatorApplied(brief);
            const kind = getCollabKind(brief);
            const notes = buildNotesList(brief);
            const deliverableText = brief.deliverableSummary || brief.deliverables?.[0] || brief.contentType;
            const campaignTimelineText = brief.campaignTimeline || brief.deadline;
            const paymentTimelineText =
              brief.paymentTimeline ||
              (kind === 'barter'
                ? 'Barter Exchange — Product shipped free'
                : '50% Advance · 50% Within 48h of Live Post');

            return (
              <div
                key={brief.id}
                onClick={() => handleOpenBrief(brief)}
                className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-rose-300 dark:hover:border-rose-500/40 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-3.5">
                  {/* Collab Type + Brand Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-center font-bold text-xs shrink-0">
                        {brief.brandName.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400 block">
                          Brand: {brief.brandName}
                        </span>
                        <h3 className="font-bold text-base text-zinc-950 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors leading-snug line-clamp-1">
                          {brief.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                          kind === 'barter'
                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                            : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                        }`}
                      >
                        {kind === 'barter' ? 'Barter Collab' : `Paid · ${brief.budget}`}
                      </span>
                      {brief.assignedCreatorName && (
                        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Assigned
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Deliverable & Usage Note */}
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 space-y-1 text-xs">
                    <p className="text-zinc-950 dark:text-white font-bold">
                      Deliverable: <span className="font-semibold text-zinc-800 dark:text-zinc-200">{deliverableText}</span>
                    </p>
                    {brief.usageRightsNote && (
                      <p className="text-rose-700 dark:text-rose-300 font-semibold">
                        {brief.usageRightsNote}
                      </p>
                    )}
                    {kind === 'barter' && brief.barterExchange && (
                      <p className="text-amber-800 dark:text-amber-300 font-semibold">
                        Exchange: {brief.barterExchange}
                      </p>
                    )}
                  </div>

                  {/* Please Note Bullets */}
                  {notes.length > 0 && (
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-200 block mb-1">
                        Please Note:
                      </span>
                      <ul className="space-y-1 text-xs">
                        {notes.map((n, i) => (
                          <li key={i} className="flex items-start gap-2 text-zinc-800 dark:text-zinc-200 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
                            <span>{n}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Timelines Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-200 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                        Campaign Timeline
                      </span>
                      <p className="font-semibold text-zinc-800 dark:text-zinc-300 mt-0.5 line-clamp-1">
                        {campaignTimelineText}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 text-xs">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-200 flex items-center gap-1">
                        {kind === 'barter' ? (
                          <Gift className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <IndianRupee className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        )}
                        {kind === 'barter' ? 'Exchange Terms' : 'Payment Timeline'}
                      </span>
                      <p className="font-semibold text-zinc-800 dark:text-zinc-300 mt-0.5 line-clamp-1">
                        {paymentTimelineText}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="pt-3.5 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-200">
                    <Film className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                    <span>{brief.reelExpectations?.length ? 'Full Reel brief included' : brief.contentType}</span>
                  </span>

                  {isApplied ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Applied</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenBrief(brief);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold transition-colors shadow-sm"
                    >
                      <span>View Reel Brief &amp; Apply</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Campaign Detail & Apply Modal (Structured Brand Brief Format) */}
      {selectedBrief && (() => {
        const kind = getCollabKind(selectedBrief);
        const notes = buildNotesList(selectedBrief);

        return (
          <div
            className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
            onClick={() => setSelectedBrief(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              {/* Modal Header */}
              <div className="p-5 sm:p-6 border-b border-zinc-100 dark:border-zinc-800 flex items-start justify-between gap-3 sticky top-0 bg-white dark:bg-[#121215] z-10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-center justify-center font-bold text-xs shrink-0">
                    {selectedBrief.brandName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wide">
                        Brand: {selectedBrief.brandName}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          kind === 'barter'
                            ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                            : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                        }`}
                      >
                        {kind === 'barter' ? 'Barter Collab' : `Paid · ${selectedBrief.budget}`}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-zinc-950 dark:text-white leading-snug mt-0.5">
                      {selectedBrief.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedBrief(null)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                  aria-label="Close campaign details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 space-y-5">
                {/* Deliverable & Usage Note Box */}
                <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs sm:text-sm">
                  <div>
                    <span className="font-bold text-zinc-950 dark:text-white block">Deliverable:</span>
                    <p className="text-zinc-800 dark:text-zinc-200 font-semibold mt-0.5">
                      {selectedBrief.deliverableSummary ||
                        selectedBrief.deliverables?.[0] ||
                        selectedBrief.contentType}
                    </p>
                  </div>
                  {selectedBrief.usageRightsNote && (
                    <p className="text-rose-700 dark:text-rose-300 font-semibold text-xs">
                      {selectedBrief.usageRightsNote}
                    </p>
                  )}
                  {kind === 'barter' && selectedBrief.barterExchange && (
                    <p className="text-amber-800 dark:text-amber-300 font-semibold text-xs">
                      Barter Exchange: {selectedBrief.barterExchange}
                    </p>
                  )}
                </div>

                {/* Please Note Bullets (Product Purchase & Shoot Style) */}
                {notes.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white mb-2">
                      Please Note:
                    </h4>
                    <ul className="bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5 space-y-2 text-xs sm:text-sm">
                      {notes.map((n, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-zinc-900 dark:text-zinc-100 font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-2 shrink-0" />
                          <span>{n}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Brand Message / Overview */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white mb-1.5">
                    Campaign Message
                  </h4>
                  <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-line">
                    {selectedBrief.description}
                  </p>
                </div>

                {/* In-Depth Reel Expectations */}
                {selectedBrief.reelExpectations && selectedBrief.reelExpectations.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white mb-2">
                      In-Depth Reel Direction &amp; Expectations
                    </h4>
                    <ul className="bg-zinc-50 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2 text-xs sm:text-sm">
                      {selectedBrief.reelExpectations.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-zinc-900 dark:text-zinc-100 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-2 shrink-0" />
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Timelines Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                      Campaign Timeline
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white mt-1">
                      {selectedBrief.campaignTimeline || selectedBrief.deadline}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-900 dark:text-zinc-200 flex items-center gap-1.5">
                      {kind === 'barter' ? (
                        <Gift className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <IndianRupee className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {kind === 'barter' ? 'Barter Exchange Terms' : 'Payment Timeline'}
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-white mt-1">
                      {selectedBrief.paymentTimeline ||
                        (kind === 'barter'
                          ? 'Product shipped free (No cash payout)'
                          : '50% Advance · 50% Within 48h of Live Post')}
                    </p>
                  </div>
                </div>

                {/* Creator Application Form */}
                {currentUser?.role === 'creator' && (
                  <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800">
                    {hasCreatorApplied(selectedBrief) ? (
                      <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          You have applied to this {kind === 'barter' ? 'barter collaboration' : 'campaign'}. {selectedBrief.brandName} can review your interest and reach out on Instagram DM.
                        </span>
                      </div>
                    ) : (
                      <form onSubmit={handleApply} className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white">
                            Respond / Show Interest
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {([
                              { id: 'INTERESTED', label: 'Interested' },
                              { id: 'ACCEPTED', label: 'Accept Brief' },
                              { id: 'NEGOTIATION_REQUESTED', label: 'Quote Rate' },
                              { id: 'REJECTED', label: 'Decline' },
                            ] as const).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setDecisionStatus(opt.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                  decisionStatus === opt.id
                                    ? 'bg-rose-600 text-white border-rose-600'
                                    : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {decisionStatus === 'NEGOTIATION_REQUESTED' && (
                          <input
                            type="text"
                            value={quotedRateInr}
                            onChange={(e) => setQuotedRateInr(e.target.value)}
                            placeholder="Proposed rate in ₹ (e.g. 8500)"
                            className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
                          />
                        )}
                        <textarea
                          value={pitchNote}
                          onChange={(e) => setPitchNote(e.target.value)}
                          rows={3}
                          placeholder={
                            kind === 'barter'
                              ? 'Confirm interest in the barter exchange, shipping city/availability, or Reel idea...'
                              : 'Confirm availability, pro/phone shoot setup, or similar brand Reel note...'
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
                        />

                        {applyError && (
                          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                            {applyError}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-2.5">
                          <button
                            type="button"
                            onClick={() => setSelectedBrief(null)}
                            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white border border-zinc-200 dark:border-zinc-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isApplying}
                            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {isApplying ? 'Submitting...' : 'Apply to Campaign'}
                            </span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

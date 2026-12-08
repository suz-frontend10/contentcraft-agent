'use client';

import React from 'react';
import { Clock, RefreshCw, Users } from 'lucide-react';
import { AgentCreatorRecommendation, AgentRunRecord } from '../types/agent';
import { StatusPill } from './ui/EditorialPrimitives';

interface AgentTrackingStageProps {
  activeRun: AgentRunRecord;
  friendlyStatus: { label: string; tone: 'neutral' | 'accent' | 'success' | 'warning' | 'error' };
  hasRejectedOrShortfall: boolean;
  pendingCount: number;
  isActionLoading: boolean;
  showDemoSimulator: boolean;
  showActivityHistory: boolean;
  onSetStage3: () => void;
  onCheckReplies: (forceReplan: boolean) => void;
  onSimulateReply: (
    rec: AgentCreatorRecommendation,
    decisionStatus: 'ACCEPTED' | 'REJECTED' | 'NEGOTIATION_REQUESTED',
    quotedRateInr?: number,
    note?: string
  ) => void;
  onToggleActivityHistory: () => void;
  onToggleDemoSimulator: () => void;
  toFriendlyTimelineTitle: (title: string) => string;
}

export const AgentTrackingStage: React.FC<AgentTrackingStageProps> = ({
  activeRun,
  friendlyStatus,
  hasRejectedOrShortfall,
  pendingCount,
  isActionLoading,
  showDemoSimulator,
  showActivityHistory,
  onSetStage3,
  onCheckReplies,
  onSimulateReply,
  onToggleActivityHistory,
  onToggleDemoSimulator,
  toFriendlyTimelineTitle,
}) => {
  const req = activeRun.requirements;

  return (
    <div className="space-y-6">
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

      {(hasRejectedOrShortfall || pendingCount > 0) && activeRun.status === 'AWAITING_APPROVAL' && (
        <div className="bg-[#FBF3E6] rounded-xl border border-[#EAD6B3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-[#202522]">
            One creator is unavailable. We&apos;ve prepared an alternative for your review.
          </p>
          <button
            type="button"
            onClick={onSetStage3}
            className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white text-xs font-medium shrink-0"
          >
            Review alternative
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E2E6E1] divide-y divide-[#E2E6E1]">
        <div className="p-4 sm:px-5 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#202522] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#365B4D]" />
            <span>Creator outreach ({activeRun.selectedCreators.length})</span>
          </h2>
          <button
            type="button"
            disabled={isActionLoading}
            onClick={() => onCheckReplies(false)}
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
                          onSimulateReply(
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
                          onSimulateReply(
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
                          onSimulateReply(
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

      <div className="flex flex-wrap items-center gap-5 text-xs">
        <button
          type="button"
          onClick={onToggleActivityHistory}
          className="font-medium text-[#365B4D] inline-flex items-center gap-1"
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{showActivityHistory ? 'Hide activity history' : 'View activity history'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleDemoSimulator}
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
  );
};

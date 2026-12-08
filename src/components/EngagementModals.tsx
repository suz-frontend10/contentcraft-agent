'use client';

import React from 'react';
import { Upload, CheckCircle2, XCircle, AlertTriangle, X } from 'lucide-react';
import { Brief, EngagementRecord } from '../types';

interface EngagementModalsProps {
  selectedEngagement: EngagementRecord | null;
  selectedBrief: Brief | null;
  isActionLoading: boolean;

  uploadModalOpen: boolean;
  onCloseUploadModal: () => void;
  draftRatio: '9:16' | '16:9' | '1:1';
  onChangeDraftRatio: (ratio: '9:16' | '16:9' | '1:1') => void;
  draftDuration: string;
  onChangeDraftDuration: (val: string) => void;
  draftNotes: string;
  onChangeDraftNotes: (val: string) => void;
  simulateSpecError: boolean;
  onChangeSimulateSpecError: (val: boolean) => void;
  onSubmitDraft: (e: React.FormEvent) => void;

  acceptModalOpen: boolean;
  onCloseAcceptModal: () => void;
  termsAgreed: boolean;
  onChangeTermsAgreed: (val: boolean) => void;
  onConfirmAccept: () => Promise<void>;

  declineModalOpen: boolean;
  onCloseDeclineModal: () => void;
  declineReason: string;
  onChangeDeclineReason: (val: string) => void;
  onConfirmDecline: () => Promise<void>;
}

export const EngagementModals: React.FC<EngagementModalsProps> = ({
  selectedEngagement,
  selectedBrief,
  isActionLoading,
  uploadModalOpen,
  onCloseUploadModal,
  draftRatio,
  onChangeDraftRatio,
  draftDuration,
  onChangeDraftDuration,
  draftNotes,
  onChangeDraftNotes,
  simulateSpecError,
  onChangeSimulateSpecError,
  onSubmitDraft,
  acceptModalOpen,
  onCloseAcceptModal,
  termsAgreed,
  onChangeTermsAgreed,
  onConfirmAccept,
  declineModalOpen,
  onCloseDeclineModal,
  declineReason,
  onChangeDeclineReason,
  onConfirmDecline,
}) => {
  if (!selectedEngagement) return null;

  return (
    <>
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-750 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-semibold text-white text-base">
                  Submit Draft Version {selectedEngagement.currentVersionNumber + 1}
                </h3>
                <p className="text-xs text-zinc-400">Delivering media cut for technical inspection and brand review.</p>
              </div>
              <button onClick={onCloseUploadModal} className="text-zinc-400 hover:text-white">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onSubmitDraft} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Target Aspect Ratio</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['9:16', '16:9', '1:1'] as const).map(r => (
                    <button
                      type="button"
                      key={r}
                      onClick={() => onChangeDraftRatio(r)}
                      className={`py-2 rounded-xl text-xs font-mono font-semibold border ${
                        draftRatio === r ? 'bg-white text-zinc-950 border-white' : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                      }`}
                    >
                      {r} {r === '9:16' && '(Vertical)'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Duration (Seconds)</label>
                <input
                  type="number"
                  value={draftDuration}
                  onChange={(e) => onChangeDraftDuration(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">Deliverable &amp; Production Notes</label>
                <textarea
                  value={draftNotes}
                  onChange={(e) => onChangeDraftNotes(e.target.value)}
                  placeholder="Describe shoot setup, Reel hook/caption notes, Story link frames, or revision changes..."
                  rows={3}
                  className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
                  required
                />
              </div>

              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-850 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-zinc-200 block">Simulate Delivery Violation (QA Test)</span>
                  <span className="text-[11px] text-zinc-500">Submits 16:9 / 30s asset to test automated checker failure.</span>
                </div>
                <input
                  type="checkbox"
                  checked={simulateSpecError}
                  onChange={(e) => onChangeSimulateSpecError(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseUploadModal}
                  className="px-4 py-2 rounded-xl text-xs text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading}
                  className="px-5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isActionLoading ? 'Inspecting & Uploading...' : 'Upload & Run Delivery Check'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {acceptModalOpen && (
        <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-750 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <h3 className="font-semibold text-white text-base">Accept Commission Proposal</h3>
              </div>
              <button onClick={onCloseAcceptModal} className="text-zinc-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-zinc-300">
                You are accepting the commission proposal from <strong className="text-white">{selectedEngagement.brandName}</strong>. Please review and confirm the core terms:
              </p>

              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                <div className="flex justify-between py-1 border-b border-zinc-850">
                  <span className="text-zinc-500">Campaign / Title:</span>
                  <span className="font-medium text-white">{selectedEngagement.projectTitle}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-850">
                  <span className="text-zinc-500">Agreed Commission:</span>
                  <span className="font-mono text-emerald-400 font-bold text-sm">{selectedEngagement.proposedBudget}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-850">
                  <span className="text-zinc-500">Target Deadline:</span>
                  <span className="font-medium text-zinc-200">{selectedBrief?.deadline || selectedEngagement.agreedTerms?.confirmedDeadline || '5 Days'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-zinc-850">
                  <span className="text-zinc-500">Commercial Scope:</span>
                  <span className="font-medium text-zinc-200">
                    {selectedBrief?.licensingRequirements?.commercialScope || (selectedEngagement.licensingStatus === 'COMPATIBLE' ? 'Full Buyout' : 'Commercial Licensed')}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-zinc-500">Territory &amp; Channels:</span>
                  <span className="font-medium text-zinc-200">
                    {selectedBrief?.licensingRequirements?.territory || 'Worldwide'} • {selectedBrief?.licensingRequirements?.channels?.slice(0, 2).join(', ') || 'All Media'}
                  </span>
                </div>
              </div>

              {selectedEngagement.licensingStatus === 'MISMATCH' && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="text-[11px]">
                    <strong>Licensing Alert:</strong> Potential parameter mismatch detected. Acceptance confirms willingness to negotiate terms during formal agreement lock.
                  </p>
                </div>
              )}

              <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAgreed}
                  onChange={(e) => onChangeTermsAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-emerald-500"
                />
                <span className="text-zinc-300 text-xs leading-relaxed">
                  I explicitly confirm acceptance of this commission, the proposed deliverables, milestone schedule, and commercial licensing rights.
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={onCloseAcceptModal}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!termsAgreed || isActionLoading}
                onClick={onConfirmAccept}
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 text-zinc-950" />
                <span>{isActionLoading ? 'Recording Decision...' : 'Confirm & Accept Proposal'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {declineModalOpen && (
        <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 border border-zinc-750 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-400" />
                <h3 className="font-semibold text-white text-base">Decline Commission Proposal</h3>
              </div>
              <button onClick={onCloseDeclineModal} className="text-zinc-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              Please specify the reason for declining this campaign commission inquiry from <strong className="text-white">{selectedEngagement.brandName}</strong>. The engagement history will be preserved.
            </p>

            <div className="space-y-1.5">
              <span className="text-[10px] font-mono uppercase text-zinc-500">Quick Reason Select</span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Schedule conflict / fully booked',
                  'Budget below minimum rate',
                  'Timeline too tight',
                  'Licensing scope mismatch',
                  'Creative vision misalignment'
                ].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeDeclineReason(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                      declineReason === preset
                        ? 'bg-red-500/20 text-red-300 border-red-500/40'
                        : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Decline Note for Brand</label>
              <textarea
                value={declineReason}
                onChange={(e) => onChangeDeclineReason(e.target.value)}
                placeholder="Describe reason (e.g. Current production slate is committed through next month...)"
                rows={3}
                className="w-full p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-zinc-700"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={onCloseDeclineModal}
                className="px-3.5 py-1.5 rounded-xl text-xs text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!declineReason.trim() || isActionLoading}
                onClick={onConfirmDecline}
                className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs disabled:opacity-50 flex items-center gap-1.5"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{isActionLoading ? 'Declining...' : 'Confirm Decline'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

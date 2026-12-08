'use client';

import React, { useState } from 'react';
import { Brief, UserAccount } from '../types';
import { formatBriefAsEmailText } from '../lib/formatBriefEmail';
import { Mail, Send, X, CheckCircle2, ExternalLink, AlertCircle, RefreshCw } from 'lucide-react';

interface SendCollabEmailModalProps {
  creator: {
    id?: string;
    name: string;
    handle?: string;
    avatar?: string;
    contactEmail?: string;
  };
  brief?: Brief | null;
  currentUser?: UserAccount | null;
  onClose: () => void;
  onEmailSent?: (result: {
    creatorName: string;
    maskedRecipient: string;
    emailDelivered: boolean;
    deliveredVia: 'resend' | 'logged';
    updatedBrief?: Brief;
  }) => void;
}

export const SendCollabEmailModal: React.FC<SendCollabEmailModalProps> = ({
  creator,
  brief,
  currentUser,
  onClose,
  onEmailSent,
}) => {
  const defaultSubject = brief
    ? `Instagram Collaboration Brief: ${brief.title}`
    : `Instagram Collaboration Opportunity from ${currentUser?.companyName || currentUser?.name || 'GenCraft Brand'}`;

  const defaultMessage = brief
    ? formatBriefAsEmailText(brief)
    : `Hi ${creator.name},\n\nWe'd love to collaborate with you on an upcoming Instagram campaign. Sending this directly to your email in case you missed our IG DM.\n\nPlease let us know your availability and rates!`;

  const [recipientEmail, setRecipientEmail] = useState(creator.contactEmail || '');
  const [subject, setSubject] = useState(defaultSubject);
  const [message, setMessage] = useState(defaultMessage);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentResult, setSentResult] = useState<{
    message: string;
    maskedRecipient: string;
    emailDelivered: boolean;
    mailtoFallback: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim() || isSending) return;

    setIsSending(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/outreach/email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(currentUser?.id ? { 'x-user-id': currentUser.id } : {}),
        },
        body: JSON.stringify({
          creatorId: creator.id,
          creatorName: creator.name,
          recipientEmail: recipientEmail.trim() || undefined,
          briefId: brief?.id,
          subject: subject.trim(),
          message: message.trim(),
          brandName: currentUser?.companyName || currentUser?.name,
          brandEmail: currentUser?.email,
          collabType: brief?.collabType,
          deliverable: brief?.deliverableSummary || brief?.contentType,
          budgetOrExchange: brief?.collabType === 'barter' ? brief?.barterExchange || 'Barter Collab' : brief?.budget,
          usageRightsNote: brief?.usageRightsNote,
          timeline: brief?.campaignTimeline || brief?.deadline,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Failed to send collaboration email.');
      }

      setSentResult({
        message: data.message,
        maskedRecipient: data.maskedRecipient,
        emailDelivered: Boolean(data.emailDelivered),
        mailtoFallback: data.mailtoFallback,
      });

      onEmailSent?.({
        creatorName: data.creatorName || creator.name,
        maskedRecipient: data.maskedRecipient,
        emailDelivered: Boolean(data.emailDelivered),
        deliveredVia: data.deliveredVia || 'logged',
        updatedBrief: data.brief,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not send collaboration email.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-zinc-950 dark:text-white truncate">
                Email {creator.name} Directly
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                {creator.handle ? `${creator.handle} · ` : ''}Send if they missed your Instagram message
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
            aria-label="Close email modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sentResult ? (
          <div className="p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-zinc-950 dark:text-white">
                {sentResult.emailDelivered ? 'Collaboration Email Sent' : 'Email Dispatched (Dev / Mail App)'}
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
                {sentResult.message}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {sentResult.mailtoFallback && (
                <a
                  href={sentResult.mailtoFallback}
                  className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Your Mail App</span>
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Creator Email (Optional Override)
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="Auto-sends to creator's registered email if left blank"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                {brief ? 'Email Content (Exact Brief Sent)' : 'Collaboration Message'}
              </label>
              <textarea
                rows={10}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white leading-relaxed focus:outline-none focus:border-rose-500 resize-y"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSending}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Collaboration Email</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

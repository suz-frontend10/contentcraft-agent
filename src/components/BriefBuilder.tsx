'use client';

import React, { useState } from 'react';
import { Brief, Creator, UserAccount } from '../types';
import { formatBriefAsEmailText } from '../lib/formatBriefEmail';
import {
  Send,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  Clock,
  IndianRupee,
  RotateCcw,
  Gift,
  Mail
} from 'lucide-react';

interface BriefBuilderProps {
  onPublishBrief: (newBrief: Brief) => void;
  onExploreMatchingCreators: (tools: string[]) => void;
  onViewSentBriefs?: () => void;
  initialPrompt?: string;
  preselectedCreator?: Creator | null;
  currentUser?: UserAccount | null;
  groqKey?: string;
  geminiKey?: string;
  onOpenApiConfig?: () => void;
}

const IDEA_PRESETS = [
  {
    label: 'HUL-Style Paid Reel',
    prompt: 'Paid Reel for HUL skincare: 1 Reel inclusive of 1 Month Usage Rights (FOC), creator purchases product without reimbursement, pro or phone shot depending on profile.',
  },
  {
    label: 'Jewellery Barter Reel',
    prompt: 'Barter collaboration for handcrafted jewellery: we ship jewellery pieces in exchange for 1 aesthetic styling Reel shot in warm daylight.',
  },
  {
    label: 'Product Launch Reel',
    prompt: '15-second Instagram Launch Reel (9:16) with unboxing, daylight demo, and 30-day usage rights.',
  },
];

export const BriefBuilder: React.FC<BriefBuilderProps> = ({
  onPublishBrief,
  onExploreMatchingCreators,
  onViewSentBriefs,
  initialPrompt = '',
  preselectedCreator = null,
  currentUser = null,
  groqKey = '',
  geminiKey = '',
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick Fill State
  const [roughIdea, setRoughIdea] = useState(initialPrompt);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);

  // Form Fields State
  const [collabType, setCollabType] = useState<'paid' | 'barter'>('paid');
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState('Instagram Reels (9:16)');
  const [style, setStyle] = useState('Clean Editorial & High-Contrast');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('9:16');
  const [commercialUse, setCommercialUse] = useState<'Full Buyout' | 'Licensed'>('Licensed');

  const [budget, setBudget] = useState('₹15,000 - ₹35,000');
  const [barterExchange, setBarterExchange] = useState(
    'Products shipped free in exchange for 1 Instagram Reel'
  );
  const [deadline, setDeadline] = useState('5 Days');
  const [paymentTimeline, setPaymentTimeline] = useState('100% Within 7 Days of Live Reel Link');

  // In-Depth Reel & Brand Format Details
  const [deliverableSummary, setDeliverableSummary] = useState(
    '1 Reel (inclusive of 1 Month Usage Rights)'
  );
  const [usageRightsNote, setUsageRightsNote] = useState(
    'Please note: Usage Rights for brand is FOC (1 Month)'
  );
  const [productRequirement, setProductRequirement] = useState(
    'Creator needs to purchase the product and it shall not be reimbursed'
  );
  const [shootType, setShootType] = useState('Pro / phone shot depending on the profile');
  const [reelStepsText, setReelStepsText] = useState(
    [
      '0-3s Hook: Start with a relatable problem & clean visual reveal in bright light.',
      '3-18s Demo: Show product texture, application, and key benefit with clear captions.',
      '18-28s Closing & Tag: Honest verdict + Paid Partnership / Brand tag in caption.',
    ].join('\n')
  );
  const [description, setDescription] = useState('');
  const [requiredTools, setRequiredTools] = useState<string[]>(['Instagram Reels', 'UGC Video']);
  const [alsoSendEmail, setAlsoSendEmail] = useState(Boolean(preselectedCreator));
  const [creatorEmailOverride, setCreatorEmailOverride] = useState(preselectedCreator?.contactEmail || '');
  const [emailStatusNote, setEmailStatusNote] = useState<string | null>(null);

  // Success State
  const [publishedSuccess, setPublishedSuccess] = useState(false);
  const [createdBrief, setCreatedBrief] = useState<Brief | null>(null);

  const handleCollabTypeSwitch = (type: 'paid' | 'barter') => {
    setCollabType(type);
    if (type === 'barter') {
      setProductRequirement('Product shipped by brand directly to creator (Free)');
      setUsageRightsNote('Organic brand page repost & story reshare permission included');
      setPaymentTimeline('Barter Exchange — Product shipped before shoot (No cash payout)');
      setDeliverableSummary('1 Reel featuring the shipped products');
    } else {
      setProductRequirement('Creator needs to purchase the product and it shall not be reimbursed');
      setUsageRightsNote('Please note: Usage Rights for brand is FOC (1 Month)');
      setPaymentTimeline('100% Within 7 Days of Live Reel Link');
      setDeliverableSummary('1 Reel (inclusive of 1 Month Usage Rights)');
    }
  };

  const synthesizeBriefFallback = (prompt: string) => {
    const lower = prompt.toLowerCase();
    const isBarter = lower.includes('barter') || lower.includes('exchange') || lower.includes('jewellery');

    let generatedContentType = 'Instagram Reels (9:16)';
    if (lower.includes('carousel') || lower.includes('flatlay') || lower.includes('4:5')) {
      generatedContentType = 'Instagram Carousel (4:5)';
    } else if (lower.includes('story') || lower.includes('stories')) {
      generatedContentType = 'Instagram Stories (9:16)';
    } else if (lower.includes('ugc') || lower.includes('demo')) {
      generatedContentType = 'UGC Product Demo';
    }

    const clean = prompt.replace(/[^\w\s]/gi, '').trim();
    const words = clean.split(' ').filter((w) => w.length > 2);
    const topic = words.slice(0, 3).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'Instagram Brand';

    return {
      collabType: isBarter ? ('barter' as const) : ('paid' as const),
      title: isBarter ? `${topic} — Barter Reel Collab` : `${topic} — 1 Reel (1 Month Usage Rights)`,
      contentType: generatedContentType,
      style: 'Clean Editorial & High-Contrast',
      aspectRatio: '9:16' as const,
      commercialUse: 'Licensed' as const,
      budget: isBarter ? 'Barter Collab' : '₹15,000 - ₹35,000',
      deadline: isBarter ? '1 Week after delivery' : '5 Days',
      tools: ['Instagram Reels', 'UGC Video'],
      description: prompt,
      deliverableSummary: isBarter
        ? '1 Reel featuring the shipped pieces'
        : '1 Reel (inclusive of 1 Month Usage Rights)',
    };
  };

  const handleGenerateQuickFill = async (overridePrompt?: string) => {
    const promptToUse = (overridePrompt || roughIdea).trim();
    if (!promptToUse) return;
    if (overridePrompt) setRoughIdea(overridePrompt);

    setIsGenerating(true);

    const applyBriefData = (brief: any) => {
      if (!brief) return;
      const lowerPrompt = promptToUse.toLowerCase();
      const detectedBarter =
        brief.collabType === 'barter' ||
        lowerPrompt.includes('barter') ||
        lowerPrompt.includes('in exchange for');

      handleCollabTypeSwitch(detectedBarter ? 'barter' : 'paid');
      setTitle(brief.title || 'Instagram Creator Campaign');
      setContentType(brief.contentType || 'Instagram Reels (9:16)');
      if (brief.style) setStyle(brief.style);
      if (brief.aspectRatio) setAspectRatio(brief.aspectRatio);
      if (brief.commercialUse) setCommercialUse(brief.commercialUse);
      if (!detectedBarter && brief.budget) setBudget(brief.budget);
      if (detectedBarter) {
        setBarterExchange(promptToUse);
      }
      if (brief.deadline) setDeadline(brief.deadline);
      if (brief.tools?.length) setRequiredTools(brief.tools);
      setDescription(brief.description || promptToUse);
      setHasGenerated(true);
    };

    try {
      const fetchPromise = fetch('/api/ai/generate-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptToUse, groqApiKey: groqKey, geminiApiKey: geminiKey }),
      });

      const timeoutPromise = new Promise<{ ok: false }>((resolve) =>
        setTimeout(() => resolve({ ok: false }), 2400)
      );

      const res: any = await Promise.race([fetchPromise, timeoutPromise]);
      if (res?.ok) {
        const data = await res.json();
        if (data?.brief) {
          applyBriefData(data.brief);
          return;
        }
      }
      applyBriefData(synthesizeBriefFallback(promptToUse));
    } catch {
      applyBriefData(synthesizeBriefFallback(promptToUse));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      alert('Please provide a campaign title and message/description.');
      return;
    }

    const assignedCreatorId = preselectedCreator?.id;
    const assignedCreatorName = preselectedCreator?.name;
    const visibility: 'public' | 'private' = assignedCreatorId ? 'private' : 'public';

    const parsedExpectations = reelStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const newBrief: Brief = {
      id: `brief-${Date.now()}`,
      brandId: currentUser?.id || 'user-brand-kaveri',
      brandName: currentUser?.companyName || currentUser?.name || 'Kaveri Creative Studios',
      brandAvatar:
        currentUser?.avatar ||
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=80',
      assignedCreatorId,
      assignedCreatorName,
      visibility,
      collabType,
      barterExchange: collabType === 'barter' ? barterExchange.trim() : undefined,
      deliverableSummary: deliverableSummary.trim(),
      usageRightsNote: usageRightsNote.trim(),
      productRequirement: productRequirement.trim(),
      shootType: shootType.trim(),
      reelExpectations: parsedExpectations,
      title: title.trim(),
      contentType,
      style,
      aspectRatio,
      commercialUse,
      budget: collabType === 'barter' ? 'Barter Collab' : budget,
      deadline,
      campaignTimeline: deadline,
      paymentTimeline,
      description: description.trim(),
      requiredTools,
      deliverables: [
        deliverableSummary.trim(),
        usageRightsNote.trim(),
        `Shoot: ${shootType}`,
      ].filter(Boolean),
      status: assignedCreatorId ? 'Assigned' : 'Open',
      createdAt: new Date().toISOString(),
      applicantsCount: 0,
    };

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/briefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBrief),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Failed to save brief.');
      }

      let savedBrief: Brief = data.brief || newBrief;
      let dispatchedEmailNote: string | null = null;

      if (preselectedCreator && alsoSendEmail) {
        try {
          const emailRes = await fetch('/api/outreach/email', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(currentUser?.id ? { 'x-user-id': currentUser.id } : {}),
            },
            body: JSON.stringify({
              creatorId: preselectedCreator.id,
              creatorName: preselectedCreator.name,
              recipientEmail: creatorEmailOverride.trim() || undefined,
              briefId: savedBrief.id,
              subject: `Collaboration Brief: ${savedBrief.title}`,
              message: formatBriefAsEmailText(savedBrief),
              brandName: savedBrief.brandName,
              brandEmail: currentUser?.email,
              collabType: savedBrief.collabType,
              deliverable: savedBrief.deliverableSummary || savedBrief.contentType,
              budgetOrExchange:
                savedBrief.collabType === 'barter'
                  ? savedBrief.barterExchange || 'Barter Collab'
                  : savedBrief.budget,
              usageRightsNote: savedBrief.usageRightsNote,
              timeline: savedBrief.campaignTimeline || savedBrief.deadline,
            }),
          });
          const emailData = await emailRes.json();
          if (emailRes.ok && emailData.success) {
            if (emailData.brief) savedBrief = emailData.brief;
            dispatchedEmailNote = emailData.message;
          } else {
            dispatchedEmailNote = emailData?.error?.message || 'Brief saved, but collaboration email could not be sent.';
          }
        } catch {
          dispatchedEmailNote = 'Brief saved, but collaboration email request failed.';
        }
      }

      setEmailStatusNote(dispatchedEmailNote);
      setCreatedBrief(savedBrief);
      setPublishedSuccess(true);
      onPublishBrief(savedBrief);
    } catch (err: any) {
      console.error('Error publishing brief:', err);
      alert(`Error publishing brief: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setTitle('');
    setDescription('');
    setRoughIdea('');
    setHasGenerated(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 animate-fade-in space-y-6">
      {/* Clean Page Header */}
      <div className="border-b border-[#E2E6E1] pb-5">
        <p className="text-xs font-medium text-[#365B4D] mb-1.5">
          Manual brief builder
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#202522] tracking-tight">
          {preselectedCreator ? `Send brief to ${preselectedCreator.name}` : 'Create an Instagram brief'}
        </h1>

        {preselectedCreator && (
          <div className="mt-4 p-3.5 rounded-xl bg-white border border-[#E2E6E1] flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={preselectedCreator.avatar}
                alt={preselectedCreator.name}
                className="w-10 h-10 rounded-full object-cover border border-[#E2E6E1] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#202522] truncate">
                  {preselectedCreator.name}
                </p>
                <p className="text-xs text-[#68716B] truncate">
                  {preselectedCreator.specialization}
                </p>
              </div>
            </div>
            <span className="text-xs font-medium text-[#29483C] bg-[#E7EDE8] px-2.5 py-1 rounded-full border border-[#365B4D]/20 shrink-0">
              Direct brief
            </span>
          </div>
        )}
      </div>

      {/* Quick Brief Fill */}
      <div className="bg-white rounded-xl border border-[#E2E6E1] p-5 sm:p-6 space-y-3.5">
        <h2 className="text-sm font-semibold text-[#202522]">
          Quick Brief Fill
        </h2>

        <textarea
          value={roughIdea}
          onChange={(e) => setRoughIdea(e.target.value)}
          rows={3}
          placeholder="Describe your campaign idea in plain words — e.g. Paid skincare Reel with 1 month usage rights, or barter jewellery Reel..."
          className="w-full px-4 py-3 rounded-lg bg-[#FAFAF7] border border-[#E2E6E1] text-sm text-[#202522] leading-relaxed placeholder-[#68716B] focus:outline-none focus:border-[#365B4D] resize-y min-h-[96px]"
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 mr-1">
              Examples:
            </span>
            {IDEA_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => handleGenerateQuickFill(p.prompt)}
                className="px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-rose-50 dark:bg-zinc-800/80 dark:hover:bg-rose-500/10 text-zinc-700 hover:text-rose-700 dark:text-zinc-300 dark:hover:text-rose-300 text-[11px] font-medium border border-zinc-200 dark:border-zinc-700 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleGenerateQuickFill()}
            disabled={isGenerating || !roughIdea.trim()}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-sm"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Formatting...</span>
              </>
            ) : (
              <>
                <span>Auto-Fill Brief</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        {hasGenerated && !isGenerating && (
          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Fields below have been filled. Adjust details if needed before publishing.</span>
          </div>
        )}
      </div>

      {/* Main Campaign Posting Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-sm space-y-5"
      >
        {/* 1. Type: Paid vs Barter */}
        <div>
          <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-2">
            Collaboration Type
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleCollabTypeSwitch('paid')}
              className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                collabType === 'paid'
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-300'
                  : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <IndianRupee className="w-4 h-4 shrink-0" />
              <div>
                <span className="text-xs font-bold block">Paid Collaboration</span>
                <span className="text-[11px] opacity-80">Paid payout + usage terms</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleCollabTypeSwitch('barter')}
              className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                collabType === 'barter'
                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-300'
                  : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <Gift className="w-4 h-4 shrink-0" />
              <div>
                <span className="text-xs font-bold block">Barter Collaboration</span>
                <span className="text-[11px] opacity-80">Products exchanged for Reel</span>
              </div>
            </button>
          </div>
        </div>

        {/* 2. Campaign Name / Title */}
        <div>
          <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
            Campaign Name / Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              collabType === 'barter'
                ? 'e.g. Jewellery Styling Reel — Barter Collab'
                : 'e.g. HUL Brand — 1 Reel (1 Month Usage Rights)'
            }
            className="w-full px-4 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
            required
          />
        </div>

        {/* 3. Brief */}
        <div>
          <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
            Campaign Brief
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              collabType === 'barter'
                ? "Hi! We'd love to collaborate on a barter basis. We'd send you our products in exchange for a Reel featuring the pieces..."
                : 'Describe the brand campaign, creative concept, key messaging, tone, and creator expectations in full detail...'
            }
            rows={5}
            className="w-full px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white leading-relaxed placeholder-zinc-400 focus:outline-none focus:border-rose-500 resize-y min-h-[140px]"
            required
          />
        </div>

        {/* 4. Other Details */}
        <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Other Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Deliverable
              </label>
              <input
                type="text"
                value={deliverableSummary}
                onChange={(e) => setDeliverableSummary(e.target.value)}
                placeholder="e.g. 1 Reel (inclusive of 1 Month Usage Rights)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Usage Rights Note
              </label>
              <input
                type="text"
                value={usageRightsNote}
                onChange={(e) => setUsageRightsNote(e.target.value)}
                placeholder="e.g. Please note: Usage Rights for Brand is FOC"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {collabType === 'paid' ? (
              <div>
                <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                  Budget (₹)
                </label>
                <div className="relative">
                  <IndianRupee className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="₹15,000 - ₹35,000"
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                  Barter Exchange (What Brand Ships)
                </label>
                <input
                  type="text"
                  value={barterExchange}
                  onChange={(e) => setBarterExchange(e.target.value)}
                  placeholder="e.g. Jewellery pieces sent in exchange for 1 Reel"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Product Purchase / Shipping Note
              </label>
              <select
                value={productRequirement}
                onChange={(e) => setProductRequirement(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
              >
                <option value="Creator needs to purchase the product and it shall not be reimbursed">
                  Creator purchases product (Not reimbursed)
                </option>
                <option value="Creator purchases product locally (Reimbursed by brand with bill)">
                  Creator purchases product (Reimbursed)
                </option>
                <option value="Product shipped by brand directly to creator (Free)">
                  Product shipped by brand (Free)
                </option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Campaign Timeline
              </label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  placeholder="e.g. 5 Days"
                  className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Payment / Exchange Timeline
              </label>
              <input
                type="text"
                value={paymentTimeline}
                onChange={(e) => setPaymentTimeline(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Shoot / Camera Type
              </label>
              <select
                value={shootType}
                onChange={(e) => setShootType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
              >
                <option value="Pro / phone shot depending on the profile">
                  Pro / phone shot depending on profile
                </option>
                <option value="Phone shot in warm natural daylight / UGC style">
                  Phone shot (Natural light / UGC)
                </option>
                <option value="Pro camera 4K shot">Pro camera 4K shot</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
                Format
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-950 dark:text-white focus:outline-none focus:border-rose-500"
              >
                <option value="Instagram Reels (9:16)">Instagram Reels (9:16)</option>
                <option value="Instagram Carousel (4:5)">Instagram Carousel (4:5)</option>
                <option value="Instagram Stories (9:16)">Instagram Stories (9:16)</option>
                <option value="UGC Product Demo">UGC Product Demo</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-900 dark:text-zinc-200 mb-1.5">
              In-Depth Reel Direction (One Point Per Line — Hook, Demo, Audio, Tags)
            </label>
            <textarea
              value={reelStepsText}
              onChange={(e) => setReelStepsText(e.target.value)}
              rows={5}
              className="w-full px-4 py-3 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs sm:text-sm text-zinc-950 dark:text-white leading-relaxed focus:outline-none focus:border-rose-500 resize-y min-h-[130px]"
            />
          </div>
        </div>

        {/* Optional Direct Email Copy (in case creator misses IG DMs) */}
        {preselectedCreator && (
          <div className="p-4 rounded-xl bg-rose-50/60 dark:bg-rose-500/10 border border-rose-200/80 dark:border-rose-500/30 space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={alsoSendEmail}
                onChange={(e) => setAlsoSendEmail(e.target.checked)}
                className="mt-0.5 rounded border-rose-300 text-rose-600 focus:ring-rose-500"
              />
              <div>
                <span className="text-xs font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  <span>Also send collaboration email directly to {preselectedCreator.name}</span>
                </span>
                <span className="text-[11px] text-zinc-600 dark:text-zinc-400 block mt-0.5">
                  Ensures the brief reaches their email inbox directly if they miss Instagram DMs.
                </span>
              </div>
            </label>

            {alsoSendEmail && (
              <input
                type="email"
                value={creatorEmailOverride}
                onChange={(e) => setCreatorEmailOverride(e.target.value)}
                placeholder="Optional: enter creator email (or leave blank to auto-use registered email)"
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-950 border border-rose-200 dark:border-rose-500/30 text-xs text-zinc-950 dark:text-white placeholder-zinc-400 focus:outline-none focus:border-rose-500"
              />
            )}
          </div>
        )}

        {/* Action Bar */}
        <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[42px] px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {isSubmitting
                ? 'Sending Brief...'
                : preselectedCreator
                  ? `Send Brief to ${preselectedCreator.name}`
                  : `Publish ${collabType === 'barter' ? 'Barter' : 'Paid'} Brief`}
            </span>
          </button>
        </div>
      </form>

      {/* Published Modal */}
      {publishedSuccess && createdBrief && (
        <div className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white dark:bg-[#121215] rounded-2xl p-6 max-w-md w-full border border-zinc-200 dark:border-zinc-800 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-500/30">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                {createdBrief.collabType === 'barter' ? 'Barter' : 'Paid'} Brief Published
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                &ldquo;{createdBrief.title}&rdquo; is now visible in Creator Campaign Briefs.
              </p>
              {emailStatusNote && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium mt-2 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30">
                  {emailStatusNote}
                </p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-left space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Type:</span>
                <span className="font-bold text-zinc-950 dark:text-white uppercase">
                  {createdBrief.collabType || 'paid'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Deliverable:</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-200 text-right">
                  {createdBrief.deliverableSummary || createdBrief.contentType}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500 dark:text-zinc-400">Timeline:</span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                  {createdBrief.campaignTimeline || createdBrief.deadline}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {onViewSentBriefs && (
                <button
                  onClick={() => {
                    setPublishedSuccess(false);
                    onViewSentBriefs();
                  }}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shadow-sm"
                >
                  View Sent Briefs &amp; Replies
                </button>
              )}

              <button
                onClick={() => {
                  setPublishedSuccess(false);
                  onExploreMatchingCreators(createdBrief.requiredTools);
                }}
                className={`w-full py-2.5 rounded-xl font-semibold text-xs transition-colors ${
                  onViewSentBriefs
                    ? 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                }`}
              >
                Browse Creators
              </button>

              <button
                onClick={() => setPublishedSuccess(false)}
                className="w-full py-2 rounded-xl text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white text-xs font-medium transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

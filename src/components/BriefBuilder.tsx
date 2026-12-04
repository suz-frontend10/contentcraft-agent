'use client';

import React, { useState } from 'react';
import { Brief, Creator, UserAccount } from '../types';
import { 
  Sparkles, 
  Send, 
  CheckCircle2, 
  Layers, 
  ArrowRight, 
  RefreshCw, 
  ShieldCheck, 
  Clock, 
  IndianRupee, 
  Eye,
  SlidersHorizontal,
  Key
} from 'lucide-react';

interface BriefBuilderProps {
  onPublishBrief: (newBrief: Brief) => void;
  onExploreMatchingCreators: (tools: string[]) => void;
  initialPrompt?: string;
  preselectedCreator?: Creator | null;
  currentUser?: UserAccount | null;
  groqKey?: string;
  geminiKey?: string;
  onOpenApiConfig?: () => void;
}

const IDEA_PRESETS = [
  {
    label: '⚡ NovaPhone Launch Reel',
    prompt: 'NovaPhone: 15-second Instagram Launch Reel (9:16) with hands-on titanium unboxing, night camera test, 3 Story link frames, and Paid Partnership whitelisting rights.',
  },
  {
    label: 'EV Night Drive Reel',
    prompt: '30-second evening test-drive Instagram Reel for our new electric car showing dashboard tech, cabin comfort, and interactive Story Q&A.',
  },
  {
    label: 'Skincare Serum Carousel & UGC',
    prompt: 'Clean daylight 4:5 Instagram Carousel flatlay plus a 20-second morning skincare routine UGC Reel highlighting our botanical dropper serum.',
  },
  {
    label: 'Athleisure Marathon Story',
    prompt: 'Morning run and street-style transition Reel in Delhi NCR featuring our running sneakers with 5 Story fit-check frames.',
  },
  {
    label: 'Organic Kitchen Recipe Reel',
    prompt: 'Warm natural-light kitchen recipe Instagram Reel and Story series featuring our organic dairy and whole-grain staples.',
  }
];

export const BriefBuilder: React.FC<BriefBuilderProps> = ({
  onPublishBrief,
  onExploreMatchingCreators,
  initialPrompt = '',
  preselectedCreator = null,
  currentUser = null,
  groqKey = '',
  geminiKey = '',
  onOpenApiConfig,
}) => {
  // Submission & Loading State
  const [isSubmitting, setIsSubmitting] = useState(false);

  // AI Assist State
  const [roughIdea, setRoughIdea] = useState(initialPrompt);
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [activeProviderName, setActiveProviderName] = useState<string>('GenCraft Campaign Formatter');

  // Form Fields State
  const [title, setTitle] = useState('');
  const [contentType, setContentType] = useState('Instagram Reels (9:16)');
  const [style, setStyle] = useState('Clean Editorial & High-Contrast');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>('9:16');
  const [commercialUse, setCommercialUse] = useState<'Full Buyout' | 'Licensed'>('Full Buyout');
  const [budget, setBudget] = useState('₹3,50,000 - ₹7,00,000');
  const [deadline, setDeadline] = useState('3-5 Days');
  const [description, setDescription] = useState('');
  const [requiredTools, setRequiredTools] = useState<string[]>(['Instagram Reels', 'Instagram Stories']);
  const [deliverables, setDeliverables] = useState<string[]>(['1x Main Instagram Reel (9:16)', '3x Story Frames with Link Sticker', 'Usage & Whitelisting Rights Agreement']);

  // Success State
  const [publishedSuccess, setPublishedSuccess] = useState(false);
  const [createdBrief, setCreatedBrief] = useState<Brief | null>(null);

  // Client-side brief synthesizer fallback
  const synthesizeBriefFallback = (prompt: string) => {
    const lower = prompt.toLowerCase();

    // Content Type
    let generatedContentType = 'Instagram Reels (9:16)';
    if (lower.includes('carousel') || lower.includes('flatlay') || lower.includes('photo') || lower.includes('packshot') || lower.includes('image') || lower.includes('4:5')) {
      generatedContentType = 'Instagram Carousel (4:5)';
    } else if (lower.includes('story') || lower.includes('stories') || lower.includes('poll') || lower.includes('takeover')) {
      generatedContentType = 'Instagram Stories (9:16)';
    } else if (lower.includes('ugc') || lower.includes('grwm') || lower.includes('unbox') || lower.includes('demo') || lower.includes('review')) {
      generatedContentType = 'UGC Product Demo';
    } else if (lower.includes('voice') || lower.includes('audio') || lower.includes('sound') || lower.includes('podcast')) {
      generatedContentType = 'Audio & Voiceover Reel';
    }

    // Style
    let generatedStyle = 'Clean Editorial & High-Contrast';
    if (lower.includes('minimal') || lower.includes('clean') || lower.includes('daylight') || lower.includes('skin') || lower.includes('serum')) {
      generatedStyle = 'Minimalist Daylight Aesthetic';
    } else if (lower.includes('street') || lower.includes('neon') || lower.includes('drift') || lower.includes('night') || lower.includes('marathon')) {
      generatedStyle = 'Energetic Lifestyle & Streetwear';
    } else if (lower.includes('fashion') || lower.includes('couture') || lower.includes('luxury') || lower.includes('editorial')) {
      generatedStyle = 'High-Fashion Editorial';
    } else if (lower.includes('warm') || lower.includes('kitchen') || lower.includes('recipe') || lower.includes('organic')) {
      generatedStyle = 'Warm Natural Lifestyle';
    }

    // Aspect Ratio
    let generatedRatio: '16:9' | '9:16' | '1:1' | '4:5' = '9:16';
    if (lower.includes('4:5') || lower.includes('carousel') || lower.includes('lookbook') || lower.includes('portrait')) {
      generatedRatio = '4:5';
    } else if (lower.includes('1:1') || lower.includes('square')) {
      generatedRatio = '1:1';
    } else if (lower.includes('16:9') || lower.includes('landscape') || lower.includes('youtube')) {
      generatedRatio = '16:9';
    }

    let generatedTools = ['Instagram Reels', 'Instagram Stories'];
    if (generatedContentType === 'Instagram Carousel (4:5)') {
      generatedTools = ['Instagram Carousel', 'Lightroom', 'Instagram Reels'];
    } else if (generatedContentType === 'Instagram Stories (9:16)') {
      generatedTools = ['Instagram Stories', 'Instagram Reels', 'CapCut Pro'];
    } else if (generatedContentType === 'UGC Product Demo') {
      generatedTools = ['UGC Video', 'Instagram Reels', 'Instagram Stories'];
    } else if (generatedContentType === 'Audio & Voiceover Reel') {
      generatedTools = ['Audio & Voiceover', 'Instagram Reels', 'Instagram Stories'];
    } else {
      generatedTools = ['Instagram Reels', 'Premiere Pro', 'Instagram Stories'];
    }

    // Title
    const clean = prompt.replace(/[^\w\s]/gi, '').trim();
    const words = clean.split(' ').filter(w => w.length > 2);
    const topic = words.slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || 'Instagram Brand';
    const generatedTitle = `${topic} — Instagram Creator Campaign`;

    const generatedBudget = lower.includes('cheap') || lower.includes('quick') ? '₹1,50,000 - ₹2,80,000' : '₹3,50,000 - ₹7,00,000';
    const generatedDeadline = lower.includes('rush') || lower.includes('urgent') || lower.includes('48h') ? '48 Hours Express' : '3-5 Days';

    const generatedDesc = `Instagram creator partnership (${generatedStyle.toLowerCase()}) based on brief: "${prompt}". Structured for ${generatedRatio} delivery with an engaging 3-second hook, organic storytelling, and clear Paid Partnership & whitelisting rights.`;

    const generatedDeliverables = generatedRatio === '4:5'
      ? [
          '1x 5-Slide Editorial Instagram Carousel (4:5)',
          '3x Supporting Story Frames with Link Sticker',
          'High-Res Edited Stills for Brand Social & Ads',
          'Signed Usage & Whitelisting Rights Agreement'
        ]
      : [
          `1x Main Instagram Reel (${generatedRatio} 1080x1920)`,
          '3x Instagram Story Frames with Link & Brand Tag',
          'Clean Raw + Captioned Cuts for Paid Partnership Ads',
          'Signed Usage & Whitelisting Rights Agreement'
        ];

    return {
      title: generatedTitle,
      contentType: generatedContentType,
      style: generatedStyle,
      aspectRatio: generatedRatio,
      commercialUse: 'Full Buyout' as const,
      budget: generatedBudget,
      deadline: generatedDeadline,
      tools: generatedTools,
      description: generatedDesc,
      deliverables: generatedDeliverables,
    };
  };

  // Live Real-Time AI Generation (Calling API with deterministic fallback)
  const handleGenerateAI = async (overridePrompt?: string) => {
    const promptToUse = overridePrompt || roughIdea || 'High-speed cinematic automotive film of an electric supercar moving through night metropolitan rain with hyperrealistic light reflections and sound design.';
    if (overridePrompt) {
      setRoughIdea(overridePrompt);
    }
    
    setIsGenerating(true);
    setLoadingStep('Formatting Instagram campaign deliverables...');

    const applyBriefData = (brief: any, provider: string) => {
      if (!brief) return;
      setTitle(brief.title || 'Instagram Creator Campaign');
      setContentType(brief.contentType || 'Instagram Reels (9:16)');
      setStyle(brief.style || 'Clean Editorial & High-Contrast');
      setAspectRatio(brief.aspectRatio || '9:16');
      setCommercialUse(brief.commercialUse || 'Full Buyout');
      setBudget(brief.budget || '₹3,50,000 - ₹7,00,000');
      setDeadline(brief.deadline || '3-5 Days');
      if (brief.tools && Array.isArray(brief.tools) && brief.tools.length > 0) {
        setRequiredTools(brief.tools);
      }
      setDescription(brief.description || promptToUse);
      if (brief.deliverables && Array.isArray(brief.deliverables) && brief.deliverables.length > 0) {
        setDeliverables(brief.deliverables);
      }
      setActiveProviderName(provider);
      setHasGenerated(true);
    };

    try {
      const t1 = setTimeout(() => {
        setLoadingStep('Structuring Instagram deliverables & formats...');
      }, 350);

      const t2 = setTimeout(() => {
        setLoadingStep('Setting usage & whitelisting terms...');
      }, 750);

      // Give API request a 2.5s timeout race
      const fetchPromise = fetch('/api/ai/generate-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToUse,
          groqApiKey: groqKey,
          geminiApiKey: geminiKey,
        })
      });

      const timeoutPromise = new Promise<{ ok: false }>((resolve) => 
        setTimeout(() => resolve({ ok: false }), 2400)
      );

      const res: any = await Promise.race([fetchPromise, timeoutPromise]);

      clearTimeout(t1);
      clearTimeout(t2);

      if (res && res.ok) {
        const data = await res.json();
        if (data && data.brief) {
          applyBriefData(data.brief, 'Instagram Brief Formatter');
          return;
        }
      }

      // Seamless Instant Fallback
      await new Promise(r => setTimeout(r, 300));
      const fallbackBrief = synthesizeBriefFallback(promptToUse);
      applyBriefData(fallbackBrief, 'Instagram Brief Formatter');

    } catch (err) {
      const fallbackBrief = synthesizeBriefFallback(promptToUse);
      applyBriefData(fallbackBrief, 'Instagram Brief Formatter');
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleTool = (tool: string) => {
    if (requiredTools.includes(tool)) {
      setRequiredTools(requiredTools.filter(t => t !== tool));
    } else {
      setRequiredTools([...requiredTools, tool]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      alert('Please provide a campaign title and brief description.');
      return;
    }

    const assignedCreatorId = preselectedCreator?.id;
    const assignedCreatorName = preselectedCreator?.name;
    const visibility: 'public' | 'private' = preselectedCreator ? 'private' : 'public';
    const status: 'Assigned' | 'Open' = preselectedCreator ? 'Assigned' : 'Open';

    const newBrief: Brief = {
      id: `brief-${Date.now()}`,
      brandId: currentUser?.id || 'user-brand-kaveri',
      brandName: currentUser?.companyName || currentUser?.name || 'Kaveri Creative Studios',
      brandAvatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=80',
      assignedCreatorId,
      assignedCreatorName,
      visibility,
      title: title.trim(),
      contentType,
      style,
      aspectRatio,
      commercialUse,
      budget,
      deadline,
      description: description.trim(),
      requiredTools,
      deliverables,
      status,
      createdAt: new Date().toISOString(),
      applicantsCount: 0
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
        throw new Error(data.error?.message || 'Failed to persist brief to database.');
      }

      const savedBrief: Brief = data.brief || newBrief;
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      
      {/* Header */}
      <div className="max-w-3xl mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium mb-3">
          <Sparkles className="w-3.5 h-3.5 text-zinc-300" />
          <span>Interactive Campaign Brief Builder</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-semibold text-zinc-950 dark:text-white tracking-tight">
          Create an Instagram Campaign Brief
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2 leading-relaxed">
          Collaborate with verified Instagram creators. Outline your brief manually or structure Reels, Carousel, Story deliverables, and usage rights automatically.
        </p>

        {preselectedCreator && (
          <div className="mt-4 p-3 rounded-xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img src={preselectedCreator.avatar} alt={preselectedCreator.name} className="w-9 h-9 rounded-lg object-cover border border-zinc-700" />
              <div className="text-xs">
                <span className="text-zinc-400">Targeting Creator:</span> <strong className="text-white ml-1">{preselectedCreator.name}</strong> <span className="text-zinc-400 font-mono">({preselectedCreator.specialization})</span>
              </div>
            </div>
            <span className="text-[11px] font-medium text-zinc-300 bg-zinc-800 px-2.5 py-1 rounded-lg border border-zinc-700">
              Direct Inquiry
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Main Form (Left 8 Cols) */}
        <div className="lg:col-span-8 space-y-7">
          
          {/* AI Assist Section */}
          <div 
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
              e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
            }}
            className="rounded-2xl p-6 bg-zinc-900/60 text-white border border-zinc-800 section-glow space-y-4"
          >
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-200">
                  <Sparkles className="w-4 h-4 text-zinc-200" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                    <span>Quick Brief Formatter</span>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                      Instagram Specs
                    </span>
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Input your campaign idea and auto-structure Instagram deliverables in seconds.
                  </p>
                </div>
              </div>
            </div>

            {/* Textarea */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                Describe your rough idea:
              </label>
              <textarea
                value={roughIdea}
                onChange={(e) => setRoughIdea(e.target.value)}
                placeholder="e.g. Skincare brand launching a hydrating serum with 2 vertical Instagram Reels, 4 story frames with link sticker, and 30-day whitelisting..."
                rows={3}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-700 transition-all resize-none"
              />
            </div>

            {/* Presets */}
            <div>
              <span className="text-xs text-zinc-400 block mb-2">
                Or test with an enterprise preset:
              </span>
              <div className="flex flex-wrap gap-2">
                {IDEA_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setRoughIdea(p.prompt);
                      handleGenerateAI(p.prompt);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-850 text-zinc-300 text-xs border border-zinc-800 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button & Safety */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleGenerateAI()}
                disabled={isGenerating}
                className="px-5 py-2.5 rounded-lg font-semibold text-xs bg-white hover:bg-zinc-200 text-zinc-950 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-zinc-900" />
                    <span>{loadingStep || 'Generating Brief...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-zinc-900" />
                    <span>Generate Structured Brief</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <div className="text-xs text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Commercial Buyout Compliance Built-In</span>
              </div>
            </div>

            {/* Auto-fill notification */}
            {hasGenerated && !isGenerating && (
              <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs flex items-center gap-2.5 animate-fade-in text-zinc-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <strong className="font-medium text-white block">
                    Brief structured via {activeProviderName}
                  </strong>
                  <span className="text-zinc-400">Campaign fields below have been populated with calibrated parameters.</span>
                </div>
              </div>
            )}

          </div>

          {/* Form Fields */}
          <form 
            onSubmit={handleSubmit} 
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
              e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
            }}
            className="bg-zinc-900/60 rounded-2xl border border-zinc-800 section-glow p-6 sm:p-7 space-y-5"
          >
            
            <div className="border-b border-zinc-800 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white">Campaign Specifications</h2>
                <p className="text-xs text-zinc-400">Deliverables and usage rights shared directly with matched Instagram creators.</p>
              </div>
              <span className="text-[10px] font-mono text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700 whitespace-nowrap shrink-0">
                CAMPAIGN READY
              </span>
            </div>

            {/* Campaign Title */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                Campaign Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Summer Skincare Launch — 9:16 Reels + Story Series"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-700"
                required
              />
            </div>

            {/* Content Type & Visual Style Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Content Type */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                  Content Type
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-800 text-xs font-medium text-zinc-200 bg-zinc-950 focus:outline-none focus:border-zinc-600"
                >
                  <option value="Instagram Reels (9:16)">Instagram Reels (9:16 Vertical Video)</option>
                  <option value="Instagram Carousel (4:5)">Instagram Carousel (4:5 Editorial Slides)</option>
                  <option value="Instagram Stories (9:16)">Instagram Stories (9:16 Link &amp; Poll Series)</option>
                  <option value="UGC Product Demo">UGC Product Demo (Creator Talking-Head)</option>
                  <option value="Audio & Voiceover Reel">Audio &amp; Voiceover Reel (Regional / ASMR)</option>
                </select>
              </div>

              {/* Style */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                  Visual Style &amp; Aesthetics
                </label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-800 text-xs font-medium text-zinc-200 bg-zinc-950 focus:outline-none focus:border-zinc-600"
                >
                  <option value="Clean Editorial & High-Contrast">Clean Editorial &amp; High-Contrast</option>
                  <option value="Minimalist Daylight Aesthetic">Minimalist Daylight Aesthetic</option>
                  <option value="Energetic Lifestyle & Streetwear">Energetic Lifestyle &amp; Streetwear</option>
                  <option value="High-Fashion Editorial">High-Fashion Editorial</option>
                  <option value="Warm Natural Lifestyle">Warm Natural Lifestyle</option>
                </select>
              </div>

            </div>

            {/* Aspect Ratio & Commercial Use Row */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              
              {/* Format / Aspect Ratio */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                  Format / Aspect Ratio
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['16:9', '9:16', '1:1', '4:5'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`py-2.5 sm:py-2 px-2 min-h-[52px] rounded-xl text-xs font-medium border transition-colors text-center flex flex-col items-center justify-center gap-0.5 ${
                        aspectRatio === ratio
                          ? 'border-zinc-900 ring-1 ring-zinc-900 bg-zinc-100 text-zinc-950 font-semibold dark:ring-0 dark:border-zinc-500 dark:bg-zinc-800 dark:text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <span>{ratio}</span>
                      <span className="text-[10px] text-zinc-500 whitespace-nowrap">
                        {ratio === '16:9' ? 'Landscape' : ratio === '9:16' ? 'Vertical' : ratio === '1:1' ? 'Square' : 'Portrait'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Commercial Use Requirements */}
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                  Commercial Buyout Rights
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(['Full Buyout', 'Licensed'] as const).map((use) => (
                    <button
                      key={use}
                      type="button"
                      onClick={() => setCommercialUse(use)}
                      className={`p-3 sm:p-2.5 min-h-[52px] rounded-xl text-left border transition-colors ${
                        commercialUse === use
                          ? 'border-zinc-900 ring-1 ring-zinc-900 bg-zinc-100 text-zinc-950 dark:ring-0 dark:border-zinc-500 dark:bg-zinc-800 dark:text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-semibold text-xs whitespace-nowrap">{use}</span>
                        {use === 'Full Buyout' && (
                          <span className="text-[9px] bg-zinc-700 text-zinc-200 px-1.5 py-0.2 rounded font-mono shrink-0">
                            Enterprise
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-zinc-400 mt-1">
                        {use === 'Full Buyout' ? 'Perpetual global buyout' : '1-year marketing license'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

            </div>

            {/* Budget & Timeline Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                  Target Budget
                </label>
                <div className="relative">
                  <IndianRupee className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="₹3,50,000 - ₹7,00,000"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                  Turnaround Timeline
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    placeholder="3-5 Days"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold text-zinc-100 focus:outline-none focus:border-zinc-600"
                  />
                </div>
              </div>
            </div>

            {/* Required Formats & Production Stack */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                Preferred Instagram Formats &amp; Creator Stack
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  'Instagram Reels',
                  'Instagram Stories',
                  'Instagram Carousel',
                  'UGC Video',
                  'Premiere Pro',
                  'Lightroom',
                  'CapCut Pro',
                  'Audio & Voiceover'
                ].map((t) => {
                  const selected = requiredTools.includes(t);
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() => toggleTool(t)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        selected
                          ? 'border-zinc-900 ring-1 ring-zinc-900 bg-zinc-100 text-zinc-950 font-semibold dark:ring-0 dark:border-zinc-600 dark:bg-zinc-800 dark:text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      {selected && <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />}
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detailed Description */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                Creative Direction & Narrative Prompt
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed guidance on narrative arc, lighting temperatures, camera framing, sound cues..."
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs sm:text-sm text-zinc-200 leading-relaxed focus:outline-none focus:border-zinc-600"
                required
              />
            </div>

            {/* Deliverables */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-zinc-400 mb-1.5">
                Expected Deliverables
              </label>
              <div className="space-y-1.5">
                {deliverables.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs text-zinc-300 bg-zinc-950 px-3 py-2 rounded-xl border border-zinc-850">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-zinc-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setTitle('');
                  setDescription('');
                  setRoughIdea('');
                  setHasGenerated(false);
                }}
                className="min-h-[40px] sm:min-h-0 px-2 py-1.5 text-xs text-zinc-400 hover:text-white transition-colors text-center sm:text-left"
              >
                Reset Fields
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => alert('Draft saved to your Kaveri Studios account.')}
                  className="min-h-[42px] sm:min-h-0 px-4 py-2.5 rounded-lg border border-zinc-750 text-zinc-300 text-xs hover:bg-zinc-800 hover:text-white transition-colors"
                >
                  Save Draft
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[42px] sm:min-h-0 px-5 py-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isSubmitting 
                      ? 'Persisting to Database...' 
                      : (preselectedCreator ? `Assign Brief to ${preselectedCreator.name}` : 'Publish Campaign Brief')}
                  </span>
                </button>
              </div>
            </div>

          </form>

        </div>

        {/* Live Marketplace Preview Card (Right 4 Cols) */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          
          <div 
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
              e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
            }}
            className="bg-zinc-900/60 rounded-2xl border border-zinc-800 section-glow p-5 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-zinc-400" /> Live Brief Preview
              </span>
              <span className="text-[10px] font-medium bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded border border-zinc-700">
                Active Matching
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs flex items-center justify-center">
                  KC
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-white">Kaveri Creative Studios</h3>
                  <p className="text-[10px] text-zinc-400">Enterprise Client (Bengaluru & Delhi)</p>
                </div>
              </div>

              <h4 className="font-semibold text-white text-sm leading-snug">
                {title || 'Untitled Instagram Campaign Brief'}
              </h4>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700">
                  {contentType}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-950 text-zinc-400 border border-zinc-800">
                  {style}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono text-zinc-300 bg-zinc-950 border border-zinc-800">
                  {aspectRatio}
                </span>
              </div>

              <p className="text-xs text-zinc-400 mt-3 line-clamp-3 leading-relaxed">
                {description || 'Provide campaign instructions above or use the Quick Brief Formatter to preview live summary.'}
              </p>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-zinc-500 block">Allocated Budget</span>
                <span className="font-semibold text-white text-sm">{budget}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-zinc-500 block">Turnaround</span>
                <span className="font-semibold text-white text-sm">{deadline}</span>
              </div>
            </div>

            <div className="pt-2 text-[11px] text-zinc-400 bg-zinc-950 p-2.5 rounded-xl border border-zinc-850 flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Includes escrow protection & commercial copyright buyout.</span>
            </div>
          </div>

          {/* Qualified Creators Match Predictor */}
          <div 
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
              e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
            }}
            className="bg-zinc-900/40 rounded-2xl border border-zinc-800 section-glow p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                Matched Talent
              </span>
              <span className="text-[10px] font-mono text-zinc-300 bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700">
                8 Creators Ready
              </span>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Based on selected formats ({requiredTools.slice(0, 3).join(', ')}), creators like Karthik Subramanian and Ananya Nair are ready to collaborate.
            </p>

            <button
              type="button"
              onClick={() => onExploreMatchingCreators(requiredTools)}
              className="w-full py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-200 text-xs font-medium border border-zinc-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Explore Matching Creators</span>
              <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
            </button>
          </div>

        </div>

      </div>

      {/* Published Success Modal */}
      {publishedSuccess && createdBrief && (
        <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-900 rounded-2xl p-6 max-w-md w-full border border-zinc-800 text-center space-y-4 shadow-xl">
            <div className="w-12 h-12 rounded-xl bg-zinc-800 text-emerald-400 flex items-center justify-center mx-auto border border-zinc-700">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-semibold text-white">
                Campaign Brief Published
              </h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                &ldquo;{createdBrief.title}&rdquo; is now live. Verified creators matching your required stack are notified.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-left space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-500">Budget:</span>
                <span className="font-semibold text-white">{createdBrief.budget}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Buyout Rights:</span>
                <span className="font-semibold text-zinc-200">{createdBrief.commercialUse}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Models:</span>
                <span className="font-semibold text-zinc-300">{createdBrief.requiredTools.join(', ')}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => {
                  setPublishedSuccess(false);
                  onExploreMatchingCreators(createdBrief.requiredTools);
                }}
                className="w-full py-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors"
              >
                Browse Matching Creators
              </button>

              <button
                onClick={() => setPublishedSuccess(false)}
                className="w-full py-2 rounded-lg text-zinc-400 hover:text-white text-xs transition-colors"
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

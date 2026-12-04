'use client';

import React, { useState } from 'react';
import { Creator, PortfolioItem } from '../types';
import { 
  ArrowLeft, 
  ShieldCheck, 
  Star, 
  Bookmark, 
  Share2, 
  Briefcase, 
  Clock, 
  MapPin, 
  Plus, 
  Cpu, 
  CheckCircle2, 
  Layers, 
  Film, 
  Play,
  MessageSquare
} from 'lucide-react';
import { VerificationPanel } from './VerificationPanel';

interface CreatorProfileProps {
  creator: Creator;
  onBack: () => void;
  onSelectPortfolioItem: (creator: Creator, item: PortfolioItem) => void;
  isSaved: boolean;
  onToggleSave: (creatorId: string) => void;
  onHireDirect: (creator: Creator) => void;
  onRequestBriefForCreator: (creator: Creator) => void;
  onOpenChat?: (creator: Creator) => void;
}

export const CreatorProfile: React.FC<CreatorProfileProps> = ({
  creator,
  onBack,
  onSelectPortfolioItem,
  isSaved,
  onToggleSave,
  onHireDirect,
  onRequestBriefForCreator,
  onOpenChat,
}) => {
  const [activeTab, setActiveTab] = useState<'portfolio' | 'workflow' | 'reviews' | 'specs'>('portfolio');
  const [filterType, setFilterType] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [copiedShare, setCopiedShare] = useState(false);

  const filteredPortfolio = creator.portfolio.filter((item) => {
    if (filterType === 'all') return true;
    return item.type === filterType;
  });

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mouse-x', `${x}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${y}px`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      
      {/* Back Button Bar */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Creators</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="px-3 py-1.5 rounded-lg text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 transition-colors text-xs font-medium flex items-center gap-1.5"
          >
            <Share2 className="w-3 h-3 text-zinc-400" />
            <span>{copiedShare ? 'Copied' : 'Share'}</span>
          </button>
          
          <button
            onClick={() => onToggleSave(creator.id)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              isSaved 
                ? 'border-zinc-700 bg-zinc-800 text-white' 
                : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Bookmark className={`w-3 h-3 ${isSaved ? 'fill-white' : ''}`} />
            <span>{isSaved ? 'Shortlisted' : 'Shortlist'}</span>
          </button>
        </div>
      </div>

      {/* Profile Header Box */}
      <div 
        onMouseMove={handleCardMouseMove}
        className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 overflow-hidden mb-8 section-glow relative"
      >
        
        {/* Cover Image */}
        <div className="h-48 sm:h-56 w-full relative bg-zinc-950 overflow-hidden">
          <img
            src={creator.coverImage || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80'}
            alt={creator.name}
            className="w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          
          {creator.availableNow && (
            <div className="absolute top-4 right-4 bg-white/95 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-200 text-xs font-medium px-3 py-1 rounded-full flex items-center gap-1.5 backdrop-blur-sm shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Available for Collaborations</span>
            </div>
          )}
        </div>

        {/* Profile Info */}
        <div className="px-6 sm:px-8 pb-7 pt-4 relative">
          
          <div className="flex flex-col lg:flex-row items-start lg:items-end justify-between gap-5 mb-6">
            
            {/* Avatar & Headings */}
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
              <div className="relative -mt-14 sm:-mt-16 shrink-0">
                <img
                  src={creator.avatar}
                  alt={creator.name}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl object-cover bg-white dark:bg-zinc-900 border-2 border-white dark:border-zinc-800 shadow-lg"
                />
                {creator.isVerified && (
                  <div className="absolute -bottom-1 -right-1 bg-white dark:bg-zinc-900 text-emerald-600 dark:text-emerald-400 p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 shadow-sm" title="Verified Instagram Creator">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    {creator.name}
                  </h1>
                  <span className="text-xs text-zinc-400 font-mono">
                    {creator.handle}
                  </span>
                </div>

                <p className="text-sm font-medium text-zinc-300 mt-0.5">
                  {creator.specialization}
                </p>

                <div className="flex items-center gap-3 text-xs text-zinc-400 mt-2 flex-wrap font-normal">
                  <span className="flex items-center gap-1 text-zinc-400">
                    <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                    {creator.location}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-0.5 font-medium text-zinc-300">
                    <Star className="w-3.5 h-3.5 fill-zinc-300 text-zinc-300" />
                    {creator.rating} ({creator.reviewCount} reviews)
                  </span>
                  <span>•</span>
                  <span>{creator.completedProjects} campaigns completed</span>
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-2.5 w-full lg:w-auto">
              {onOpenChat && (
                <button
                  onClick={() => onOpenChat(creator)}
                  className="min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                  <span>Chat Directly</span>
                </button>
              )}

              <button
                onClick={() => onRequestBriefForCreator(creator)}
                className="min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 font-medium text-xs transition-colors whitespace-nowrap"
              >
                Send Brief
              </button>

              <button
                onClick={() => onHireDirect(creator)}
                className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-0 px-4 sm:px-5 py-2 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Briefcase className="w-3.5 h-3.5 shrink-0" />
                <span>Hire Creator (₹{creator.hourlyRate.toLocaleString('en-IN')}/hr)</span>
              </button>
            </div>

          </div>

          {/* Verification Trust & Evidence Signals Breakdown */}
          <VerificationPanel creator={creator} className="mb-6" />

          {/* Bio & Skills Tag Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            
            {/* Bio Column */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                  About & Direction
                </h2>
                <p className="text-sm text-zinc-300 leading-relaxed font-normal">
                  {creator.bio}
                </p>
              </div>

              {/* Skills Tags */}
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
                  Specialized Capabilities
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {creator.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded text-xs font-medium bg-zinc-800/80 text-zinc-300 border border-zinc-700/60"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Tools Stack & Stats (Right Column) */}
            <div 
              onMouseMove={handleCardMouseMove}
              className="lg:col-span-5 bg-zinc-900 rounded-xl p-5 border border-zinc-800 space-y-4 section-glow relative"
            >
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2 flex items-center justify-between">
                  <span>Instagram Formats &amp; Stack</span>
                  <Cpu className="w-3.5 h-3.5 text-zinc-400" />
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {creator.tools.map((tool) => (
                    <span
                      key={tool}
                      className="px-2.5 py-1 rounded text-xs font-mono font-medium bg-zinc-800 text-zinc-200 border border-zinc-700"
                    >
                      {tool}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-zinc-800 text-xs">
                <div>
                  <span className="text-zinc-500 text-[11px] block">Average Turnaround</span>
                  <span className="font-semibold text-zinc-200 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-zinc-400" /> {creator.avgTurnaround}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 text-[11px] block">Standard Hourly Rate</span>
                  <span className="font-semibold text-zinc-200 mt-0.5 block">
                    ₹{creator.hourlyRate.toLocaleString('en-IN')} / hour
                  </span>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 mb-6">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-5 gap-y-1 sm:gap-6">
          <button
            onClick={() => setActiveTab('portfolio')}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 sm:pb-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'portfolio'
                ? 'border-zinc-900 text-zinc-950 dark:border-white dark:text-white'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Portfolio ({creator.portfolio.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('workflow')}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 sm:pb-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'workflow'
                ? 'border-zinc-900 text-zinc-950 dark:border-white dark:text-white'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Production Process</span>
          </button>

          <button
            onClick={() => setActiveTab('reviews')}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 sm:pb-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'reviews'
                ? 'border-zinc-900 text-zinc-950 dark:border-white dark:text-white'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Client Reviews ({creator.reviews?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('specs')}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 sm:pb-3 text-xs font-semibold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'specs'
                ? 'border-zinc-900 text-zinc-950 dark:border-white dark:text-white'
                : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Campaign Specs</span>
          </button>
        </div>

        {/* Portfolio Type Filter Controls */}
        {activeTab === 'portfolio' && (
          <div className="hidden sm:flex items-center gap-1 pb-2">
            {(['all', 'video', 'image', 'audio'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors ${
                  filterType === t
                    ? 'bg-zinc-800 text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content 1: Portfolio Grid */}
      {activeTab === 'portfolio' && (
        <>
          {filteredPortfolio.length === 0 ? (
            <div className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 p-12 text-center space-y-2">
              <Film className="w-8 h-8 text-zinc-500 mx-auto" />
              <h4 className="text-sm font-semibold text-white">No Portfolio Projects Found</h4>
              <p className="text-xs text-zinc-400">
                {filterType === 'all' 
                  ? `${creator.name} has not published public portfolio assets yet.` 
                  : `No ${filterType} assets found in portfolio.`}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredPortfolio.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectPortfolioItem(creator, item)}
                  onMouseMove={handleCardMouseMove}
                  className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 hover:border-zinc-300 dark:hover:border-white/30 overflow-hidden transition-all cursor-pointer flex flex-col section-glow relative group"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
                    <img
                      src={item.thumbnail || item.mediaUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />

                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                      <div className="flex items-center gap-1">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-black/80 text-zinc-300 border border-zinc-800">
                          {item.type}
                        </span>
                        {item.featured && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/90 text-zinc-950 border border-amber-400">
                            ★ Featured
                          </span>
                        )}
                      </div>
                      {item.aspectRatio && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-black/80 text-zinc-300 border border-zinc-800">
                          {item.aspectRatio}
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                      {item.category && (
                        <span className="text-[10px] font-medium text-emerald-400 drop-shadow bg-black/60 px-1.5 py-0.5 rounded">
                          {item.category}
                        </span>
                      )}
                      {item.duration && (
                        <span className="text-[10px] font-mono text-zinc-300 drop-shadow bg-black/60 px-1.5 py-0.5 rounded">
                          {item.duration}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-semibold text-white text-sm line-clamp-1 group-hover:text-emerald-300 transition-colors">
                        {item.title}
                      </h3>
                      <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                        {item.workflowDescription || item.specificModel || 'Verified Instagram brand campaign deliverable.'}
                      </p>
                    </div>

                    <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
                      <span>{item.client ? `Client: ${item.client}` : (item.language || 'Commercial')}</span>
                      <span className="text-zinc-300 font-medium group-hover:underline flex items-center gap-1">
                        Inspect
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Tab Content 2: Instagram Production Workflow */}
      {activeTab === 'workflow' && (
        <div 
          onMouseMove={handleCardMouseMove}
          className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 p-6 sm:p-7 space-y-6 section-glow relative"
        >
          <div>
            <h2 className="text-base font-bold text-white">
              Structured Instagram Production Workflow
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              Every collaboration with {creator.name} follows a structured four-stage brief, shoot, review, and rights clearance workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-zinc-400">01</span>
              <h4 className="font-semibold text-xs text-white">Hook &amp; Shot List</h4>
              <p className="text-xs text-zinc-400">Align on 3-second opening hook, talking points, and brand product placement.</p>
            </div>

            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-zinc-400">02</span>
              <h4 className="font-semibold text-xs text-white">On-Camera &amp; Natural Light Shoot</h4>
              <p className="text-xs text-zinc-400">Shot natively in vertical 9:16 Reels or 4:5 portrait framing.</p>
            </div>

            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-zinc-400">03</span>
              <h4 className="font-semibold text-xs text-white">Edit, Color &amp; Captions</h4>
              <p className="text-xs text-zinc-400">Beat-synced pacing, crisp typography captions, and brand review cuts.</p>
            </div>

            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-emerald-400">04</span>
              <h4 className="font-semibold text-xs text-white">Usage &amp; Whitelisting Clearance</h4>
              <p className="text-xs text-zinc-400">Ready for organic collab post, Paid Partnership tag, and ad whitelisting.</p>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 3: Reviews */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          {creator.reviews && creator.reviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {creator.reviews.map((rev) => (
                <div 
                  key={rev.id} 
                  onMouseMove={handleCardMouseMove}
                  className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 p-5 space-y-2.5 section-glow relative"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-xs text-white">{rev.brandName}</h4>
                      <p className="text-[11px] text-zinc-500">{rev.projectTitle}</p>
                    </div>
                    <div className="flex items-center gap-1 text-zinc-300 text-xs font-medium">
                      <Star className="w-3 h-3 fill-zinc-300" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed italic">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <span className="text-[10px] text-zinc-500 font-mono block">{rev.date}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-8 text-center text-zinc-500 text-xs">
              No public reviews yet for this creator.
            </div>
          )}
        </div>
      )}

      {/* Tab Content 4: Specs */}
      {activeTab === 'specs' && (
        <div 
          onMouseMove={handleCardMouseMove}
          className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 p-6 space-y-4 section-glow relative"
        >
          <h2 className="text-sm font-semibold text-white">Production Setup &amp; Collaboration Terms</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800">
              <span className="text-zinc-500 text-[11px] block uppercase font-medium">Audience &amp; Reach</span>
              <p className="font-medium text-white mt-1">
                {creator.followersCount ? `${creator.followersCount} Followers • ${creator.engagementRate || '4.8%'} ER` : 'Verified Instagram Reach'}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800">
              <span className="text-zinc-500 text-[11px] block uppercase font-medium">Delivery Formats</span>
              <p className="font-medium text-white mt-1">9:16 Reels, Stories &amp; 4:5 Carousels (1080p / 4K)</p>
            </div>
            <div className="p-4 rounded-lg bg-zinc-900 border border-zinc-800">
              <span className="text-zinc-500 text-[11px] block uppercase font-medium">Partnership Rights</span>
              <p className="font-medium text-white mt-1">Paid Partnership, Whitelisting &amp; Usage Clearances</p>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

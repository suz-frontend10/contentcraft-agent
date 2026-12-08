'use client';

import React, { useState } from 'react';
import { Creator, PortfolioItem, UserAccount } from '../types';
import { SendCollabEmailModal } from './SendCollabEmailModal';
import {
  ArrowLeft,
  ShieldCheck,
  Bookmark,
  Share2,
  MapPin,
  Layers,
  Film,
  Users,
  Eye,
  Heart,
  Instagram,
  ExternalLink,
  Play,
  Camera,
  Volume2,
  Mail
} from 'lucide-react';

interface CreatorProfileProps {
  creator: Creator;
  onBack: () => void;
  onSelectPortfolioItem: (creator: Creator, item: PortfolioItem) => void;
  isSaved: boolean;
  onToggleSave: (creatorId: string) => void;
  onHireDirect?: (creator: Creator) => void;
  onRequestBriefForCreator: (creator: Creator) => void;
  onOpenChat?: (creator: Creator) => void;
  currentUser?: UserAccount | null;
}

export const CreatorProfile: React.FC<CreatorProfileProps> = ({
  creator,
  onBack,
  onSelectPortfolioItem,
  isSaved,
  onToggleSave,
  onRequestBriefForCreator,
  currentUser = null,
}) => {
  const [activeTab, setActiveTab] = useState<'portfolio' | 'workflow'>('portfolio');
  const [filterType, setFilterType] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [copiedShare, setCopiedShare] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const cleanIgHandle = (creator.handle || creator.name.toLowerCase().replace(/\s+/g, '')).replace(/^@/, '');
  const instagramDmUrl = `https://ig.me/m/${encodeURIComponent(cleanIgHandle)}`;

  const filteredPortfolio = creator.portfolio.filter((item) => {
    if (filterType === 'all') return true;
    return item.type === filterType;
  });

  const videoWorks = filteredPortfolio.filter((item) => item.type === 'video');
  const photoWorks = filteredPortfolio.filter((item) => item.type === 'image');
  const audioWorks = filteredPortfolio.filter((item) => item.type === 'audio');
  const hasAudioWorks = creator.portfolio.some((item) => item.type === 'audio');

  const isVideoFileUrl = (url?: string) =>
    Boolean(url && (/\.(mp4|webm|mov)(\?|$)/i.test(url) || url.startsWith('data:video/')));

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
      <div className="mb-6 flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Creators</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="px-3 py-1.5 rounded-lg text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 transition-colors text-xs font-medium flex items-center gap-1.5 shadow-sm"
          >
            <Share2 className="w-3 h-3 text-zinc-500 dark:text-zinc-400" />
            <span>{copiedShare ? 'Copied' : 'Share'}</span>
          </button>

          <button
            onClick={() => onToggleSave(creator.id)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors shadow-sm ${
              isSaved
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Bookmark className={`w-3 h-3 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'Shortlisted' : 'Shortlist'}</span>
          </button>
        </div>
      </div>

      {/* Profile Header Box */}
      <div
        onMouseMove={handleCardMouseMove}
        className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-white/10 overflow-hidden mb-8 section-glow relative shadow-sm"
      >
        {/* Cover Image */}
        <div className="h-44 sm:h-52 w-full relative bg-zinc-950 overflow-hidden">
          <img
            src={
              creator.coverImage ||
              'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80'
            }
            alt={creator.name}
            className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />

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
                <div className="p-0.5 rounded-full bg-rose-500 shadow-lg">
                  <img
                    src={creator.avatar}
                    alt={creator.name}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover bg-white dark:bg-zinc-900 border-2 border-white dark:border-zinc-900"
                  />
                </div>
                {creator.isVerified && (
                  <div
                    className="absolute bottom-0 right-0 bg-white dark:bg-zinc-900 text-emerald-600 dark:text-emerald-400 p-1.5 rounded-full border border-zinc-200 dark:border-zinc-700 shadow-sm"
                    title="Verified Instagram Creator"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
                    {creator.name}
                  </h1>
                </div>

                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mt-0.5">
                  {creator.specialization}
                </p>

                <div className="flex items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 mt-2 flex-wrap font-normal">
                  {creator.followersCount && (
                    <>
                      <span className="flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-200">
                        <Users className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                        {creator.followersCount} followers
                      </span>
                      <span>•</span>
                    </>
                  )}
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                    {creator.location}
                  </span>
                  <span>•</span>
                  <span>{creator.completedProjects} campaigns completed</span>
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap items-center gap-2.5 w-full lg:w-auto">
              <a
                href={instagramDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-0 px-4 sm:px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm"
                title={`Message ${creator.name} directly on Instagram`}
              >
                <Instagram className="w-3.5 h-3.5 shrink-0" />
                <span>DM on Instagram</span>
                <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
              </a>

              <button
                onClick={() => onRequestBriefForCreator(creator)}
                className="min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 rounded-lg bg-white hover:bg-zinc-50 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-medium text-xs transition-colors whitespace-nowrap"
              >
                Send Brief
              </button>

              <button
                onClick={() => setEmailModalOpen(true)}
                className="min-h-[42px] sm:min-h-0 px-3 sm:px-4 py-2 rounded-lg bg-white hover:bg-zinc-50 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 font-medium text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                title="Send collaboration email directly in case they miss IG messages"
              >
                <Mail className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Email</span>
              </button>
            </div>
          </div>

          {/* Bio, Capabilities & Campaign Specs Bullet Box */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white mb-1.5">
                  About &amp; Direction
                </h2>
                <p className="text-sm font-bold text-zinc-950 dark:text-white leading-relaxed">
                  {creator.bio}
                </p>
              </div>

              {/* Skills Tags */}
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white mb-2">
                  Specialized Capabilities
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {creator.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-md text-xs font-medium bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700/60"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Compact Campaign Specs Box on Right (below DM button) */}
            <div className="lg:col-span-5 bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-4 border border-zinc-200 dark:border-zinc-700/80 space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-white">
                Campaign Specs
              </h2>
              <ul className="space-y-2 text-xs">
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="font-bold text-zinc-950 dark:text-white">Audience &amp; Reach:</strong>{' '}
                    {creator.followersCount ? `${creator.followersCount} Followers` : 'Verified Instagram Reach'}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="font-bold text-zinc-950 dark:text-white">Delivery Formats:</strong>{' '}
                    9:16 Reels, Stories &amp; 4:5 Carousels (1080p / 4K)
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
                  <span className="text-zinc-700 dark:text-zinc-300">
                    <strong className="font-bold text-zinc-950 dark:text-white">Partnership Rights:</strong>{' '}
                    Paid Partnership, Whitelisting &amp; Usage Clearances
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 mb-6">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-5 gap-y-1 sm:gap-6">
          <button
            onClick={() => setActiveTab('portfolio')}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 sm:pb-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'portfolio'
                ? 'border-rose-600 text-rose-600 dark:border-rose-400 dark:text-rose-400'
                : 'border-transparent text-zinc-900 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Works &amp; Brand Deals ({creator.portfolio.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('workflow')}
            className={`min-h-[40px] sm:min-h-0 pb-2.5 sm:pb-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'workflow'
                ? 'border-rose-600 text-rose-600 dark:border-rose-400 dark:text-rose-400'
                : 'border-transparent text-zinc-900 dark:text-zinc-300 hover:text-rose-600 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Production Process</span>
          </button>
        </div>

        {/* Portfolio Type Filter Controls */}
        {activeTab === 'portfolio' && (
          <div className="flex items-center gap-1 pb-2 flex-wrap">
            {[
              { id: 'all' as const, label: 'All Works' },
              { id: 'video' as const, label: 'Videos' },
              { id: 'image' as const, label: 'Photography' },
              ...(hasAudioWorks ? [{ id: 'audio' as const, label: 'Audio' }] : []),
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setFilterType(t.id)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  filterType === t.id
                    ? 'bg-rose-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content 1: Videos & Photography Showcase */}
      {activeTab === 'portfolio' && (() => {
        const renderWorkCard = (item: PortfolioItem) => {
          const isVideo = item.type === 'video';
          const isPhoto = item.type === 'image';
          const hasRealVideo = isVideo && isVideoFileUrl(item.mediaUrl);

          return (
            <div
              key={item.id}
              onClick={() => onSelectPortfolioItem(creator, item)}
              onMouseMove={handleCardMouseMove}
              className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 hover:border-rose-300 dark:hover:border-rose-500/40 overflow-hidden transition-all cursor-pointer flex flex-col section-glow relative group shadow-sm"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
                {hasRealVideo ? (
                  <video
                    src={item.mediaUrl}
                    poster={item.thumbnail}
                    muted
                    loop
                    playsInline
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <img
                    src={item.thumbnail || item.mediaUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}

                {isVideo && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="w-11 h-11 rounded-full bg-white/95 shadow-lg flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Play className="w-5 h-5 fill-rose-600 text-rose-600 ml-0.5" />
                    </span>
                  </div>
                )}

                <div className="absolute top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                  <div className="flex items-center gap-1">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-600 text-white shadow-sm">
                      {isVideo ? 'Video' : isPhoto ? 'Photography' : 'Audio'}
                    </span>
                    {item.featured && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-400 text-zinc-950 shadow-sm">
                        ★ Featured
                      </span>
                    )}
                  </div>
                  {item.aspectRatio && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-white/95 text-zinc-900 shadow-sm">
                      {item.aspectRatio}
                    </span>
                  )}
                </div>

                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none">
                  <div className="flex items-center gap-1.5">
                    {item.views && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-900 bg-white/95 px-1.5 py-0.5 rounded shadow-sm">
                        <Eye className="w-2.5 h-2.5 text-zinc-700" />
                        {item.views}
                      </span>
                    )}
                    {item.likes && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-900 bg-white/95 px-1.5 py-0.5 rounded shadow-sm">
                        <Heart className="w-2.5 h-2.5 text-rose-600 fill-rose-600" />
                        {item.likes.toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                  {item.duration && (
                    <span className="text-[10px] font-mono font-semibold text-zinc-900 bg-white/95 px-1.5 py-0.5 rounded shadow-sm">
                      {item.duration}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  {item.client && (
                    <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400 mb-1">
                      {item.client}
                    </span>
                  )}
                  <h3 className="font-bold text-zinc-950 dark:text-white text-sm line-clamp-1 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                    {item.workflowDescription ||
                      item.specificModel ||
                      'Verified Instagram brand campaign deliverable.'}
                  </p>
                </div>

                <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 font-medium truncate">
                    {item.specificModel || (isVideo ? 'Video Reel' : isPhoto ? 'Photography' : 'Audio')}
                  </span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold group-hover:underline shrink-0 ml-2">
                    {isVideo ? 'Play Video →' : isPhoto ? 'View Photo →' : 'Listen →'}
                  </span>
                </div>
              </div>
            </div>
          );
        };

        const sections = [
          {
            key: 'video',
            title: 'Videos (Reels & Brand Films)',
            icon: <Film className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
            items: videoWorks,
          },
          {
            key: 'image',
            title: 'Photography (Carousels & Editorial Shoots)',
            icon: <Camera className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
            items: photoWorks,
          },
          {
            key: 'audio',
            title: 'Audio & Voiceovers',
            icon: <Volume2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
            items: audioWorks,
          },
        ].filter((sec) => sec.items.length > 0);

        if (filteredPortfolio.length === 0) {
          return (
            <div className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 p-12 text-center space-y-2">
              <Film className="w-8 h-8 text-zinc-400 mx-auto" />
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">
                No Portfolio Projects Found
              </h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {filterType === 'all'
                  ? `${creator.name} has not published public portfolio assets yet.`
                  : `No ${filterType === 'image' ? 'photography' : filterType} assets found in portfolio.`}
              </p>
            </div>
          );
        }

        return (
          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.key} className="space-y-3">
                <h2 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
                  {section.icon}
                  <span>
                    {section.title} ({section.items.length})
                  </span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {section.items.map(renderWorkCard)}
                </div>
              </section>
            ))}
          </div>
        );
      })()}

      {/* Tab Content 2: Instagram Production Workflow */}
      {activeTab === 'workflow' && (
        <div
          onMouseMove={handleCardMouseMove}
          className="bg-white dark:bg-[#121215] rounded-xl border border-zinc-200 dark:border-white/10 p-6 sm:p-7 space-y-6 section-glow relative shadow-sm"
        >
          <div>
            <h2 className="text-base font-bold text-zinc-900 dark:text-white">
              Structured Instagram Production Workflow
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              Every collaboration with {creator.name} follows a structured four-stage brief, shoot, review, and rights clearance workflow.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">01</span>
              <h4 className="font-semibold text-xs text-zinc-900 dark:text-white">
                Hook &amp; Shot List
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Align on 3-second opening hook, talking points, and brand product placement.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">02</span>
              <h4 className="font-semibold text-xs text-zinc-900 dark:text-white">
                On-Camera &amp; Natural Light Shoot
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Shot natively in vertical 9:16 Reels or 4:5 portrait framing.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">03</span>
              <h4 className="font-semibold text-xs text-zinc-900 dark:text-white">
                Edit, Color &amp; Captions
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Beat-synced pacing, crisp typography captions, and brand review cuts.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">04</span>
              <h4 className="font-semibold text-xs text-zinc-900 dark:text-white">
                Usage &amp; Whitelisting Clearance
              </h4>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Ready for organic collab post, Paid Partnership tag, and ad whitelisting.
              </p>
            </div>
          </div>
        </div>
      )}

      {emailModalOpen && (
        <SendCollabEmailModal
          creator={{
            id: creator.id,
            name: creator.name,
            handle: creator.handle,
            avatar: creator.avatar,
            contactEmail: creator.contactEmail,
          }}
          currentUser={currentUser}
          onClose={() => setEmailModalOpen(false)}
        />
      )}
    </div>
  );
};

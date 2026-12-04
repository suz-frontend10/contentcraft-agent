'use client';

import React, { useState } from 'react';
import { Creator, PortfolioItem } from '../types';
import {
  ShieldCheck,
  Star,
  Bookmark,
  ArrowRight,
  Clock,
  Play,
  MessageSquare,
  Users
} from 'lucide-react';
import { SearchResult } from '../lib/search';

interface CreatorCardProps {
  creator: Creator;
  onSelectCreator: (creator: Creator) => void;
  onSelectPortfolioItem: (creator: Creator, item: PortfolioItem) => void;
  isSaved: boolean;
  onToggleSave: (creatorId: string) => void;
  onHireDirect: (creator: Creator) => void;
  onOpenChat?: (creator: Creator) => void;
  searchResult?: SearchResult;
}

export const CreatorCard: React.FC<CreatorCardProps> = ({
  creator,
  onSelectCreator,
  onSelectPortfolioItem,
  isSaved,
  onToggleSave,
  onHireDirect,
  onOpenChat,
  searchResult,
}) => {
  const [showVerifiedTooltip, setShowVerifiedTooltip] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 section-glow transition-all flex flex-col overflow-hidden shadow-sm"
    >
      {/* Top Header Section */}
      <div className="p-5 pb-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              onClick={() => onSelectCreator(creator)}
              className="relative cursor-pointer shrink-0"
            >
              <img
                src={creator.avatar}
                alt={creator.name}
                className="w-12 h-12 rounded-full object-cover bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700"
              />
              {creator.availableNow && (
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950"
                  title="Available for brand collaborations"
                />
              )}
            </div>

            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3
                  onClick={() => onSelectCreator(creator)}
                  className="font-bold text-zinc-950 dark:text-white text-base hover:text-rose-600 dark:hover:text-zinc-300 transition-colors cursor-pointer tracking-tight"
                >
                  {creator.name}
                </h3>

                {creator.isVerified && (
                  <div className="relative inline-block">
                    <span
                      onMouseEnter={() => setShowVerifiedTooltip(true)}
                      onMouseLeave={() => setShowVerifiedTooltip(false)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowVerifiedTooltip(!showVerifiedTooltip);
                      }}
                      className="cursor-pointer inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-zinc-800 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-zinc-700"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>Verified</span>
                    </span>

                    {showVerifiedTooltip && (
                      <div className="absolute left-0 bottom-full mb-2 w-64 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs rounded-xl p-3 shadow-xl border border-zinc-200 dark:border-zinc-700 z-50 pointer-events-none">
                        <div className="flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 mb-1 text-[11px]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Verified Instagram Creator</span>
                        </div>
                        <p className="text-zinc-600 dark:text-zinc-300 text-[11px] leading-relaxed">
                          Verified audience metrics, brand partnership history, and commercial usage rights.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 font-medium mt-0.5">
                {creator.specialization}
              </p>

              <div className="flex items-center gap-2 text-[11px] text-zinc-500 mt-1 flex-wrap">
                {creator.followersCount && (
                  <>
                    <span className="flex items-center gap-1 font-semibold text-zinc-800 dark:text-zinc-200">
                      <Users className="w-3 h-3 text-rose-500" />
                      {creator.followersCount}
                    </span>
                    {creator.engagementRate && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                        {creator.engagementRate} ER
                      </span>
                    )}
                    <span>•</span>
                  </>
                )}
                <span className="flex items-center gap-0.5 font-medium text-zinc-700 dark:text-zinc-300">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  {creator.rating}
                </span>
                <span>•</span>
                <span>{creator.location}</span>
              </div>

              {searchResult && searchResult.relevanceScore > 0 && (
                <div className="mt-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                      {searchResult.relevanceScore}% Match
                    </span>
                    {searchResult.licensingCompatibility === 'MISMATCH' && (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                        Rights Restriction
                      </span>
                    )}
                  </div>
                  {searchResult.matchHighlights.length > 0 && (
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-1 italic">
                      {searchResult.matchHighlights[0]}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(creator.id);
            }}
            className={`p-1.5 rounded-lg transition-colors border ${
              isSaved
                ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-white dark:bg-zinc-800 dark:border-zinc-700'
                : 'text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 dark:text-zinc-500 dark:hover:text-white dark:hover:bg-zinc-800/60 border-transparent'
            }`}
            title={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-3 line-clamp-2 leading-relaxed font-normal">
          {creator.bio}
        </p>

        {/* Instagram Formats & Production Stack */}
        <div className="mt-3 flex items-center gap-1.5 flex-wrap">
          {creator.tools.slice(0, 4).map((tool) => (
            <span
              key={tool}
              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-700/60"
            >
              {tool}
            </span>
          ))}
          {creator.tools.length > 4 && (
            <span className="text-[10px] text-zinc-500 font-medium">
              +{creator.tools.length - 4}
            </span>
          )}
        </div>
      </div>

      {/* Portfolio Thumbnails Preview Strip */}
      <div className="px-5 pb-3.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 mb-1.5 flex items-center justify-between">
          <span>Recent Instagram Work</span>
          <button
            className="hover:text-zinc-900 dark:hover:text-zinc-300 cursor-pointer lowercase"
            onClick={() => onSelectCreator(creator)}
          >
            view all ({creator.portfolio.length})
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {creator.portfolio.slice(0, 3).map((item) => (
            <div
              key={item.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPortfolioItem(creator, item);
              }}
              className="relative aspect-square rounded-lg overflow-hidden cursor-pointer bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 group/thumb"
              title={`${item.title} (${item.specificModel || item.aspectRatio})`}
            >
              <img
                src={item.thumbnail}
                alt={item.title}
                className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-300"
              />

              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-black/75 text-white">
                {item.type === 'video' && <Play className="w-1.5 h-1.5 fill-white inline mr-0.5" />}
                {item.type === 'video' ? 'Reel' : item.type === 'image' ? 'Post' : 'Audio'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Pricing & Action Buttons */}
      <div className="mt-auto px-4 sm:px-5 py-3 bg-zinc-50/80 dark:bg-zinc-900/60 border-t border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center lg:items-stretch xl:items-center justify-between gap-2.5">
        <div className="flex items-center justify-between sm:block">
          <div>
            <span className="text-sm font-bold text-zinc-950 dark:text-white">
              ₹{creator.hourlyRate.toLocaleString('en-IN')}
            </span>
            <span className="text-xs text-zinc-500 font-normal"> / collab</span>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-zinc-500 sm:mt-0.5">
            <Clock className="w-2.5 h-2.5 text-zinc-400" />
            <span>Avg {creator.avgTurnaround}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap justify-end">
          {onOpenChat && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenChat(creator);
              }}
              className="flex-1 sm:flex-initial lg:flex-1 xl:flex-initial justify-center min-h-[38px] sm:min-h-0 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors flex items-center gap-1 whitespace-nowrap"
              title={`Direct message ${creator.name}`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Chat</span>
            </button>
          )}

          <button
            onClick={() => onHireDirect(creator)}
            className="flex-1 sm:flex-initial lg:flex-1 xl:flex-initial min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 transition-colors whitespace-nowrap text-center"
          >
            Collaborate
          </button>

          <button
            onClick={() => onSelectCreator(creator)}
            className="flex-1 sm:flex-initial lg:flex-1 xl:flex-initial justify-center min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 transition-colors whitespace-nowrap"
          >
            <span>Profile</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
};

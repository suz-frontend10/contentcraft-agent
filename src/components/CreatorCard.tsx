'use client';

import React, { useState } from 'react';
import { Creator, PortfolioItem } from '../types';
import {
  ShieldCheck,
  Bookmark,
  ArrowRight,
  Briefcase
} from 'lucide-react';
import { SearchResult } from '../lib/search';

interface CreatorCardProps {
  creator: Creator;
  onSelectCreator: (creator: Creator) => void;
  onSelectPortfolioItem?: (creator: Creator, item: PortfolioItem) => void;
  isSaved: boolean;
  onToggleSave: (creatorId: string) => void;
  onHireDirect?: (creator: Creator) => void;
  onOpenChat?: (creator: Creator) => void;
  searchResult?: SearchResult;
}

export const CreatorCard: React.FC<CreatorCardProps> = ({
  creator,
  onSelectCreator,
  isSaved,
  onToggleSave,
  searchResult,
}) => {
  const [showVerifiedTooltip, setShowVerifiedTooltip] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  };

  const brandDealsCount = new Set(
    [
      ...creator.portfolio.map((item) => item.client).filter(Boolean),
      ...(creator.reviews || []).map((rev) => rev.brandName).filter(Boolean),
    ]
  ).size;

  return (
    <div
      onClick={() => onSelectCreator(creator)}
      onMouseMove={handleMouseMove}
      className="bg-white dark:bg-[#121215] rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-rose-300 dark:hover:border-rose-500/40 section-glow transition-all flex flex-col overflow-hidden shadow-sm hover:shadow-md cursor-pointer group"
    >
      {/* Clean Face-First Header */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          {/* Instagram-Style Real Face Portrait */}
          <div className="relative shrink-0">
            <div className="p-0.5 rounded-full bg-rose-500/90 dark:bg-rose-500/80 shadow-sm">
              <img
                src={creator.avatar}
                alt={creator.name}
                className="w-20 h-20 rounded-full object-cover bg-zinc-100 dark:bg-zinc-900 border-2 border-white dark:border-zinc-950"
              />
            </div>
            {creator.availableNow && (
              <span
                className="absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950"
                title="Available for brand collaborations"
              />
            )}
          </div>

          {/* Shortlist Bookmark */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(creator.id);
            }}
            className={`p-2 rounded-lg transition-colors border ${
              isSaved
                ? 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/30'
                : 'text-zinc-400 hover:text-rose-600 hover:bg-rose-50/60 dark:text-zinc-500 dark:hover:text-rose-400 dark:hover:bg-zinc-800/60 border-transparent'
            }`}
            title={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
            aria-label={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Name & Verified Badge (No @username) */}
        <div className="mt-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h3 className="font-bold text-zinc-900 dark:text-white text-base group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors tracking-tight">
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
                  className="cursor-pointer inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>Verified</span>
                </span>

                {showVerifiedTooltip && (
                  <div className="absolute left-0 bottom-full mb-2 w-60 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white text-xs rounded-xl p-3 shadow-xl border border-zinc-200 dark:border-zinc-700 z-50 pointer-events-none">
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
        </div>

        {/* Uniform Bold Bullet List (Same Order for Every Creator, No Charges) */}
        <ul className="mt-3.5 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 space-y-1.5 text-xs">
          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
            <span className="text-zinc-900 dark:text-white font-bold">
              Followers:{' '}
              <span className="text-zinc-800 dark:text-zinc-100">
                {creator.followersCount || 'Not declared'}
              </span>
            </span>
          </li>

          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
            <span className="text-zinc-900 dark:text-white font-bold">
              Location:{' '}
              <span className="text-zinc-800 dark:text-zinc-100">
                {creator.location || 'India'}
              </span>
            </span>
          </li>

          <li className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 mt-1.5 shrink-0" />
            <span className="text-zinc-900 dark:text-white font-bold">
              Category:{' '}
              <span className="text-zinc-800 dark:text-zinc-100">
                {creator.niche || creator.specialization}
              </span>
            </span>
          </li>
        </ul>

        {searchResult && searchResult.relevanceScore > 0 && (
          <div className="mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
              {searchResult.relevanceScore}% Match
            </span>
            {searchResult.licensingCompatibility === 'MISMATCH' && (
              <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                Rights Restriction
              </span>
            )}
          </div>
        )}
      </div>

      {/* Minimal Footer: Brand Deals + Primary Rose CTA */}
      <div className="px-5 py-3 bg-zinc-50/80 dark:bg-zinc-900/60 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-3">
        <div className="flex items-center text-xs text-zinc-700 dark:text-zinc-300 font-medium">
          <span className="inline-flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            {brandDealsCount || creator.portfolio.length} brand deals
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectCreator(creator);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors whitespace-nowrap shadow-sm"
        >
          <span>View Works &amp; Deals</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

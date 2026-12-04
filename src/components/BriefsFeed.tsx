'use client';

import React, { useState } from 'react';
import { Brief, UserAccount } from '../types';
import { 
  Briefcase, 
  Sparkles, 
  Clock, 
  ShieldCheck, 
  ArrowRight,
  Filter,
  UserCheck,
  Lock
} from 'lucide-react';

interface BriefsFeedProps {
  briefs: Brief[];
  currentUser?: UserAccount | null;
  onNavigateToBuilder: () => void;
  onExploreMatchingCreators: (tools: string[]) => void;
  onOpenExplainableMatch?: (brief: Brief) => void;
}

export const BriefsFeed: React.FC<BriefsFeedProps> = ({
  briefs,
  currentUser,
  onNavigateToBuilder,
  onExploreMatchingCreators,
  onOpenExplainableMatch,
}) => {
  const [filterType, setFilterType] = useState('all');
  const [filterRights, setFilterRights] = useState('all');
  const [scopeTab, setScopeTab] = useState<'all' | 'assigned' | 'mine'>('all');

  const filteredBriefs = briefs.filter((b) => {
    // Privacy guard: private briefs are only visible to the assigned creator or author brand
    if (b.visibility === 'private') {
      const isAssigned = currentUser && (b.assignedCreatorId === currentUser.id || b.assignedCreatorName?.toLowerCase() === currentUser.name?.toLowerCase());
      const isBrandAuthor = currentUser && (b.brandId === currentUser.id || b.brandName?.toLowerCase() === currentUser.name?.toLowerCase() || b.brandName?.toLowerCase() === currentUser.companyName?.toLowerCase());
      if (!isAssigned && !isBrandAuthor) {
        return false;
      }
    }

    if (scopeTab === 'assigned') {
      const isAssigned = currentUser && (b.assignedCreatorId === currentUser.id || b.assignedCreatorName?.toLowerCase() === currentUser.name?.toLowerCase());
      if (!isAssigned) return false;
    } else if (scopeTab === 'mine') {
      const isBrandAuthor = currentUser && (b.brandId === currentUser.id || b.brandName?.toLowerCase() === currentUser.name?.toLowerCase() || b.brandName?.toLowerCase() === currentUser.companyName?.toLowerCase());
      if (!isBrandAuthor) return false;
    }

    if (filterType !== 'all' && !b.contentType.toLowerCase().includes(filterType.toLowerCase())) {
      return false;
    }
    if (filterRights !== 'all' && b.commercialUse !== filterRights) {
      return false;
    }
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-xs font-medium mb-2">
            <Briefcase className="w-3.5 h-3.5 text-zinc-300" />
            <span>Open Brand Campaigns</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-semibold text-zinc-950 dark:text-white tracking-tight">
            Instagram Brand Campaigns
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            Browse open brand briefs seeking Instagram Reels, Carousels, Stories, and UGC creators.
          </p>
        </div>

        <button
          onClick={onNavigateToBuilder}
          className="px-5 py-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs flex items-center gap-2 transition-colors shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-zinc-900" />
          <span>Post a Campaign Brief</span>
        </button>
      </div>

      {/* Filter Chips Bar */}
      <div 
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
          e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
        }}
        className="bg-zinc-900/60 rounded-2xl border border-zinc-800 section-glow p-4 mb-6 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 flex-wrap">
          {/* Scope Selector */}
          <div className="flex items-center bg-zinc-950 p-0.5 rounded-lg border border-zinc-850">
            <button
              onClick={() => setScopeTab('all')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                scopeTab === 'all'
                  ? 'bg-zinc-800 text-white font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Public Feed
            </button>
            {currentUser?.role === 'creator' && (
              <button
                onClick={() => setScopeTab('assigned')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  scopeTab === 'assigned'
                    ? 'bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Assigned to Me</span>
              </button>
            )}
            {currentUser?.role === 'brand' && (
              <button
                onClick={() => setScopeTab('mine')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  scopeTab === 'mine'
                    ? 'bg-zinc-800 text-white font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <span>My Brand Briefs</span>
              </button>
            )}
          </div>

          <div className="h-4 w-px bg-zinc-800 hidden sm:block" />

          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap no-scrollbar text-xs w-full sm:w-auto pb-0.5 sm:pb-0">
            <span className="font-medium text-zinc-500 uppercase tracking-wider text-[11px] mr-1 shrink-0">
              Format:
            </span>
            {['all', 'Reels', 'Carousel', 'Stories', 'UGC', 'Audio'].map((ft) => (
              <button
                key={ft}
                onClick={() => setFilterType(ft)}
                className={`px-3 min-h-[36px] sm:min-h-0 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  filterType === ft
                    ? 'bg-white text-zinc-950 font-semibold'
                    : 'bg-zinc-950 text-zinc-400 hover:text-white border border-zinc-850 hover:bg-zinc-900'
                }`}
              >
                {ft === 'all' ? 'All Formats' : ft}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-medium text-zinc-500 uppercase tracking-wider text-[11px]">
            Rights:
          </span>
          <select
            value={filterRights}
            onChange={(e) => setFilterRights(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-zinc-800 text-xs font-medium text-zinc-200 bg-zinc-950 focus:outline-none focus:border-zinc-600"
          >
            <option value="all">All Rights</option>
            <option value="Full Buyout">Full Buyout (Perpetual)</option>
            <option value="Licensed">Licensed (1-Year)</option>
          </select>
        </div>
      </div>

      {/* Briefs Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredBriefs.map((brief) => (
          <div
            key={brief.id}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
              e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
            }}
            className="bg-zinc-900/60 rounded-2xl border border-zinc-800 section-glow p-6 shadow-sm transition-colors flex flex-col justify-between"
          >
            <div>
              {/* Assignment Banner if applicable */}
              {brief.assignedCreatorName && (
                <div className="mb-3 flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <span className="flex items-center gap-1.5 font-medium">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Directly assigned to: <strong className="text-white">{brief.assignedCreatorName}</strong>
                  </span>
                  {brief.visibility === 'private' && (
                    <span className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <Lock className="w-3 h-3 text-zinc-500" />
                      Private Brief
                    </span>
                  )}
                </div>
              )}

              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 mb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 flex items-center justify-center font-bold text-xs shrink-0">
                    {brief.brandName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-sm text-white truncate">{brief.brandName}</h3>
                    <p className="text-[11px] text-zinc-400 font-mono">
                      {brief.createdAt && !Number.isNaN(Date.parse(brief.createdAt)) && brief.createdAt.includes('T')
                        ? new Date(brief.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })
                        : brief.createdAt || 'Active'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-zinc-800 text-zinc-200 border border-zinc-700 whitespace-nowrap">
                    {brief.budget}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-950 text-zinc-400 border border-zinc-800 whitespace-nowrap">
                    {brief.commercialUse}
                  </span>
                </div>
              </div>

              {/* Title & Description */}
              <h4 className="text-base font-semibold text-white leading-snug">
                {brief.title}
              </h4>
              
              <div className="flex items-center gap-1.5 my-2.5 flex-wrap">
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-750">
                  {brief.contentType}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-950 text-zinc-400 border border-zinc-800">
                  {brief.style}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono text-zinc-300 bg-zinc-950 border border-zinc-800">
                  {brief.aspectRatio}
                </span>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                {brief.description}
              </p>

              {/* Required Tools */}
              <div className="mt-3.5 pt-3.5 border-t border-zinc-800 flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 mr-1">
                  Stack:
                </span>
                {brief.requiredTools.map((tool) => (
                  <span
                    key={tool}
                    className="px-2 py-0.5 rounded text-[10px] font-mono text-zinc-300 bg-zinc-950 border border-zinc-800"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-5 pt-3.5 border-t border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Clock className="w-3.5 h-3.5 text-zinc-500" />
                <span>Turnaround: <strong className="text-zinc-200">{brief.deadline}</strong></span>
              </div>

              <div className="flex items-center gap-2">
                {onOpenExplainableMatch && (
                  <button
                    onClick={() => onOpenExplainableMatch(brief)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-medium text-xs border border-emerald-500/30 transition-colors"
                  >
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    <span>Explainable Match</span>
                  </button>
                )}

                <button
                  onClick={() => onExploreMatchingCreators(brief.requiredTools)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-750 text-zinc-200 font-medium text-xs border border-zinc-700 transition-colors"
                >
                  <span>Matching Talent</span>
                  <ArrowRight className="w-3 h-3 text-zinc-400" />
                </button>
              </div>
            </div>

          </div>
        ))}
      </div>

    </div>
  );
};

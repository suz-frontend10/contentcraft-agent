'use client';

import React, { useState } from 'react';
import { UserRole } from '../types';
import { ImageStreamHero } from '@/components/ui/image-stream-hero';
import { INSTAGRAM_CREATOR_STREAM_IMAGES } from '@/components/ui/image-stream-hero-demo';
import {
  ArrowRight,
  Sun,
  Moon,
  Users,
  Briefcase,
  Instagram
} from 'lucide-react';

interface LandingPageProps {
  onExplore: () => void;
  onOpenAuth: (mode?: 'login' | 'signup', role?: UserRole) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onExplore,
  onOpenAuth,
  theme,
  onToggleTheme,
}) => {
  const [activeTab, setActiveTab] = useState<'brands' | 'creators'>('brands');

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 transition-colors selection:bg-rose-600 selection:text-white">
      {/* 1. PUBLIC NAVBAR */}
      <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-[#09090B]/90 backdrop-blur-md border-b border-zinc-200 dark:border-white/10 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          {/* Logo */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 cursor-pointer min-w-0 shrink-0" onClick={onExplore}>
            <div className="w-7 h-7 min-[360px]:w-8 min-[360px]:h-8 rounded-lg bg-zinc-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-950 font-black text-xs min-[360px]:text-sm tracking-tighter shrink-0">
              GC
            </div>
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-bold text-sm min-[360px]:text-base sm:text-lg tracking-tight text-zinc-950 dark:text-white whitespace-nowrap">
                GenCraft
              </span>
              <span className="hidden sm:inline-flex text-[10px] font-medium tracking-wide px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 whitespace-nowrap">
                Instagram Studio
              </span>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            <a href="#how-it-works" className="hover:text-zinc-950 dark:hover:text-white transition-colors">How It Works</a>
            <button onClick={onExplore} className="hover:text-zinc-950 dark:hover:text-white transition-colors">
              Creator Directory
            </button>
          </nav>

          {/* Right Action Group */}
          <div className="flex items-center gap-1 min-[360px]:gap-1.5 sm:gap-3 shrink-0">
            <button
              onClick={onToggleTheme}
              className="w-9 h-9 min-[375px]:w-10 min-[375px]:h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 transition-colors shrink-0"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-600" />}
            </button>

            <button
              onClick={() => onOpenAuth('login')}
              className="px-2 min-[360px]:px-2.5 sm:px-3.5 min-h-[40px] sm:min-h-0 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              Log in
            </button>

            <button
              onClick={() => onOpenAuth('signup')}
              className="px-2.5 min-[360px]:px-3 sm:px-4 min-h-[40px] sm:min-h-0 py-2 rounded-xl text-[11px] min-[360px]:text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 transition-colors shadow-sm whitespace-nowrap"
            >
              Create Account
            </button>
          </div>
        </div>
      </header>

      {/* 2. EDITORIAL HERO SECTION WITH 3D CREATOR IMAGE STREAM */}
      <ImageStreamHero
        images={INSTAGRAM_CREATOR_STREAM_IMAGES}
        cards={9}
        speed={20}
        axis={54}
        className="border-b border-zinc-200 dark:border-white/5 bg-white dark:bg-[#09090B]"
      >
        <div className="relative z-10 py-20 sm:py-24 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.94)_0%,rgba(255,255,255,0.82)_46%,rgba(255,255,255,0.12)_100%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(9,9,11,0.92)_0%,rgba(9,9,11,0.78)_46%,rgba(9,9,11,0.18)_100%)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium shadow-sm backdrop-blur-sm">
              <Instagram className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Instagram Brand &amp; Creator Collaboration Platform</span>
              <span className="text-zinc-300 dark:text-zinc-600">•</span>
              <span className="text-zinc-900 dark:text-zinc-200 font-medium text-[11px]">Verified Creators</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-zinc-950 dark:text-white leading-[1.08]">
              The Right Creator. <br />
              <span className="bg-gradient-to-r from-rose-600 via-pink-600 to-indigo-600 dark:from-rose-400 dark:via-pink-400 dark:to-indigo-400 bg-clip-text text-transparent">
                The Right Instagram Campaign.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-700 dark:text-zinc-300 max-w-2xl mx-auto leading-relaxed">
              Partner with vetted Instagram creators for Reels, Carousels, Stories, and UGC—backed by smart matching, usage &amp; whitelisting checks, and structured deliverable reviews.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={onExplore}
                className="px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-all shadow-sm hover:shadow"
              >
                <span>Browse Creators</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onOpenAuth('signup', 'creator')}
                className="px-5 py-3 rounded-xl bg-white/95 hover:bg-white dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-200 font-semibold text-sm border border-zinc-200 dark:border-zinc-800 transition-colors flex items-center gap-2 shadow-sm backdrop-blur-sm"
              >
                <Users className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>I&apos;m an Instagram Creator</span>
              </button>

              <button
                onClick={() => onOpenAuth('signup', 'brand')}
                className="px-5 py-3 rounded-xl bg-white/95 hover:bg-white dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-200 font-semibold text-sm border border-zinc-200 dark:border-zinc-800 transition-colors flex items-center gap-2 shadow-sm backdrop-blur-sm"
              >
                <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>I&apos;m a Brand</span>
              </button>
            </div>
          </div>
        </div>
      </ImageStreamHero>

      {/* 3. HOW IT WORKS */}
      <section id="how-it-works" className="py-20 bg-white dark:bg-zinc-900/30 border-b border-zinc-200 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-rose-600 dark:text-rose-400">
              Workflow Guide
            </span>
            <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">
              How GenCraft Works
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Clear collaboration workflows built for Instagram brand partnerships and creator teams.
            </p>

            <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 mt-4">
              <button
                onClick={() => setActiveTab('brands')}
                className={`px-5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'brands'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                For Brands &amp; Agencies
              </button>
              <button
                onClick={() => setActiveTab('creators')}
                className={`px-5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'creators'
                    ? 'bg-white dark:bg-zinc-950 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                For Instagram Creators
              </button>
            </div>
          </div>

          {activeTab === 'brands' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { num: '01', title: 'Create Campaign Brief', desc: 'Specify Reels, Carousel, or Story deliverables, aspect ratios, budget, and whitelisting rights.' },
                { num: '02', title: 'Review Matched Creators', desc: 'Inspect ranked Instagram creators with transparent niche, engagement, and licensing compatibility.' },
                { num: '03', title: 'Send Proposal in Escrow', desc: 'Lock milestones, revision rounds, and usage rights before production begins.' },
                { num: '04', title: 'Review Drafts & Approve', desc: 'Verify 9:16 / 4:5 specs automatically, leave timestamped feedback, and release final payment.' },
              ].map((step) => (
                <div key={step.num} className="p-5 rounded-2xl bg-[#FAFAFA] dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center justify-center">
                    {step.num}
                  </div>
                  <h4 className="font-semibold text-sm text-zinc-950 dark:text-white">{step.title}</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { num: '01', title: 'Showcase Your Work', desc: 'Highlight your Reels, Carousels, audience insights, rates, and usage terms in one studio profile.' },
                { num: '02', title: 'Receive Brand Offers', desc: 'Get direct briefs and proposals with clear deliverables, timelines, and usage boundaries.' },
                { num: '03', title: 'Accept & Lock Scope', desc: 'Review commercial usage and exclusivity upfront and accept proposals in one click.' },
                { num: '04', title: 'Upload & Get Paid', desc: 'Submit Reels or Carousel drafts, address brand notes cleanly, and unlock milestone payouts.' },
              ].map((step) => (
                <div key={step.num} className="p-5 rounded-2xl bg-[#FAFAFA] dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center justify-center">
                    {step.num}
                  </div>
                  <h4 className="font-semibold text-sm text-zinc-950 dark:text-white">{step.title}</h4>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. CTA BANNER */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-12 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 relative overflow-hidden shadow-sm">
          <div className="absolute top-0 right-0 w-96 h-96 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-rose-600 dark:text-rose-400">
              Start Collaborating
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-white leading-tight">
              Ready to launch your next Instagram creator campaign?
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Join brands and Instagram content creators managing Reels, Carousels, Stories, and usage rights in one structured studio.
            </p>

            <div className="pt-3 flex flex-wrap items-center gap-3">
              <button
                onClick={onExplore}
                className="px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors shadow-sm"
              >
                <span>Explore Marketplace</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onOpenAuth('signup')}
                className="px-5 py-3 rounded-xl bg-white hover:bg-zinc-50 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white font-semibold text-xs sm:text-sm border border-zinc-200 dark:border-zinc-700 transition-colors"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FOOTER */}
      <footer className="py-10 border-t border-zinc-200 dark:border-white/5 text-xs text-zinc-500 dark:text-zinc-400 bg-white dark:bg-[#09090B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-zinc-900 dark:text-white">GenCraft</span>
            <span>•</span>
            <span>Instagram Brand &amp; Creator Collaboration Marketplace</span>
          </div>
          <div>
            <span>© 2026 GenCraft. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

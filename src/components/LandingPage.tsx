'use client';

import React, { useState } from 'react';
import { UserRole } from '../types';
import { ImageStreamHero } from '@/components/ui/image-stream-hero';
import { INSTAGRAM_CREATOR_STREAM_IMAGES } from '@/components/ui/image-stream-hero-demo';
import {
  ArrowRight,
  Users,
  Briefcase,
  Instagram
} from 'lucide-react';

interface LandingPageProps {
  onExplore: () => void;
  onOpenAuth: (mode?: 'login' | 'signup', role?: UserRole) => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onExplore,
  onOpenAuth,
}) => {
  const [activeTab, setActiveTab] = useState<'brands' | 'creators'>('brands');

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#202522] selection:bg-[#365B4D] selection:text-white">
      {/* 1. PUBLIC NAVBAR */}
      <header className="sticky top-0 z-40 w-full bg-[#FAFAF7]/95 backdrop-blur-md border-b border-[#E2E6E1]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2">
          {/* Logo */}
          <div className="flex items-center gap-2 cursor-pointer min-w-0 shrink-0" onClick={onExplore}>
            <div className="w-8 h-8 rounded-lg bg-[#365B4D] flex items-center justify-center text-white font-semibold text-sm tracking-tight shrink-0">
              GC
            </div>
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-semibold text-base sm:text-lg tracking-tight text-[#202522] whitespace-nowrap">
                GenCraft
              </span>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[#68716B]">
            <a href="#how-it-works" className="hover:text-[#202522] transition-colors">How it works</a>
            <button onClick={onExplore} className="hover:text-[#202522] transition-colors">
              Creator Directory
            </button>
          </nav>

          {/* Right Action Group */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              onClick={() => onOpenAuth('login')}
              className="px-3 min-h-[40px] sm:min-h-0 py-1.5 rounded-lg text-xs font-medium text-[#202522] hover:bg-[#F1F3EF] transition-colors whitespace-nowrap"
            >
              Log in
            </button>

            <button
              onClick={() => onOpenAuth('signup')}
              className="px-3.5 sm:px-4 min-h-[40px] sm:min-h-0 py-2 rounded-lg text-xs font-medium bg-[#365B4D] hover:bg-[#29483C] text-white transition-colors whitespace-nowrap"
            >
              Get started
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
        className="border-b border-[#E2E6E1] bg-white"
      >
        <div className="relative z-10 py-20 sm:py-24 bg-[radial-gradient(ellipse_at_center,rgba(250,250,247,0.96)_0%,rgba(250,250,247,0.86)_48%,rgba(250,250,247,0.22)_100%)]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E2E6E1] text-[#68716B] text-xs font-medium">
              <Instagram className="w-3.5 h-3.5 text-[#365B4D]" />
              <span>Instagram Brand &amp; Creator Collaborations</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-[#202522] leading-[1.12]">
              GenCraft makes creator collaborations simple.
            </h1>

            <p className="text-base sm:text-lg text-[#68716B] max-w-2xl mx-auto leading-relaxed">
              Find vetted Instagram creators, plan briefs and budgets effortlessly, review proposals with confidence, and manage Reels, Carousels, and Stories in one calm workspace.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={onExplore}
                className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white font-medium text-sm flex items-center gap-2 transition-colors"
              >
                <span>Browse Creators</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onOpenAuth('signup', 'creator')}
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F1F3EF] text-[#202522] font-medium text-sm border border-[#E2E6E1] transition-colors flex items-center gap-2"
              >
                <Users className="w-4 h-4 text-[#365B4D]" />
                <span>I&apos;m a Creator</span>
              </button>

              <button
                onClick={() => onOpenAuth('signup', 'brand')}
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F1F3EF] text-[#202522] font-medium text-sm border border-[#E2E6E1] transition-colors flex items-center gap-2"
              >
                <Briefcase className="w-4 h-4 text-[#365B4D]" />
                <span>I&apos;m a Brand</span>
              </button>
            </div>
          </div>
        </div>
      </ImageStreamHero>

      {/* 3. HOW IT WORKS */}
      <section id="how-it-works" className="py-16 sm:py-20 bg-white border-b border-[#E2E6E1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-2.5">
            <p className="text-xs font-medium text-[#365B4D]">
              Workflow guide
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#202522]">
              How GenCraft works
            </h2>
            <p className="text-sm text-[#68716B]">
              Clear collaboration workflows built for Instagram brand partnerships and creator teams.
            </p>

            <div className="inline-flex p-1 rounded-lg bg-[#F1F3EF] border border-[#E2E6E1] mt-4">
              <button
                onClick={() => setActiveTab('brands')}
                className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'brands'
                    ? 'bg-white text-[#202522] border border-[#E2E6E1] shadow-xs'
                    : 'text-[#68716B] hover:text-[#202522]'
                }`}
              >
                For Brands &amp; Agencies
              </button>
              <button
                onClick={() => setActiveTab('creators')}
                className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  activeTab === 'creators'
                    ? 'bg-white text-[#202522] border border-[#E2E6E1] shadow-xs'
                    : 'text-[#68716B] hover:text-[#202522]'
                }`}
              >
                For Instagram Creators
              </button>
            </div>
          </div>

          {activeTab === 'brands' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { num: '01', title: 'Describe your goal', desc: 'Share your product, target niche, budget, and deliverables—or draft a structured brief directly.' },
                { num: '02', title: 'Review matched creators', desc: 'Inspect ranked Instagram creators with transparent audience fit, budget fit, and usage compatibility.' },
                { num: '03', title: 'Approve outreach', desc: 'Review every draft brief and email before anything is sent, keeping full final control.' },
                { num: '04', title: 'Track replies & delivery', desc: 'Monitor creator responses, accept quotes, check 9:16 / 4:5 specs, and complete collaborations.' },
              ].map((step) => (
                <div key={step.num} className="p-5 rounded-xl bg-[#FAFAF7] border border-[#E2E6E1] space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E6E1] text-xs font-semibold text-[#365B4D] flex items-center justify-center">
                    {step.num}
                  </div>
                  <h4 className="font-semibold text-sm text-[#202522]">{step.title}</h4>
                  <p className="text-xs text-[#68716B] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { num: '01', title: 'Showcase your work', desc: 'Highlight your Reels, Carousels, audience details, rates, and usage terms in one studio profile.' },
                { num: '02', title: 'Receive brand offers', desc: 'Get direct briefs and campaign invites with clear deliverables, timelines, and usage boundaries.' },
                { num: '03', title: 'Respond clearly', desc: 'Accept offers, share your rate, or negotiate scope upfront with full transparency.' },
                { num: '04', title: 'Deliver & complete', desc: 'Submit Reels or Carousel drafts cleanly and track active collaborations from brief to completion.' },
              ].map((step) => (
                <div key={step.num} className="p-5 rounded-xl bg-[#FAFAF7] border border-[#E2E6E1] space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E6E1] text-xs font-semibold text-[#365B4D] flex items-center justify-center">
                    {step.num}
                  </div>
                  <h4 className="font-semibold text-sm text-[#202522]">{step.title}</h4>
                  <p className="text-xs text-[#68716B] leading-relaxed">{step.desc}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. CTA BANNER */}
      <section className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-8 sm:p-10 rounded-xl bg-white border border-[#E2E6E1]">
          <div className="max-w-2xl space-y-3.5">
            <p className="text-xs font-medium text-[#365B4D]">
              Start collaborating
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#202522] leading-tight">
              Ready to plan your next Instagram creator campaign?
            </h2>
            <p className="text-sm text-[#68716B] leading-relaxed">
              Join brands and Instagram creators managing campaigns, proposals, and deliverables in one structured workspace.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={onExplore}
                className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white font-medium text-xs sm:text-sm flex items-center gap-2 transition-colors"
              >
                <span>Explore directory</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={() => onOpenAuth('signup')}
                className="px-5 py-2.5 rounded-lg bg-white hover:bg-[#F1F3EF] text-[#202522] font-medium text-xs sm:text-sm border border-[#E2E6E1] transition-colors"
              >
                Create account
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 6. FOOTER */}
      <footer className="py-8 border-t border-[#E2E6E1] text-xs text-[#68716B] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#202522]">GenCraft</span>
            <span>•</span>
            <span>Instagram Brand &amp; Creator Collaborations</span>
          </div>
          <div>
            <span>© 2026 GenCraft. All rights reserved.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

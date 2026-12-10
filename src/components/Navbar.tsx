'use client';

import React, { useEffect, useRef, useState } from 'react';
import { PageView, UserAccount } from '../types';
import {
  Bookmark,
  LogOut,
  User,
  RefreshCw,
  Menu,
  X,
} from 'lucide-react';

interface NavbarProps {
  currentView: PageView;
  onNavigate: (view: PageView) => void;
  savedCount: number;
  briefsCount: number;
  sentBriefsCount?: number;
  onOpenSavedModal: () => void;
  currentUser: UserAccount | null;
  onOpenAuthModal: () => void;
  onRefreshCreators: () => void;
  isSyncing: boolean;
  onLogout: () => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  creatorFeedTab?: 'all' | 'applied';
  onSelectCreatorFeedTab?: (tab: 'all' | 'applied') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  savedCount,
  briefsCount,
  sentBriefsCount = 0,
  onOpenSavedModal,
  currentUser,
  onOpenAuthModal,
  onRefreshCreators,
  isSyncing,
  onLogout,
  creatorFeedTab = 'all',
  onSelectCreatorFeedTab,
}) => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const isCreator = currentUser?.role === 'creator';

  useEffect(() => {
    setProfileOpen(false);
    setMobileMenuOpen(false);
  }, [currentView]);

  useEffect(() => {
    if (!profileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [profileOpen]);

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] whitespace-nowrap transition-colors ${
      active
        ? 'bg-[#E7EDE8] text-[#202522] font-medium'
        : 'text-[#68716B] hover:text-[#202522] hover:bg-[#F1F3EF] font-normal'
    }`;

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-sm border-b border-[#E2E6E1]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          {/* Brand Logo & Primary Navigation */}
          <div className="flex items-center gap-6 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate(isCreator ? 'briefs-feed' : 'discovery')}
              className="flex items-center gap-2.5 group focus:outline-none shrink-0"
            >
              <div className="w-8 h-8 rounded-lg bg-[#365B4D] text-white flex items-center justify-center font-semibold text-xs tracking-tight">
                GC
              </div>
              <span className="font-semibold text-[15px] tracking-tight text-[#202522]">
                GenCraft
              </span>
            </button>

            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              {!isCreator ? (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('discovery')}
                    className={navLinkClass(currentView === 'discovery' || currentView === 'profile')}
                  >
                    Discover
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('campaign-agent')}
                    className={navLinkClass(
                      currentView === 'campaign-agent' || currentView === 'brief-builder'
                    )}
                  >
                    Campaigns
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('sent-briefs')}
                    className={navLinkClass(
                      currentView === 'sent-briefs' || currentView === 'workspace'
                    )}
                  >
                    <span>Collaborations</span>
                    {sentBriefsCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md text-[11px] bg-[#F1F3EF] text-[#68716B] border border-[#E2E6E1]">
                        {sentBriefsCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onOpenSavedModal}
                    className={navLinkClass(false)}
                  >
                    <span>Saved Creators</span>
                    {savedCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md text-[11px] bg-[#E7EDE8] text-[#29483C] font-medium">
                        {savedCount}
                      </span>
                    )}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCreatorFeedTab?.('all');
                      onNavigate('briefs-feed');
                    }}
                    className={navLinkClass(currentView === 'briefs-feed' && creatorFeedTab === 'all')}
                  >
                    <span>Explore Campaigns</span>
                    <span className="px-1.5 py-0.5 rounded-md text-[11px] bg-[#F1F3EF] text-[#68716B]">
                      {briefsCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectCreatorFeedTab?.('applied');
                      onNavigate('briefs-feed');
                    }}
                    className={navLinkClass(
                      currentView === 'briefs-feed' && creatorFeedTab === 'applied'
                    )}
                  >
                    My Applications
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('workspace')}
                    className={navLinkClass(currentView === 'workspace')}
                  >
                    Collaborations
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('creator-profile')}
                    className={navLinkClass(currentView === 'creator-profile')}
                  >
                    My Profile
                  </button>
                </>
              )}
            </nav>
          </div>

          {/* Right Account & Utility Group */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {!isCreator && (
              <button
                type="button"
                onClick={onRefreshCreators}
                disabled={isSyncing}
                className="p-2 rounded-lg text-[#68716B] hover:text-[#202522] hover:bg-[#F1F3EF] border border-[#E2E6E1] transition-colors disabled:opacity-50"
                title="Refresh Creators"
                aria-label="Refresh Creators"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-[#365B4D]' : ''}`} />
              </button>
            )}

            {currentUser ? (
              <div className="relative" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#202522] hover:bg-[#F1F3EF] border border-[#E2E6E1] transition-colors"
                  aria-label="Open account menu"
                  aria-expanded={profileOpen}
                >
                  <User className="w-4 h-4 text-[#365B4D]" />
                  <span className="max-w-[140px] truncate">{currentUser.name}</span>
                </button>

                {profileOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-card-hover border border-[#E2E6E1] py-2 z-50 text-xs"
                    onMouseLeave={() => setProfileOpen(false)}
                  >
                    <div className="px-4 py-2.5 border-b border-[#E2E6E1]">
                      <p className="font-semibold text-[#202522] text-[13px]">{currentUser.name}</p>
                      <p className="text-[#68716B] text-xs mt-0.5 truncate">{currentUser.email}</p>
                      <div className="mt-2.5 flex items-center text-xs">
                        <span className="px-2 py-0.5 rounded-md bg-[#E7EDE8] text-[#29483C] font-medium capitalize">
                          {currentUser.role} account
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      {isCreator && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('creator-profile');
                            setProfileOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-4 py-2 text-[#202522] hover:bg-[#F1F3EF] text-left font-medium"
                        >
                          <User className="w-3.5 h-3.5 text-[#365B4D]" />
                          <span>My Profile Studio</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onOpenAuthModal();
                          setProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-[#202522] hover:bg-[#F1F3EF] text-left font-medium"
                      >
                        <User className="w-3.5 h-3.5 text-[#68716B]" />
                        <span>Switch / Register Account</span>
                      </button>
                    </div>

                    <div className="pt-1 border-t border-[#E2E6E1]">
                      <button
                        type="button"
                        onClick={() => {
                          onLogout();
                          setProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-[#B54747] hover:bg-[#F9EBEB]/60 text-left font-medium"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white font-medium text-xs transition-colors"
              >
                Sign In
              </button>
            )}
          </div>

          {/* Mobile / Tablet Menu Controls */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            {!isCreator && (
              <button
                type="button"
                onClick={onOpenSavedModal}
                className="relative w-10 h-10 flex items-center justify-center rounded-lg border border-[#E2E6E1] text-[#202522]"
                aria-label="Saved Creators"
              >
                <Bookmark className="w-4 h-4" />
                {savedCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#365B4D] text-white text-[10px] font-medium flex items-center justify-center">
                    {savedCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenAuthModal}
              className="w-10 h-10 flex items-center justify-center rounded-lg border border-[#E2E6E1] text-[#202522]"
              aria-label="Account"
            >
              <User className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="w-10 h-10 flex items-center justify-center text-[#202522] rounded-lg hover:bg-[#F1F3EF]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E2E6E1] bg-white px-4 py-3 space-y-1.5">
          {!isCreator ? (
            <>
              <button
                type="button"
                onClick={() => {
                  onNavigate('discovery');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                  currentView === 'discovery'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                Discover
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('campaign-agent');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                  currentView === 'campaign-agent' || currentView === 'brief-builder'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                Campaigns
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('sent-briefs');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm flex items-center justify-between ${
                  currentView === 'sent-briefs' || currentView === 'workspace'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                <span>Collaborations</span>
                {sentBriefsCount > 0 && (
                  <span className="text-xs bg-[#F1F3EF] px-2 py-0.5 rounded text-[#202522]">
                    {sentBriefsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSavedModal();
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-[#68716B] flex items-center justify-between"
              >
                <span>Saved Creators</span>
                <span className="text-xs bg-[#F1F3EF] px-2 py-0.5 rounded text-[#202522]">
                  {savedCount}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onSelectCreatorFeedTab?.('all');
                  onNavigate('briefs-feed');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                  currentView === 'briefs-feed' && creatorFeedTab === 'all'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                Explore Campaigns
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectCreatorFeedTab?.('applied');
                  onNavigate('briefs-feed');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                  currentView === 'briefs-feed' && creatorFeedTab === 'applied'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                My Applications
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('workspace');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                  currentView === 'workspace'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                Collaborations
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('creator-profile');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm ${
                  currentView === 'creator-profile'
                    ? 'bg-[#E7EDE8] text-[#202522] font-medium'
                    : 'text-[#68716B]'
                }`}
              >
                My Profile
              </button>
            </>
          )}

          {currentUser && (
            <div className="pt-2 mt-2 border-t border-[#E2E6E1] flex items-center justify-between px-3 py-1">
              <span className="text-xs font-medium text-[#68716B] capitalize">
                {currentUser.role} account
              </span>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-medium text-[#B54747]"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

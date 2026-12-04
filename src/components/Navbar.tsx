'use client';

import React, { useState } from 'react';
import { PageView, UserAccount, UserRole } from '../types';
import {
  Plus,
  Bookmark,
  ChevronDown,
  LogOut,
  User,
  RefreshCw,
  Key,
  Menu,
  X,
  ArrowRightLeft,
  Sun,
  Moon,
  MessageSquare,
  FolderKanban,
  Instagram
} from 'lucide-react';

interface NavbarProps {
  currentView: PageView;
  onNavigate: (view: PageView) => void;
  savedCount: number;
  briefsCount: number;
  onOpenSavedModal: () => void;
  currentUser: UserAccount | null;
  onOpenAuthModal: () => void;
  onOpenApiConfig: () => void;
  onSyncLiveRealPersons: () => void;
  isSyncing: boolean;
  onLogout: () => void;
  onSwitchRole: (newRole: UserRole) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenChat?: () => void;
  onOpenSystemAssistant?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onNavigate,
  savedCount,
  briefsCount,
  onOpenSavedModal,
  currentUser,
  onOpenAuthModal,
  onOpenApiConfig,
  onSyncLiveRealPersons,
  isSyncing,
  onLogout,
  onSwitchRole,
  theme,
  onToggleTheme,
  onOpenChat,
}) => {
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-200 dark:border-white/10 transition-colors shadow-sm dark:shadow-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Left: Clean Editorial Brand Logo */}
          <div className="flex items-center gap-3 xl:gap-5 min-w-0">
            <button
              onClick={() => onNavigate('discovery')}
              className="flex items-center gap-2 focus:outline-none group shrink-0"
            >
              <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-950 font-black text-sm tracking-tighter shrink-0">
                GC
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight text-zinc-950 dark:text-white group-hover:text-zinc-700 dark:group-hover:text-zinc-200 transition-colors">
                  GenCraft
                </span>
                <span className="hidden 2xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-[10px] font-medium text-rose-700 dark:text-rose-300 whitespace-nowrap">
                  <Instagram className="w-3 h-3" />
                  Instagram Creators
                </span>
              </div>
            </button>

            {/* Primary Navigation Tabs */}
            <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1">
              <button
                onClick={() => onNavigate('discovery')}
                className={`px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  currentView === 'discovery' || currentView === 'profile'
                    ? 'text-zinc-950 bg-zinc-100 font-semibold dark:text-white dark:bg-zinc-800/90'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800/40'
                }`}
              >
                Discover Creators
              </button>

              <button
                onClick={() => onNavigate('briefs-feed')}
                className={`flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  currentView === 'briefs-feed'
                    ? 'text-zinc-950 bg-zinc-100 font-semibold dark:text-white dark:bg-zinc-800/90'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800/40'
                }`}
              >
                <span>Campaign Briefs</span>
                <span className="px-1.5 py-0.2 rounded text-[10px] bg-zinc-200/70 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 border border-zinc-300/60 dark:border-zinc-700">
                  {briefsCount}
                </span>
              </button>

              <button
                onClick={() => onNavigate('brief-builder')}
                className={`flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  currentView === 'brief-builder'
                    ? 'text-zinc-950 bg-zinc-100 font-semibold dark:text-white dark:bg-zinc-800/90'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800/40'
                }`}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Post a Brief</span>
              </button>

              <button
                onClick={() => onNavigate('workspace')}
                className={`flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  currentView === 'workspace'
                    ? 'text-zinc-950 bg-zinc-100 font-semibold dark:text-white dark:bg-zinc-800/90'
                    : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800/40'
                }`}
              >
                <FolderKanban className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Workspace</span>
              </button>

              {currentUser?.role === 'creator' && (
                <button
                  onClick={() => onNavigate('creator-profile')}
                  className={`flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    currentView === 'creator-profile'
                      ? 'text-zinc-950 bg-zinc-100 font-semibold dark:text-white dark:bg-zinc-800/90'
                      : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-zinc-800/40'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>Profile Studio</span>
                </button>
              )}
            </nav>
          </div>

          {/* Right Utility Group */}
          <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0">
            <button
              onClick={onToggleTheme}
              className="p-2 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-800 transition-colors flex items-center justify-center shrink-0"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-zinc-600" />
              )}
            </button>

            <button
              onClick={onSyncLiveRealPersons}
              disabled={isSyncing}
              className="flex items-center gap-1.5 p-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-800 transition-colors disabled:opacity-50 shrink-0"
              title="Refresh Instagram creators"
              aria-label="Refresh Creators"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-zinc-700 dark:text-zinc-200' : ''}`} />
            </button>

            <button
              onClick={onOpenSavedModal}
              className="relative p-2 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-800 transition-colors"
              title="Shortlisted Creators"
            >
              <Bookmark className="w-3.5 h-3.5" />
              {savedCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {savedCount}
                </span>
              )}
            </button>

            {onOpenChat && (
              <button
                onClick={onOpenChat}
                className="relative p-2 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-800 transition-colors"
                title="Brand ⇄ Creator Direct Messages"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-zinc-950" />
              </button>
            )}

            <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-800 mx-1" />

            {currentUser ? (
              <div className="relative">
                <button
                  onClick={() => setProfileOpen(!profileOpen)}
                  className="flex items-center gap-2 p-1 pl-2.5 pr-2 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all text-left focus:outline-none"
                >
                  <div className="flex flex-col text-right max-w-[115px] lg:max-w-[160px]">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white leading-tight truncate">
                      {currentUser.name}
                    </span>
                    <span className="hidden lg:block text-[10px] text-zinc-500 dark:text-zinc-400 font-medium capitalize">
                      {currentUser.role === 'creator' ? 'Instagram Creator' : 'Brand Partner'}
                    </span>
                  </div>

                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-7 h-7 rounded-md object-cover bg-zinc-100 dark:bg-zinc-800 ring-1 ring-zinc-200 dark:ring-zinc-700"
                  />
                  <ChevronDown className={`w-3 h-3 text-zinc-400 transition-transform ${profileOpen ? 'rotate-180' : ''}`} />
                </button>

                {profileOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-800 py-1.5 z-50 text-xs"
                    onMouseLeave={() => setProfileOpen(false)}
                  >
                    <div className="px-3.5 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
                      <p className="font-semibold text-zinc-950 dark:text-white text-xs">{currentUser.name}</p>
                      <p className="text-zinc-500 dark:text-zinc-400 text-[11px] mt-0.5">{currentUser.email}</p>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium uppercase text-[9px]">
                          Role: {currentUser.role}
                        </span>
                        <button
                          onClick={() => {
                            onSwitchRole(currentUser.role === 'creator' ? 'brand' : 'creator');
                            setProfileOpen(false);
                          }}
                          className="text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white font-medium flex items-center gap-1 hover:underline"
                        >
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>Switch Role</span>
                        </button>
                      </div>
                    </div>

                    <div className="py-1">
                      {currentUser?.role === 'creator' && (
                        <button
                          onClick={() => {
                            onNavigate('creator-profile');
                            setProfileOpen(false);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left font-medium"
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>My Profile &amp; Portfolio Studio</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          onOpenAuthModal();
                          setProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-1.5 text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left font-medium"
                      >
                        <User className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Register New Profile</span>
                      </button>
                    </div>

                    <div className="pt-1 border-t border-zinc-100 dark:border-zinc-800">
                      <button
                        onClick={() => {
                          onLogout();
                          setProfileOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3.5 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-left font-medium"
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
                onClick={onOpenAuthModal}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs transition-colors"
              >
                Sign In
              </button>
            )}
          </div>

          {/* Mobile / Tablet Menu Button */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <button
              onClick={onOpenAuthModal}
              className="px-3 min-h-[40px] py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white text-xs font-medium whitespace-nowrap"
            >
              {currentUser ? currentUser.name.split(' ')[0] : 'Sign In'}
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle navigation menu"
              className="w-10 h-10 flex items-center justify-center text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3 space-y-2">
          <button
            onClick={() => {
              onNavigate('discovery');
              setMobileMenuOpen(false);
            }}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
              currentView === 'discovery' ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            Discover Creators
          </button>
          <button
            onClick={() => {
              onNavigate('briefs-feed');
              setMobileMenuOpen(false);
            }}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between ${
              currentView === 'briefs-feed' ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <span>Campaign Briefs</span>
            <span className="text-[10px] bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-600 dark:text-zinc-400">{briefsCount}</span>
          </button>
          <button
            onClick={() => {
              onNavigate('brief-builder');
              setMobileMenuOpen(false);
            }}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium ${
              currentView === 'brief-builder' ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            Post a Brief
          </button>
          <button
            onClick={() => {
              onNavigate('workspace');
              setMobileMenuOpen(false);
            }}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between ${
              currentView === 'workspace' ? 'bg-zinc-100 text-zinc-950 dark:bg-zinc-800 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <FolderKanban className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Workspace</span>
            </span>
          </button>
        </div>
      )}
    </header>
  );
};

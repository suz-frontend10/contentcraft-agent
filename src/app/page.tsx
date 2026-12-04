'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Navbar } from '../components/Navbar';
import { CreatorCard } from '../components/CreatorCard';
import { CreatorProfile } from '../components/CreatorProfile';
import { BriefBuilder } from '../components/BriefBuilder';
import { BriefsFeed } from '../components/BriefsFeed';
import { PortfolioModal } from '../components/PortfolioModal';
import { HireModal } from '../components/HireModal';
import { SavedModal } from '../components/SavedModal';
import { AuthModal } from '../components/AuthModal';
import { AuthGate } from '../components/AuthGate';
import { ChatModal } from '../components/ChatModal';
import { SystemAssistantModal } from '../components/SystemAssistantModal';
import { ApiConfigModal } from '../components/ApiConfigModal';
import { ExplainableMatchModal } from '../components/ExplainableMatchModal';
import { EngagementWorkspace } from '../components/EngagementWorkspace';
import { CreatorProfileEditor } from '../components/CreatorProfileEditor';
import { FadeInSection } from '../components/FadeInSection';
import { LandingPage } from '../components/LandingPage';
import { 
  MOCK_CREATORS, 
  INITIAL_BRIEFS, 
  TOOL_OPTIONS, 
  CONTENT_TYPE_OPTIONS, 
  SPECIALIZATION_OPTIONS 
} from '../data/mockData';
import { Creator, Brief, PortfolioItem, PageView, UserAccount, UserRole } from '../types';
import { signOutAuthUser, subscribeToAuthState, fetchUserProfile } from '../lib/auth';
import { searchCreators, SearchResult } from '../lib/search';
import { 
  Search, 
  Filter, 
  SlidersHorizontal, 
  ShieldCheck, 
  Sparkles, 
  X, 
  RotateCcw, 
  Layers, 
  ArrowUpDown,
  Check,
  CheckCircle2,
  TrendingUp,
  Award,
  Zap,
  Activity,
  Flame,
  ArrowRight,
  RefreshCw,
  User,
  Key,
  UserCheck,
  Camera,
  MessageSquare,
  Volume2
} from 'lucide-react';

const DEFAULT_BRAND_USER: UserAccount = {
  id: 'user-brand-kaveri',
  name: 'Kaveri Creative Studios',
  email: 'campaigns@kaveristudios.in',
  role: 'brand',
  avatar: 'https://api.dicebear.com/7.x/identicon/svg?seed=KaveriStudios',
  handle: '@kaveri_studios',
  companyName: 'Kaveri Creative Studios (Bengaluru & Delhi)',
  isVerified: true,
};

const CATEGORY_TABS = [
  { label: 'All Creators', query: '' },
  { label: 'Instagram Reels', query: 'Instagram Reels' },
  { label: 'Skincare & Beauty', query: 'Skincare' },
  { label: 'Fashion & Editorial', query: 'Fashion' },
  { label: 'Tech & Automotive', query: 'Automotive' },
  { label: 'Travel & Lifestyle', query: 'Travel' },
  { label: 'Carousels', query: 'Carousel' },
  { label: 'UGC & Audio', query: 'Audio' },
];

export default function Home() {
  // Navigation / View State
  const [currentView, setCurrentView] = useState<PageView>('discovery');
  const [selectedCreator, setSelectedCreator] = useState<Creator | null>(null);
  
  // Data State
  const [creators, setCreators] = useState<Creator[]>(MOCK_CREATORS);
  const [briefs, setBriefs] = useState<Brief[]>(INITIAL_BRIEFS);
  const [savedCreatorIds, setSavedCreatorIds] = useState<string[]>(['creator-1', 'creator-3']);

  // Authentication Gate State (Website starts from login page first)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoaded, setAuthLoaded] = useState<boolean>(false);
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);

  // Auth & User State
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(DEFAULT_BRAND_USER);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [apiConfigModalOpen, setApiConfigModalOpen] = useState(false);
  const [groqKey, setGroqKey] = useState<string>('');
  const [geminiKey, setGeminiKey] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);

  // Client ⇄ Employee Direct Chat State
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [chatTargetCreator, setChatTargetCreator] = useState<Creator | null>(null);

  // Landing Page & Guest Exploration State
  const [isGuestExploring, setIsGuestExploring] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'login' | 'signup' | 'reset'>('signup');
  const [authModalInitialRole, setAuthModalInitialRole] = useState<UserRole>('creator');

  // Camera Symbol AI System Assistant State (Gemini powered)
  const [systemAssistantOpen, setSystemAssistantOpen] = useState(false);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const filtersContainerRef = useRef<HTMLDivElement>(null);
  const [selectedTool, setSelectedTool] = useState('All Formats & Tools');
  const [selectedContentType, setSelectedContentType] = useState('All Types');
  const [selectedSpecialization, setSelectedSpecialization] = useState('All Specializations');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'projects' | 'rate-low' | 'rate-high'>('rating');

  const activeAdvancedFilterCount =
    (selectedTool !== 'All Formats & Tools' ? 1 : 0) +
    (selectedContentType !== 'All Types' ? 1 : 0) +
    (selectedSpecialization !== 'All Specializations' ? 1 : 0) +
    (verifiedOnly ? 1 : 0);

  // Modals State
  const [inspectingItem, setInspectingItem] = useState<{ creator: Creator; item: PortfolioItem } | null>(null);
  const [hiringCreator, setHiringCreator] = useState<Creator | null>(null);
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [builderInitialPrompt, setBuilderInitialPrompt] = useState('');
  const [builderTargetCreator, setBuilderTargetCreator] = useState<Creator | null>(null);

  // Theme State (Default: Minimal Editorial Light UI)
  const [theme, setTheme] = useState<'dark' | 'light'>('light');

  // Toast System State
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Restore session, API keys, theme from localStorage
  useEffect(() => {
    try {
      const storedAuth = localStorage.getItem('gencraft_is_authenticated') || localStorage.getItem('createai_is_authenticated');
      const storedUser = localStorage.getItem('gencraft_current_user') || localStorage.getItem('createai_current_user');
      const storedGroq = localStorage.getItem('gencraft_groq_key') || localStorage.getItem('createai_groq_key');
      const storedGemini = localStorage.getItem('gencraft_gemini_key') || localStorage.getItem('createai_gemini_key');
      const storedTheme = (localStorage.getItem('gencraft_theme') || localStorage.getItem('createai_theme')) as 'dark' | 'light' | null;

      if (storedGroq) setGroqKey(storedGroq);
      if (storedGemini) setGeminiKey(storedGemini);

      if (storedAuth === 'true' && storedUser) {
        setIsAuthenticated(true);
        setCurrentUser(JSON.parse(storedUser));
      } else {
        // Requirement: website starts from the login page first
        setIsAuthenticated(false);
      }

      if (storedTheme === 'dark') {
        setTheme('dark');
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      } else {
        setTheme('light');
        document.documentElement.classList.add('light');
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {
      // LocalStorage fallback
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  // Fetch persisted marketplace data (creators and briefs) from MongoDB
  useEffect(() => {
    let isMounted = true;
    const loadMarketplaceData = async () => {
      try {
        const [creatorsRes, briefsRes] = await Promise.all([
          fetch('/api/creators'),
          fetch('/api/briefs')
        ]);
        if (creatorsRes.ok) {
          const data = await creatorsRes.json();
          if (isMounted && data.creators && Array.isArray(data.creators) && data.creators.length > 0) {
            setCreators(data.creators);
          }
        }
        if (briefsRes.ok) {
          const data = await briefsRes.json();
          if (isMounted && data.briefs && Array.isArray(data.briefs)) {
            setBriefs(prev => {
              const serverMap = new Map(data.briefs.map((b: Brief) => [b.id, b]));
              const merged = [...data.briefs];
              for (const init of prev) {
                if (!serverMap.has(init.id)) {
                  merged.push(init);
                }
              }
              return merged;
            });
          }
        }
      } catch (err) {
        console.error('Failed to load initial marketplace data:', err);
      }
    };

    loadMarketplaceData();
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  // Close search suggestions & filters popover on click outside or escape key
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
      if (filtersContainerRef.current && !filtersContainerRef.current.contains(event.target as Node)) {
        setFiltersOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsSearchFocused(false);
        setFiltersOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    try {
      localStorage.setItem('gencraft_theme', nextTheme);
    } catch (e) {}

    if (nextTheme === 'light') {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
      showToast('Switched to Light Mode');
    } else {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
      showToast('Switched to Dark Mode');
    }
  };

  const handleSaveApiKeys = (newGroq: string, newGemini: string) => {
    setGroqKey(newGroq);
    setGeminiKey(newGemini);
    try {
      localStorage.setItem('gencraft_groq_key', newGroq);
      localStorage.setItem('gencraft_gemini_key', newGemini);
    } catch (e) {}
    showToast('AI inference API keys saved successfully!');
  };

  // Login / Register Success Callback
  const handleLoginSuccess = (user: UserAccount, newCreator?: Creator) => {
    setCurrentUser(user);
    setIsAuthenticated(true);
    try {
      localStorage.setItem('gencraft_is_authenticated', 'true');
      localStorage.setItem('gencraft_current_user', JSON.stringify(user));
    } catch (e) {}

    if (newCreator) {
      setCreators(prev => {
        const cleanId = newCreator.id;
        const cleanName = newCreator.name.trim().toLowerCase();
        const cleanHandle = newCreator.handle ? newCreator.handle.trim().toLowerCase() : '';
        const filtered = prev.filter(c => 
          c.id !== cleanId && 
          c.name.trim().toLowerCase() !== cleanName && 
          (cleanHandle === '' || (c.handle && c.handle.trim().toLowerCase() !== cleanHandle))
        );
        return [newCreator, ...filtered];
      });
      setSelectedCreator(newCreator);
      setCurrentView('profile');
      showToast(`Welcome ${user.name}! Your Creator Studio profile is live in the marketplace.`);
    } else {
      showToast(`Welcome ${user.name}! Logged in as ${user.role.toUpperCase()}.`);
    }
  };

  const handleLogout = () => {
    signOutAuthUser();
    setIsAuthenticated(false);
    setIsGuestExploring(false);
    setCurrentUser(null);
    try {
      localStorage.removeItem('gencraft_is_authenticated');
      localStorage.removeItem('gencraft_current_user');
      localStorage.removeItem('createai_is_authenticated');
      localStorage.removeItem('createai_current_user');
    } catch (e) {}
    showToast('Signed out of GenCraft.');
  };

  const handleSwitchRole = (newRole: UserRole) => {
    if (!currentUser) return;
    const updated: UserAccount = {
      ...currentUser,
      role: newRole,
    };
    setCurrentUser(updated);
    try {
      localStorage.setItem('gencraft_current_user', JSON.stringify(updated));
    } catch (e) {}
    showToast(`Switched active view to ${newRole.toUpperCase()} mode.`);
  };

  // Live Sync Real Person Creators from /api/live-sync
  const handleSyncLiveRealPersons = async () => {
    setIsSyncing(true);
    showToast('Refreshing Instagram creator directory...');

    try {
      const res = await fetch('/api/live-sync');
      if (res.ok) {
        const data = await res.json();
        if (data.creators && Array.isArray(data.creators)) {
          setCreators(prev => {
            const existingIds = new Set(prev.map(c => c.id));
            const existingNames = new Set(prev.map(c => c.name.trim().toLowerCase()));
            const newOnly = data.creators.filter((c: Creator) => !existingIds.has(c.id) && !existingNames.has(c.name.trim().toLowerCase()));
            return [...newOnly, ...prev];
          });
          showToast(`Synced ${data.creators.length} Instagram creators into the directory.`);
        }
      }
    } catch (err) {
      console.error('Error syncing creators:', err);
      showToast('Directory refresh completed.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Toggle Saved Creator
  const handleToggleSave = (creatorId: string) => {
    if (savedCreatorIds.includes(creatorId)) {
      setSavedCreatorIds(savedCreatorIds.filter(id => id !== creatorId));
      showToast('Creator removed from your shortlist.');
    } else {
      setSavedCreatorIds([...savedCreatorIds, creatorId]);
      showToast('Creator saved to your shortlist!');
    }
  };

  // Switch to Creator Profile View
  const handleSelectCreator = (creator: Creator) => {
    setSelectedCreator(creator);
    setCurrentView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Inspect Portfolio Item Modal
  const handleSelectPortfolioItem = (creator: Creator, item: PortfolioItem) => {
    setInspectingItem({ creator, item });
  };

  // Request Similar Asset from Brief Builder
  const handleRequestSimilar = (item: PortfolioItem, creator: Creator) => {
    setBuilderInitialPrompt(`Create an Instagram campaign in the style of "${item.title}" (${item.specificModel || item.aspectRatio}). Format notes: ${item.workflowDescription}`);
    setBuilderTargetCreator(creator);
    setCurrentView('brief-builder');
    showToast(`Pre-filled Brief Builder with ${creator.name}’s style!`);
  };

  // Open Direct Chat with Creator
  const handleOpenChat = (creator?: Creator | null) => {
    setChatTargetCreator(creator || creators[0] || null);
    setChatModalOpen(true);
  };

  const [matchingBrief, setMatchingBrief] = useState<Brief | null>(null);

  // Publish New Brief from Builder
  const handlePublishBrief = (newBrief: Brief) => {
    setBriefs(prev => [newBrief, ...prev.filter(b => b.id !== newBrief.id)]);
    setMatchingBrief(newBrief);
    showToast(`Campaign Brief "${newBrief.title}" published! Displaying explainable creator matches.`);
  };

  // Direct Hire Modal trigger
  const handleHireDirect = (creator: Creator) => {
    setHiringCreator(creator);
  };

  // Explore Matching Creators from Briefs
  const handleExploreMatchingCreators = (tools: string[]) => {
    if (tools.length > 0) {
      setSelectedTool(tools[0]);
    }
    setCurrentView('discovery');
    showToast(`Filtered creators specialized in ${tools.join(', ')}.`);
  };

  // Guaranteed Unique Creators List (Deduplicated by ID / Name / Handle)
  const uniqueCreators = useMemo(() => {
    const seen = new Set<string>();
    return creators.filter((c) => {
      const key = (c.id || c.handle || c.name).trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [creators]);

  // 4-Layer Semantic & Lexical Search Results
  const searchResults = useMemo(() => {
    return searchCreators(uniqueCreators, {
      query: searchQuery,
      tool: selectedTool,
      specialization: selectedSpecialization,
      contentType: selectedContentType,
      verifiedOnly,
    });
  }, [uniqueCreators, searchQuery, selectedTool, selectedSpecialization, selectedContentType, verifiedOnly]);

  const searchResultMap = useMemo(() => {
    const map = new Map<string, SearchResult>();
    for (const r of searchResults) {
      map.set(r.creator.id, r);
    }
    return map;
  }, [searchResults]);

  // Live matching creators in Search Bar Dropdown
  const searchDropdownCreators = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchResults.slice(0, 5).map(r => r.creator);
  }, [searchResults, searchQuery]);

  // Filtered and Sorted Creators List for the Grid
  const filteredCreators = useMemo(() => {
    if (searchQuery.trim()) {
      return searchResults.map(r => r.creator);
    }

    return [...searchResults.map(r => r.creator)].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'projects') return b.completedProjects - a.completedProjects;
      if (sortBy === 'rate-low') return a.hourlyRate - b.hourlyRate;
      if (sortBy === 'rate-high') return b.hourlyRate - a.hourlyRate;
      return 0;
    });
  }, [searchResults, searchQuery, sortBy]);

  // Reset all filters
  const resetFilters = () => {
    setSearchQuery('');
    setSelectedTool('All Formats & Tools');
    setSelectedContentType('All Types');
    setSelectedSpecialization('All Specializations');
    setVerifiedOnly(false);
  };

  const hasActiveFilters = searchQuery !== '' || selectedTool !== 'All Formats & Tools' || selectedContentType !== 'All Types' || selectedSpecialization !== 'All Specializations' || verifiedOnly;

  // Saved Creators Objects
  const savedCreatorsList = useMemo(() => {
    return creators.filter(c => savedCreatorIds.includes(c.id));
  }, [creators, savedCreatorIds]);

  // Public landing page before login for unauthenticated visitors
  if (authLoaded && !isAuthenticated && !isGuestExploring) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 transition-colors">
        <LandingPage
          onExplore={() => setIsGuestExploring(true)}
          onOpenAuth={(mode = 'signup', role = 'creator') => {
            setAuthModalInitialMode(mode);
            setAuthModalInitialRole(role);
            setAuthModalOpen(true);
          }}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          currentUser={currentUser}
          initialMode={authModalInitialMode}
          initialRole={authModalInitialRole}
          onLoginSuccess={(user, newCreator) => {
            setAuthModalOpen(false);
            handleLoginSuccess(user, newCreator);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 selection:bg-rose-600 selection:text-white relative">
      
      {/* Subtle Grid Background */}
      <div className="absolute inset-0 bg-grid-subtle pointer-events-none opacity-40" />

      {/* Fluent AI Voice Greeting Banner Alert */}
      {voiceBanner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-900/95 border border-emerald-500/60 shadow-2xl backdrop-blur-md flex items-center gap-3 animate-fade-in text-xs text-white">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <Volume2 className="w-4 h-4 animate-pulse" />
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          </div>
          <span className="font-medium text-emerald-300">{voiceBanner}</span>
        </div>
      )}

      {/* Main Top Navigation */}
      <Navbar
        currentView={currentView}
        onNavigate={(view) => {
          if (!currentUser && !isAuthenticated && view === 'discovery' && currentView === 'discovery') {
            setIsGuestExploring(false);
            return;
          }
          if (!currentUser && (view === 'workspace' || view === 'brief-builder')) {
            setAuthModalInitialMode('login');
            setAuthModalOpen(true);
            return;
          }
          setCurrentView(view);
          if (view === 'discovery') {
            setSelectedCreator(null);
          }
        }}
        savedCount={savedCreatorIds.length}
        briefsCount={briefs.length}
        onOpenSavedModal={() => setSavedModalOpen(true)}
        currentUser={currentUser}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenApiConfig={() => {}}
        onSyncLiveRealPersons={handleSyncLiveRealPersons}
        isSyncing={isSyncing}
        onLogout={handleLogout}
        onSwitchRole={handleSwitchRole}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenChat={() => handleOpenChat()}
      />

      {/* Main View Router */}
      <main className="flex-1 pb-16 relative z-10">
        
        {/* VIEW 1: CREATOR DISCOVERY (HOME) */}
        {currentView === 'discovery' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            
            {/* Hero / Header Section */}
            <FadeInSection delayMs={40} className="text-center max-w-3xl mx-auto mb-8 pt-2 p-4 rounded-2xl border border-transparent">
              {/* Vetted Talent Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 text-xs font-medium mb-4 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                <span>Instagram Creator Directory</span>
                <span className="text-zinc-300 dark:text-zinc-600">•</span>
                <span className="text-zinc-800 dark:text-zinc-300 font-medium text-[11px]">Verified Brands &amp; Talent</span>
              </div>

              {/* Title */}
              <h1 className="text-3xl sm:text-5xl font-bold text-zinc-950 dark:text-white tracking-tight leading-[1.12]">
                Curated Instagram Creators for Modern Brand Campaigns
              </h1>
              
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 mt-3.5 max-w-2xl mx-auto leading-relaxed">
                Partner directly with vetted Instagram creators for Reels, Carousels, Stories, and authentic UGC—with transparent rates and paid usage rights.
              </p>
            </FadeInSection>

            {/* Modern Search Toolbar + Category Tabs */}
            <FadeInSection delayMs={80} className="mb-8 space-y-4 relative z-30" enableGlow={false}>
              {/* Row 1: Unified Search Input + Filters Popover + Sort */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {/* Search Input & Live Suggestions */}
                <div
                  ref={searchContainerRef}
                  className="relative flex-1"
                  style={{ zIndex: isSearchFocused && searchQuery.trim().length > 0 ? 50 : 20 }}
                >
                  <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-3.5 z-10" />
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setIsSearchFocused(true)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        setIsSearchFocused(false);
                      }
                    }}
                    placeholder="Search creators by niche, city, handle, or Instagram format..."
                    className="w-full pl-11 pr-14 min-h-[44px] py-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
                  />
                  <div className="absolute right-3.5 top-2.5 flex items-center gap-1.5 z-10">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setIsSearchFocused(false);
                        }}
                        className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white p-1"
                        aria-label="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="hidden sm:inline-block text-[10px] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700">
                      /
                    </span>
                  </div>

                  {/* Live Suggestions Dropdown */}
                  {isSearchFocused && searchQuery.trim().length > 0 && (
                    <div
                      className="absolute top-full left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#09090b] border border-zinc-200 dark:border-zinc-700 shadow-2xl p-4 space-y-3 ring-1 ring-zinc-200 dark:ring-white/10"
                      style={{ zIndex: 9999 }}
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase text-zinc-500 dark:text-zinc-400 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                        <span className="flex items-center gap-1.5">
                          <Search className="w-3.5 h-3.5 text-rose-500" />
                          <span>Creators matching &ldquo;{searchQuery}&rdquo; ({searchDropdownCreators.length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsSearchFocused(false)}
                          className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[10px] transition-colors"
                        >
                          Close ✕
                        </button>
                      </div>

                      {searchDropdownCreators.length === 0 ? (
                        <div className="py-4 text-center text-xs text-zinc-500">
                          No creators found matching &ldquo;{searchQuery}&rdquo;. Try another niche, city, or category below.
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto space-y-2 pr-1 no-scrollbar">
                          {searchDropdownCreators.slice(0, 6).map((c) => (
                            <div
                              key={c.id}
                              className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-850 border border-zinc-200 dark:border-zinc-800 transition-all flex items-center justify-between gap-3 group"
                            >
                              <div
                                onClick={() => {
                                  handleSelectCreator(c);
                                  setIsSearchFocused(false);
                                }}
                                className="flex items-center gap-3 cursor-pointer min-w-0 flex-1"
                              >
                                <img
                                  src={c.avatar}
                                  alt={c.name}
                                  className="w-10 h-10 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                                      {c.name}
                                    </span>
                                    {c.isVerified && (
                                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                    )}
                                  </div>
                                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                                    {c.specialization}
                                  </p>
                                  <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono mt-0.5">
                                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">₹{c.hourlyRate.toLocaleString('en-IN')}/collab</span>
                                    <span>•</span>
                                    <span className="truncate">{c.tools.slice(0, 3).join(', ')}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleOpenChat(c);
                                    setIsSearchFocused(false);
                                  }}
                                  className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 flex items-center gap-1"
                                >
                                  <MessageSquare className="w-3 h-3 text-zinc-400" />
                                  <span>Chat</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSelectCreator(c);
                                    setIsSearchFocused(false);
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-950"
                                >
                                  Profile
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Inline Filters Popover Trigger + Sort */}
                <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0" ref={filtersContainerRef}>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setFiltersOpen((prev) => !prev)}
                      className={`inline-flex items-center gap-2 px-4 min-h-[44px] sm:min-h-0 py-2.5 rounded-2xl text-xs font-medium border shadow-sm transition-colors whitespace-nowrap ${
                        filtersOpen || activeAdvancedFilterCount > 0
                          ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 border-zinc-900 dark:border-white'
                          : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Filters</span>
                      {activeAdvancedFilterCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                          {activeAdvancedFilterCount}
                        </span>
                      )}
                    </button>

                    {filtersOpen && (
                      <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[calc(100vw-2rem)] max-w-[340px] sm:w-96 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl p-4 space-y-4 z-50">
                        <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-2.5">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-white">Filter Creators</span>
                          <div className="flex items-center gap-3">
                            {hasActiveFilters && (
                              <button
                                type="button"
                                onClick={resetFilters}
                                className="text-[11px] font-medium text-rose-600 hover:underline flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset all</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setFiltersOpen(false)}
                              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-white"
                              aria-label="Close filters"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="block text-[11px] font-medium text-zinc-500 mb-1">Instagram Format / Tool</label>
                            <select
                              value={selectedTool}
                              onChange={(e) => setSelectedTool(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:outline-none"
                            >
                              {TOOL_OPTIONS.map((tool) => (
                                <option key={tool} value={tool}>{tool}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-zinc-500 mb-1">Media Type</label>
                            <select
                              value={selectedContentType}
                              onChange={(e) => setSelectedContentType(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:outline-none"
                            >
                              {CONTENT_TYPE_OPTIONS.map((type) => (
                                <option key={type} value={type}>{type}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-zinc-500 mb-1">Creator Niche</label>
                            <select
                              value={selectedSpecialization}
                              onChange={(e) => setSelectedSpecialization(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl text-xs font-medium text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 focus:outline-none"
                            >
                              {SPECIALIZATION_OPTIONS.map((spec) => (
                                <option key={spec} value={spec}>
                                  {spec === 'All Specializations' ? 'All Niches' : spec}
                                </option>
                              ))}
                            </select>
                          </div>

                          <label className="flex items-center justify-between pt-1 cursor-pointer">
                            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                              Verified Creators Only
                            </span>
                            <input
                              type="checkbox"
                              checked={verifiedOnly}
                              onChange={(e) => setVerifiedOnly(e.target.checked)}
                              className="h-4 w-4 accent-zinc-900 rounded"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  <select
                    value={sortBy}
                    onChange={(e: any) => setSortBy(e.target.value)}
                    aria-label="Sort creators"
                    className="px-3.5 min-h-[44px] sm:min-h-0 py-2.5 rounded-2xl text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm focus:outline-none"
                  >
                    <option value="rating">Top Rated</option>
                    <option value="projects">Most Campaigns</option>
                    <option value="rate-low">Rate: Low to High</option>
                    <option value="rate-high">Rate: High to Low</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Single Sleek Category Pill Strip */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {CATEGORY_TABS.map((tab) => {
                    const isActive =
                      tab.query === ''
                        ? searchQuery === ''
                        : searchQuery.toLowerCase() === tab.query.toLowerCase();
                    return (
                      <button
                        key={tab.label}
                        type="button"
                        onClick={() => {
                          setSearchQuery(isActive && tab.query !== '' ? '' : tab.query);
                          setIsSearchFocused(false);
                        }}
                        className={`px-3.5 min-h-[38px] sm:min-h-0 py-1.5 rounded-full text-xs whitespace-nowrap transition-all shrink-0 border ${
                          isActive
                            ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-semibold border-zinc-900 dark:border-white shadow-sm'
                            : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 hover:text-zinc-950'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white flex items-center gap-1 shrink-0 px-2 py-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </FadeInSection>

            {/* Results Counter Bar */}
            <FadeInSection delayMs={160} className="space-y-5" enableGlow={false}>
              <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400 mb-1 px-1">
                <p>
                  Showing <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">{filteredCreators.length}</strong> Instagram creators
                  {selectedTool !== 'All Formats & Tools' && <span> for <strong className="text-zinc-800 dark:text-zinc-200">{selectedTool}</strong></span>}
                  {selectedContentType !== 'All Types' && <span> in <strong className="text-zinc-800 dark:text-zinc-200">{selectedContentType}</strong></span>}
                </p>
                
                <div className="hidden sm:flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="font-mono text-[11px]">Paid Partnership &amp; Whitelisting Ready</span>
                </div>
              </div>

              {/* CREATOR GRID */}
              {filteredCreators.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                  {filteredCreators.map((creator) => (
                    <CreatorCard
                      key={creator.id}
                      creator={creator}
                      searchResult={searchQuery.trim() ? searchResultMap.get(creator.id) : undefined}
                      onSelectCreator={handleSelectCreator}
                      onSelectPortfolioItem={handleSelectPortfolioItem}
                      isSaved={savedCreatorIds.includes(creator.id)}
                      onToggleSave={handleToggleSave}
                      onHireDirect={handleHireDirect}
                      onOpenChat={handleOpenChat}
                    />
                  ))}
                </div>
              ) : (
                /* EMPTY SEARCH RESULTS STATE */
                <div className="bg-zinc-900/40 backdrop-blur-md rounded-2xl border border-zinc-800 p-10 text-center max-w-md mx-auto my-12 space-y-3">
                  <div className="w-12 h-12 rounded-xl bg-zinc-950 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-400">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      No creators found
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-sm mx-auto leading-relaxed">
                      No Instagram creators match &quot;{searchQuery || selectedTool}&quot;. Try broadening your filter selection.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                    <button
                      onClick={resetFilters}
                      className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs transition-colors"
                    >
                      Reset Filters
                    </button>
                    <button
                      onClick={() => {
                        resetFilters();
                        setSelectedTool('Instagram Reels');
                      }}
                      className="px-3 py-2 rounded-lg bg-white hover:bg-zinc-50 dark:bg-zinc-950 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs border border-zinc-200 dark:border-zinc-800"
                    >
                      Reels Creators
                    </button>
                  </div>
                </div>
              )}
            </FadeInSection>

            {/* Bottom Callout: Need custom brief? */}
            <FadeInSection delayMs={200} className="mt-14 bg-white dark:bg-zinc-900/50 rounded-2xl p-6 sm:p-8 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
              <div className="space-y-1 text-center md:text-left">
                <div className="inline-flex items-center gap-1.5 text-rose-600 dark:text-zinc-400 text-xs font-medium">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Planning an Instagram Campaign?</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-semibold text-zinc-950 dark:text-white tracking-tight">
                  Post a Creator Brief &amp; Get Smart Matches
                </h3>
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 max-w-xl font-normal leading-relaxed">
                  Outline your Reels, Carousel, or Story deliverables, campaign budget, and whitelisting rights to match with vetted Instagram creators.
                </p>
              </div>

              <button
                onClick={() => {
                  setBuilderInitialPrompt('');
                  setBuilderTargetCreator(null);
                  setCurrentView('brief-builder');
                }}
                className="px-5 py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 font-semibold text-xs sm:text-sm text-white dark:text-zinc-950 transition-colors shrink-0"
              >
                Create Campaign Brief
              </button>
            </FadeInSection>

          </div>
        )}

        {/* VIEW 2: CREATOR PROFILE & PORTFOLIO VIEW */}
        {currentView === 'profile' && selectedCreator && (
          <FadeInSection delayMs={20} className="w-full">
            <CreatorProfile
              creator={selectedCreator}
              onBack={() => setCurrentView('discovery')}
              onSelectPortfolioItem={handleSelectPortfolioItem}
              isSaved={savedCreatorIds.includes(selectedCreator.id)}
              onToggleSave={handleToggleSave}
              onHireDirect={handleHireDirect}
              onRequestBriefForCreator={(creator) => {
                setBuilderTargetCreator(creator);
                setBuilderInitialPrompt(`Campaign brief specifically tailored for ${creator.name} (${creator.specialization}).`);
                setCurrentView('brief-builder');
              }}
              onOpenChat={handleOpenChat}
            />
          </FadeInSection>
        )}

        {/* VIEW 3: AI-ASSISTED BRIEF BUILDER */}
        {currentView === 'brief-builder' && (
          <FadeInSection delayMs={20} className="w-full">
            <BriefBuilder
              onPublishBrief={handlePublishBrief}
              onExploreMatchingCreators={handleExploreMatchingCreators}
              initialPrompt={builderInitialPrompt}
              preselectedCreator={builderTargetCreator}
              groqKey={groqKey}
              geminiKey={geminiKey}
              currentUser={currentUser}
              onOpenApiConfig={currentUser?.role === 'brand' ? () => setApiConfigModalOpen(true) : undefined}
            />
          </FadeInSection>
        )}

        {/* VIEW 4: MARKETPLACE BRIEFS FEED */}
        {currentView === 'briefs-feed' && (
          <FadeInSection delayMs={20} className="w-full">
            <BriefsFeed
              briefs={briefs}
              currentUser={currentUser}
              onNavigateToBuilder={() => {
                setBuilderInitialPrompt('');
                setBuilderTargetCreator(null);
                setCurrentView('brief-builder');
              }}
              onExploreMatchingCreators={handleExploreMatchingCreators}
            />
          </FadeInSection>
        )}

        {/* VIEW 5: ROUND 2 ENGAGEMENT WORKSPACE & DELIVERY CHECKER */}
        {currentView === 'workspace' && (
          <FadeInSection delayMs={20} className="w-full">
            <EngagementWorkspace
              currentUser={currentUser}
              onBack={() => setCurrentView('discovery')}
            />
          </FadeInSection>
        )}

        {/* VIEW 6: CREATOR PROFILE & PORTFOLIO STUDIO */}
        {currentView === 'creator-profile' && currentUser && (
          <FadeInSection delayMs={20} className="w-full">
            <CreatorProfileEditor
              currentUser={currentUser}
              onBack={() => setCurrentView('discovery')}
              onPreviewPublicProfile={(creatorId) => {
                const found = creators.find(c => c.id === creatorId);
                if (found) {
                  setSelectedCreator(found);
                  setCurrentView('profile');
                } else {
                  window.open(`/creators/${creatorId}`, '_blank');
                }
              }}
            />
          </FadeInSection>
        )}

      </main>

      {/* Direct Client ⇄ Employee Creator Chat Modal */}
      <ChatModal
        isOpen={chatModalOpen}
        onClose={() => setChatModalOpen(false)}
        targetCreator={chatTargetCreator}
        creators={creators}
        currentUser={currentUser}
        onOpenBriefBuilderWithCreator={(creator) => {
          setBuilderTargetCreator(creator);
          setBuilderInitialPrompt(`Direct project commission for ${creator.name} (${creator.specialization}).`);
          setCurrentView('brief-builder');
        }}
      />

      {/* 1. Auth & Role-Based Registration Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        currentUser={currentUser}
        initialMode={authModalInitialMode}
        initialRole={authModalInitialRole}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* 3. Portfolio Detail Modal (Click-to-Inspect) */}
      {inspectingItem && (
        <PortfolioModal
          creator={inspectingItem.creator}
          item={inspectingItem.item}
          onClose={() => setInspectingItem(null)}
          onRequestSimilar={handleRequestSimilar}
        />
      )}

      {/* 4. Hire Direct Modal */}
      {hiringCreator && (
        <HireModal
          creator={hiringCreator}
          briefs={briefs}
          currentUser={currentUser}
          onClose={() => setHiringCreator(null)}
          onSuccess={(msg) => showToast(msg)}
        />
      )}

      {/* 5. Saved Creators Modal */}
      {savedModalOpen && (
        <SavedModal
          savedCreators={savedCreatorsList}
          onClose={() => setSavedModalOpen(false)}
          onSelectCreator={(c) => {
            handleSelectCreator(c);
            setSavedModalOpen(false);
          }}
          onRemoveSaved={handleToggleSave}
          onClearAll={() => {
            setSavedCreatorIds([]);
            showToast('Shortlist cleared.');
          }}
        />
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-20 z-50 bg-zinc-900 text-zinc-100 text-xs font-medium px-4 py-3 rounded-xl shadow-lg border border-zinc-750 flex items-center gap-2.5 backdrop-blur-xl animate-slide-up">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Minimal Editorial Footer */}
      <footer className="border-t border-zinc-200 dark:border-zinc-850 bg-white dark:bg-zinc-950 py-8 text-xs text-zinc-500 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded bg-zinc-900 dark:bg-zinc-800 text-white dark:text-zinc-200 flex items-center justify-center font-bold text-[10px]">
              GC
            </div>
            <span className="font-semibold text-zinc-900 dark:text-zinc-200 text-xs">GenCraft</span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span>Instagram Brand &amp; Creator Collaboration Platform</span>
          </div>
          <div className="flex items-center gap-5 text-xs text-zinc-500 dark:text-zinc-400">
            <button onClick={() => setCurrentView('discovery')} className="hover:text-zinc-900 dark:hover:text-white transition-colors">Discover</button>
            <button onClick={() => setCurrentView('brief-builder')} className="hover:text-zinc-900 dark:hover:text-white transition-colors">Brief Builder</button>
            <button onClick={() => setCurrentView('briefs-feed')} className="hover:text-zinc-900 dark:hover:text-white transition-colors">Campaign Briefs</button>
            <button onClick={() => setCurrentView('workspace')} className="hover:text-emerald-700 text-emerald-600 dark:text-emerald-400 font-medium transition-colors">Workspace</button>
            <button onClick={() => handleOpenChat()} className="hover:text-zinc-900 dark:hover:text-white transition-colors">Direct Messages</button>
            <span className="text-zinc-400 dark:text-zinc-600">© 2026 GenCraft</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

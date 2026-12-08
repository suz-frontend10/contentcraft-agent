'use client';

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Navbar } from '../components/Navbar';
import { CreatorCard } from '../components/CreatorCard';
import { CreatorProfile } from '../components/CreatorProfile';
import { BriefBuilder } from '../components/BriefBuilder';
import { BriefsFeed } from '../components/BriefsFeed';
import { BrandSentBriefsView } from '../components/BrandSentBriefsView';
import { CampaignAgentView } from '../components/CampaignAgentView';
import { PortfolioModal } from '../components/PortfolioModal';
import { HireModal } from '../components/HireModal';
import { SavedModal } from '../components/SavedModal';
import { AuthModal } from '../components/AuthModal';
import { AuthGate } from '../components/AuthGate';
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
  Instagram,
  Volume2,
  MapPin,
  Globe,
  Briefcase
} from 'lucide-react';

const SECTOR_OPTIONS = [
  { label: 'All Sectors', tokens: [] as string[] },
  { label: 'Automotive & Tech', tokens: ['automotive', 'tech', 'gadgets', 'electronics'] },
  { label: 'Beauty & Skincare', tokens: ['beauty', 'skincare', 'cosmetics', 'botanicals'] },
  { label: 'Fashion & Luxury', tokens: ['fashion', 'couture', 'watches', 'luxury', 'interiors'] },
  { label: 'Travel & Hospitality', tokens: ['travel', 'hospitality', 'architecture'] },
  { label: 'Food, Beverage & Fitness', tokens: ['food', 'beverage', 'fitness', 'wellness'] },
  { label: 'Lifestyle, Gaming & Art', tokens: ['lifestyle', 'gaming', 'art'] },
  { label: 'Audio & Podcasts', tokens: ['audio', 'podcast', 'voiceover', 'regional'] },
  { label: 'Apps & UGC', tokens: ['apps', 'fintech', 'ugc'] },
];

const LOCALITY_OPTIONS = [
  { label: 'All States & Localities', tokens: [] as string[] },
  { label: 'Karnataka (Bengaluru)', tokens: ['karnataka', 'bengaluru', 'bangalore'] },
  { label: 'Telangana (Hyderabad)', tokens: ['telangana', 'hyderabad'] },
  { label: 'Delhi NCR (New Delhi & Gurugram)', tokens: ['delhi', 'gurugram', 'ncr'] },
  { label: 'Maharashtra (Mumbai)', tokens: ['maharashtra', 'mumbai'] },
  { label: 'Tamil Nadu (Chennai)', tokens: ['tamil nadu', 'chennai'] },
  { label: 'Kerala (Kochi)', tokens: ['kerala', 'kochi'] },
  { label: 'Chandigarh & Punjab', tokens: ['chandigarh', 'punjab'] },
];

const LANGUAGE_OPTIONS = [
  'All Languages',
  'English',
  'Hindi',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Marathi',
  'Punjabi',
];

export default function Home() {
  // Navigation / View State
  const [currentView, setCurrentView] = useState<PageView>('discovery');
  const [creatorFeedTab, setCreatorFeedTab] = useState<'all' | 'applied'>('all');
  const [selectedCreator, setSelectedCreator] = useState<Creator | null>(null);
  
  // Data State
  const [creators, setCreators] = useState<Creator[]>(MOCK_CREATORS);
  const [briefs, setBriefs] = useState<Brief[]>(INITIAL_BRIEFS);
  const [savedCreatorIds, setSavedCreatorIds] = useState<string[]>(['creator-1', 'creator-3']);

  // Authentication Gate State (Website starts from login page first)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoaded, setAuthLoaded] = useState<boolean>(false);
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);

  // Auth & User State (strictly determined by login session)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [apiConfigModalOpen, setApiConfigModalOpen] = useState(false);
  const [groqKey, setGroqKey] = useState<string>('');
  const [geminiKey, setGeminiKey] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);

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
  const [selectedSector, setSelectedSector] = useState('All Sectors');
  const [selectedLocality, setSelectedLocality] = useState('All States & Localities');
  const [selectedLanguage, setSelectedLanguage] = useState('All Languages');
  const [selectedTool, setSelectedTool] = useState('All Formats & Tools');
  const [selectedContentType, setSelectedContentType] = useState('All Types');
  const [selectedSpecialization, setSelectedSpecialization] = useState('All Specializations');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const activeAdvancedFilterCount =
    (selectedSector !== 'All Sectors' ? 1 : 0) +
    (selectedLocality !== 'All States & Localities' ? 1 : 0) +
    (selectedLanguage !== 'All Languages' ? 1 : 0) +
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

  // Restore session from authoritative server cookie + localStorage fallback
  useEffect(() => {
    let active = true;
    const initSession = async () => {
      try {
        const storedAuth = localStorage.getItem('gencraft_is_authenticated') || localStorage.getItem('createai_is_authenticated');
        const storedUser = localStorage.getItem('gencraft_current_user') || localStorage.getItem('createai_current_user');
        const storedGroq = localStorage.getItem('gencraft_groq_key') || localStorage.getItem('createai_groq_key');
        const storedGemini = localStorage.getItem('gencraft_gemini_key') || localStorage.getItem('createai_gemini_key');
        const storedTheme = (localStorage.getItem('gencraft_theme') || localStorage.getItem('createai_theme')) as 'dark' | 'light' | null;

        if (storedGroq) setGroqKey(storedGroq);
        if (storedGemini) setGeminiKey(storedGemini);

        if (storedTheme === 'dark') {
          setTheme('dark');
          document.documentElement.classList.add('dark');
          document.documentElement.classList.remove('light');
        } else {
          setTheme('light');
          document.documentElement.classList.add('light');
          document.documentElement.classList.remove('dark');
        }

        // Check authoritative server session first so UI and backend never mismatch
        try {
          const meRes = await fetch('/api/auth/me', { credentials: 'include' });
          if (meRes.ok) {
            const meData = await meRes.json();
            if (active && meData.authenticated && meData.user) {
              setIsAuthenticated(true);
              setCurrentUser(meData.user);
              if (meData.user.role === 'creator') {
                setCurrentView('briefs-feed');
              }
              try {
                localStorage.setItem('gencraft_is_authenticated', 'true');
                localStorage.setItem('gencraft_current_user', JSON.stringify(meData.user));
              } catch {}
              return;
            }
          }
        } catch {}

        if (active && storedAuth === 'true' && storedUser) {
          const parsedUser = JSON.parse(storedUser);
          setIsAuthenticated(true);
          setCurrentUser(parsedUser);
          if (parsedUser?.role === 'creator') {
            setCurrentView('briefs-feed');
          }
        } else if (active) {
          setIsAuthenticated(false);
          setCurrentUser(null);
        }
      } catch (e) {
        if (active) {
          setIsAuthenticated(false);
          setCurrentUser(null);
        }
      } finally {
        if (active) setAuthLoaded(true);
      }
    };

    initSession();
    return () => {
      active = false;
    };
  }, []);

  const refreshBriefs = useCallback(async () => {
    try {
      const briefsRes = await fetch('/api/briefs', {
        headers: currentUser?.id ? { 'x-user-id': currentUser.id } : undefined,
      });
      if (briefsRes.ok) {
        const data = await briefsRes.json();
        if (data.briefs && Array.isArray(data.briefs)) {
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
      console.error('Failed to refresh briefs:', err);
    }
  }, [currentUser?.id]);

  // Fetch persisted marketplace data (creators and briefs) from MongoDB
  useEffect(() => {
    let isMounted = true;
    const loadMarketplaceData = async () => {
      try {
        const [creatorsRes, briefsRes] = await Promise.all([
          fetch('/api/creators'),
          fetch('/api/briefs', {
            headers: currentUser?.id ? { 'x-user-id': currentUser.id } : undefined,
          })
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
      setCurrentView('creator-profile');
      showToast(`Welcome ${user.name}! Your Creator Studio profile is live.`);
    } else if (user.role === 'creator') {
      setSelectedCreator(null);
      setCurrentView('briefs-feed');
      showToast(`Welcome ${user.name}! Viewing open brand campaigns.`);
    } else {
      setSelectedCreator(null);
      setCurrentView('discovery');
      showToast(`Welcome ${user.name}! Logged in as ${user.role.toUpperCase()}.`);
    }
  };

  const handleLogout = async () => {
    signOutAuthUser();
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {}
    setIsAuthenticated(false);
    setIsGuestExploring(false);
    setCurrentUser(null);
    setSelectedCreator(null);
    setCurrentView('discovery');
    try {
      localStorage.removeItem('gencraft_is_authenticated');
      localStorage.removeItem('gencraft_current_user');
      localStorage.removeItem('createai_is_authenticated');
      localStorage.removeItem('createai_current_user');
    } catch (e) {}
    showToast('Signed out of GenCraft.');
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

  // Apply priority-ordered filters: 1. Sector -> 2. State / Locality -> 3. Language
  const priorityFilteredResults = useMemo(() => {
    const sectorObj = SECTOR_OPTIONS.find((s) => s.label === selectedSector);
    const localityObj = LOCALITY_OPTIONS.find((l) => l.label === selectedLocality);

    return searchResults.filter(({ creator }) => {
      // 1. Sector filter (Primary)
      if (selectedSector !== 'All Sectors' && sectorObj && sectorObj.tokens.length > 0) {
        const sectorHaystack = `${creator.niche || ''} ${creator.specialization || ''} ${creator.bio || ''} ${(creator.skills || []).join(' ')}`.toLowerCase();
        const matchesSector = sectorObj.tokens.some((tok) => sectorHaystack.includes(tok));
        if (!matchesSector) return false;
      }

      // 2. State / Locality filter (Secondary)
      if (selectedLocality !== 'All States & Localities') {
        const locHaystack = (creator.location || '').toLowerCase();
        if (localityObj && localityObj.tokens.length > 0) {
          const matchesLoc = localityObj.tokens.some((tok) => locHaystack.includes(tok));
          if (!matchesLoc) return false;
        } else if (!locHaystack.includes(selectedLocality.toLowerCase())) {
          return false;
        }
      }

      // 3. Language filter (Tertiary)
      if (selectedLanguage !== 'All Languages') {
        const langLower = selectedLanguage.toLowerCase();
        const declaredLangs = (creator.languages || []).map((l) => l.toLowerCase());
        const skillsAndBio = `${(creator.skills || []).join(' ')} ${creator.bio || ''}`.toLowerCase();
        const matchesLang =
          declaredLangs.some((l) => l === langLower || l.includes(langLower)) ||
          skillsAndBio.includes(langLower);
        if (!matchesLang) return false;
      }

      return true;
    });
  }, [searchResults, selectedSector, selectedLocality, selectedLanguage]);

  const searchResultMap = useMemo(() => {
    const map = new Map<string, SearchResult>();
    for (const r of priorityFilteredResults) {
      map.set(r.creator.id, r);
    }
    return map;
  }, [priorityFilteredResults]);

  // Live matching creators in Search Bar Dropdown
  const searchDropdownCreators = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return priorityFilteredResults.slice(0, 5).map(r => r.creator);
  }, [priorityFilteredResults, searchQuery]);

  // Filtered and Sorted Creators List for the Grid
  const filteredCreators = useMemo(() => {
    if (searchQuery.trim()) {
      return priorityFilteredResults.map(r => r.creator);
    }

    return [...priorityFilteredResults.map(r => r.creator)].sort((a, b) => b.rating - a.rating);
  }, [priorityFilteredResults, searchQuery]);

  // Reset all filters
  const resetFilters = () => {
    setSearchQuery('');
    setSelectedSector('All Sectors');
    setSelectedLocality('All States & Localities');
    setSelectedLanguage('All Languages');
    setSelectedTool('All Formats & Tools');
    setSelectedContentType('All Types');
    setSelectedSpecialization('All Specializations');
    setVerifiedOnly(false);
  };

  const hasActiveFilters =
    searchQuery !== '' ||
    selectedSector !== 'All Sectors' ||
    selectedLocality !== 'All States & Localities' ||
    selectedLanguage !== 'All Languages' ||
    selectedTool !== 'All Formats & Tools' ||
    selectedContentType !== 'All Types' ||
    selectedSpecialization !== 'All Specializations' ||
    verifiedOnly;

  // Saved Creators Objects
  const savedCreatorsList = useMemo(() => {
    return creators.filter(c => savedCreatorIds.includes(c.id));
  }, [creators, savedCreatorIds]);

  const brandSentBriefsCount = useMemo(() => {
    if (!currentUser || currentUser.role === 'creator') return 0;
    const brandNames = [currentUser.companyName, currentUser.name]
      .filter((n): n is string => Boolean(n && n.trim()))
      .map((n) => n.trim().toLowerCase());
    return briefs.filter(
      (b) =>
        (b.brandId && b.brandId === currentUser.id) ||
        (b.brandName && brandNames.includes(b.brandName.trim().toLowerCase()))
    ).length;
  }, [briefs, currentUser]);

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
    <div className="min-h-screen flex flex-col bg-[#FAFAF7] dark:bg-zinc-950 text-[#202522] dark:text-zinc-100 selection:bg-[#365B4D] selection:text-white relative">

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
        creatorFeedTab={creatorFeedTab}
        onSelectCreatorFeedTab={(tab) => setCreatorFeedTab(tab)}
        onNavigate={(view) => {
          if (currentUser?.role === 'creator' && (view === 'discovery' || view === 'brief-builder' || view === 'campaign-agent')) {
            setCurrentView('briefs-feed');
            setSelectedCreator(null);
            return;
          }
          if (!currentUser && !isAuthenticated && view === 'discovery' && currentView === 'discovery') {
            setIsGuestExploring(false);
            return;
          }
          if (!currentUser && (view === 'workspace' || view === 'brief-builder' || view === 'sent-briefs' || view === 'campaign-agent' || view === 'creator-profile')) {
            setAuthModalInitialMode('login');
            setAuthModalOpen(true);
            return;
          }
          setCurrentView(view);
          if (view === 'sent-briefs') {
            refreshBriefs();
          }
          if (view === 'discovery') {
            setSelectedCreator(null);
          }
        }}
        savedCount={savedCreatorIds.length}
        briefsCount={briefs.length}
        sentBriefsCount={brandSentBriefsCount}
        onOpenSavedModal={() => setSavedModalOpen(true)}
        currentUser={currentUser}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenApiConfig={() => {}}
        onSyncLiveRealPersons={handleSyncLiveRealPersons}
        isSyncing={isSyncing}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      {/* Main View Router */}
      <main className="flex-1 pb-16 relative z-10">
        
        {/* VIEW 1: CREATOR DISCOVERY (BRANDS / GUEST PREVIEW ONLY) */}
        {currentView === 'discovery' && currentUser?.role !== 'creator' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            
            {/* Editorial Header Section */}
            <FadeInSection delayMs={40} className="max-w-3xl mb-8 pt-2">
              <p className="text-xs font-medium text-[#365B4D] mb-2">
                Verified creator directory
              </p>
              <h1 className="text-3xl sm:text-4xl font-semibold text-[#202522] tracking-tight leading-tight">
                Discover Instagram Creators
              </h1>
              <p className="text-sm sm:text-base text-[#68716B] mt-2.5 max-w-2xl leading-relaxed">
                Explore vetted regional and niche creators by portfolio work, audience fit, formats, and usage rights.
              </p>
            </FadeInSection>

            {/* Modern Search Toolbar + Category Tabs */}
            <FadeInSection delayMs={80} className="mb-8 space-y-3.5 relative z-30" enableGlow={false}>
              {/* Row 1: Unified Search Input + Filters Popover */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {/* Search Input & Live Suggestions */}
                <div
                  ref={searchContainerRef}
                  className="relative flex-1"
                  style={{ zIndex: isSearchFocused && searchQuery.trim().length > 0 ? 50 : 20 }}
                >
                  <Search className="w-4 h-4 text-[#68716B] absolute left-3.5 top-3.5 z-10" strokeWidth={2} />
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
                    className="w-full pl-10 pr-14 min-h-[44px] py-2.5 rounded-xl bg-white border border-[#E2E6E1] hover:border-[#365B4D]/40 text-sm text-[#202522] placeholder:text-[#68716B] shadow-xs focus:outline-none focus:ring-2 focus:ring-[#365B4D]/20 focus:border-[#365B4D] transition-colors"
                  />
                  <div className="absolute right-3.5 top-3 flex items-center gap-1.5 z-10">
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setIsSearchFocused(false);
                        }}
                        className="text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white p-1"
                        aria-label="Clear search"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="hidden sm:inline-block text-[10px] font-mono font-bold text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-300 dark:border-zinc-700">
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
                                <a
                                  href={`https://ig.me/m/${encodeURIComponent((c.handle || c.name.toLowerCase().replace(/\s+/g, '')).replace(/^@/, ''))}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => setIsSearchFocused(false)}
                                  className="px-2.5 py-1 text-xs rounded-lg bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 hover:border-rose-300 hover:text-rose-600 flex items-center gap-1 transition-colors"
                                >
                                  <Instagram className="w-3 h-3 text-rose-500" />
                                  <span>IG DM</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSelectCreator(c);
                                    setIsSearchFocused(false);
                                  }}
                                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white transition-colors"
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

                {/* Inline Filters Popover Trigger */}
                <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0" ref={filtersContainerRef}>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setFiltersOpen((prev) => !prev)}
                      className={`inline-flex items-center gap-2 px-4 min-h-[44px] py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap ${
                        filtersOpen || activeAdvancedFilterCount > 0
                          ? 'bg-[#365B4D] text-white border-[#365B4D]'
                          : 'bg-white text-[#202522] border-[#E2E6E1] hover:border-[#365B4D]/40'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>More filters</span>
                      {activeAdvancedFilterCount > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[11px] font-semibold bg-white text-[#365B4D]">
                          {activeAdvancedFilterCount}
                        </span>
                      )}
                    </button>

                    {filtersOpen && (
                      <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[calc(100vw-2rem)] max-w-[340px] sm:w-96 rounded-xl bg-white border border-[#E2E6E1] shadow-lg p-4 space-y-4 z-50">
                        <div className="flex items-center justify-between border-b border-[#E2E6E1] pb-2.5">
                          <span className="text-xs font-semibold text-[#202522]">Filter creators</span>
                          <div className="flex items-center gap-3">
                            {hasActiveFilters && (
                              <button
                                type="button"
                                onClick={resetFilters}
                                className="text-xs font-medium text-[#365B4D] hover:underline flex items-center gap-1"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reset all</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setFiltersOpen(false)}
                              className="text-[#68716B] hover:text-[#202522]"
                              aria-label="Close filters"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-medium text-[#202522] mb-1">Sector</label>
                            <select
                              value={selectedSector}
                              onChange={(e) => setSelectedSector(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#202522] bg-[#FAFAF7] border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                            >
                              {SECTOR_OPTIONS.map((sec) => (
                                <option key={sec.label} value={sec.label}>{sec.label}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#202522] mb-1">State or city</label>
                            <select
                              value={selectedLocality}
                              onChange={(e) => setSelectedLocality(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#202522] bg-[#FAFAF7] border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                            >
                              {LOCALITY_OPTIONS.map((loc) => (
                                <option key={loc.label} value={loc.label}>{loc.label}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#202522] mb-1">Language</label>
                            <select
                              value={selectedLanguage}
                              onChange={(e) => setSelectedLanguage(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#202522] bg-[#FAFAF7] border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                            >
                              {LANGUAGE_OPTIONS.map((lang) => (
                                <option key={lang} value={lang}>{lang}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#68716B] mb-1">Instagram format</label>
                            <select
                              value={selectedTool}
                              onChange={(e) => setSelectedTool(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#202522] bg-[#FAFAF7] border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                            >
                              {TOOL_OPTIONS.map((tool) => (
                                <option key={tool} value={tool}>{tool}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-[#68716B] mb-1">Media type</label>
                            <select
                              value={selectedContentType}
                              onChange={(e) => setSelectedContentType(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg text-xs font-medium text-[#202522] bg-[#FAFAF7] border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                            >
                              {CONTENT_TYPE_OPTIONS.map((type) => (
                                <option key={type} value={type}>{type}</option>
                              ))}
                            </select>
                          </div>

                          <label className="flex items-center justify-between pt-1 cursor-pointer">
                            <span className="text-xs font-medium text-[#202522] flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-[#39734F]" />
                              Verified creators only
                            </span>
                            <input
                              type="checkbox"
                              checked={verifiedOnly}
                              onChange={(e) => setVerifiedOnly(e.target.checked)}
                              className="h-4 w-4 accent-[#365B4D] rounded"
                            />
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 2: Sector Pills */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#68716B] shrink-0 mr-1">
                      <Briefcase className="w-3.5 h-3.5 text-[#365B4D]" />
                      Sector
                    </span>
                    {SECTOR_OPTIONS.map((sector) => {
                      const isActive = selectedSector === sector.label;
                      return (
                        <button
                          key={sector.label}
                          type="button"
                          onClick={() => {
                            setSelectedSector(isActive && sector.label !== 'All Sectors' ? 'All Sectors' : sector.label);
                            setIsSearchFocused(false);
                          }}
                          className={`px-3.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors shrink-0 border ${
                            isActive
                              ? 'bg-[#365B4D] text-white font-medium border-[#365B4D]'
                              : 'bg-white text-[#202522] border-[#E2E6E1] hover:border-[#365B4D]/40 hover:text-[#365B4D]'
                          }`}
                        >
                          {sector.label}
                        </button>
                      );
                    })}
                  </div>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-xs font-medium text-[#365B4D] hover:underline flex items-center gap-1 shrink-0 px-2 py-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>

                {/* Row 3: Location & Language Refinement */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-0.5">
                  <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                    <label
                      htmlFor="filter-locality"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#68716B] whitespace-nowrap shrink-0"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#365B4D]" />
                      Location
                    </label>
                    <select
                      id="filter-locality"
                      value={selectedLocality}
                      onChange={(e) => setSelectedLocality(e.target.value)}
                      className="flex-1 sm:w-56 px-3 min-h-[38px] sm:min-h-0 py-1.5 rounded-lg text-xs font-medium text-[#202522] bg-white border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                    >
                      {LOCALITY_OPTIONS.map((loc) => (
                        <option key={loc.label} value={loc.label}>
                          {loc.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                    <label
                      htmlFor="filter-language"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#68716B] whitespace-nowrap shrink-0"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#365B4D]" />
                      Language
                    </label>
                    <select
                      id="filter-language"
                      value={selectedLanguage}
                      onChange={(e) => setSelectedLanguage(e.target.value)}
                      className="flex-1 sm:w-44 px-3 min-h-[38px] sm:min-h-0 py-1.5 rounded-lg text-xs font-medium text-[#202522] bg-white border border-[#E2E6E1] focus:outline-none focus:border-[#365B4D]"
                    >
                      {LANGUAGE_OPTIONS.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </FadeInSection>

            {/* Results Counter Bar */}
            <FadeInSection delayMs={160} className="space-y-5" enableGlow={false}>
              <div className="flex items-center justify-between text-xs text-[#68716B] mb-1 px-0.5">
                <p>
                  Showing <span className="font-semibold text-[#202522]">{filteredCreators.length}</span> Instagram creators
                  {selectedSector !== 'All Sectors' && <span> in <span className="font-medium text-[#365B4D]">{selectedSector}</span></span>}
                  {selectedLocality !== 'All States & Localities' && <span> · <span className="font-medium text-[#202522]">{selectedLocality}</span></span>}
                  {selectedLanguage !== 'All Languages' && <span> · <span className="font-medium text-[#202522]">{selectedLanguage}</span></span>}
                  {selectedTool !== 'All Formats & Tools' && <span> · <span className="font-medium text-[#202522]">{selectedTool}</span></span>}
                  {selectedContentType !== 'All Types' && <span> · <span className="font-medium text-[#202522]">{selectedContentType}</span></span>}
                </p>
                
                <div className="hidden sm:flex items-center gap-2 text-xs text-[#68716B]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#39734F]" />
                  <span>Verified collaboration profiles</span>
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
                    />
                  ))}
                </div>
              ) : (
                /* EMPTY SEARCH RESULTS STATE */
                <div className="bg-white rounded-xl border border-[#E2E6E1] p-10 text-center max-w-md mx-auto my-12 space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[#F1F3EF] border border-[#E2E6E1] flex items-center justify-center mx-auto text-[#68716B]">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#202522]">
                      No creators found
                    </h3>
                    <p className="text-xs text-[#68716B] mt-1 max-w-sm mx-auto leading-relaxed">
                      No Instagram creators match &quot;{searchQuery || selectedTool}&quot;. Try broadening your filter selection.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
                    <button
                      onClick={resetFilters}
                      className="px-4 py-2 rounded-lg bg-[#365B4D] hover:bg-[#29483C] text-white font-medium text-xs transition-colors"
                    >
                      Reset filters
                    </button>
                    <button
                      onClick={() => {
                        resetFilters();
                        setSelectedTool('Instagram Reels');
                      }}
                      className="px-3 py-2 rounded-lg bg-white hover:bg-[#F1F3EF] text-[#202522] text-xs border border-[#E2E6E1]"
                    >
                      Reels creators
                    </button>
                  </div>
                </div>
              )}
            </FadeInSection>

            {/* Bottom Callout: Start a Guided Campaign */}
            <FadeInSection delayMs={200} className="mt-14 bg-white rounded-xl p-6 sm:p-8 border border-[#E2E6E1] text-[#202522] flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="space-y-1 text-center md:text-left">
                <p className="text-xs font-medium text-[#365B4D]">
                  Planning an Instagram campaign?
                </p>
                <h3 className="text-xl font-semibold text-[#202522] tracking-tight">
                  Get creator recommendations for your campaign goal
                </h3>
                <p className="text-sm text-[#68716B] max-w-xl leading-relaxed">
                  Share your budget, target creators, and deliverables—or draft a manual campaign brief directly.
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={() => {
                    if (!currentUser && !isAuthenticated) {
                      setAuthModalInitialMode('login');
                      setAuthModalOpen(true);
                      return;
                    }
                    setCurrentView('campaign-agent');
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#365B4D] hover:bg-[#29483C] font-medium text-xs sm:text-sm text-white transition-colors"
                >
                  Plan a campaign
                </button>
                <button
                  onClick={() => {
                    setBuilderInitialPrompt('');
                    setBuilderTargetCreator(null);
                    setCurrentView('brief-builder');
                  }}
                  className="px-4 py-2.5 rounded-lg bg-white hover:bg-[#F1F3EF] border border-[#E2E6E1] font-medium text-xs sm:text-sm text-[#202522] transition-colors"
                >
                  Manual brief
                </button>
              </div>
            </FadeInSection>

          </div>
        )}

        {/* VIEW 2: CREATOR PROFILE & PORTFOLIO VIEW */}
        {currentView === 'profile' && selectedCreator && (
          <FadeInSection delayMs={20} className="w-full">
            <CreatorProfile
              creator={selectedCreator}
              onBack={() => setCurrentView(currentUser?.role === 'creator' ? 'creator-profile' : 'discovery')}
              onSelectPortfolioItem={handleSelectPortfolioItem}
              isSaved={savedCreatorIds.includes(selectedCreator.id)}
              onToggleSave={handleToggleSave}
              onHireDirect={handleHireDirect}
              currentUser={currentUser}
              onRequestBriefForCreator={(creator) => {
                setBuilderTargetCreator(creator);
                setBuilderInitialPrompt(`Campaign brief specifically tailored for ${creator.name} (${creator.specialization}).`);
                setCurrentView('brief-builder');
              }}
            />
          </FadeInSection>
        )}

        {/* VIEW 3: AI-ASSISTED BRIEF BUILDER (BRANDS ONLY) */}
        {currentView === 'brief-builder' && currentUser?.role !== 'creator' && (
          <FadeInSection delayMs={20} className="w-full">
            <BriefBuilder
              onPublishBrief={handlePublishBrief}
              onExploreMatchingCreators={handleExploreMatchingCreators}
              onViewSentBriefs={() => {
                refreshBriefs();
                setCurrentView('sent-briefs');
              }}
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
        {(currentView === 'briefs-feed' || (currentUser?.role === 'creator' && (currentView === 'discovery' || currentView === 'brief-builder'))) && (
          <FadeInSection delayMs={20} className="w-full">
            <BriefsFeed
              briefs={briefs}
              currentUser={currentUser}
              activeFeedTab={creatorFeedTab}
              onChangeFeedTab={(tab) => setCreatorFeedTab(tab)}
              onNavigateToBuilder={() => {
                setBuilderInitialPrompt('');
                setBuilderTargetCreator(null);
                setCurrentView('brief-builder');
              }}
              onExploreMatchingCreators={handleExploreMatchingCreators}
              onBriefUpdated={(updatedBrief) => {
                setBriefs((prev) =>
                  prev.map((b) => (b.id === updatedBrief.id ? updatedBrief : b))
                );
                showToast(`Applied to "${updatedBrief.title}"!`);
              }}
            />
          </FadeInSection>
        )}

        {/* VIEW 4B: BRAND SENT BRIEFS & CREATOR REPLIES */}
        {currentView === 'sent-briefs' && currentUser?.role !== 'creator' && (
          <FadeInSection delayMs={20} className="w-full">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
              <div className="inline-flex items-center gap-1 bg-[#F1F3EF] p-1 rounded-lg border border-[#E2E6E1]">
                <button
                  type="button"
                  onClick={() => setCurrentView('sent-briefs')}
                  className="px-3 py-1.5 rounded-md text-xs font-medium bg-white text-[#202522] border border-[#E2E6E1] shadow-xs"
                >
                  Sent briefs &amp; replies
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentView('workspace')}
                  className="px-3 py-1.5 rounded-md text-xs font-medium text-[#68716B] hover:text-[#202522]"
                >
                  Deliverables &amp; milestones
                </button>
              </div>
            </div>
            <BrandSentBriefsView
              briefs={briefs}
              creators={uniqueCreators}
              currentUser={currentUser}
              onNavigateToBuilder={() => {
                setBuilderInitialPrompt('');
                setBuilderTargetCreator(null);
                setCurrentView('brief-builder');
              }}
              onSelectCreator={handleSelectCreator}
              onHireDirect={handleHireDirect}
              onRefreshBriefs={refreshBriefs}
              onBriefUpdated={(updatedBrief) => {
                setBriefs((prev) =>
                  prev.map((b) => (b.id === updatedBrief.id ? updatedBrief : b))
                );
              }}
            />
          </FadeInSection>
        )}

        {/* VIEW 4C: CAMPAIGN AGENT (BRAND ORCHESTRATOR) */}
        {currentView === 'campaign-agent' && currentUser?.role !== 'creator' && (
          <FadeInSection delayMs={20} className="w-full">
            <CampaignAgentView
              currentUser={currentUser}
              creators={uniqueCreators}
              onSelectCreator={handleSelectCreator}
              onBriefPublished={refreshBriefs}
              onSwitchToManualBrief={() => {
                setBuilderInitialPrompt('');
                setBuilderTargetCreator(null);
                setCurrentView('brief-builder');
              }}
              savedCreatorIds={savedCreatorIds}
              onToggleSave={handleToggleSave}
            />
          </FadeInSection>
        )}

        {/* VIEW 5: ENGAGEMENT WORKSPACE & DELIVERABLES */}
        {currentView === 'workspace' && (
          <FadeInSection delayMs={20} className="w-full">
            {currentUser?.role !== 'creator' && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                <div className="inline-flex items-center gap-1 bg-[#F1F3EF] p-1 rounded-lg border border-[#E2E6E1]">
                  <button
                    type="button"
                    onClick={() => {
                      refreshBriefs();
                      setCurrentView('sent-briefs');
                    }}
                    className="px-3 py-1.5 rounded-md text-xs font-medium text-[#68716B] hover:text-[#202522]"
                  >
                    Sent briefs &amp; replies
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentView('workspace')}
                    className="px-3 py-1.5 rounded-md text-xs font-medium bg-white text-[#202522] border border-[#E2E6E1] shadow-xs"
                  >
                    Deliverables &amp; milestones
                  </button>
                </div>
              </div>
            )}
            <EngagementWorkspace
              currentUser={currentUser}
              onBack={() => setCurrentView(currentUser?.role === 'creator' ? 'briefs-feed' : 'discovery')}
            />
          </FadeInSection>
        )}

        {/* VIEW 6: CREATOR PROFILE & PORTFOLIO STUDIO */}
        {currentView === 'creator-profile' && currentUser && (
          <FadeInSection delayMs={20} className="w-full">
            <CreatorProfileEditor
              currentUser={currentUser}
              onBack={() => setCurrentView(currentUser.role === 'creator' ? 'briefs-feed' : 'discovery')}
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
      <footer className="border-t border-[#E2E6E1] bg-white py-8 text-xs text-[#68716B] relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded bg-[#365B4D] text-white flex items-center justify-center font-semibold text-[10px]">
              GC
            </div>
            <span className="font-semibold text-[#202522] text-xs">GenCraft</span>
            <span className="text-[#E2E6E1]">•</span>
            <span>Instagram Brand &amp; Creator Collaborations</span>
          </div>
          <div className="flex items-center gap-5 text-xs text-[#68716B]">
            {currentUser?.role !== 'creator' && (
              <>
                <button onClick={() => setCurrentView('discovery')} className="hover:text-[#202522] transition-colors">Discover</button>
                <button onClick={() => setCurrentView('campaign-agent')} className="hover:text-[#202522] transition-colors">Campaigns</button>
                <button
                  onClick={() => {
                    refreshBriefs();
                    setCurrentView('sent-briefs');
                  }}
                  className="hover:text-[#202522] transition-colors"
                >
                  Collaborations
                </button>
              </>
            )}
            {currentUser?.role === 'creator' && (
              <>
                <button onClick={() => { setCreatorFeedTab('all'); setCurrentView('briefs-feed'); }} className="hover:text-[#202522] transition-colors">Explore Campaigns</button>
                <button onClick={() => setCurrentView('workspace')} className="hover:text-[#202522] transition-colors">Collaborations</button>
              </>
            )}
            <span className="text-[#68716B]/70">© 2026 GenCraft</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

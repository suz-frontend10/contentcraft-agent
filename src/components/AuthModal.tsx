'use client';

import React, { useState } from 'react';
import { UserAccount, UserRole, Creator } from '../types';
import { signInWithGoogle, signInWithEmail, signUpWithEmail, sendPasswordReset, saveUserProfileToFirestore } from '../lib/auth';
import { 
  X, 
  Sparkles, 
  ShieldCheck, 
  User, 
  Briefcase, 
  ArrowRight, 
  CheckCircle2, 
  Mail, 
  Lock,
  RefreshCw,
  AlertCircle
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  onLoginSuccess: (user: UserAccount, newCreator?: Creator) => void;
  initialMode?: 'login' | 'signup' | 'reset';
  initialRole?: UserRole;
}

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onLoginSuccess,
  initialMode,
  initialRole,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>(initialMode || 'signup');
  const [selectedRole, setSelectedRole] = useState<UserRole>(initialRole || 'creator');

  React.useEffect(() => {
    if (initialMode) setAuthMode(initialMode);
    if (initialRole) setSelectedRole(initialRole);
  }, [initialMode, initialRole, isOpen]);
  
  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Signup fields
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(AVATAR_PRESETS[0]);
  const [companyName, setCompanyName] = useState('');
  
  // Creator specific fields
  const [specialization, setSpecialization] = useState('Instagram Reels & UGC Creator');
  const [bio, setBio] = useState('Creating high-retention Instagram Reels, Carousels, Stories, and authentic brand collaborations.');
  const [hourlyRate, setHourlyRate] = useState(9500);
  const [location, setLocation] = useState('Mumbai, India');
  const [tools, setTools] = useState<string[]>(['Instagram Reels', 'Instagram Stories', 'CapCut Pro']);
  
  // Feedback states
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleTool = (t: string) => {
    if (tools.includes(t)) {
      setTools(tools.filter(x => x !== t));
    } else {
      setTools([...tools, t]);
    }
  };

  // Google Sign In
  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsLoading(true);

    try {
      const { user: fbUser, error } = await signInWithGoogle();
      if (error || !fbUser) {
        setErrorMsg(error || 'Google sign-in failed.');
        setIsLoading(false);
        return;
      }

      const userAcc: UserAccount = {
        id: fbUser.uid,
        name: fbUser.displayName || name || 'Google User',
        email: fbUser.email || email,
        role: selectedRole,
        avatar: fbUser.photoURL || selectedAvatar,
        handle: `@${(fbUser.displayName || 'user').toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        companyName: selectedRole === 'brand' ? (companyName || 'Brand Studio') : undefined,
        specialization: selectedRole === 'creator' ? specialization : undefined,
        isVerified: true,
      };

      try {
        await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: fbUser.uid,
            name: userAcc.name,
            email: userAcc.email,
            password: `Gencraft_OAuth_${fbUser.uid.substring(0, 8)}`,
            role: selectedRole,
            companyName: userAcc.companyName,
            specialization: userAcc.specialization,
          }),
        });
      } catch (syncErr) {
        console.warn('Google user MongoDB sync warning:', syncErr);
      }

      await saveUserProfileToFirestore(userAcc);
      onLoginSuccess(userAcc);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Google Auth Error');
    } finally {
      setIsLoading(false);
    }
  };

  // Demo Login Quick-links
  const handleQuickLogin = (role: UserRole) => {
    if (role === 'brand') {
      const brandUser: UserAccount = {
        id: 'user-brand-kaveri',
        name: 'Kaveri Creative Studios',
        email: 'campaigns@kaveristudios.in',
        role: 'brand',
        avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=80',
        handle: '@kaveri_studios',
        companyName: 'Kaveri Creative Studios (Bengaluru & Delhi)',
        isVerified: true,
      };
      onLoginSuccess(brandUser);
      onClose();
    } else {
      const creatorUser: UserAccount = {
        id: 'creator-1',
        name: 'Karthik Subramanian',
        email: 'karthik@karthikreels.in',
        role: 'creator',
        avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80',
        handle: '@karthik.reels',
        specialization: 'Automotive & Tech Reels Creator',
        hourlyRate: 12500,
        location: 'Bengaluru, Karnataka',
        tools: ['Instagram Reels', 'Premiere Pro', 'Sony Alpha 4K', 'Sound Design'],
        isVerified: true,
      };
      onLoginSuccess(creatorUser);
      onClose();
    }
  };

  // Handle Login Submission
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!loginEmail || !loginPassword) {
      setErrorMsg('Please enter email and password.');
      return;
    }

    setIsLoading(true);

    try {
      const { user: fbUser, userAccount, error } = await signInWithEmail(loginEmail, loginPassword);
      if (error || !fbUser) {
        setErrorMsg(error || 'Invalid credentials. Please check your email and password.');
        setIsLoading(false);
        return;
      }

      const userAcc: UserAccount = userAccount || {
        id: fbUser.uid,
        name: fbUser.displayName || loginEmail.split('@')[0],
        email: fbUser.email || loginEmail,
        role: selectedRole,
        avatar: selectedAvatar,
        handle: `@${loginEmail.split('@')[0]}`,
        isVerified: true,
      };

      onLoginSuccess(userAcc);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Login failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Signup Submission
  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || !email.trim() || !password) {
      setErrorMsg('Please fill out all required fields.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please verify your password confirmation.');
      return;
    }

    setIsLoading(true);

    try {
      const { user: fbUser, error } = await signUpWithEmail(email, password, {
        name: name.trim(),
        role: selectedRole,
        confirmPassword,
        companyName: selectedRole === 'brand' ? companyName : undefined,
        specialization: selectedRole === 'creator' ? specialization : undefined,
      });

      if (error || !fbUser) {
        setErrorMsg(error || 'Failed to create account.');
        setIsLoading(false);
        return;
      }

      const uid = fbUser.uid;

      const cleanHandle = handle.trim() ? (handle.startsWith('@') ? handle : `@${handle}`) : `@${name.toLowerCase().replace(/\s+/g, '.')}`;

      const newUser: UserAccount = {
        id: uid,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role: selectedRole,
        avatar: selectedAvatar,
        handle: cleanHandle,
        companyName: selectedRole === 'brand' ? (companyName || `${name} Studios`) : undefined,
        specialization: selectedRole === 'creator' ? specialization : undefined,
        bio: selectedRole === 'creator' ? bio : undefined,
        tools: selectedRole === 'creator' ? tools : undefined,
        hourlyRate: selectedRole === 'creator' ? Number(hourlyRate) : undefined,
        location,
        isVerified: true,
      };

      let newCreatorData: Creator | undefined = undefined;

      if (selectedRole === 'creator') {
        newCreatorData = {
          id: newUser.id,
          name: newUser.name,
          handle: newUser.handle,
          avatar: newUser.avatar,
          coverImage: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
          specialization,
          bio,
          location,
          skills: ['Instagram Reels', 'Storytelling', 'Brand UGC', 'Product Styling'],
          tools,
          hourlyRate: Number(hourlyRate),
          isVerified: true,
          verifiedDetails: {
            certifiedPipeline: 'Verified Instagram Creator Tier-1',
            auditDate: 'Today',
            safetyScore: 99.8,
            commercialRightsGuaranteed: true,
          },
          rating: 5.0,
          reviewCount: 1,
          completedProjects: 1,
          avgTurnaround: '48 Hours',
          availableNow: true,
          portfolio: [],
          reviews: []
        };
      }

      await saveUserProfileToFirestore(newUser, newCreatorData);
      onLoginSuccess(newUser, newCreatorData);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create account.');
    } finally {
      setIsLoading(false);
    }
  };

  // Password reset submit
  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResetSuccessMsg(null);

    if (!loginEmail || !loginEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await sendPasswordReset(loginEmail);
      setResetSuccessMsg(res.message);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to request password reset.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-zinc-950/35 dark:bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div 
        className="w-full max-w-xl bg-white dark:bg-[#111114] border border-zinc-200 dark:border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Strip matching Hero Gradient */}
        <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-pink-500 to-indigo-500 shrink-0" />

        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-2 bg-gradient-to-r from-rose-50/70 via-white to-indigo-50/60 dark:from-rose-500/10 dark:via-[#141418] dark:to-indigo-500/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-white flex items-center justify-center text-white dark:text-zinc-950 font-black text-xs tracking-tighter shrink-0">
              GC
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-zinc-950 dark:text-white text-sm sm:text-base truncate">
                GenCraft Account &amp; Role
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                Instagram Creator &amp; Brand Collaboration Studio
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="w-9 h-9 sm:w-8 sm:h-8 flex items-center justify-center rounded-lg bg-white/80 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Controls: Signup vs Login vs Reset */}
        <div className="px-4 sm:px-6 py-2.5 bg-zinc-50/90 dark:bg-zinc-900/50 border-b border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/60 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => { setAuthMode('signup'); setErrorMsg(null); }}
              className={`px-3 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                authMode === 'signup'
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-semibold shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Register Account
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('login'); setErrorMsg(null); }}
              className={`px-3 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                authMode === 'login'
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-semibold shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode('reset'); setErrorMsg(null); }}
              className={`px-3 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                authMode === 'reset'
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 font-semibold shadow-sm'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
              }`}
            >
              Reset Password
            </button>
          </div>

          <span className="hidden sm:inline-flex text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 items-center gap-1 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            Verified Creators
          </span>
        </div>

        {/* Body Content */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0 bg-white dark:bg-[#111114]">

          {/* Google Quick Auth Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full min-h-[44px] sm:min-h-0 py-2.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 text-xs font-semibold flex items-center justify-center gap-2.5 transition-all shadow-sm"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.3 9 5 12 5z"/>
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"/>
              <path fill="#FBBC05" d="M5.6 14.8c-.3-.8-.4-1.8-.4-2.8s.1-2 .4-2.8L1.9 6.3C.7 8.7 0 10.3 0 12s.7 3.3 1.9 5.7l3.7-2.9z"/>
              <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.3-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"/>
            </svg>
            <span>Continue with Google</span>
          </button>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {resetSuccessMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{resetSuccessMsg}</span>
            </div>
          )}

          {/* Password Reset View */}
          {authMode === 'reset' && (
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Account Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[44px] sm:min-h-0 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
                <span>Send Reset Link</span>
              </button>
            </form>
          )}

          {/* Login Form */}
          {authMode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@brand.com"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[44px] sm:min-h-0 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Sign In to GenCraft</span>
                )}
              </button>
            </form>
          )}

          {/* Signup Form */}
          {authMode === 'signup' && (
            <form onSubmit={handleSignupSubmit} className="space-y-4">
              
              {/* Role Selection Cards */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">Select Account Role</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('creator')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'creator'
                        ? 'bg-rose-50/90 dark:bg-rose-500/10 border-rose-500 ring-1 ring-rose-500/30 shadow-sm'
                        : 'bg-zinc-50/80 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Sparkles className={`w-4 h-4 ${selectedRole === 'creator' ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-400'}`} />
                      {selectedRole === 'creator' && <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                    </div>
                    <div className="font-semibold text-xs text-zinc-950 dark:text-white">Instagram Creator</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400">Offer Reels, Stories, UGC &amp; collab rates</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('brand')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'brand'
                        ? 'bg-indigo-50/90 dark:bg-indigo-500/10 border-indigo-500 ring-1 ring-indigo-500/30 shadow-sm'
                        : 'bg-zinc-50/80 dark:bg-zinc-900/60 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Briefcase className={`w-4 h-4 ${selectedRole === 'brand' ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'}`} />
                      {selectedRole === 'brand' && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />}
                    </div>
                    <div className="font-semibold text-xs text-zinc-950 dark:text-white">Brand / Client</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-400">Post briefs &amp; collaborate with creators</div>
                  </button>
                </div>
              </div>

              {/* Personal Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ananya Nair"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ananya@creator.in"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {/* Passwords */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Password <span className="text-zinc-400 dark:text-zinc-500 font-normal">(min. 6 characters)</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Confirm Password</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {selectedRole === 'brand' ? (
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Company Name</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Kaveri Creative Studios"
                    className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Specialization</label>
                    <input
                      type="text"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Formats &amp; Tools</label>
                    <div className="flex flex-wrap gap-1.5">
                      {['Instagram Reels', 'Instagram Stories', 'Instagram Carousel', 'UGC Video', 'Premiere Pro', 'Lightroom', 'CapCut Pro'].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTool(t)}
                          className={`px-2.5 py-1 rounded-lg text-xs transition-colors border ${
                            tools.includes(t)
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-500/40 font-medium'
                              : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[44px] sm:min-h-0 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Create GenCraft Account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Quick Demo Logins */}
          <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800">
            <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-2">
              Quick Demo Access
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleQuickLogin('brand')}
                className="p-2.5 rounded-xl bg-zinc-50 hover:bg-indigo-50/70 dark:bg-zinc-900/70 dark:hover:bg-indigo-500/10 border border-zinc-200 dark:border-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-500/40 text-left transition-colors flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Briefcase className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-zinc-900 dark:text-white block truncate">Kaveri Studios</span>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400">Brand Partner Account</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('creator')}
                className="p-2.5 rounded-xl bg-zinc-50 hover:bg-rose-50/70 dark:bg-zinc-900/70 dark:hover:bg-rose-500/10 border border-zinc-200 dark:border-zinc-800 hover:border-rose-300 dark:hover:border-rose-500/40 text-left transition-colors flex items-center gap-2.5"
              >
                <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="font-semibold text-zinc-900 dark:text-white block truncate">Karthik Subramanian</span>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400">Instagram Creator Account</span>
                </div>
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

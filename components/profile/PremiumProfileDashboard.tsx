'use client';

/**
 * XPEDITION Phase 4B.3 — Premium Profile & Account Center
 *
 * Matches the owner-approved My Profile visual reference while providing complete,
 * genuine persistence for personal info, avatar upload/optimization, learning & Buddy
 * preferences, in-app reminders, Phase 4.1 security controls, privacy, data export,
 * and authorized account deletion.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Home,
  BookOpen,
  Award,
  Code2,
  Target,
  Settings,
  Pencil,
  Share2,
  Download,
  Star,
  Flame,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Building2,
  MapPin,
  Cpu,
  Sigma,
  Atom,
  Shield,
  Lock,
  Bell,
  Volume2,
  Trash2,
  LogOut,
  Save,
  Upload,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  User,
  KeyRound,
  SearchX,
} from 'lucide-react';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';
import { clearStoreData, getStoreData, type UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  loadUnifiedStudentIdentity,
  optimizeAvatarFile,
  persistUnifiedStudentProfile,
  type StudentPreferences,
  type UnifiedStudentIdentity,
} from '@/lib/identity/studentProfileStore';
import { buildPassport2Data } from '@/lib/passport/passport2Model';
import { SkillDnaRadar } from '@/components/passport/SkillDnaRadar';
import { PassportShareStudioModal } from '@/components/passport/PassportShareStudioModal';
import { renderShareCardDataUrl, type ShareCardPayload } from '@/lib/passport/shareCardCanvas';
import { clearRecentSearches } from '@/lib/search/recentSearches';
import {
  readGlassQualityPreference,
  saveGlassQualityPreference,
  type GlassQualityPreference,
} from '@/lib/ui/glassQuality';
import {
  APPEARANCE_THEME_OPTIONS,
  readAppearanceThemePreference,
  saveAppearanceThemePreference,
  type AppearanceThemePreference,
} from '@/lib/ui/appearanceTheme';

type ProfileTab = 'overview' | 'learning' | 'achievements' | 'projects' | 'goals' | 'settings';

export const PremiumProfileDashboard: React.FC = () => {
  const router = useRouter();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [store, setStore] = useState<UserStoreData | null>(null);
  const [identity, setIdentity] = useState<UnifiedStudentIdentity | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');

  // Editable personal & preference state
  const [displayName, setDisplayName] = useState('');
  const [language, setLanguage] = useState<'english' | 'tanglish' | 'tamil'>('english');
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [startingLevel, setStartingLevel] = useState('Complete beginner');
  const [learningMode, setLearningMode] = useState<'tutor' | 'read' | 'quest'>('tutor');
  const [prefs, setPrefs] = useState<StudentPreferences | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [glassPref, setGlassPref] = useState<GlassQualityPreference>('auto');
  const [themePref, setThemePref] = useState<AppearanceThemePreference>('nature');
  const [shareOpen, setShareOpen] = useState(false);
  const [togglingPublic, setTogglingPublic] = useState(false);
  const [showDanger, setShowDanger] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    const s = getStoreData();
    setStore(s);
    setGlassPref(readGlassQualityPreference());
    setThemePref(readAppearanceThemePreference());
    setLanguage(s.learnerProfile?.language || 'english');
    setDailyMinutes(s.learnerProfile?.dailyMinutes || 60);
    setStartingLevel(s.learnerProfile?.startingLevel || 'Complete beginner');
    setLearningMode(s.learnerProfile?.learningMode || 'tutor');
    loadUnifiedStudentIdentity(s).then((id) => {
      setIdentity(id);
      setDisplayName(id.displayName);
      setPrefs(id.preferences);
    });
  }, []);

  const data = useMemo(
    () => (store ? buildPassport2Data(store, identity?.joinedAtIso) : null),
    [store, identity?.joinedAtIso]
  );

  const handleSaveProfile = useCallback(
    async (overridePrefs?: StudentPreferences) => {
      if (!identity || !prefs) return;
      const targetPrefs = overridePrefs || prefs;
      setSaving(true);
      setSaveMessage(null);
      const res = await persistUnifiedStudentProfile({
        internalUserId: identity.internalUserId,
        displayName,
        language,
        dailyMinutes,
        startingLevel,
        learningMode,
        preferences: targetPrefs,
      });
      setSaving(false);
      if (res.ok) {
        const refreshedStore = getStoreData();
        setStore(refreshedStore);
        setIdentity({
          ...identity,
          displayName: displayName.trim(),
          avatarUrl: targetPrefs.customAvatarDataUrl || identity.googleAvatarUrl || null,
          preferences: targetPrefs,
        });
        setPrefs(targetPrefs);
        setSaveMessage({
          kind: 'ok',
          text: res.persistedToCloud
            ? 'Profile & preferences saved to your XPEDITION account.'
            : 'Profile & preferences saved on this device.',
        });
      } else {
        setSaveMessage({ kind: 'err', text: res.error || 'Could not save changes.' });
      }
      setTimeout(() => setSaveMessage(null), 3500);
    },
    [identity, prefs, displayName, language, dailyMinutes, startingLevel, learningMode]
  );

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !prefs) return;
    const res = await optimizeAvatarFile(file);
    if (!res.ok || !res.dataUrl) {
      setSaveMessage({ kind: 'err', text: res.error || 'Invalid avatar image.' });
      return;
    }
    const nextPrefs = { ...prefs, customAvatarDataUrl: res.dataUrl };
    await handleSaveProfile(nextPrefs);
  };

  const handleRemoveCustomAvatar = async () => {
    if (!prefs) return;
    const nextPrefs = { ...prefs, customAvatarDataUrl: null };
    await handleSaveProfile(nextPrefs);
  };

  const handleTogglePublic = async (enable: boolean) => {
    if (!identity || !data || !prefs) return;
    setTogglingPublic(true);
    try {
      const res = await fetch('/api/passport/public', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          enable
            ? {
                action: 'publish',
                xpeditionId: identity.xpeditionId,
                displayName: identity.displayName,
                showName: prefs.privacy.showNameOnPublic,
                showProgress: prefs.privacy.showProgressOnPublic,
                level: data.base.level,
                rank: data.explorerRank,
                joinedLabel: identity.joinedLabel,
                xp: data.base.xp,
                masteredCount: data.masteredCount,
                streak: data.base.streak,
                visas: data.visas,
                achievements: data.achievements,
                skillDna: data.passportSkillDna,
              }
            : { action: 'revoke' }
        ),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSaveMessage({ kind: 'err', text: json?.error || 'Sign in to update public Passport sharing.' });
        return;
      }
      const nextPrefs: StudentPreferences = {
        ...prefs,
        privacy: {
          ...prefs.privacy,
          publicPassportEnabled: Boolean(json.published),
          publicShareToken: json.shareToken || null,
        },
      };
      await handleSaveProfile(nextPrefs);
    } finally {
      setTogglingPublic(false);
    }
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newGoalTitle.trim().slice(0, 80);
    if (!clean || !prefs) return;
    const nextPrefs: StudentPreferences = {
      ...prefs,
      goals: [
        ...prefs.goals,
        { id: `goal_${Date.now()}`, title: clean, progress: 0, completed: false },
      ].slice(0, 10),
    };
    setNewGoalTitle('');
    await handleSaveProfile(nextPrefs);
  };

  const handleToggleGoal = async (goalId: string) => {
    if (!prefs) return;
    const nextPrefs: StudentPreferences = {
      ...prefs,
      goals: prefs.goals.map((g) =>
        g.id === goalId ? { ...g, completed: !g.completed, progress: !g.completed ? 100 : 0 } : g
      ),
    };
    await handleSaveProfile(nextPrefs);
  };

  const handlePasswordReset = async () => {
    if (!identity?.email || !isSupabaseConfigured || !supabase) return;
    const { error } = await supabase.auth.resetPasswordForEmail(identity.email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/profile`,
    });
    setResetSent(error ? error.message : `Password recovery link sent to ${identity.email}.`);
  };

  const handleExportData = () => {
    const payload = {
      format: 'XPEDITION Personal Data Archive',
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      xpeditionId: identity?.xpeditionId,
      preferences: prefs,
      learningRecord: getStoreData(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xpedition-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured && supabase) await supabase.auth.signOut().catch(() => {});
    clearStoreData();
    sessionStorage.clear();
    router.push('/login');
  };

  const handleDeleteAccount = async () => {
    if (deleteText !== 'DELETE') return;
    setDeleting(true);
    await fetch('/api/user/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: 'DELETE_MY_ACCOUNT_AND_DATA' }),
    }).catch(() => {});
    try {
      const { persistenceManager } = await import('@/lib/persistence');
      await persistenceManager.clearUserState();
    } catch {}
    clearStoreData();
    localStorage.clear();
    sessionStorage.clear();
    if (isSupabaseConfigured && supabase) await supabase.auth.signOut().catch(() => {});
    router.push('/');
  };

  if (!store || !identity || !data || !prefs) {
    return (
      <div className="min-h-[100dvh] bg-[#F8F7F2] flex items-center justify-center text-sm text-slate-600">
        Loading your profile…
      </div>
    );
  }

  const sharePayload: ShareCardPayload = {
    displayName: identity.displayName,
    showName: prefs.privacy.showNameOnPublic,
    xpeditionId: identity.xpeditionId,
    level: data.base.level,
    rank: data.explorerRank,
    xp: data.base.xp,
    masteredCount: data.masteredCount,
    streak: data.base.streak,
    earnedVisas: data.visas.filter((v) => v.status === 'earned').length,
    earnedAchievements: data.earnedAchievementCount,
    highlightTitle: `${identity.displayName} · Level ${data.base.level} ${data.explorerRank}`,
    highlightSubtitle: `${data.base.xp.toLocaleString()} XP · ${data.masteredCount} Mastered · ${data.earnedAchievementCount} Achievements`,
    joinedLabel: identity.joinedLabel,
    publicUrl:
      prefs.privacy.publicPassportEnabled && prefs.privacy.publicShareToken && typeof window !== 'undefined'
        ? `${window.location.origin}/passport/${prefs.privacy.publicShareToken}`
        : null,
  };

  const handleQuickDownloadCard = () => {
    const url = renderShareCardDataUrl(sharePayload, 'landscape');
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `XPEDITION-Profile-${identity.xpeditionId}.png`;
    a.click();
  };

  const TABS: Array<{ id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'learning', label: 'Learning', icon: BookOpen },
    { id: 'achievements', label: 'Achievements', icon: Award },
    { id: 'projects', label: 'Projects', icon: Code2 },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Current week strip for Study Calendar
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  const weekDays = Array.from({ length: 7 }).map((_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return {
      label: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i],
      dateNum: d.getDate(),
      isToday: d.toDateString() === today.toDateString(),
    };
  });

  const learningBars = [
    { id: 'ai_ds', label: 'Artificial Intelligence & Data Science', pct: data.visas.find((v) => v.id === 'ai_ds')?.bestMastery ?? 0, icon: Cpu, color: '#1E66B3' },
    { id: 'math', label: 'Mathematics', pct: data.visas.find((v) => v.id === 'math')?.bestMastery ?? 0, icon: Sigma, color: '#7B3FA0' },
    { id: 'physics', label: 'Physics', pct: data.visas.find((v) => v.id === 'physics')?.bestMastery ?? 0, icon: Atom, color: '#C98A1A' },
    { id: 'programming', label: 'Programming', pct: data.visas.find((v) => v.id === 'programming')?.bestMastery ?? 0, icon: Code2, color: '#2B649A' },
  ];

  return (
    <div
      data-testid="profile-dashboard"
      className="min-h-[100dvh] w-full bg-[#F8F7F2] text-[#142033] flex flex-col md:flex-row overflow-x-hidden"
    >
      <HomeDesktopSidebar />

      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleAvatarUpload}
        className="hidden"
      />

      <main className="flex-1 min-w-0 px-3 sm:px-5 lg:px-6 py-3 pb-[calc(5.2rem+env(safe-area-inset-bottom,0px))] md:pb-6">
        <div className="w-full max-w-[1520px] mx-auto space-y-3.5">
          {/* Scenic Academy Mountain Hero Header (Matches Approved Profile Reference) */}
          <section className="relative w-full rounded-[22px] overflow-visible bg-[#EFECE3] border border-[#E2DDD0] shadow-[0_6px_24px_rgba(20,52,38,0.06)]">
            <div className="absolute inset-0 rounded-[22px] overflow-hidden pointer-events-none select-none">
              <Image
                src="/images/home/hero-academy-panorama.webp"
                alt="XPEDITION Academy mountain landscape"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 85vw"
                className="object-cover object-[center_26%]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#F8F7F2]/95 via-[#F8F7F2]/60 to-transparent" />
            </div>

            <div className="relative z-10 px-4 sm:px-6 pt-3.5 pb-4 space-y-3.5">
              {/* Top Title Row */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-white border border-[#D8E5DC] shadow-xs flex items-center justify-center text-[#14543D] font-extrabold text-lg shrink-0">
                    X
                  </div>
                  <div className="min-w-0">
                    <h1 className="font-serif text-2xl sm:text-3xl font-extrabold text-[#142033] tracking-tight leading-tight">
                      My Profile
                    </h1>
                    <p className="text-xs sm:text-sm text-[#334155] font-medium">
                      Manage your learning, progress, preferences and XPEDITION identity.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden lg:block relative w-24 h-20 -mb-5 pointer-events-none select-none">
                    <Image
                      src="/images/home/hero-buddy-waving.webp"
                      alt="Buddy mascot"
                      fill
                      sizes="96px"
                      className="object-contain object-bottom drop-shadow-md"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    aria-label="Notification preferences"
                    className="w-9 h-9 rounded-full bg-white/90 border border-[#DDD7C8] flex items-center justify-center text-[#142033] hover:bg-white shadow-xs cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                  </button>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMenu((m) => !m)}
                      className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-white/90 border border-[#DDD7C8] shadow-xs cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full bg-[#14543D] text-white flex items-center justify-center font-bold text-xs overflow-hidden">
                        {identity.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={identity.avatarUrl} alt={identity.displayName} className="w-full h-full object-cover" />
                        ) : (
                          identity.displayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
                    </button>
                    {showMenu && (
                      <div className="absolute right-0 top-11 z-50 w-44 bg-white rounded-2xl border border-[#E2DDD0] shadow-xl p-1.5 space-y-0.5">
                        <Link href="/passport" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[#F4F2EA]">
                          <Award className="w-3.5 h-3.5 text-[#14543D]" /> Knowledge Passport
                        </Link>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" /> Sign Out
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Main Profile Identity Card (Exact Reference 1 Composition!) */}
              <div className="rounded-[20px] bg-white/98 border border-[#E2DDD0] shadow-[0_10px_28px_rgba(20,52,38,0.08)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  {/* Gold-framed Avatar + Edit Button */}
                  <div className="relative shrink-0">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-1 bg-gradient-to-b from-[#E5C169] via-[#C89B3C] to-[#9E7623] shadow-md">
                      <div className="w-full h-full rounded-[13px] overflow-hidden bg-[#E8EFE9] flex items-center justify-center">
                        {identity.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={identity.avatarUrl}
                            alt={identity.displayName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-3xl font-extrabold text-[#14543D]">
                            {identity.displayName.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="edit-avatar-btn"
                      onClick={() => avatarInputRef.current?.click()}
                      title="Upload custom avatar"
                      aria-label="Upload custom avatar"
                      className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-white border border-[#DDD7C8] shadow-md flex items-center justify-center text-[#14543D] hover:bg-[#E3ECE5] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Name, XPEDITION ID, Badges & Optional Education Details */}
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 data-testid="profile-display-name" className="text-xl sm:text-2xl font-extrabold text-[#142033] truncate">
                        {identity.displayName}
                      </h2>
                      {identity.emailVerified && (
                        <span title="Verified XPEDITION email" className="inline-flex items-center text-[#14543D]">
                          <CheckCircle2 className="w-5 h-5 fill-[#E3ECE5]" />
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-xs font-bold text-slate-600">
                      {identity.xpeditionId} · Member since {identity.joinedLabel}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF4D8] border border-[#E6C770] text-[#7A540E] text-xs font-bold">
                        {data.explorerRank}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#14543D] text-white text-xs font-bold">
                        <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                        Level {data.base.level}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F4F2EA] border border-[#E2DDD0] text-slate-600 text-[11px] font-semibold">
                        Free Explorer Plan
                      </span>
                    </div>

                    <div className="space-y-0.5 pt-1 text-xs text-slate-600">
                      {prefs.courseOrDegree && (
                        <div className="flex items-center gap-1.5">
                          <GraduationCap className="w-3.5 h-3.5 text-[#14543D] shrink-0" />
                          <span className="truncate">{prefs.courseOrDegree}{prefs.yearOfStudy ? ` · ${prefs.yearOfStudy}` : ''}</span>
                        </div>
                      )}
                      {prefs.institution && (
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-[#14543D] shrink-0" />
                          <span className="truncate">{prefs.institution}</span>
                        </div>
                      )}
                      {prefs.location && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#14543D] shrink-0" />
                          <span className="truncate">{prefs.location}</span>
                        </div>
                      )}
                      {!prefs.courseOrDegree && !prefs.institution && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('settings')}
                          className="text-[11.5px] text-[#14543D] font-semibold hover:underline cursor-pointer"
                        >
                          + Add optional course, institution &amp; location in Edit Profile
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: 3 Stat Pills + 3 Action Buttons */}
                <div className="space-y-3 shrink-0">
                  <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                    <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] px-2 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <Star className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 fill-amber-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-extrabold text-[#142033] truncate">
                          {data.base.xp.toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold truncate">Total XP</div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] px-2 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 text-[#14543D] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-extrabold text-[#142033] truncate">
                          {data.masteredCount}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold truncate">Mastered</div>
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] px-2 sm:px-3 py-2 flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-extrabold text-[#142033] truncate">
                          {data.earnedAchievementCount}
                        </div>
                        <div className="text-[10px] text-slate-500 font-semibold truncate">Badges</div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="profile-edit-btn"
                      onClick={() => setActiveTab('settings')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#14543D] hover:bg-[#0F4230] text-white text-xs font-bold shadow-xs cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>
                    <button
                      type="button"
                      data-testid="profile-share-btn"
                      onClick={() => setShareOpen(true)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] text-[#142033] text-xs font-bold cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#14543D]" />
                      <span>Share Profile</span>
                    </button>
                    <button
                      type="button"
                      data-testid="profile-download-card-btn"
                      onClick={handleQuickDownloadCard}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] text-[#142033] text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#14543D]" />
                      <span>Download Card</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Horizontal Pill Tabs (Exact Reference 6 Tabs) */}
          <nav aria-label="Profile sections" className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`profile-tab-${t.id}`}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-[13px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-[#14543D] text-white shadow-sm'
                      : 'bg-white border border-[#E2DDD0] text-[#142033] hover:bg-[#E3ECE5]/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          {saveMessage && (
            <div
              data-testid="profile-save-feedback"
              className={`rounded-xl px-4 py-2.5 text-xs font-bold border ${
                saveMessage.kind === 'ok'
                  ? 'bg-[#E3ECE5] border-[#BBD4C2] text-[#14543D]'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {saveMessage.text}
            </div>
          )}

          {/* =================================================================
              TAB 1: OVERVIEW (Exact Reference 1 Grid)
             ================================================================= */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left + Center 8 cols */}
              <div className="lg:col-span-8 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Skill DNA Card */}
                  <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#142033]">Skill DNA</h3>
                      <Link href="/passport" className="text-xs font-bold text-[#14543D] hover:underline">
                        View Details →
                      </Link>
                    </div>
                    <SkillDnaRadar axes={data.profileSkillDna} size={220} />
                  </section>

                  {/* Learning Progress Card */}
                  <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#142033]">Learning Progress</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('learning')}
                        className="text-xs font-bold text-[#14543D] hover:underline cursor-pointer"
                      >
                        View All →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {learningBars.map((bar) => {
                        const Icon = bar.icon;
                        return (
                          <div key={bar.id} className="flex items-center gap-3">
                            <span
                              style={{ color: bar.color }}
                              className="w-8 h-8 rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] flex items-center justify-center shrink-0"
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="truncate">{bar.label}</span>
                                <span className="text-[#14543D] ml-2">{bar.pct}%</span>
                              </div>
                              <div className="mt-1.5 h-2 rounded-full bg-[#ECE8DD] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#14543D] transition-all"
                                  style={{ width: `${bar.pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>

                {/* Recent Achievements Strip */}
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#142033] flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>Recent Achievements</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('achievements')}
                      className="text-xs font-bold text-[#14543D] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {data.achievements.slice(0, 6).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setActiveTab('achievements')}
                        className={`rounded-2xl border p-2.5 flex flex-col items-center text-center gap-1.5 transition cursor-pointer ${
                          b.earned
                            ? 'bg-[#FAF8F2] border-[#14543D]/35'
                            : 'bg-white border-[#EFECE3] opacity-65'
                        }`}
                      >
                        <span
                          style={{ backgroundColor: b.earned ? b.color : '#E8E4D8' }}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            b.earned ? 'text-white shadow-xs' : 'text-slate-500'
                          }`}
                        >
                          {b.earned ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                        </span>
                        <span className="text-[11px] font-bold text-[#142033] leading-tight line-clamp-2">
                          {b.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Right 4 cols: Learning Streak + My Goals + Study Calendar */}
              <div className="lg:col-span-4 space-y-4">
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                      <Flame className="w-4 h-4 text-orange-500 fill-orange-400" />
                      <span>Learning Streak</span>
                    </div>
                    <div className="text-2xl font-extrabold text-[#142033] mt-1">
                      {data.base.streak} {data.base.streak === 1 ? 'Day' : 'Days'}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {data.base.streak > 0
                        ? "Keep going! You're building a great habit."
                        : 'Complete a lesson today to start your streak.'}
                    </p>
                  </div>
                  <div className="w-20 h-16 rounded-xl overflow-hidden relative shrink-0 border border-[#E5DFD2]">
                    <Image
                      src="/images/home/hero-academy-panorama.webp"
                      alt="Streak mountain"
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                </section>

                {/* My Goals */}
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#142033] flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-[#14543D]" />
                      <span>My Goals</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('goals')}
                      className="text-xs font-bold text-[#14543D] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>

                  {prefs.goals.length === 0 ? (
                    <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 text-xs text-slate-600 space-y-2">
                      <p>No personal study goals added yet.</p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('goals')}
                        className="text-[#14543D] font-bold hover:underline cursor-pointer"
                      >
                        + Create your first study goal
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {prefs.goals.slice(0, 3).map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleToggleGoal(g.id)}
                          className="w-full text-left space-y-1 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <span
                                className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                  g.completed
                                    ? 'bg-[#14543D] border-[#14543D] text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {g.completed && <Check className="w-3 h-3" />}
                              </span>
                              <span className={`truncate ${g.completed ? 'line-through text-slate-400' : ''}`}>
                                {g.title}
                              </span>
                            </span>
                            <span className="text-[#14543D]">{g.progress}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[#ECE8DD] overflow-hidden">
                            <div className="h-full bg-[#14543D] rounded-full" style={{ width: `${g.progress}%` }} />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* Study Calendar */}
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#142033] flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-[#14543D]" />
                      <span>Study Calendar</span>
                    </h3>
                    <span className="text-xs font-bold text-slate-600 inline-flex items-center gap-1">
                      <ChevronLeft className="w-3.5 h-3.5" />
                      {today.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center">
                    {weekDays.map((d) => (
                      <div key={d.label} className="space-y-1">
                        <div className="text-[10px] font-semibold text-slate-500">{d.label}</div>
                        <div
                          className={`mx-auto w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            d.isToday ? 'bg-[#14543D] text-white shadow-xs' : 'text-[#142033]'
                          }`}
                        >
                          {d.dateNum}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 2: LEARNING */}
          {activeTab === 'learning' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-[#142033]">Subject Learning Progress</h2>
                <Link href="/passport" className="text-xs font-bold text-[#14543D] hover:underline">
                  Open Full Knowledge Passport →
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.visas.map((v) => (
                  <div key={v.id} className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{v.label}</span>
                      <span className="text-[#14543D]">{v.bestMastery}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E5DFD2] overflow-hidden">
                      <div className="h-full bg-[#14543D] rounded-full" style={{ width: `${v.bestMastery}%` }} />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {v.masteredCount} mastered · {v.exploredCount} explored
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 3: ACHIEVEMENTS */}
          {activeTab === 'achievements' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <h2 className="text-lg font-extrabold text-[#142033]">
                Verified Achievements ({data.earnedAchievementCount}/{data.achievements.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.achievements.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-2xl border p-4 space-y-1.5 ${
                      b.earned ? 'bg-[#FAF8F2] border-[#14543D]/40' : 'bg-white border-[#E5DFD2] opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-[#142033]">{b.title}</span>
                      <span className="text-[11px] font-bold text-[#14543D]">
                        {b.earned ? 'Earned' : `${b.progressPercent}%`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{b.earned ? b.earnedDetail || b.description : b.requirement}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB 4: PROJECTS */}
          {activeTab === 'projects' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-3">
              <h2 className="text-lg font-extrabold text-[#142033]">Interactive Labs &amp; Projects</h2>
              <p className="text-xs text-slate-600">
                Hands-on simulation and coding attempts recorded in your account: <strong>{data.base.totals.interactive}</strong>.
              </p>
              <Link href="/learn" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold">
                Launch an Interactive Classroom Lab →
              </Link>
            </section>
          )}

          {/* TAB 5: GOALS */}
          {activeTab === 'goals' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <h2 className="text-lg font-extrabold text-[#142033]">Personal Learning Goals</h2>
              <form onSubmit={handleAddGoal} className="flex gap-2 max-w-lg">
                <input
                  type="text"
                  value={newGoalTitle}
                  onChange={(e) => setNewGoalTitle(e.target.value)}
                  placeholder="e.g., Master Photosynthesis & Chemical Reactions"
                  className="flex-1 h-10 px-3.5 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8] text-xs"
                />
                <button
                  type="submit"
                  className="px-4 h-10 rounded-xl bg-[#14543D] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Goal
                </button>
              </form>
              <div className="space-y-2 max-w-lg">
                {prefs.goals.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] px-3.5 py-2.5">
                    <button type="button" onClick={() => handleToggleGoal(g.id)} className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                      <span className={`w-4 h-4 rounded border flex items-center justify-center ${g.completed ? 'bg-[#14543D] border-[#14543D] text-white' : 'bg-white border-slate-300'}`}>
                        {g.completed && <Check className="w-3 h-3" />}
                      </span>
                      <span className={g.completed ? 'line-through text-slate-400' : ''}>{g.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveProfile({ ...prefs, goals: prefs.goals.filter((x) => x.id !== g.id) })}
                      aria-label={`Delete goal ${g.title}`}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* =================================================================
              TAB 6: SETTINGS (Personal Info, Avatar, Learning, Buddy, Notifications, Security, Privacy)
             ================================================================= */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left 7 cols: Personal Info + Learning & Buddy Preferences */}
              <div className="lg:col-span-7 space-y-4">
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-extrabold text-[#142033] flex items-center gap-2">
                      <User className="w-4 h-4 text-[#14543D]" /> Personal Information &amp; Avatar
                    </h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E3ECE5] text-[#14543D] text-xs font-bold cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" /> Upload Avatar
                      </button>
                      {prefs.customAvatarDataUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveCustomAvatar}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                        >
                          Remove Custom
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Display Name</span>
                      <input
                        type="text"
                        data-testid="profile-input-name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Email Address</span>
                      <input
                        type="email"
                        readOnly
                        value={identity.email || 'Local session (sign in to sync email)'}
                        className="w-full h-10 px-3 rounded-xl bg-slate-100 border border-[#E2DDD0] text-slate-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Course / Degree (Optional)</span>
                      <input
                        type="text"
                        data-testid="profile-input-course"
                        value={prefs.courseOrDegree}
                        onChange={(e) => setPrefs({ ...prefs, courseOrDegree: e.target.value })}
                        placeholder="e.g., B.Tech — AI & Data Science"
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Institution (Optional)</span>
                      <input
                        type="text"
                        data-testid="profile-input-institution"
                        value={prefs.institution}
                        onChange={(e) => setPrefs({ ...prefs, institution: e.target.value })}
                        placeholder="School, College, or University"
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Year of Study (Optional)</span>
                      <input
                        type="text"
                        value={prefs.yearOfStudy}
                        onChange={(e) => setPrefs({ ...prefs, yearOfStudy: e.target.value })}
                        placeholder="e.g., 3rd Year / Grade 12"
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Location (Optional)</span>
                      <input
                        type="text"
                        value={prefs.location}
                        onChange={(e) => setPrefs({ ...prefs, location: e.target.value })}
                        placeholder="City, Country"
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      />
                    </label>
                  </div>
                </section>

                {/* Learning & Buddy Audio Preferences */}
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
                  <h2 className="text-base font-extrabold text-[#142033] flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#14543D]" /> Learning, Buddy Narration &amp; Accessibility
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Explanation Language</span>
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value as 'english' | 'tanglish' | 'tamil')}
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      >
                        <option value="english">English</option>
                        <option value="tanglish">Tanglish (English + Tamil)</option>
                        <option value="tamil">Tamil</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Daily Study Target ({dailyMinutes} min)</span>
                      <input
                        type="range"
                        min={15}
                        max={180}
                        step={15}
                        value={dailyMinutes}
                        onChange={(e) => setDailyMinutes(Number(e.target.value))}
                        className="w-full accent-[#14543D] mt-2"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Difficulty Preference</span>
                      <select
                        value={startingLevel}
                        onChange={(e) => setStartingLevel(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      >
                        <option value="Complete beginner">Beginner — Intuitive Foundations</option>
                        <option value="Intermediate">Intermediate — Balanced Depth</option>
                        <option value="Advanced">Advanced — Rigorous Technical</option>
                      </select>
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-bold text-slate-700 block">Appearance Theme</span>
                      <div
                        data-testid="profile-appearance-themes"
                        className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1"
                        role="radiogroup"
                        aria-label="Appearance theme"
                      >
                        {APPEARANCE_THEME_OPTIONS.map((opt) => {
                          const selected = themePref === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              data-testid={`theme-option-${opt.id}`}
                              onClick={() => {
                                setThemePref(opt.id);
                                saveAppearanceThemePreference(opt.id);
                                setPrefs({ ...prefs, appearanceTheme: opt.id });
                              }}
                              className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                                selected
                                  ? 'border-[#14543D] bg-[#E3ECE5]/70 ring-2 ring-[#14543D]/25'
                                  : 'border-[#DDD7C8] bg-[#FAF8F2] hover:border-[#14543D]/40'
                              }`}
                            >
                              <div className="flex items-center gap-1 mb-1.5">
                                {opt.swatches.map((hex, i) => (
                                  <span
                                    key={i}
                                    className="w-3.5 h-3.5 rounded-full border border-black/15"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                              <div className="text-[11.5px] font-extrabold text-[#142033] leading-tight">
                                {opt.label}
                              </div>
                              <div className="text-[10px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                                {opt.description}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Glass Surface Quality</span>
                      <select
                        data-testid="profile-glass-quality-select"
                        value={glassPref}
                        onChange={(e) => {
                          const next = e.target.value as GlassQualityPreference;
                          setGlassPref(next);
                          saveGlassQualityPreference(next);
                        }}
                        className="w-full h-10 px-3 rounded-xl bg-[#FAF8F2] border border-[#DDD7C8]"
                      >
                        <option value="auto">Auto (Device-Adaptive)</option>
                        <option value="full">Full Mirror-Glass</option>
                        <option value="reduced">Reduced Blur (Balanced)</option>
                        <option value="solid">Solid Surfaces (Max Accessibility)</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="font-bold text-slate-700">Buddy Narration Speed ({prefs.narrationSpeed}x)</span>
                      <input
                        type="range"
                        min={0.75}
                        max={1.5}
                        step={0.05}
                        value={prefs.narrationSpeed}
                        onChange={(e) => setPrefs({ ...prefs, narrationSpeed: Number(e.target.value) })}
                        className="w-full accent-[#14543D] mt-2"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prefs.narrationEnabled}
                        onChange={(e) => setPrefs({ ...prefs, narrationEnabled: e.target.checked })}
                        className="accent-[#14543D]"
                      />
                      <span>Enable Buddy voice narration (Web Speech API)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prefs.captionsEnabled}
                        onChange={(e) => setPrefs({ ...prefs, captionsEnabled: e.target.checked })}
                        className="accent-[#14543D]"
                      />
                      <span>Highlight spoken sentences &amp; captions</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prefs.reducedMotion}
                        onChange={(e) => setPrefs({ ...prefs, reducedMotion: e.target.checked })}
                        className="accent-[#14543D]"
                      />
                      <span>Prefer reduced motion animations</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prefs.highReadability}
                        onChange={(e) => setPrefs({ ...prefs, highReadability: e.target.checked })}
                        className="accent-[#14543D]"
                      />
                      <span>Enhanced reading contrast</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    data-testid="profile-save-btn"
                    disabled={saving}
                    onClick={() => handleSaveProfile()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#14543D] hover:bg-[#0F4230] text-white text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving…' : 'Save Changes'}</span>
                  </button>
                </section>
              </div>

              {/* Right 5 cols: Notifications, Security, Privacy & Account Controls */}
              <div className="lg:col-span-5 space-y-4">
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-3">
                  <h2 className="text-base font-extrabold text-[#142033] flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#14543D]" /> In-App Study Reminders
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Controls in-app reminders inside XPEDITION (mobile push notifications will be added in a future native release).
                  </p>
                  <div className="space-y-2 text-xs">
                    {(
                      [
                        ['studySessions', 'Scheduled study sessions'],
                        ['revisionReminders', 'FSRS spaced-repetition revision reminders'],
                        ['milestones', 'Learning milestone celebrations'],
                        ['streaks', 'Daily learning streak reminders'],
                        ['achievements', 'Verified achievement unlocks'],
                      ] as const
                    ).map(([k, label]) => (
                      <label key={k} className="flex items-center justify-between gap-2 cursor-pointer">
                        <span>{label}</span>
                        <input
                          type="checkbox"
                          checked={prefs.notifications[k]}
                          onChange={(e) =>
                            setPrefs({
                              ...prefs,
                              notifications: { ...prefs.notifications, [k]: e.target.checked },
                            })
                          }
                          className="accent-[#14543D]"
                        />
                      </label>
                    ))}
                  </div>
                </section>

                {/* Security */}
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-3">
                  <h2 className="text-base font-extrabold text-[#142033] flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#14543D]" /> Account Security
                  </h2>
                  <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 text-xs space-y-1">
                    <div>
                      <strong>Sign-In Method:</strong>{' '}
                      {identity.authProvider === 'google'
                        ? 'Google Sign-In (Managed by Google)'
                        : identity.authProvider === 'email'
                          ? 'Email & Password'
                          : 'Local Guest Session'}
                    </div>
                    <div>
                      <strong>Email Status:</strong>{' '}
                      {identity.emailVerified ? 'Verified' : identity.email ? 'Pending Verification' : 'Not linked'}
                    </div>
                  </div>
                  {identity.authProvider === 'email' && identity.email && (
                    <button
                      type="button"
                      onClick={handlePasswordReset}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5] border border-[#DDD7C8] text-xs font-bold cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#14543D]" /> Send Password Reset Email
                    </button>
                  )}
                  {resetSent && <p className="text-[11px] text-[#14543D] font-semibold">{resetSent}</p>}
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-[#DDD7C8] text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out Securely
                  </button>
                </section>

                {/* Privacy & Data Management */}
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-3">
                  <h2 className="text-base font-extrabold text-[#142033] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#14543D]" /> Privacy &amp; Data Controls
                  </h2>

                  <div className="flex items-center justify-between text-xs">
                    <span>Public Passport Link</span>
                    <button
                      type="button"
                      disabled={togglingPublic}
                      onClick={() => handleTogglePublic(!prefs.privacy.publicPassportEnabled)}
                      className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                        prefs.privacy.publicPassportEnabled
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-[#E3ECE5] text-[#14543D]'
                      }`}
                    >
                      {prefs.privacy.publicPassportEnabled ? 'Revoke' : 'Enable'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        clearRecentSearches(identity.internalUserId);
                        setSaveMessage({ kind: 'ok', text: 'Private topic search history cleared.' });
                      }}
                      className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5] border border-[#DDD7C8] text-xs font-bold cursor-pointer"
                    >
                      <SearchX className="w-3.5 h-3.5 text-[#14543D]" /> Clear Searches
                    </button>
                    <button
                      type="button"
                      data-testid="profile-export-data-btn"
                      onClick={handleExportData}
                      className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5] border border-[#DDD7C8] text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#14543D]" /> Export Data
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1">
                    <Link href="/privacy" className="hover:underline text-[#14543D] font-semibold">Privacy Policy</Link>
                    <span>·</span>
                    <Link href="/terms" className="hover:underline text-[#14543D] font-semibold">Terms of Service</Link>
                  </div>

                  <div className="pt-2 border-t border-[#EFECE3]">
                    {!showDanger ? (
                      <button
                        type="button"
                        onClick={() => setShowDanger(true)}
                        className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                      >
                        Delete Account &amp; All Learning Data…
                      </button>
                    ) : (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2 text-xs">
                        <p className="font-bold text-rose-800">
                          Permanently delete your account, learning progress, and Passport records. Type DELETE to confirm:
                        </p>
                        <input
                          type="text"
                          value={deleteText}
                          onChange={(e) => setDeleteText(e.target.value)}
                          placeholder="Type DELETE"
                          className="w-full h-9 px-2.5 rounded-lg bg-white border border-rose-300"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={deleteText !== 'DELETE' || deleting}
                            onClick={handleDeleteAccount}
                            className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-bold disabled:opacity-40 cursor-pointer"
                          >
                            {deleting ? 'Deleting…' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowDanger(false);
                              setDeleteText('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </main>

      <HomeMobileBottomNav />

      <PassportShareStudioModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={sharePayload}
        publicEnabled={prefs.privacy.publicPassportEnabled}
        publicToken={prefs.privacy.publicShareToken}
        onTogglePublic={handleTogglePublic}
        togglingPublic={togglingPublic}
      />
    </div>
  );
};

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getStoreData, saveLearnerProfile, clearStoreData, UserStoreData } from '@/lib/store';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  Save,
  LogOut,
  Download,
  Trash2,
  Check,
  User,
  Clock3,
  GraduationCap,
  Shield,
  Award,
  Bell,
  Sliders,
  Mail,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';
import { ExplorerAmbient } from '@/components/ambient/ExplorerAmbient';

type ProfileSectionTab = 'overview' | 'preferences' | 'account';

export default function ProfilePage() {
  const router = useRouter();
  const [storeData, setStoreData] = useState<UserStoreData | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>('overview');
  const [name, setName] = useState('');
  const [language, setLanguage] = useState<'english' | 'tanglish' | 'tamil'>('english');
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [startingLevel, setStartingLevel] = useState('Complete beginner');
  const [learningMode, setLearningMode] = useState<'tutor' | 'read' | 'quest'>('tutor');
  const [studyReminders, setStudyReminders] = useState(true);
  const [reducedMotionPref, setReducedMotionPref] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showDanger, setShowDanger] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteText, setDeleteText] = useState('');

  useEffect(() => {
    const data = getStoreData();
    setStoreData(data);
    setName(data.learnerProfile?.name || data.handle || 'Explorer');
    setLanguage(data.learnerProfile?.language || 'english');
    setDailyMinutes(data.learnerProfile?.dailyMinutes || 60);
    setStartingLevel(data.learnerProfile?.startingLevel || 'Complete beginner');
    setLearningMode(data.learnerProfile?.learningMode || 'tutor');

    if (typeof window !== 'undefined') {
      setStudyReminders(localStorage.getItem('xp_pref_reminders') !== 'false');
      setReducedMotionPref(
        localStorage.getItem('xp_pref_reduced_motion') === 'true' ||
          Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      );
    }

    if (isSupabaseConfigured && supabase) {
      supabase.auth
        .getUser()
        .then(({ data: authData }) => {
          if (authData?.user?.email) {
            setAuthEmail(authData.user.email);
          }
        })
        .catch(() => {});
    }
  }, []);

  const stats = useMemo(() => {
    if (!storeData) {
      return { conceptsTracked: 0, verifiedAttempts: 0, correctAttempts: 0, accuracyPct: 0 };
    }
    const attempts = (storeData.attempts || []).filter((a) => !a.isVoid);
    const correct = attempts.filter((a) => a.isCorrect).length;
    return {
      conceptsTracked: (storeData.concepts || []).length,
      verifiedAttempts: attempts.length,
      correctAttempts: correct,
      accuracyPct: attempts.length > 0 ? Math.round((correct / attempts.length) * 100) : 0,
    };
  }, [storeData]);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    saveLearnerProfile({
      name: name.trim() || 'Explorer',
      language,
      dailyMinutes,
      startingLevel,
      learningMode,
    });
    if (typeof window !== 'undefined') {
      localStorage.setItem('xp_pref_reminders', String(studyReminders));
      localStorage.setItem('xp_pref_reduced_motion', String(reducedMotionPref));
    }
    setStoreData(getStoreData());
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2200);
    setSaving(false);
  };

  const exportData = () => {
    const payload = {
      format: 'Xpedition Learner Data Archive',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      storeData: getStoreData(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xpedition-learning-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) await supabase.auth.signOut().catch(() => {});
    clearStoreData();
    sessionStorage.clear();
    router.push('/login');
  };

  const deleteAccount = async () => {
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

  if (!storeData) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-sm text-slate-500 bg-[#F8F7F2]">
        Loading profile…
      </div>
    );
  }

  const initials = (name || 'Explorer').trim().charAt(0).toUpperCase();
  const username = (storeData.handle || name || 'explorer').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const goal = storeData.goalText || 'Your Learning Journey';

  return (
    <div className="xp-profile-page h-[100dvh] w-full bg-[#F8F7F2] text-[#142033] flex flex-col md:flex-row overflow-x-hidden">
      <HomeDesktopSidebar />
      <main className="xp-profile-main relative isolate flex-1 min-w-0 min-h-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-5 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-6">
        <ExplorerAmbient variant="profile" className="!fixed -z-10" />
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Header + Section Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-[#14543D]">
                Account Dashboard
              </p>
              <h1 className="font-serif text-2xl sm:text-3xl font-black text-[#142033]">
                Profile &amp; Settings
              </h1>
            </div>
            <div className="inline-flex items-center gap-1 rounded-xl bg-white border border-[#E6E2D8] p-1 shadow-2xs">
              {(
                [
                  ['overview', 'Overview', User],
                  ['preferences', 'Preferences', Sliders],
                  ['account', 'Security & Data', Shield],
                ] as const
              ).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    activeTab === tab
                      ? 'bg-[#E3ECE5] text-[#14543D]'
                      : 'text-slate-600 hover:text-[#142033] hover:bg-[#F8F7F2]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Identity Summary Card */}
          <section className="rounded-3xl bg-white border border-[#E6E2D8] p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-14 h-14 rounded-2xl bg-[#14543D] text-white flex items-center justify-center text-xl font-black shadow-sm shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-serif font-black text-lg text-[#142033] truncate">{name || 'Explorer'}</h2>
                  <span className="px-2 py-0.5 rounded-md bg-[#E3ECE5] text-[#14543D] text-[10px] font-mono font-bold">
                    @{username}
                  </span>
                </div>
                <div className="flex items-center gap-3 flex-wrap mt-1 text-xs text-slate-600">
                  {authEmail && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-[#14543D]" /> {authEmail}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-[#14543D]" /> {goal}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/passport"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8F7F2] border border-[#DFDBD0] text-xs font-bold text-[#14543D] hover:bg-[#E3ECE5] transition-colors"
              >
                <Award className="w-3.5 h-3.5" /> View Passport
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8F7F2] border border-[#DFDBD0] text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </section>

          {/* OVERVIEW TAB: Real Learning Statistics + Milestones */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <section className="lg:col-span-7 rounded-3xl bg-white border border-[#E6E2D8] p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif font-black text-base text-[#142033]">Learning Statistics</h3>
                  <span className="text-[10px] font-mono text-slate-500 uppercase">Verified Activity Only</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-[#F8F7F2] border border-[#E6E2D8] p-3">
                    <div className="text-[10px] font-mono uppercase text-slate-500">Concepts</div>
                    <div className="text-xl font-black text-[#14543D] mt-1">{stats.conceptsTracked}</div>
                  </div>
                  <div className="rounded-2xl bg-[#F8F7F2] border border-[#E6E2D8] p-3">
                    <div className="text-[10px] font-mono uppercase text-slate-500">Attempts</div>
                    <div className="text-xl font-black text-[#142033] mt-1">{stats.verifiedAttempts}</div>
                  </div>
                  <div className="rounded-2xl bg-[#F8F7F2] border border-[#E6E2D8] p-3">
                    <div className="text-[10px] font-mono uppercase text-slate-500">Accuracy</div>
                    <div className="text-xl font-black text-[#14543D] mt-1">
                      {stats.verifiedAttempts > 0 ? `${stats.accuracyPct}%` : '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#F8F7F2] border border-[#E6E2D8] p-3">
                    <div className="text-[10px] font-mono uppercase text-slate-500">Daily Goal</div>
                    <div className="text-xl font-black text-[#142033] mt-1">{dailyMinutes}m</div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                  <span>Active mode: <strong className="text-[#142033] capitalize">{learningMode}</strong> · Language: <strong className="text-[#142033] capitalize">{language}</strong></span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('preferences')}
                    className="font-bold text-[#14543D] hover:underline cursor-pointer"
                  >
                    Edit Preferences →
                  </button>
                </div>
              </section>

              <section className="lg:col-span-5 rounded-3xl bg-white border border-[#E6E2D8] p-5 shadow-2xs space-y-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#14543D]" />
                  <h3 className="font-serif font-black text-base text-[#142033]">Achievements &amp; Milestones</h3>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-xl bg-[#F8F7F2] border border-[#E6E2D8] px-3 py-2.5">
                    <span className="font-semibold text-[#142033]">First Verified Check</span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${stats.correctAttempts > 0 ? 'bg-[#E3ECE5] text-[#14543D]' : 'bg-slate-100 text-slate-500'}`}>
                      {stats.correctAttempts > 0 ? 'Earned' : 'In Progress'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#F8F7F2] border border-[#E6E2D8] px-3 py-2.5">
                    <span className="font-semibold text-[#142033]">Multi-Concept Explorer</span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${stats.conceptsTracked >= 3 ? 'bg-[#E3ECE5] text-[#14543D]' : 'bg-slate-100 text-slate-500'}`}>
                      {stats.conceptsTracked >= 3 ? 'Earned' : `${stats.conceptsTracked}/3`}
                    </span>
                  </div>
                </div>
                <Link
                  href="/onboarding"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-[#14543D] pt-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Optional: Revisit initial learning personalization
                </Link>
              </section>
            </div>
          )}

          {/* PREFERENCES TAB: Learning, Notifications & Accessibility */}
          {activeTab === 'preferences' && (
            <form onSubmit={save} className="rounded-3xl bg-white border border-[#E6E2D8] p-5 sm:p-6 shadow-2xs space-y-5">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-[#14543D]" />
                <h2 className="font-serif font-black text-base text-[#142033]">Learning, Notifications &amp; Accessibility</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Display Name</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-full h-11 rounded-xl border border-[#DDD6C8] bg-[#F8F7F2] px-3 text-sm outline-none focus:border-[#14543D]" />
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Explanation Language</span>
                  <select value={language} onChange={(e) => setLanguage(e.target.value as typeof language)} className="w-full h-11 rounded-xl border border-[#DDD6C8] bg-[#F8F7F2] px-3 text-sm outline-none focus:border-[#14543D]">
                    <option value="english">English</option>
                    <option value="tanglish">Tanglish</option>
                    <option value="tamil">Tamil</option>
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Daily Study Target</span>
                  <select value={dailyMinutes} onChange={(e) => setDailyMinutes(Number(e.target.value))} className="w-full h-11 rounded-xl border border-[#DDD6C8] bg-[#F8F7F2] px-3 text-sm outline-none focus:border-[#14543D]">
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                    <option value={120}>2 hours</option>
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">Experience Level</span>
                  <select value={startingLevel} onChange={(e) => setStartingLevel(e.target.value)} className="w-full h-11 rounded-xl border border-[#DDD6C8] bg-[#F8F7F2] px-3 text-sm outline-none focus:border-[#14543D]">
                    <option>Complete beginner</option>
                    <option>Some basics</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </label>
              </div>

              <div>
                <span className="text-xs font-bold text-[#142033] block mb-2">Preferred Learning Mode</span>
                <div className="grid grid-cols-3 gap-2">
                  {(['tutor', 'read', 'quest'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setLearningMode(mode)}
                      className={`min-h-11 rounded-xl border text-xs font-bold capitalize cursor-pointer ${
                        learningMode === mode
                          ? 'bg-[#E3ECE5] border-[#14543D] text-[#14543D]'
                          : 'bg-[#F8F7F2] border-[#DDD6C8] text-slate-600'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F7F2] border border-[#E6E2D8] px-3.5 py-3 cursor-pointer">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#142033]">
                    <Bell className="w-4 h-4 text-[#14543D]" /> Study Streak Reminders
                  </span>
                  <input
                    type="checkbox"
                    checked={studyReminders}
                    onChange={(e) => setStudyReminders(e.target.checked)}
                    className="w-4 h-4 accent-[#14543D]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#F8F7F2] border border-[#E6E2D8] px-3.5 py-3 cursor-pointer">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#142033]">
                    <Clock3 className="w-4 h-4 text-[#14543D]" /> Prefer Reduced Motion
                  </span>
                  <input
                    type="checkbox"
                    checked={reducedMotionPref}
                    onChange={(e) => setReducedMotionPref(e.target.checked)}
                    className="w-4 h-4 accent-[#14543D]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500">
                  {saved ? 'Preferences saved.' : 'Changes apply immediately to future sessions.'}
                </span>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-11 px-5 rounded-xl bg-[#14543D] hover:bg-[#104230] text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                  {saved ? 'Saved' : 'Save Preferences'}
                </button>
              </div>
            </form>
          )}

          {/* ACCOUNT, SECURITY & PRIVACY TAB */}
          {activeTab === 'account' && (
            <section className="rounded-3xl bg-white border border-[#E6E2D8] p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#14543D]" />
                <h2 className="font-serif font-black text-base text-[#142033]">Account Security &amp; Privacy</h2>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Your XPEDITION ID, learning progress, and Passport evidence are protected with row-level database isolation. You may export a full JSON archive of your local learning data or permanently delete your account at any time.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={exportData}
                  className="min-h-11 rounded-xl border border-[#DDD6C8] bg-[#F8F7F2] hover:bg-[#E3ECE5] text-xs font-bold text-[#142033] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#14543D]" /> Export Learning Data (JSON)
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="min-h-11 rounded-xl border border-[#DDD6C8] bg-[#F8F7F2] hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> Sign Out of Session
                </button>
              </div>
              <div className="pt-2 border-t border-[#EBE7DF]">
                <button
                  type="button"
                  onClick={() => setShowDanger((value) => !value)}
                  className="text-xs font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  {showDanger ? 'Hide account deletion' : 'Delete account and learning data…'}
                </button>
                {showDanger && (
                  <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-rose-700 text-xs font-bold">
                      <Trash2 className="w-4 h-4" /> Permanently delete your account data
                    </div>
                    <input
                      value={deleteText}
                      onChange={(e) => setDeleteText(e.target.value)}
                      placeholder="Type DELETE to confirm"
                      className="w-full h-11 rounded-xl border border-rose-200 bg-white px-3 text-sm outline-none"
                    />
                    <button
                      type="button"
                      disabled={deleteText !== 'DELETE' || deleting}
                      onClick={deleteAccount}
                      className="min-h-11 px-4 rounded-xl bg-rose-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      {deleting ? 'Deleting…' : 'Permanently Delete Account'}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
      <HomeMobileBottomNav />
    </div>
  );
}

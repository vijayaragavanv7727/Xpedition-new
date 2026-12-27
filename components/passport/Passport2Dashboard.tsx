'use client';

/**
 * XPEDITION Phase 4B.3 — Digital Learning Passport 2.0
 *
 * Closely matches the owner-approved Knowledge Passport visual reference while
 * remaining 100% grounded in genuine student evidence, privacy-first opt-in sharing,
 * real scannable QR verification, and honest empty states for new learners.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Home,
  Award,
  Code2,
  FileBadge,
  Compass,
  BarChart3,
  Stamp,
  Copy,
  QrCode,
  Download,
  Share2,
  ChevronRight,
  Star,
  Lock,
  CheckCircle2,
  Calendar,
  Cpu,
  Atom,
  FlaskConical,
  Leaf,
  BookOpen,
  Landmark,
  Sigma,
  Bell,
  ChevronDown,
  User,
  LogOut,
  X,
  Info,
} from 'lucide-react';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';
import { getStoreData, type UserStoreData } from '@/lib/store';
import {
  loadUnifiedStudentIdentity,
  persistUnifiedStudentProfile,
  type UnifiedStudentIdentity,
} from '@/lib/identity/studentProfileStore';
import {
  buildPassport2Data,
  type VisaStampItem,
  type AchievementBadgeItem,
} from '@/lib/passport/passport2Model';
import { SkillDnaRadar } from './SkillDnaRadar';
import { PassportShareStudioModal } from './PassportShareStudioModal';
import { generateQrMatrix } from '@/lib/passport/qrSvgGenerator';
import { downloadPassportPdf, type ShareCardPayload } from '@/lib/passport/shareCardCanvas';

type PassportTab = 'overview' | 'visas' | 'skill_dna' | 'achievements' | 'projects' | 'credentials' | 'journey';

const VISA_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  ai_ds: Cpu,
  math: Sigma,
  physics: Atom,
  chemistry: FlaskConical,
  biology: Leaf,
  programming: Code2,
  english: BookOpen,
  history_gk: Landmark,
};

export const Passport2Dashboard: React.FC = () => {
  const [store, setStore] = useState<UserStoreData | null>(null);
  const [identity, setIdentity] = useState<UnifiedStudentIdentity | null>(null);
  const [activeTab, setActiveTab] = useState<PassportTab>('overview');
  const [selectedVisa, setSelectedVisa] = useState<VisaStampItem | null>(null);
  const [selectedBadge, setSelectedBadge] = useState<AchievementBadgeItem | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareFocus, setShareFocus] = useState<'card' | 'qr'>('card');
  const [togglingPublic, setTogglingPublic] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);

  useEffect(() => {
    const s = getStoreData();
    setStore(s);
    loadUnifiedStudentIdentity(s).then(setIdentity);
  }, []);

  const data = useMemo(
    () => (store ? buildPassport2Data(store, identity?.joinedAtIso) : null),
    [store, identity?.joinedAtIso]
  );

  const flash = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  }, []);

  const publicEnabled = Boolean(identity?.preferences.privacy.publicPassportEnabled);
  const publicToken = identity?.preferences.privacy.publicShareToken || null;
  const publicUrl =
    publicEnabled && publicToken && typeof window !== 'undefined'
      ? `${window.location.origin}/passport/${publicToken}`
      : null;

  const qrMatrix = useMemo(() => (publicUrl ? generateQrMatrix(publicUrl) : null), [publicUrl]);

  const handleTogglePublic = useCallback(
    async (enable: boolean) => {
      if (!identity || !data || !store) return;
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
                  showName: identity.preferences.privacy.showNameOnPublic,
                  showProgress: identity.preferences.privacy.showProgressOnPublic,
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
          flash(json?.error || 'Sign in to publish or revoke a public Passport link.');
          return;
        }
        const nextPrefs = {
          ...identity.preferences,
          privacy: {
            ...identity.preferences.privacy,
            publicPassportEnabled: Boolean(json.published),
            publicShareToken: json.shareToken || null,
          },
        };
        await persistUnifiedStudentProfile({
          internalUserId: identity.internalUserId,
          displayName: identity.displayName,
          language: store.learnerProfile?.language || 'english',
          dailyMinutes: store.learnerProfile?.dailyMinutes || 60,
          startingLevel: store.learnerProfile?.startingLevel || 'Complete beginner',
          learningMode: store.learnerProfile?.learningMode || 'tutor',
          preferences: nextPrefs,
        });
        setIdentity({ ...identity, preferences: nextPrefs });
        flash(enable ? 'Public Passport link & verification QR enabled.' : 'Public Passport link revoked.');
      } finally {
        setTogglingPublic(false);
      }
    },
    [identity, data, store, flash]
  );

  if (!store || !identity || !data) {
    return (
      <div className="min-h-[100dvh] bg-[#F8F7F2] flex items-center justify-center text-sm text-slate-600">
        Opening your Knowledge Passport…
      </div>
    );
  }

  const sharePayload: ShareCardPayload = {
    displayName: identity.displayName,
    showName: identity.preferences.privacy.showNameOnPublic,
    xpeditionId: identity.xpeditionId,
    level: data.base.level,
    rank: data.explorerRank,
    xp: data.base.xp,
    masteredCount: data.masteredCount,
    streak: data.base.streak,
    earnedVisas: data.visas.filter((v) => v.status === 'earned').length,
    earnedAchievements: data.earnedAchievementCount,
    highlightTitle:
      data.masteredCount > 0
        ? `${data.masteredCount} Concept${data.masteredCount === 1 ? '' : 's'} Mastered`
        : 'Expedition Begun',
    highlightSubtitle: `${data.visas.filter((v) => v.status === 'earned').length} Knowledge Visas Earned · ${data.earnedAchievementCount} Verified Badges`,
    joinedLabel: identity.joinedLabel,
    publicUrl,
  };

  const TABS: Array<{ id: PassportTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'visas', label: 'Visas', icon: Stamp },
    { id: 'skill_dna', label: 'Skill DNA', icon: BarChart3 },
    { id: 'achievements', label: 'Achievements', icon: Award },
    { id: 'projects', label: 'Projects', icon: Code2 },
    { id: 'credentials', label: 'Credentials', icon: FileBadge },
    { id: 'journey', label: 'Journey', icon: Compass },
  ];

  const donutR = 40;
  const donutC = 2 * Math.PI * donutR;
  const donutDash = (data.overallProgressPercent / 100) * donutC;

  return (
    <div
      data-testid="learner-passport"
      className="min-h-[100dvh] w-full bg-[#F8F7F2] text-[#142033] flex flex-col md:flex-row overflow-x-hidden"
    >
      <HomeDesktopSidebar />

      <main className="flex-1 min-w-0 px-3 sm:px-5 lg:px-6 py-3 pb-[calc(5.2rem+env(safe-area-inset-bottom,0px))] md:pb-5">
        <div className="w-full max-w-[1520px] mx-auto space-y-3.5">
          {/* Scenic Academy Mountain Hero Header (Matches Approved Passport Reference) */}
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

            <div className="relative z-10 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-14 rounded-xl bg-gradient-to-b from-[#1A6347] to-[#114230] border-2 border-[#D4AF37]/80 shadow-md flex flex-col items-center justify-center text-[#F3D88B] shrink-0">
                  <Compass className="w-5 h-5" />
                  <span className="text-[7px] font-bold tracking-widest mt-0.5">PASSPORT</span>
                </div>
                <div className="min-w-0">
                  <h1 className="font-serif text-2xl sm:text-3xl font-extrabold text-[#142033] tracking-tight leading-tight">
                    Knowledge Passport
                  </h1>
                  <p className="text-xs sm:text-sm text-[#334155] font-medium">
                    Your knowledge. Your skills. Your journey.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden lg:block relative w-24 h-20 -mb-4 pointer-events-none select-none">
                  <Image
                    src="/images/home/hero-buddy-waving.webp"
                    alt="Buddy mascot"
                    fill
                    sizes="96px"
                    className="object-contain object-bottom drop-shadow-md"
                  />
                </div>
                <Link
                  href="/profile"
                  aria-label="Notifications & Preferences"
                  className="w-9 h-9 rounded-full bg-white/90 border border-[#DDD7C8] flex items-center justify-center text-[#142033] hover:bg-white shadow-xs"
                >
                  <Bell className="w-4 h-4" />
                </Link>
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
                      <Link href="/profile" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[#F4F2EA]">
                        <User className="w-3.5 h-3.5 text-[#14543D]" /> My Profile
                      </Link>
                      <a href="/auth/signout" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50">
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Horizontal Pill Tab Switcher (Exact Reference 7 Tabs) */}
          <nav
            aria-label="Passport sections"
            className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`passport-tab-${t.id}`}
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

          {/* =================================================================
              TAB 1: OVERVIEW (Open Digital Passport Book + Progress + Skill DNA)
             ================================================================= */}
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
              {/* Left 8 cols: Open Realistic Digital Passport Book + 4 Summary Cards */}
              <div className="xl:col-span-8 space-y-3.5">
                <div
                  data-testid="digital-passport-book"
                  className="rounded-[24px] p-2 sm:p-2.5 bg-gradient-to-b from-[#2A533E] via-[#1B3D2C] to-[#122B1E] shadow-[0_18px_42px_rgba(20,52,38,0.22)] border border-[#D4AF37]/40"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 rounded-[18px] overflow-hidden bg-[#FBF7EC] border border-[#DFD4B8] relative">
                    {/* Center spine shadow on desktop */}
                    <div
                      aria-hidden="true"
                      className="hidden md:block absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-5 bg-gradient-to-r from-black/[0.06] via-black/[0.14] to-black/[0.06] pointer-events-none z-10"
                    />

                    {/* LEFT SPREAD PAGE — Passport Identity */}
                    <div className="p-4 sm:p-5 space-y-4 relative border-b md:border-b-0 md:border-r border-[#E4DAC2]">
                      <div className="text-center border-b border-[#E5DBC4] pb-2">
                        <div className="text-xs font-extrabold tracking-[0.22em] text-[#14543D] uppercase">
                          XPEDITION
                        </div>
                        <div className="text-[11px] font-bold tracking-[0.16em] text-[#5C4E35] uppercase mt-0.5">
                          KNOWLEDGE PASSPORT
                        </div>
                      </div>

                      <div className="flex items-start gap-3.5">
                        {/* Gold-framed Passport Photo */}
                        <div className="w-24 h-28 sm:w-28 sm:h-32 rounded-2xl p-1 bg-gradient-to-b from-[#E5C169] via-[#C89B3C] to-[#9E7623] shadow-md shrink-0">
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

                        {/* Identity Fields */}
                        <div className="min-w-0 flex-1 space-y-2 text-xs">
                          <div>
                            <div className="text-[10px] text-[#7A6B4F] font-semibold">Name</div>
                            <div data-testid="passport-student-name" className="text-base font-extrabold text-[#142033] truncate">
                              {identity.displayName}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#7A6B4F] font-semibold">XPEDITION ID</div>
                            <div data-testid="passport-xpedition-id" className="font-mono text-sm font-extrabold text-[#14543D]">
                              {identity.xpeditionId}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#14543D] text-white text-[11px] font-bold">
                              <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                              Level {data.base.level}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF4D8] border border-[#E6C770] text-[#7A540E] text-[11px] font-bold">
                              {data.explorerRank}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#5C4E35]">
                            <Calendar className="w-3.5 h-3.5 text-[#14543D]" />
                            <span>Joined On: <strong>{identity.joinedLabel}</strong></span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom row: Real Scannable QR (when public) or Private Lock + Embossed Gold Seal */}
                      <div className="flex items-end justify-between pt-2">
                        {qrMatrix && publicUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShareFocus('qr');
                              setShareOpen(true);
                            }}
                            title="Open scannable verification QR"
                            className="p-1.5 rounded-xl bg-white border border-[#DCD2B9] shadow-xs cursor-pointer hover:border-[#14543D]"
                          >
                            <svg
                              viewBox={`0 0 ${qrMatrix.length + 2} ${qrMatrix.length + 2}`}
                              className="w-16 h-16"
                              role="img"
                              aria-label="Scannable Public Passport QR Code"
                            >
                              <rect width="100%" height="100%" fill="#FFFFFF" />
                              {qrMatrix.map((row, r) =>
                                row.map((dark, c) =>
                                  dark ? <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width="1" height="1" fill="#142033" /> : null
                                )
                              )}
                            </svg>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setShareFocus('qr');
                              setShareOpen(true);
                            }}
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white/90 border border-[#DCD2B9] text-left hover:border-[#14543D] cursor-pointer"
                          >
                            <Lock className="w-4 h-4 text-[#14543D] shrink-0" />
                            <div>
                              <div className="text-[10.5px] font-bold text-[#142033]">Private Passport</div>
                              <div className="text-[9.5px] text-slate-500">Opt in to generate QR</div>
                            </div>
                          </button>
                        )}

                        {/* Embossed Green & Gold Wax Seal */}
                        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#E6C56B] via-[#C99B35] to-[#8C6414] p-1 shadow-md flex items-center justify-center">
                          <div className="w-full h-full rounded-full bg-[#14543D] border border-[#F3D88B]/70 flex items-center justify-center text-[#F3D88B] font-extrabold text-lg">
                            X
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT SPREAD PAGE — Knowledge Visas 8-Subject Stamp Grid */}
                    <div className="p-4 sm:p-5 space-y-3 bg-[#F9F4E6]">
                      <div className="flex items-center justify-between border-b border-[#E5DBC4] pb-2">
                        <span className="text-xs font-extrabold tracking-[0.18em] text-[#142033] uppercase">
                          KNOWLEDGE VISAS
                        </span>
                        <span className="text-[10.5px] font-bold text-[#14543D]">
                          {data.visas.filter((v) => v.status === 'earned').length} / {data.visas.length} Earned
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {data.visas.map((visa) => {
                          const Icon = VISA_ICONS[visa.id] || Compass;
                          const isLocked = visa.status === 'locked';
                          return (
                            <button
                              key={visa.id}
                              type="button"
                              data-testid={`visa-stamp-${visa.id}`}
                              onClick={() => setSelectedVisa(visa)}
                              style={{
                                backgroundColor: isLocked ? '#EFECE3' : visa.color,
                                borderColor: isLocked ? '#D6CFC0' : '#F3D88B',
                              }}
                              className={`relative rounded-xl border-2 border-dashed p-2 text-center transition-transform hover:scale-[1.03] cursor-pointer flex flex-col items-center justify-center min-h-[78px] ${
                                isLocked ? 'opacity-70 text-slate-500' : 'text-white shadow-sm'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                              <div className="text-[10.5px] font-extrabold mt-1 leading-tight truncate w-full">
                                {visa.label}
                              </div>
                              <div className="flex items-center gap-0.5 mt-1">
                                {[1, 2, 3].map((n) => (
                                  <Star
                                    key={n}
                                    className={`w-2.5 h-2.5 ${
                                      n <= visa.stars
                                        ? 'fill-amber-300 text-amber-300'
                                        : isLocked
                                          ? 'text-slate-300'
                                          : 'text-white/35'
                                    }`}
                                  />
                                ))}
                              </div>
                            </button>
                          );
                        })}

                        {/* 9th Cell: Embossed Circular XPEDITION Official Stamp */}
                        <div className="rounded-xl border border-dashed border-[#D6C9AE] flex flex-col items-center justify-center p-2 text-[#9C8B6E] select-none">
                          <div className="w-11 h-11 rounded-full border-2 border-[#C7B797] flex items-center justify-center font-extrabold text-sm">
                            X
                          </div>
                          <span className="text-[8px] font-bold tracking-widest uppercase mt-1">XPEDITION</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Quick-Jump Summary Cards Under the Book (Exact Reference Strip) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('achievements')}
                    className="rounded-2xl bg-white border border-[#E2DDD0] p-3.5 text-left hover:border-[#14543D]/40 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#142033]">
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>Achievements</span>
                    </div>
                    <div className="mt-1.5 text-sm font-extrabold text-[#14543D] flex items-center justify-between">
                      <span>{data.earnedAchievementCount} Earned</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('projects')}
                    className="rounded-2xl bg-white border border-[#E2DDD0] p-3.5 text-left hover:border-[#14543D]/40 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#142033]">
                      <Code2 className="w-4 h-4 text-[#14543D]" />
                      <span>Hands-On Labs</span>
                    </div>
                    <div className="mt-1.5 text-sm font-extrabold text-[#14543D] flex items-center justify-between">
                      <span>{data.base.totals.interactive} Labs</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('credentials')}
                    className="rounded-2xl bg-white border border-[#E2DDD0] p-3.5 text-left hover:border-[#14543D]/40 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#142033]">
                      <FileBadge className="w-4 h-4 text-amber-600" />
                      <span>Records</span>
                    </div>
                    <div className="mt-1.5 text-sm font-extrabold text-[#14543D] flex items-center justify-between">
                      <span>{data.masteredCount} Mastered</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('journey')}
                    className="rounded-2xl bg-white border border-[#E2DDD0] p-3.5 text-left hover:border-[#14543D]/40 transition shadow-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#142033]">
                      <Compass className="w-4 h-4 text-[#14543D]" />
                      <span>Journey</span>
                    </div>
                    <div className="mt-1.5 text-sm font-extrabold text-[#14543D] flex items-center justify-between">
                      <span>{data.daysSinceJoined} Days</span>
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                </div>
              </div>

              {/* Right 4 cols: Your Progress Donut + Skill DNA Radar */}
              <div className="xl:col-span-4 space-y-3.5">
                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-[#142033] flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-[#14543D]" />
                      <span>Your Progress</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('visas')}
                      className="text-xs font-bold text-[#14543D] hover:underline cursor-pointer"
                    >
                      View Details →
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <svg viewBox="0 0 100 100" className="w-24 h-24 shrink-0">
                      <circle cx="50" cy="50" r={donutR} fill="none" stroke="#E8E4D8" strokeWidth="11" />
                      <circle
                        cx="50"
                        cy="50"
                        r={donutR}
                        fill="none"
                        stroke="#14543D"
                        strokeWidth="11"
                        strokeDasharray={`${donutDash} ${donutC}`}
                        strokeLinecap="round"
                        transform="rotate(-90 50 50)"
                      />
                      <text x="50" y="54" textAnchor="middle" fill="#142033" fontSize="18" fontWeight="800">
                        {data.overallProgressPercent}%
                      </text>
                    </svg>

                    <div className="flex-1 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#14543D]" /> Mastered
                        </span>
                        <strong className="text-[#142033]">{data.masteredCount}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> In Progress
                        </span>
                        <strong className="text-[#142033]">{data.inProgressCount}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Not Started
                        </span>
                        <strong className="text-[#142033]">{data.notStartedCount}</strong>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="rounded-2xl bg-white border border-[#E2DDD0] p-4 shadow-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-[#142033]">Skill DNA</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('skill_dna')}
                      className="text-xs font-bold text-[#14543D] hover:underline cursor-pointer"
                    >
                      View Full Analysis →
                    </button>
                  </div>
                  <SkillDnaRadar axes={data.passportSkillDna} size={220} />
                </section>
              </div>
            </div>
          )}

          {/* TAB 2: VISAS COLLECTION */}
          {activeTab === 'visas' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#142033]">Knowledge Visa Stamp Collection</h2>
                <p className="text-xs text-slate-600">
                  Subject stamps unlock only after verified independent concept mastery—never from passive clicks or video playback alone.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.visas.map((v) => {
                  const Icon = VISA_ICONS[v.id] || Compass;
                  return (
                    <div
                      key={v.id}
                      className={`rounded-2xl border p-4 space-y-2 ${
                        v.status === 'earned'
                          ? 'bg-[#FAF8F2] border-[#14543D]/40'
                          : 'bg-white border-[#E5DFD2]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          style={{ backgroundColor: v.status === 'locked' ? '#EFECE3' : v.color }}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            v.status === 'locked' ? 'text-slate-500' : 'text-white'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold capitalize ${
                            v.status === 'earned'
                              ? 'bg-[#E3ECE5] text-[#14543D]'
                              : v.status === 'in_progress'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {v.status.replace('_', ' ')}
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-[#142033]">{v.label}</h3>
                      <p className="text-xs text-slate-600">{v.requirement}</p>
                      <div className="text-[11px] font-semibold text-[#14543D]">
                        {v.masteredCount} mastered · {v.exploredCount} explored
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB 3: SKILL DNA PORTFOLIO */}
          {activeTab === 'skill_dna' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              <div className="lg:col-span-5">
                <SkillDnaRadar axes={data.passportSkillDna} size={280} />
              </div>
              <div className="lg:col-span-7 space-y-3">
                <h2 className="text-lg font-extrabold text-[#142033]">Academic Skill Portfolio</h2>
                <p className="text-xs text-slate-600">
                  Every score reflects your recorded XPEDITION learning evidence. XPEDITION skills are internal learning indicators and do not represent externally accredited qualifications.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {data.passportSkillDna.map((a) => (
                    <div key={a.axis} className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>{a.axis}</span>
                        <span className="text-[#14543D]">{a.value}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#E6E1D5] overflow-hidden">
                        <div className="h-full bg-[#14543D] rounded-full" style={{ width: `${a.value}%` }} />
                      </div>
                      <p className="text-[11px] text-slate-500">{a.evidenceNote}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: ACHIEVEMENTS */}
          {activeTab === 'achievements' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-[#142033]">Verified Achievement Collection</h2>
                  <p className="text-xs text-slate-600">
                    {data.earnedAchievementCount} of {data.achievements.length} milestones unlocked from genuine activity.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.achievements.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBadge(b)}
                    className={`rounded-2xl border p-4 text-left space-y-2 transition cursor-pointer ${
                      b.earned
                        ? 'bg-[#FAF8F2] border-[#14543D]/45 hover:shadow-sm'
                        : 'bg-white border-[#E5DFD2] opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        style={{ backgroundColor: b.earned ? b.color : '#E8E4D8' }}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          b.earned ? 'text-white' : 'text-slate-500'
                        }`}
                      >
                        {b.earned ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                      </span>
                      <span className="text-[10.5px] font-bold text-[#14543D]">
                        {b.earned ? 'Earned' : `${b.progressPercent}%`}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#142033]">{b.title}</h3>
                    <p className="text-xs text-slate-600">{b.earned ? b.earnedDetail || b.description : b.requirement}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* TAB 5: PROJECTS / HANDS-ON LABS */}
          {activeTab === 'projects' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-3">
              <h2 className="text-lg font-extrabold text-[#142033]">Demonstrated Labs &amp; Projects</h2>
              {data.base.evidence.filter((e) => e.interactions.handsOnAttempts > 0).length === 0 ? (
                <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-6 text-center space-y-2">
                  <p className="text-sm font-bold text-[#142033]">No completed hands-on labs recorded yet</p>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    Complete interactive simulations or coding challenges inside the Classroom to record verified practical evidence here.
                  </p>
                  <Link
                    href="/learn"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold mt-2"
                  >
                    Explore Interactive Labs →
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.base.evidence
                    .filter((e) => e.interactions.handsOnAttempts > 0)
                    .map((ev) => (
                      <div key={ev.conceptId} className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-4 space-y-1">
                        <div className="text-sm font-extrabold text-[#142033]">{ev.title}</div>
                        <div className="text-xs text-[#14543D] font-semibold">
                          {ev.interactions.handsOnAttempts} interactive attempts · Mastery {ev.mastery.percent}%
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 6: CREDENTIALS / INTERNAL LEARNING RECORDS */}
          {activeTab === 'credentials' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 flex items-start gap-2.5 text-xs text-slate-700">
                <Info className="w-4 h-4 text-[#14543D] shrink-0 mt-0.5" />
                <p>
                  <strong>Transparency Notice:</strong> XPEDITION Learning Records document your self-paced study and solo assessments inside XPEDITION. They are internal learning achievements and are distinct from externally accredited degrees or certifications.
                </p>
              </div>
              {data.masteredCount === 0 ? (
                <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-6 text-center space-y-2">
                  <p className="text-sm font-bold text-[#142033]">No mastered concept records yet</p>
                  <p className="text-xs text-slate-600">
                    Master your first concept through independent Knowledge Quest assessments to earn your first XPEDITION Learning Record.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.base.evidence
                    .filter((e) => e.mastery.level === 'mastered')
                    .map((ev) => (
                      <div key={ev.conceptId} className="rounded-xl bg-[#FAF8F2] border border-[#14543D]/30 p-4 flex items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-extrabold text-[#142033]">{ev.title}</div>
                          <div className="text-xs text-[#14543D] font-semibold">
                            Verified Solo Mastery · {ev.mastery.percent}% ({ev.assessment.soloAttempts} solo attempts)
                          </div>
                        </div>
                        <CheckCircle2 className="w-5 h-5 text-[#14543D] shrink-0" />
                      </div>
                    ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 7: CHRONOLOGICAL LEARNING JOURNEY TIMELINE */}
          {activeTab === 'journey' && (
            <section className="rounded-2xl bg-white border border-[#E2DDD0] p-5 space-y-4">
              <h2 className="text-lg font-extrabold text-[#142033]">Learning Journey Timeline</h2>
              <div className="space-y-3 border-l-2 border-[#14543D]/30 pl-4">
                {data.timeline.map((ev) => (
                  <div key={ev.id} className="relative rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3.5">
                    <span className="absolute -left-[23px] top-4 w-3 h-3 rounded-full bg-[#14543D] border-2 border-white" />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#142033]">{ev.title}</span>
                      <span className="text-[11px] font-mono text-[#14543D] font-bold">{ev.dateLabel}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">{ev.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Bottom Forest-Green Share Your Passport Bar (Exact Reference Footer Bar) */}
          <section className="rounded-2xl bg-gradient-to-r from-[#14543D] via-[#186046] to-[#124936] text-white px-4 sm:px-5 py-3.5 shadow-md flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Share2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold leading-tight">Share Your Passport</div>
                <div className="text-[11px] text-emerald-100/90">
                  Share your verified achievements, stamps, and learning journey.
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="passport-bar-copy-link"
                onClick={() => {
                  setShareFocus('card');
                  setShareOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#142033] hover:bg-[#F3F1E8] text-xs font-bold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#14543D]" />
                <span>Copy Link</span>
              </button>
              <button
                type="button"
                data-testid="passport-bar-qr"
                onClick={() => {
                  setShareFocus('qr');
                  setShareOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#142033] hover:bg-[#F3F1E8] text-xs font-bold cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5 text-[#14543D]" />
                <span>QR Code</span>
              </button>
              <button
                type="button"
                onClick={() => downloadPassportPdf(sharePayload)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-[#142033] hover:bg-[#F3F1E8] text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#14543D]" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                data-testid="passport-bar-share-media"
                onClick={() => {
                  setShareFocus('card');
                  setShareOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E3ECE5] text-[#14543D] hover:bg-white text-xs font-extrabold cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Media</span>
              </button>
            </div>
          </section>

          {toast && (
            <div className="fixed bottom-20 md:bottom-6 right-5 z-50 rounded-xl bg-[#14543D] text-white px-4 py-2.5 text-xs font-bold shadow-xl">
              {toast}
            </div>
          )}
        </div>
      </main>

      <HomeMobileBottomNav />

      {/* Visa Detail Modal */}
      {selectedVisa && (
        <div
          className="fixed inset-0 z-[90] bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedVisa(null)}
        >
          <div
            className="bg-[#FDFCF8] rounded-2xl border border-[#DDD7C8] shadow-2xl max-w-md w-full p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#142033]">{selectedVisa.label} Knowledge Visa</h3>
              <button type="button" onClick={() => setSelectedVisa(null)} aria-label="Close" className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">{selectedVisa.requirement}</p>
            <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 text-xs space-y-1">
              <div><strong>Status:</strong> <span className="capitalize">{selectedVisa.status.replace('_', ' ')}</span></div>
              <div><strong>Concepts Mastered:</strong> {selectedVisa.masteredCount}</div>
              <div><strong>Concepts Explored:</strong> {selectedVisa.exploredCount}</div>
              <div><strong>Best Mastery:</strong> {selectedVisa.bestMastery}%</div>
            </div>
            <Link
              href={`/learn?subject=${encodeURIComponent(selectedVisa.subjectKey)}`}
              className="block w-full text-center py-2.5 rounded-xl bg-[#14543D] text-white text-xs font-bold"
            >
              Explore {selectedVisa.label} Lessons →
            </Link>
          </div>
        </div>
      )}

      {/* Achievement Detail Modal */}
      {selectedBadge && (
        <div
          className="fixed inset-0 z-[90] bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedBadge(null)}
        >
          <div
            className="bg-[#FDFCF8] rounded-2xl border border-[#DDD7C8] shadow-2xl max-w-md w-full p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#142033]">{selectedBadge.title}</h3>
              <button type="button" onClick={() => setSelectedBadge(null)} aria-label="Close" className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">{selectedBadge.description}</p>
            <div className="rounded-xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 text-xs space-y-1">
              <div><strong>Status:</strong> {selectedBadge.earned ? 'Unlocked' : `Locked (${selectedBadge.progressPercent}%)`}</div>
              <div><strong>Unlock Requirement:</strong> {selectedBadge.requirement}</div>
            </div>
          </div>
        </div>
      )}

      {/* Share Studio Modal */}
      <PassportShareStudioModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={sharePayload}
        publicEnabled={publicEnabled}
        publicToken={publicToken}
        onTogglePublic={handleTogglePublic}
        togglingPublic={togglingPublic}
        initialFocus={shareFocus}
      />
    </div>
  );
};

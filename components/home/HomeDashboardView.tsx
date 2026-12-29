'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { HomeDashboardData, HomeAchievementItem } from '@/lib/home/homeDashboardModel';
import { listCanonicalConcepts } from '@/lib/concepts/conceptRegistry';

const XiraUnifiedWorkspace = dynamic(
  () => import('@/components/xira/XiraUnifiedWorkspace').then((m) => m.XiraUnifiedWorkspace),
  {
    ssr: false,
    loading: () => (
      <section
        aria-label="Loading XIRA Workspace"
        className="flex flex-col overflow-hidden bg-[#FDFCF8] border border-[#E2DDD0] rounded-[20px] shadow-[0_8px_28px_rgba(20,52,38,0.08)] h-full min-h-[460px]"
      >
        <div className="shrink-0 bg-gradient-to-r from-[#133A2C] via-[#154534] to-[#113326] text-white px-4 py-3 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/15 animate-pulse" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-16 rounded bg-white/25 animate-pulse" />
            <div className="h-2.5 w-28 rounded bg-white/15 animate-pulse" />
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 gap-3">
          <div className="w-11 h-11 rounded-full bg-[#E3ECE5] animate-pulse" />
          <div className="h-4 w-32 rounded bg-[#EAE5D9] animate-pulse" />
          <div className="h-3 w-48 rounded bg-[#EFECE3] animate-pulse" />
          <div className="w-full max-w-[320px] grid grid-cols-2 gap-2 mt-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-9 rounded-xl bg-[#F4F2EA] animate-pulse" />
            ))}
          </div>
        </div>
      </section>
    ),
  }
);
import {
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Play,
  Layers,
  Sparkles,
  Target,
  NotebookPen,
  Copy,
  Trophy,
  Gamepad2,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  Cpu,
  Pi,
  Atom,
  FlaskConical,
  Leaf,
  Code2,
  BookMarked,
  Landmark,
  Shield,
  Flame,
  Star,
  Compass,
  Lock,
  LogOut,
  User,
  Award,
  X,
} from 'lucide-react';

interface HomeDashboardViewProps {
  data: HomeDashboardData;
  ownerId?: string;
}

const SUBJECT_ICON_MAP: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; color: string; bg: string }
> = {
  'ai-ds': { icon: Cpu, color: 'text-sky-600', bg: 'bg-sky-50' },
  mathematics: { icon: Pi, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  physics: { icon: Atom, color: 'text-amber-600', bg: 'bg-amber-50' },
  chemistry: { icon: FlaskConical, color: 'text-rose-600', bg: 'bg-rose-50' },
  biology: { icon: Leaf, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  programming: { icon: Code2, color: 'text-blue-600', bg: 'bg-blue-50' },
  english: { icon: BookMarked, color: 'text-orange-600', bg: 'bg-orange-50' },
  'history-gk': { icon: Landmark, color: 'text-amber-700', bg: 'bg-amber-50' },
};

const AchievementShieldBadge: React.FC<{ item: HomeAchievementItem }> = ({ item }) => {
  const palette =
    item.tier === 'streak'
      ? { ring: 'from-amber-400 to-orange-500', inner: 'from-amber-500 to-orange-600', icon: Flame }
      : item.tier === 'master'
        ? { ring: 'from-indigo-400 to-violet-600', inner: 'from-indigo-500 to-violet-700', icon: Star }
        : item.tier === 'quest'
          ? { ring: 'from-yellow-400 to-amber-500', inner: 'from-amber-400 to-yellow-600', icon: Trophy }
          : { ring: 'from-teal-400 to-emerald-600', inner: 'from-emerald-500 to-teal-700', icon: Compass };

  const Icon = palette.icon;

  return (
    <Link
      href="/passport"
      title={`${item.title} — ${item.earned ? 'Earned' : `Locked (${item.progressLabel})`}`}
      className="flex flex-col items-center text-center group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] rounded-xl p-1"
    >
      <div
        className={`relative w-10 h-10 xl:w-11 xl:h-11 rounded-2xl p-[2.5px] shadow-sm transition-transform group-hover:-translate-y-0.5 ${
          item.earned
            ? `bg-gradient-to-br ${palette.ring}`
            : 'bg-gradient-to-br from-slate-200 to-slate-300 opacity-75'
        }`}
      >
        <div
          className={`w-full h-full rounded-[13px] flex items-center justify-center ${
            item.earned
              ? `bg-gradient-to-br ${palette.inner} text-white`
              : 'bg-slate-100 text-slate-400'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        {!item.earned && (
          <span
            className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white border border-slate-200 flex items-center justify-center shadow-xs"
            aria-label="Locked achievement"
          >
            <Lock className="w-2.5 h-2.5 text-slate-400" />
          </span>
        )}
      </div>
      <span className="mt-1 font-sans text-[10.5px] xl:text-[11px] font-bold text-[#142033] leading-tight line-clamp-1">
        {item.title}
      </span>
      <span className="font-sans text-[9.5px] text-slate-500 leading-tight line-clamp-1">
        {item.subtitle}
      </span>
    </Link>
  );
};

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  data,
  ownerId = 'local-session',
}) => {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [activeToolModal, setActiveToolModal] = useState<'notes' | 'flashcards' | null>(null);
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const [savedNotesText, setSavedNotesText] = useState<string>('');

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const xiraInputRef = useRef<HTMLInputElement | null>(null);

  const {
    learnerName,
    progress,
    todaysFocus,
    learningJourney,
    recentActivity,
    achievements,
    notifications,
    subjects,
  } = data;

  // Load real student notes from localStorage if present
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const noteKey = `xpedition_notes_${ownerId}`;
      const existing = window.localStorage.getItem(noteKey) || '';
      setSavedNotesText(existing);
    } catch {
      // ignore
    }
  }, [ownerId]);

  const handleSaveNotes = (val: string) => {
    setSavedNotesText(val);
    try {
      window.localStorage.setItem(`xpedition_notes_${ownerId}`, val);
    } catch {
      // ignore
    }
  };

  // Global Ctrl+K search shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setShowNotifications(false);
        setShowAccountMenu(false);
        setActiveToolModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Real searchable catalog (canonical concepts + subjects)
  const searchResults = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return [];
    const concepts = listCanonicalConcepts()
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          c.id.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: c.subject,
        route: `/class?concept=${encodeURIComponent(c.id)}`,
      }));

    const matchingSubjects = subjects
      .filter((s) => s.label.toLowerCase().includes(q) || s.fullLabel.toLowerCase().includes(q))
      .slice(0, 3)
      .map((s) => ({
        id: `sub_${s.id}`,
        title: s.fullLabel,
        subtitle: 'Subject Pathway',
        route: s.route,
      }));

    return [...concepts, ...matchingSubjects].slice(0, 6);
  }, [searchInput, subjects]);

  // Real study flashcards derived from canonical concepts
  const studyFlashcards = useMemo(() => {
    const baseConcepts = listCanonicalConcepts().slice(0, 6);
    return baseConcepts.map((c) => ({
      front: `${c.title} (${c.subject})`,
      back: c.description || `Core concept in ${c.subject}. Open the interactive lesson in Learn / Class or ask XIRA for worked examples.`,
      route: `/class?concept=${encodeURIComponent(c.id)}`,
    }));
  }, []);

  const xpPercent =
    progress.targetXp > 0
      ? Math.min(100, Math.max(4, Math.round((progress.currentXp / progress.targetXp) * 100)))
      : 0;

  const quickActions = [
    {
      id: 'continue',
      label: 'Continue Learning',
      icon: Play,
      tint: 'bg-[#E3ECE5] border-[#CBE0D1] hover:bg-[#D7E6DC]',
      iconWrap: 'bg-[#14543D] text-white rounded-full',
      onClick: () => router.push(learningJourney.route),
    },
    {
      id: 'explore',
      label: 'Explore Topics',
      icon: Layers,
      tint: 'bg-white border-[#E6E1D5] hover:bg-[#F5F3EC]',
      iconWrap: 'text-[#14543D]',
      onClick: () => router.push('/learn?tab=explore'),
    },
    {
      id: 'ask-xira',
      label: 'Ask XIRA',
      icon: Sparkles,
      tint: 'bg-[#F2ECFF] border-[#DFD5FA] hover:bg-[#E9E0FC]',
      iconWrap: 'text-violet-600',
      onClick: () => {
        if (window.innerWidth < 1024) {
          router.push('/xira');
        } else {
          xiraInputRef.current?.focus();
        }
      },
    },
    {
      id: 'practice',
      label: 'Practice Questions',
      icon: Target,
      tint: 'bg-white border-[#E6E1D5] hover:bg-[#F5F3EC]',
      iconWrap: 'text-orange-600',
      onClick: () => router.push('/quest'),
    },
    {
      id: 'notes',
      label: 'My Notes',
      icon: NotebookPen,
      tint: 'bg-white border-[#E6E1D5] hover:bg-[#F5F3EC]',
      iconWrap: 'text-teal-700',
      onClick: () => setActiveToolModal('notes'),
    },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: Copy,
      tint: 'bg-white border-[#E6E1D5] hover:bg-[#F5F3EC]',
      iconWrap: 'text-sky-600',
      onClick: () => {
        setFlashcardIndex(0);
        setFlashcardFlipped(false);
        setActiveToolModal('flashcards');
      },
    },
    {
      id: 'quests',
      label: 'Quests',
      icon: Trophy,
      tint: 'bg-white border-[#E6E1D5] hover:bg-[#F5F3EC]',
      iconWrap: 'text-amber-500',
      onClick: () => router.push('/quest'),
    },
    {
      id: 'world',
      label: 'World',
      icon: Gamepad2,
      tint: 'bg-white border-[#E6E1D5] hover:bg-[#F5F3EC]',
      iconWrap: 'text-indigo-600',
      onClick: () => router.push('/world'),
    },
  ];

  return (
    <div className="w-full h-full flex flex-col gap-2 xl:gap-3 min-h-0">
      {/* =====================================================================
          SCENIC WELCOME HERO BANNER (Matches Owner-Approved 3D Reference)
         ===================================================================== */}
      <section className="relative shrink-0 w-full rounded-[20px] overflow-visible bg-[#EFECE3] border border-[#E2DDD0] shadow-[0_6px_24px_rgba(20,52,38,0.06)]">
        {/* Clipped Background Artwork Layer */}
        <div className="absolute inset-0 rounded-[20px] overflow-hidden pointer-events-none select-none">
          <Image
            src="/images/home/hero-academy-panorama.webp"
            alt="XPEDITION Academy mountain landscape"
            fill
            priority
            sizes="(max-width: 768px) 100vw, 85vw"
            className="object-cover object-[center_28%]"
          />
          {/* Clean warm-cream left wash so dark ink welcome typography stays ultra-legible */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#F8F7F2]/92 via-[#F8F7F2]/42 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#F8F7F2]/35 to-transparent" />
        </div>

        {/* Hero Foreground Content */}
        <div className="relative z-10 px-4 sm:px-6 pt-2.5 pb-3 xl:py-4 flex flex-col justify-between min-h-[144px] xl:min-h-[192px]">
          {/* Top Bar: Global Search + Notifications + Authenticated User Avatar */}
          <header className="flex items-center justify-end gap-2 sm:gap-2.5">
            {/* Global Search Pill */}
            <div className="relative w-full max-w-[260px] sm:max-w-[300px]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = searchInput.trim();
                  setSearchFocused(false);
                  router.push(q ? `/learn?tab=explore&q=${encodeURIComponent(q)}` : '/learn?tab=explore');
                }}
              >
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchInput}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search topics, concepts, quests..."
                  aria-label="Search topics, concepts, quests"
                  className="w-full h-9 pl-9 pr-14 rounded-full bg-white/95 border border-[#DDD7C8] text-xs text-[#142033] placeholder:text-slate-500 shadow-sm focus:outline-none focus:border-[#14543D] focus:ring-2 focus:ring-[#14543D]/20"
                />
                <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-[#F2EFE7] border border-[#DDD7C8] text-[10px] font-mono text-slate-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  Ctrl K
                </kbd>
              </form>

              {/* Live Global Search Dropdown */}
              {searchFocused && searchInput.trim().length > 0 && (
                <div className="absolute right-0 left-0 top-11 z-50 bg-white rounded-2xl border border-[#E2DDD0] shadow-xl p-1.5 space-y-0.5">
                  {searchResults.length > 0 ? (
                    searchResults.map((res) => (
                      <button
                        key={res.id}
                        type="button"
                        onMouseDown={() => router.push(res.route)}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#F4F2EA] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#142033] truncate">{res.title}</div>
                          <div className="text-[10.5px] text-slate-500 truncate">{res.subtitle}</div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#14543D] shrink-0" />
                      </button>
                    ))
                  ) : (
                    <button
                      type="button"
                      onMouseDown={() =>
                        router.push(`/learn?tab=explore&q=${encodeURIComponent(searchInput.trim())}`)
                      }
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#F4F2EA] text-xs text-[#14543D] font-medium"
                    >
                      Generate dynamic lesson for &ldquo;{searchInput.trim()}&rdquo; →
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifications((v) => !v);
                  setShowAccountMenu(false);
                }}
                aria-label="Notifications"
                aria-expanded={showNotifications}
                className="relative w-9 h-9 rounded-full bg-white/95 border border-[#DDD7C8] hover:bg-white flex items-center justify-center text-[#142033] shadow-sm transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 top-11 z-50 w-72 bg-white rounded-2xl border border-[#E2DDD0] shadow-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#142033]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      You&apos;re all caught up. Real revision reminders and unlocked badges appear here.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.route}
                          onClick={() => setShowNotifications(false)}
                          className="block p-2 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5]/60 border border-[#EAE5D9] transition-colors"
                        >
                          <div className="text-xs font-semibold text-[#142033]">{n.title}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                            {n.description}
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Authenticated User Avatar + Account Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowAccountMenu((v) => !v);
                  setShowNotifications(false);
                }}
                aria-label="Account menu"
                aria-expanded={showAccountMenu}
                className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-white/95 border border-[#DDD7C8] hover:bg-white shadow-sm transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-[#14543D] text-white flex items-center justify-center font-bold text-xs">
                  {learnerName.charAt(0).toUpperCase()}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 top-11 z-50 w-52 bg-white rounded-2xl border border-[#E2DDD0] shadow-xl p-1.5 space-y-0.5">
                  <div className="px-3 py-2 border-b border-[#EFECE3]">
                    <div className="text-xs font-bold text-[#142033] truncate">{learnerName}</div>
                    <div className="text-[10.5px] text-slate-500">Level {progress.level} · {progress.levelTitle}</div>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#142033] hover:bg-[#F4F2EA]"
                  >
                    <User className="w-3.5 h-3.5 text-[#14543D]" />
                    <span>Profile</span>
                  </Link>
                  <Link
                    href="/passport"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#142033] hover:bg-[#F4F2EA]"
                  >
                    <Award className="w-3.5 h-3.5 text-[#14543D]" />
                    <span>Learning Passport</span>
                  </Link>
                  <Link
                    href="/xira"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#142033] hover:bg-[#F4F2EA]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#14543D]" />
                    <span>XIRA Workspace</span>
                  </Link>
                  <a
                    href="/auth/signout"
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </a>
                </div>
              )}
            </div>
          </header>

          {/* Main Hero Row: Welcome Text + Buddy Mascot + Level/XP Card */}
          <div className="mt-2 sm:mt-1 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            {/* Left Greeting */}
            <div className="max-w-[330px] xl:max-w-[380px]">
              <p className="font-sans text-[15px] xl:text-[18px] font-semibold text-[#142033] leading-tight">
                Welcome back,
              </p>
              <h1 className="font-sans text-[26px] xl:text-[34px] font-extrabold text-[#142033] tracking-tight leading-[1.08] mt-0.5 truncate">
                {learnerName}! <span aria-hidden="true">👋</span>
              </h1>
              <p className="font-sans text-[11.5px] xl:text-[13px] text-[#334155] font-medium mt-1.5 leading-snug">
                Continue your learning expedition and explore new frontiers of knowledge.
              </p>
            </div>

            {/* Center 3D Waving Buddy Mascot */}
            <div className="hidden lg:block relative w-[124px] xl:w-[144px] h-[116px] xl:h-[136px] -mb-4 shrink-0 pointer-events-none select-none">
              <Image
                src="/images/home/hero-buddy-waving.webp"
                alt="Buddy learning companion waving"
                fill
                priority
                sizes="150px"
                className="object-contain object-bottom drop-shadow-[0_8px_14px_rgba(20,32,51,0.18)]"
              />
            </div>

            {/* Right Level & XP Progress Card (100% Real Verified State) */}
            <Link
              href="/passport"
              className="w-full sm:w-[248px] xl:w-[278px] bg-white/95 hover:bg-white backdrop-blur-sm rounded-2xl border border-[#E2DDD0] px-3.5 py-2.5 shadow-[0_6px_18px_rgba(20,32,51,0.08)] transition-all group shrink-0"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-500 p-[2px] shadow-sm shrink-0">
                  <div className="w-full h-full rounded-[10px] bg-[#14543D] flex items-center justify-center">
                    <Shield className="w-5 h-5 text-amber-300 fill-amber-300/30" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-sans text-sm xl:text-[15px] font-extrabold text-[#142033]">
                      Level {progress.level}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#14543D] transition-colors" />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-600 font-medium truncate">{progress.levelTitle}</span>
                    <span className="font-bold text-[#142033] shrink-0">
                      {progress.currentXp.toLocaleString()} / {progress.targetXp.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-2 h-2 w-full rounded-full bg-[#E3ECE5] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#14543D] to-[#237A57] transition-all duration-500"
                  style={{ width: `${xpPercent}%` }}
                />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MAIN TWO-COLUMN WORKSPACE: LEFT DASHBOARD (~62%) + RIGHT XIRA AI (~38%)
         ===================================================================== */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1.58fr)_minmax(390px,1fr)] gap-2.5 xl:gap-3 items-stretch">
        {/* LEFT DASHBOARD COLUMN */}
        <div className="flex flex-col justify-between gap-2 xl:gap-2.5 min-h-0">
          {/* Mobile-only Quick Access Strip for Laboratory, Code Lab & Courses (keeps 5-tab bottom nav uncrowded) */}
          <div className="md:hidden grid grid-cols-3 gap-1.5">
            <Link
              href="/laboratory"
              data-testid="mobile-home-laboratory-link"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-2xl bg-[#E3ECE5] border border-[#CBE0D1] text-[#142033] text-center"
            >
              <FlaskConical className="w-4 h-4 text-[#14543D]" />
              <span className="font-sans text-[10.5px] font-extrabold leading-tight">Laboratory</span>
            </Link>
            <Link
              href="/code-lab"
              data-testid="mobile-home-codelab-link"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-2xl bg-[#E3ECE5] border border-[#CBE0D1] text-[#142033] text-center"
            >
              <Code2 className="w-4 h-4 text-[#14543D]" />
              <span className="font-sans text-[10.5px] font-extrabold leading-tight">Code Lab</span>
            </Link>
            <Link
              href="/courses"
              data-testid="mobile-home-courses-link"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded-2xl bg-[#E3ECE5] border border-[#CBE0D1] text-[#142033] text-center"
            >
              <BookOpen className="w-4 h-4 text-[#14543D]" />
              <span className="font-sans text-[10.5px] font-extrabold leading-tight">Courses</span>
            </Link>
          </div>

          {/* ROW 1: 8 QUICK ACTION TOOLS */}
          <section aria-label="Quick Action Tools" className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 xl:gap-2">
            {quickActions.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={tool.onClick}
                  className={`flex flex-col items-center justify-center gap-1 px-1 py-2 xl:py-2.5 rounded-2xl border shadow-[0_2px_8px_rgba(20,32,51,0.03)] transition-all hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] ${tool.tint}`}
                >
                  <div className={`w-7 h-7 flex items-center justify-center ${tool.iconWrap}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-sans text-[10px] xl:text-[11px] font-semibold text-[#142033] text-center leading-tight line-clamp-2">
                    {tool.label}
                  </span>
                </button>
              );
            })}
          </section>

          {/* ROW 2: MY LEARNING JOURNEY + TODAY'S FOCUS */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 xl:gap-2.5">
            {/* My Learning Journey */}
            <section
              aria-label="My Learning Journey"
              className="sm:col-span-7 bg-white rounded-[18px] border border-[#E5E0D5] p-3 xl:p-3.5 shadow-[0_2px_10px_rgba(20,32,51,0.03)] flex flex-col justify-between"
            >
              <div className="flex items-center gap-2 mb-2.5">
                <BookOpen className="w-4 h-4 text-[#14543D]" />
                <h2 className="font-sans text-[14px] xl:text-[15px] font-bold text-[#142033]">
                  My Learning Journey
                </h2>
              </div>

              {learningJourney.hasActiveJourney ? (
                <div className="flex items-center gap-3">
                  <div className="relative w-[108px] xl:w-[124px] h-[72px] xl:h-[82px] rounded-xl overflow-hidden bg-[#13221C] border border-[#E5E0D5] shrink-0">
                    <Image
                      src={learningJourney.thumbnail}
                      alt={learningJourney.title}
                      fill
                      sizes="130px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#ECE8FB] text-[#4C3EA8] text-[10px] font-bold">
                        {learningJourney.subject}
                      </span>
                      <h3 className="font-sans text-[14px] xl:text-[15px] font-extrabold text-[#142033] truncate mt-0.5">
                        {learningJourney.title}
                      </h3>
                      <p className="font-sans text-[11px] text-slate-500 truncate">
                        {learningJourney.nextConceptLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 rounded-full bg-[#E3ECE5] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#14543D]"
                          style={{ width: `${Math.max(6, learningJourney.progressPercent)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-bold text-[#142033] shrink-0">
                        {learningJourney.progressPercent}%
                      </span>
                      <Link
                        href={learningJourney.route}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-[11.5px] font-semibold transition-colors shrink-0"
                      >
                        <span>Continue</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                /* New-student useful empty state */
                <div className="flex items-center justify-between gap-3 bg-[#FAF8F2] rounded-xl border border-[#EAE5D9] p-3">
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-[10px] font-bold">
                      Ready to Start
                    </span>
                    <h3 className="font-sans text-sm font-bold text-[#142033] mt-1">
                      Choose your first topic
                    </h3>
                    <p className="font-sans text-[11px] text-slate-600 mt-0.5">
                      Explore AI, Physics, Math, Chemistry, or search any concept to begin.
                    </p>
                  </div>
                  <Link
                    href="/learn?tab=explore"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-semibold shrink-0 transition-colors"
                  >
                    <span>Explore Topics</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </section>

            {/* Today's Focus */}
            <section
              aria-label="Today's Focus"
              className="sm:col-span-5 bg-white rounded-[18px] border border-[#E5E0D5] p-3.5 shadow-[0_2px_10px_rgba(20,32,51,0.03)] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#14543D]" />
                  <h2 className="font-sans text-[14px] xl:text-[15px] font-bold text-[#142033]">
                    Today&apos;s Focus
                  </h2>
                </div>
                <Leaf className="w-4 h-4 text-emerald-600/70" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                {todaysFocus.map((task) => (
                  <Link
                    key={task.id}
                    href={task.route}
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#F6F4EC] transition-colors group"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#14543D] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-300 group-hover:text-[#14543D] shrink-0" />
                    )}
                    <span
                      className={`font-sans text-xs truncate ${
                        task.completed ? 'font-semibold text-[#142033]' : 'text-slate-700'
                      }`}
                    >
                      {task.label}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          </div>

          {/* ROW 3: YOUR SUBJECTS (8 Canonical Subjects + View All) */}
          <section
            aria-label="Your Subjects"
            className="bg-white rounded-[18px] border border-[#E5E0D5] p-3.5 shadow-[0_2px_10px_rgba(20,32,51,0.03)]"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-[#14543D]" />
                <h2 className="font-sans text-[14px] xl:text-[15px] font-bold text-[#142033]">
                  Your Subjects
                </h2>
              </div>
              <Link
                href="/learn?tab=explore"
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#14543D] hover:underline"
              >
                <span>View All</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {subjects.map((sub) => {
                const style = SUBJECT_ICON_MAP[sub.id] || {
                  icon: BookOpen,
                  color: 'text-[#14543D]',
                  bg: 'bg-[#E3ECE5]',
                };
                const Icon = style.icon;
                return (
                  <Link
                    key={sub.id}
                    href={sub.route}
                    title={sub.fullLabel}
                    className="flex flex-col items-center justify-center gap-1.5 py-2 px-1 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5]/55 border border-[#ECE8DD] hover:border-[#14543D]/30 transition-all"
                  >
                    <div className={`w-7 h-7 rounded-lg ${style.bg} flex items-center justify-center`}>
                      <Icon className={`w-4 h-4 ${style.color}`} />
                    </div>
                    <span className="font-sans text-[10.5px] font-semibold text-[#142033] text-center truncate w-full px-0.5">
                      {sub.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* ROW 4: RECENT ACTIVITY + ACHIEVEMENTS */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            {/* Recent Activity */}
            <section
              aria-label="Recent Activity"
              className="sm:col-span-6 bg-white rounded-[18px] border border-[#E5E0D5] p-3.5 shadow-[0_2px_10px_rgba(20,32,51,0.03)] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#14543D]" />
                  <h2 className="font-sans text-[14px] xl:text-[15px] font-bold text-[#142033]">
                    Recent Activity
                  </h2>
                </div>
                <Leaf className="w-4 h-4 text-emerald-600/70" aria-hidden="true" />
              </div>

              {recentActivity.length === 0 ? (
                <div className="py-2.5 px-3 rounded-xl bg-[#FAF8F2] border border-[#EAE5D9] text-xs text-slate-600">
                  No recent lessons yet. Open any topic in{' '}
                  <Link href="/learn?tab=explore" className="font-semibold text-[#14543D] underline">
                    Explore Topics
                  </Link>{' '}
                  to record your first activity.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {recentActivity.slice(0, 2).map((act) => (
                    <Link
                      key={act.id}
                      href={act.route}
                      className="flex items-center justify-between gap-2.5 p-1.5 rounded-xl hover:bg-[#FAF8F2] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            act.completed
                              ? 'bg-[#E3ECE5] text-[#14543D]'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {act.completed ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <BookOpen className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-sans text-xs font-bold text-[#142033] truncate">
                            {act.title}
                          </div>
                          <div className="font-sans text-[10.5px] text-slate-500 truncate">
                            {act.subject} · {act.statusText}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10.5px] text-slate-400">{act.relativeTime}</span>
                        <span className="w-6 h-6 rounded-full border border-[#14543D]/30 text-[#14543D] flex items-center justify-center">
                          {act.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Achievements */}
            <section
              aria-label="Achievements"
              className="sm:col-span-6 bg-white rounded-[18px] border border-[#E5E0D5] p-3.5 shadow-[0_2px_10px_rgba(20,32,51,0.03)] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#14543D]" />
                  <h2 className="font-sans text-[14px] xl:text-[15px] font-bold text-[#142033]">
                    Achievements
                  </h2>
                </div>
                <Link
                  href="/passport"
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#14543D] hover:underline"
                >
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {achievements.map((ach) => (
                  <AchievementShieldBadge key={ach.id} item={ach} />
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* RIGHT COLUMN: INTEGRATED XIRA WORKSPACE */}
        <div className="min-h-0 flex flex-col">
          <XiraUnifiedWorkspace
            variant="embedded"
            ownerId={ownerId}
            currentTopic={learningJourney.title}
            composerInputRef={xiraInputRef}
          />
        </div>
      </div>

      {/* =====================================================================
          FUNCTIONAL QUICK-TOOL MODALS: MY NOTES & FLASHCARDS
         ===================================================================== */}
      {activeToolModal === 'notes' && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="My Study Notes"
        >
          <div className="bg-[#FDFCF8] rounded-2xl border border-[#E2DDD0] shadow-2xl max-w-lg w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-[#14543D]" />
                <h3 className="font-bold text-base text-[#142033]">My Study Notes</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveToolModal(null)}
                className="p-1 rounded-lg hover:bg-[#EFECE3]"
                aria-label="Close notes"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Saved locally to your account session. Need structured notes from a PDF or DOCX? Open XIRA to upload and generate notes automatically.
            </p>
            <textarea
              value={savedNotesText}
              onChange={(e) => handleSaveNotes(e.target.value)}
              rows={8}
              placeholder="Write your revision notes, formulas, or key takeaways here..."
              className="w-full rounded-xl border border-[#DDD7C8] bg-white p-3 text-xs text-[#142033] leading-relaxed focus:outline-none focus:border-[#14543D]"
            />
            <div className="flex items-center justify-between">
              <Link
                href="/xira"
                className="text-xs font-semibold text-[#14543D] hover:underline"
              >
                Generate notes from documents in XIRA →
              </Link>
              <button
                type="button"
                onClick={() => setActiveToolModal(null)}
                className="px-4 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-semibold hover:bg-[#104431]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {activeToolModal === 'flashcards' && studyFlashcards.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Flashcards"
        >
          <div className="bg-[#FDFCF8] rounded-2xl border border-[#E2DDD0] shadow-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Copy className="w-4 h-4 text-[#14543D]" />
                <h3 className="font-bold text-base text-[#142033]">
                  Quick Study Flashcards ({flashcardIndex + 1}/{studyFlashcards.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveToolModal(null)}
                className="p-1 rounded-lg hover:bg-[#EFECE3]"
                aria-label="Close flashcards"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFlashcardFlipped((f) => !f)}
              className="w-full min-h-[150px] rounded-2xl border-2 border-[#E3ECE5] bg-white hover:border-[#14543D]/40 p-5 flex flex-col items-center justify-center text-center transition-all cursor-pointer shadow-sm"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#14543D] mb-2">
                {flashcardFlipped ? 'Concept Summary (Click to Flip)' : 'Concept Prompt (Click to Reveal)'}
              </span>
              <p className="text-sm font-semibold text-[#142033] leading-relaxed">
                {flashcardFlipped
                  ? studyFlashcards[flashcardIndex].back
                  : studyFlashcards[flashcardIndex].front}
              </p>
            </button>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setFlashcardFlipped(false);
                  setFlashcardIndex((i) => (i - 1 + studyFlashcards.length) % studyFlashcards.length);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#EFECE3] text-xs font-semibold text-[#142033] hover:bg-[#E4DFD3]"
              >
                Previous
              </button>
              <Link
                href={studyFlashcards[flashcardIndex].route}
                className="text-xs font-semibold text-[#14543D] hover:underline"
              >
                Open Lesson →
              </Link>
              <button
                type="button"
                onClick={() => {
                  setFlashcardFlipped(false);
                  setFlashcardIndex((i) => (i + 1) % studyFlashcards.length);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-semibold hover:bg-[#104431]"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

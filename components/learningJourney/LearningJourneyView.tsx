'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { HomeDesktopSidebar, HomeMobileBottomNav } from '@/components/home/HomeNavigation';
import { listCanonicalConcepts } from '@/lib/concepts/conceptRegistry';
import { resolveConceptVisual } from '@/lib/home/homeDashboardModel';
import { getStoreData, UserStoreData } from '@/lib/store';
import type { LearningJourneyData } from '@/lib/learningJourney/learningJourneyModel';
import {
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Layers,
  Play,
  ArrowRight,
  Cpu,
  Pi,
  Atom,
  FlaskConical,
  Leaf,
  Code2,
  BookMarked,
  Landmark,
  Calendar,
  Plus,
  NotebookPen,
  Upload,
  ScanLine,
  Sparkles,
  BarChart3,
  X,
  Trash2,
  GitBranch,
  GraduationCap,
  CheckCircle2,
  AlertCircle,
  LogOut,
  User,
  Award,
} from 'lucide-react';

interface ScheduledSession {
  id: string;
  title: string;
  subject: string;
  when: string;
  conceptId?: string;
}

interface LearningJourneyViewProps {
  data: LearningJourneyData;
  storeData?: UserStoreData | null;
  ownerId?: string;
}

const CANONICAL_SUBJECTS = [
  { id: 'ai-ds', label: 'AI & DS', fullLabel: 'Artificial Intelligence & Data Science', matchers: ['artificial intelligence', 'data science', 'machine learning', 'ai'], icon: Cpu, color: 'text-sky-600', bg: 'bg-sky-50' },
  { id: 'mathematics', label: 'Mathematics', fullLabel: 'Mathematics', matchers: ['math', 'calculus', 'algebra', 'statistics'], icon: Pi, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  { id: 'physics', label: 'Physics', fullLabel: 'Physics', matchers: ['physics', 'mechanics', 'electromagnetism'], icon: Atom, color: 'text-amber-600', bg: 'bg-amber-50' },
  { id: 'chemistry', label: 'Chemistry', fullLabel: 'Chemistry', matchers: ['chemistry', 'molecular', 'periodic'], icon: FlaskConical, color: 'text-rose-600', bg: 'bg-rose-50' },
  { id: 'biology', label: 'Biology', fullLabel: 'Biology', matchers: ['biology', 'anatomy', 'life'], icon: Leaf, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { id: 'programming', label: 'Programming', fullLabel: 'Programming', matchers: ['programming', 'computer science', 'python', 'algorithm', 'software'], icon: Code2, color: 'text-blue-600', bg: 'bg-blue-50' },
  { id: 'english', label: 'English', fullLabel: 'English', matchers: ['english', 'language', 'literature', 'writing'], icon: BookMarked, color: 'text-orange-600', bg: 'bg-orange-50' },
  { id: 'history-gk', label: 'History & GK', fullLabel: 'History & General Knowledge', matchers: ['history', 'geography', 'general knowledge', 'social'], icon: Landmark, color: 'text-amber-700', bg: 'bg-amber-50' },
];

const LEARNING_PATHS = [
  {
    id: 'ai-ml',
    category: 'AI & Data',
    title: 'AI & Machine Learning',
    description: 'Master artificial neurons, activation functions, backpropagation, and transformers step by step.',
    prerequisites: ['Basic Algebra', 'Functions & Graphs'],
    subjectMatchers: ['artificial intelligence', 'data science'],
    image: '/images/learn/path-ai-ml.webp',
    accent: 'from-[#14543D]/10 to-transparent',
  },
  {
    id: 'data-science',
    category: 'AI & Data',
    title: 'Data Science',
    description: 'Build strong foundations in linear regression, statistical modeling, and data visualization.',
    prerequisites: ['Basic Algebra', 'Descriptive Statistics'],
    subjectMatchers: ['data science', 'mathematics'],
    image: '/images/learn/path-data-science.webp',
    accent: 'from-[#14543D]/10 to-transparent',
  },
  {
    id: 'full-stack',
    category: 'Engineering',
    title: 'Full Stack Development',
    description: 'Learn algorithms, object-oriented programming, frontend architecture, and backend data systems.',
    prerequisites: ['Basic Programming Logic'],
    subjectMatchers: ['computer science', 'programming'],
    image: '/images/learn/path-full-stack.webp',
    accent: 'from-[#14543D]/10 to-transparent',
  },
  {
    id: 'stem-explorer',
    category: 'Science',
    title: 'STEM Explorer',
    description: 'Explore cross-disciplinary physics, molecular chemistry, biology, and applied engineering.',
    prerequisites: ['Middle-School Science Foundations'],
    subjectMatchers: ['physics', 'chemistry', 'biology'],
    image: '/images/learn/path-stem-explorer.webp',
    accent: 'from-[#14543D]/10 to-transparent',
  },
];

export const LearningJourneyView: React.FC<LearningJourneyViewProps> = ({
  data,
  storeData: propStore,
  ownerId = 'local-session',
}) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialSubject = searchParams.get('subject') || '';

  const [store, setStore] = useState<UserStoreData | null>(propStore || null);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(initialSubject || null);
  const [pathsOverlayMode, setPathsOverlayMode] = useState<'all' | string | null>(null);
  const [pathsSearch, setPathsSearch] = useState('');
  const [pathsCategory, setPathsCategory] = useState<string>('All');
  const [showAllContinue, setShowAllContinue] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [weekFilter, setWeekFilter] = useState<'this_week' | 'next_week'>('this_week');
  const [scheduledSessions, setScheduledSessions] = useState<ScheduledSession[]>([]);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionSubject, setNewSessionSubject] = useState('AI & DS');
  const [newSessionWhen, setNewSessionWhen] = useState('Tomorrow, 5:00 PM');

  // Shared Quick Tool modals
  const [showNotesModal, setShowNotesModal] = useState(false);
  const [notesText, setNotesText] = useState('');
  const [uploadNotice, setUploadNotice] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const docUploadRef = useRef<HTMLInputElement | null>(null);
  const scanUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!propStore) setStore(getStoreData());
  }, [propStore]);

  // Load owner-scoped notes, recent searches, and personal study schedule
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setNotesText(window.localStorage.getItem(`xpedition_notes_${ownerId}`) || '');
      const rawSearches = window.localStorage.getItem(`xpedition_recent_searches_${ownerId}`);
      if (rawSearches) setRecentSearches(JSON.parse(rawSearches));
      const rawSchedule = window.localStorage.getItem(`xpedition_schedule_${ownerId}`);
      if (rawSchedule) setScheduledSessions(JSON.parse(rawSchedule));
    } catch {
      // ignore
    }
  }, [ownerId]);

  // Ctrl+K shortcut to focus integrated Learn / Class search bar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setShowNotesModal(false);
        setShowScheduleModal(false);
        setShowAccountMenu(false);
        setPathsOverlayMode(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const allConcepts = useMemo(() => listCanonicalConcepts(), []);
  const learnerName = data?.learnerName || store?.learnerProfile?.name || store?.handle || 'Learner';

  // Direct classroom entry — ZERO mandatory learning-goal questionnaire
  const openConceptDirect = (conceptIdOrQuery: string, saveAsSearch?: string) => {
    if (saveAsSearch && saveAsSearch.trim()) {
      const next = [saveAsSearch.trim(), ...recentSearches.filter((s) => s !== saveAsSearch.trim())].slice(0, 5);
      setRecentSearches(next);
      try {
        window.localStorage.setItem(`xpedition_recent_searches_${ownerId}`, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
    router.push(`/class?concept=${encodeURIComponent(conceptIdOrQuery.trim())}`);
  };

  // Inline Search Matches (Case-insensitive + token/typo-tolerant)
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
    return allConcepts
      .map((c) => {
        const hay = `${c.title} ${c.subject} ${c.description} ${c.id}`.toLowerCase();
        let score = 0;
        if (c.title.toLowerCase() === q) score += 100;
        else if (c.title.toLowerCase().includes(q)) score += 60;
        else if (hay.includes(q)) score += 35;
        for (const t of tokens) {
          if (hay.includes(t)) score += 15;
          // Simple 1-char prefix typo tolerance for >=4 char tokens
          else if (t.length >= 4 && hay.includes(t.slice(0, -1))) score += 6;
        }
        return { concept: c, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((x) => x.concept);
  }, [allConcepts, searchQuery]);

  // Selected subject concepts (inline explorer)
  const selectedSubjectObj = useMemo(
    () => CANONICAL_SUBJECTS.find((s) => s.id === selectedSubjectId) || null,
    [selectedSubjectId]
  );

  const selectedSubjectConcepts = useMemo(() => {
    if (!selectedSubjectObj) return [];
    return allConcepts.filter((c) => {
      const sub = c.subject.toLowerCase();
      return selectedSubjectObj.matchers.some((m) => sub.includes(m));
    });
  }, [allConcepts, selectedSubjectObj]);

  // Real Continue Learning cards (up to 3 unfinished lessons from verified store)
  const continueItems = useMemo(() => {
    const concepts = store?.concepts || [];
    const active = store?.activeSession;
    const list: Array<{
      id: string;
      title: string;
      subject: string;
      nextLabel: string;
      progress: number;
      thumbnail: string;
      route: string;
    }> = [];

    if (active?.conceptId && active.conceptName) {
      const pct =
        active.totalLength > 0
          ? Math.min(99, Math.round((active.currentIndex / active.totalLength) * 100))
          : 20;
      const meta = allConcepts.find((c) => c.id === active.conceptId);
      const sub = meta?.subject || 'Artificial Intelligence';
      list.push({
        id: active.conceptId,
        title: active.conceptName,
        subject: sub,
        nextLabel: `Step ${Math.min(active.currentIndex + 1, Math.max(1, active.totalLength))} of ${Math.max(1, active.totalLength)}`,
        progress: pct,
        thumbnail: resolveConceptVisual(active.conceptId, sub, false),
        route: `/class?concept=${encodeURIComponent(active.conceptId)}&step=${Math.max(1, active.currentIndex + 1)}`,
      });
    }

    for (const c of concepts) {
      if (list.some((x) => x.id === c.id)) continue;
      const pct = Math.round(c.masteryPercentage || 0);
      if (pct >= 100) continue;
      const meta = allConcepts.find((x) => x.id === c.id);
      const sub = meta?.subject || 'Core Concept';
      list.push({
        id: c.id,
        title: c.name || meta?.title || c.id,
        subject: sub,
        nextLabel: meta?.learningObjective ? meta.learningObjective.slice(0, 38) : 'Continue concept',
        progress: pct,
        thumbnail: resolveConceptVisual(c.id, sub, false),
        route: `/class?concept=${encodeURIComponent(c.id)}`,
      });
    }

    return showAllContinue ? list : list.slice(0, 3);
  }, [store, allConcepts, showAllContinue]);

  // Real Your Progress metrics (zero fabricated numbers!)
  const progressStats = useMemo(() => {
    const concepts = store?.concepts || [];
    const mastered = concepts.filter((c) => (c.masteryPercentage || 0) >= 80).length;
    const inProgress = concepts.filter((c) => (c.masteryPercentage || 0) > 0 && (c.masteryPercentage || 0) < 80).length;
    const totalCatalog = Math.max(allConcepts.length, mastered + inProgress);
    const notStarted = Math.max(0, totalCatalog - mastered - inProgress);
    const overallPercent = totalCatalog > 0 ? Math.round((mastered / totalCatalog) * 100) : 0;
    return { mastered, inProgress, notStarted, overallPercent };
  }, [store, allConcepts]);

  // Real revision reminders merged into My Class if concepts are fading
  const revisionReminders = useMemo<ScheduledSession[]>(() => {
    const fading = (store?.concepts || []).filter((c) => (c.retentionRisk || 0) > 0.35);
    return fading.slice(0, 2).map((c) => ({
      id: `rev_${c.id}`,
      title: `${c.name} — Revision`,
      subject: allConcepts.find((x) => x.id === c.id)?.subject || 'Revision',
      when: 'Recommended Today',
      conceptId: c.id,
    }));
  }, [store, allConcepts]);

  const combinedSchedule = [...revisionReminders, ...scheduledSessions];

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSessionTitle.trim()) return;
    const next: ScheduledSession[] = [
      {
        id: `sched_${Date.now().toString(36)}`,
        title: newSessionTitle.trim(),
        subject: newSessionSubject,
        when: newSessionWhen.trim() || 'This Week',
      },
      ...scheduledSessions,
    ];
    setScheduledSessions(next);
    try {
      window.localStorage.setItem(`xpedition_schedule_${ownerId}`, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNewSessionTitle('');
    setShowScheduleModal(false);
  };

  const handleRemoveSession = (id: string) => {
    const next = scheduledSessions.filter((s) => s.id !== id);
    setScheduledSessions(next);
    try {
      window.localStorage.setItem(`xpedition_schedule_${ownerId}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleMaterialUpload = async (e: React.ChangeEvent<HTMLInputElement>, isScan = false) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploading(true);
    setUploadNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('externalAiConsent', 'true');
      const res = await fetch('/api/xira/workspace/documents', {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.document) {
        setUploadNotice({
          kind: 'error',
          text: payload?.error || (isScan ? 'Could not read the scanned image.' : 'Document upload failed.'),
        });
        return;
      }
      setUploadNotice({
        kind: 'info',
        text: payload.document.warning
          ? `${file.name}: ${payload.document.warning}`
          : `${file.name} extracted (${payload.document.pageCount} page(s)). Open XIRA to summarize, generate notes, or ask questions.`,
      });
    } catch {
      setUploadNotice({ kind: 'error', text: 'Network error while uploading material.' });
    } finally {
      setIsUploading(false);
    }
  };

  const donutRadius = 34;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset = donutCircumference - (progressStats.overallPercent / 100) * donutCircumference;

  return (
    <div className="min-h-[100dvh] w-full bg-[#F8F7F2] text-[#142033] flex flex-col md:flex-row overflow-x-hidden selection:bg-[#14543D] selection:text-white">
      {/* Shared Left Navigation Sidebar */}
      <HomeDesktopSidebar />

      {/* Hidden inputs for Upload Material & Scan & Learn */}
      <input
        ref={docUploadRef}
        type="file"
        accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
        onChange={(e) => handleMaterialUpload(e, false)}
        className="hidden"
      />
      <input
        ref={scanUploadRef}
        type="file"
        accept="image/png,image/jpeg"
        capture="environment"
        onChange={(e) => handleMaterialUpload(e, true)}
        className="hidden"
      />

      {/* Main Learn / Class Canvas */}
      <main className="flex-1 min-w-0 px-3 sm:px-5 lg:px-6 py-3 pb-[calc(5.2rem+env(safe-area-inset-bottom,0px))] md:pb-6">
        <div className="w-full max-w-[1520px] mx-auto space-y-3.5">
          {/* =================================================================
              SCENIC HERO + INTEGRATED TOPIC SEARCH (Matches Reference 1)
             ================================================================= */}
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
              <div className="absolute inset-0 bg-gradient-to-r from-[#F8F7F2]/94 via-[#F8F7F2]/55 to-transparent" />
            </div>

            <div className="relative z-10 px-4 sm:px-6 py-4 flex flex-col justify-between min-h-[168px] lg:min-h-[186px]">
              {/* Top Row: Breadcrumb + Notification & Account Controls */}
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543D]">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>&gt; Learn / Class</span>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href="/home"
                    aria-label="Notifications on Home"
                    className="w-9 h-9 rounded-full bg-white/95 border border-[#DDD7C8] hover:bg-white flex items-center justify-center text-[#142033] shadow-sm"
                  >
                    <Bell className="w-4 h-4" />
                  </Link>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowAccountMenu((v) => !v)}
                      aria-label="Account menu"
                      className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full bg-white/95 border border-[#DDD7C8] hover:bg-white shadow-sm cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-full bg-[#14543D] text-white flex items-center justify-center font-bold text-xs">
                        {learnerName.charAt(0).toUpperCase()}
                      </div>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-600" />
                    </button>
                    {showAccountMenu && (
                      <div className="absolute right-0 top-11 z-50 w-48 bg-white rounded-2xl border border-[#E2DDD0] shadow-xl p-1.5 space-y-0.5">
                        <Link href="/profile" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium hover:bg-[#F4F2EA]">
                          <User className="w-3.5 h-3.5 text-[#14543D]" /> Profile
                        </Link>
                        <Link href="/passport" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium hover:bg-[#F4F2EA]">
                          <Award className="w-3.5 h-3.5 text-[#14543D]" /> Passport
                        </Link>
                        <a href="/auth/signout" className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50">
                          <LogOut className="w-3.5 h-3.5" /> Sign Out
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Hero Title + Buddy Mascot + Prominent Integrated Search Bar */}
              <div className="mt-1 flex items-end justify-between gap-4">
                <div className="flex-1 max-w-[600px]">
                  <h1 className="font-sans text-[24px] sm:text-[30px] lg:text-[34px] font-extrabold text-[#142033] tracking-tight leading-tight">
                    Learn, Practice &amp; Master
                  </h1>
                  <p className="font-sans text-xs sm:text-[13.5px] text-[#334155] font-medium mt-1">
                    Explore subjects, learn concepts, practice questions and build real skills.
                  </p>

                  {/* Integrated Topic Search Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const q = searchQuery.trim();
                      if (!q) return;
                      if (searchMatches.length > 0 && searchMatches[0].title.toLowerCase() === q.toLowerCase()) {
                        openConceptDirect(searchMatches[0].id, q);
                      } else {
                        openConceptDirect(q, q);
                      }
                    }}
                    className="relative mt-3 max-w-[540px]"
                  >
                    <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search for topics, concepts, or lessons..."
                      aria-label="Search for topics, concepts, or lessons"
                      className="w-full h-11 pl-10 pr-20 rounded-full bg-white/98 border-2 border-[#D6D0C0] focus:border-[#14543D] text-sm text-[#142033] placeholder:text-slate-500 shadow-[0_4px_14px_rgba(20,32,51,0.08)] focus:outline-none"
                    />
                    {searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-slate-100 text-slate-500"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    ) : (
                      <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-[#F2EFE7] border border-[#DDD7C8] text-[11px] font-mono text-slate-600 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                        Ctrl K
                      </kbd>
                    )}
                  </form>
                </div>

                {/* Buddy Mascot */}
                <div className="hidden md:block relative w-[132px] lg:w-[152px] h-[118px] lg:h-[136px] -mb-4 mr-6 shrink-0 pointer-events-none select-none">
                  <Image
                    src="/images/home/hero-buddy-waving.webp"
                    alt="Buddy learning companion"
                    fill
                    sizes="160px"
                    className="object-contain object-bottom drop-shadow-[0_8px_14px_rgba(20,32,51,0.18)]"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Upload / Scan status notice */}
          {uploadNotice && (
            <div
              className={`rounded-2xl px-4 py-2.5 border flex items-center justify-between gap-3 text-xs ${
                uploadNotice.kind === 'error'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-[#E3ECE5] border-[#C5DBC9] text-[#14543D]'
              }`}
            >
              <div className="flex items-center gap-2">
                {uploadNotice.kind === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                )}
                <span>{uploadNotice.text}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {uploadNotice.kind === 'info' && (
                  <Link href="/xira" className="font-bold underline">
                    Open in XIRA →
                  </Link>
                )}
                <button type="button" onClick={() => setUploadNotice(null)} aria-label="Dismiss">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* =================================================================
              INLINE SEARCH RESULTS PANEL (Appears inside Learn / Class)
             ================================================================= */}
          {searchQuery.trim().length > 0 && (
            <section
              aria-label="Inline Topic Search Results"
              className="bg-white rounded-[20px] border-2 border-[#14543D]/25 p-4 shadow-md space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#142033]">
                    Search Results for &ldquo;{searchQuery.trim()}&rdquo;
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any existing lesson to enter the classroom directly, or generate a universal interactive lesson on any topic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="px-2.5 py-1 rounded-lg bg-[#F4F2EA] text-xs font-semibold text-slate-700 hover:bg-[#EAE5D9]"
                >
                  Clear Search
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {searchMatches.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => openConceptDirect(c.id, searchQuery)}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5]/60 border border-[#E5E0D5] text-left transition-all cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-[10px] font-bold">
                        {c.subject}
                      </span>
                      <div className="text-sm font-bold text-[#142033] truncate mt-1">{c.title}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">{c.description}</div>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-[#14543D] text-white flex items-center justify-center shrink-0">
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </span>
                  </button>
                ))}

                {/* Universal Dynamic Lesson Engine card (never limits learning to fixed list!) */}
                <button
                  type="button"
                  onClick={() => openConceptDirect(searchQuery.trim(), searchQuery)}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-gradient-to-r from-[#14543D] to-[#1D6B4E] text-white text-left shadow-sm hover:opacity-95 transition-all cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-100">
                      <Sparkles className="w-3 h-3" /> Universal Lesson Engine
                    </span>
                    <div className="text-sm font-bold truncate mt-0.5">
                      Learn &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                    <div className="text-[11px] text-emerald-100/90">
                      Generate interactive 6-stage classroom directly
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </section>
          )}

          {/* =================================================================
              MAIN TWO-COLUMN WORKSPACE (~70% Left + ~30% Right)
             ================================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
            {/* LEFT COLUMN (8 of 12 cols) */}
            <div className="lg:col-span-8 space-y-3.5">
              {/* 1. SUBJECTS */}
              <section
                aria-label="Subjects"
                className="bg-white rounded-[20px] border border-[#E5E0D5] p-4 shadow-[0_2px_10px_rgba(20,32,51,0.03)]"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#14543D]" />
                    <h2 className="font-sans text-[15px] font-bold text-[#142033]">Subjects</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjectId((prev) => (prev ? null : 'ai-ds'))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#14543D] hover:underline cursor-pointer"
                  >
                    <span>{selectedSubjectId ? 'Close Subject View' : 'View All'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {CANONICAL_SUBJECTS.map((sub) => {
                    const Icon = sub.icon;
                    const active = selectedSubjectId === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setSelectedSubjectId((prev) => (prev === sub.id ? null : sub.id))}
                        title={sub.fullLabel}
                        className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#E3ECE5] border-[#14543D] shadow-sm'
                            : 'bg-[#FAF8F2] hover:bg-[#E3ECE5]/55 border-[#ECE8DD]'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg ${sub.bg} flex items-center justify-center`}>
                          <Icon className={`w-4 h-4 ${sub.color}`} />
                        </div>
                        <span className="font-sans text-[11px] font-semibold text-[#142033] text-center truncate w-full px-0.5">
                          {sub.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Inline Subject Topic Explorer */}
                {selectedSubjectObj && (
                  <div className="mt-3 pt-3 border-t border-[#EFECE3] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#14543D]">
                        {selectedSubjectObj.fullLabel} — Available Topics ({selectedSubjectConcepts.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => openConceptDirect(selectedSubjectObj.fullLabel)}
                        className="text-xs font-semibold text-[#14543D] hover:underline"
                      >
                        Generate new {selectedSubjectObj.label} lesson →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {selectedSubjectConcepts.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => openConceptDirect(c.id)}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5]/60 border border-[#EAE5D9] text-left cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#142033] truncate">{c.title}</div>
                            <div className="text-[10.5px] text-slate-500 truncate">
                              {c.metadata?.estimatedMinutes || 8} min · {c.metadata?.level || 'Interactive'}
                            </div>
                          </div>
                          <Play className="w-3.5 h-3.5 text-[#14543D] shrink-0 fill-current" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* 2. CONTINUE LEARNING (Up to 3 Real Unfinished Lessons) */}
              <section
                aria-label="Continue Learning"
                className="bg-white rounded-[20px] border border-[#E5E0D5] p-4 shadow-[0_2px_10px_rgba(20,32,51,0.03)]"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Play className="w-4 h-4 text-[#14543D]" />
                    <h2 className="font-sans text-[15px] font-bold text-[#142033]">Continue Learning</h2>
                  </div>
                  {continueItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllContinue((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#14543D] hover:underline cursor-pointer"
                    >
                      <span>{showAllContinue ? 'Show Less' : 'View All'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {continueItems.length === 0 ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-[#FAF8F2] border border-[#EAE5D9]">
                    <div>
                      <div className="text-sm font-bold text-[#142033]">No unfinished lessons yet</div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Search any topic above or pick a subject to launch your first interactive classroom.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openConceptDirect('neural_network_basics')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      <span>Start First Lesson</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {continueItems.map((item) => (
                      <Link
                        key={item.id}
                        href={item.route}
                        className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#FAF8F2] hover:bg-[#E3ECE5]/45 border border-[#EAE5D9] transition-all group"
                      >
                        <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[#13221C] shrink-0">
                          <Image src={item.thumbnail} alt={item.title} fill sizes="70px" className="object-cover" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-[#E3ECE5] text-[#14543D] text-[9.5px] font-bold truncate max-w-full">
                            {item.subject}
                          </span>
                          <div className="text-xs font-extrabold text-[#142033] truncate mt-0.5">
                            {item.title}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate">{item.nextLabel}</div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <div className="flex-1 h-1.5 rounded-full bg-[#E3ECE5] overflow-hidden">
                              <div className="h-full rounded-full bg-[#14543D]" style={{ width: `${Math.max(5, item.progress)}%` }} />
                            </div>
                            <span className="text-[10px] font-bold text-[#142033]">{item.progress}%</span>
                            <span className="w-5 h-5 rounded-full bg-[#14543D] text-white flex items-center justify-center shrink-0">
                              <Play className="w-2.5 h-2.5 fill-current" />
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              {/* 3. LEARNING PATHS (Real Curriculum Counts — Zero Fabricated Numbers) */}
              <section
                aria-label="Learning Paths"
                className="bg-white rounded-[20px] border border-[#E5E0D5] p-4 shadow-[0_2px_10px_rgba(20,32,51,0.03)]"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-[#14543D]" />
                      <h2 className="font-sans text-[15px] font-bold text-[#142033]">Learning Paths</h2>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Structured learning journeys to master a skill step by step.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPathsOverlayMode('all')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#14543D] hover:underline cursor-pointer"
                  >
                    <span>View Paths</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {LEARNING_PATHS.map((lp) => {
                    const matched = allConcepts.filter((c) =>
                      lp.subjectMatchers.some((m) => c.subject.toLowerCase().includes(m))
                    );
                    return (
                      <button
                        key={lp.id}
                        type="button"
                        onClick={() => setPathsOverlayMode(lp.id)}
                        className="rounded-2xl overflow-hidden border border-[#E5E0D5] hover:border-[#14543D] text-left transition-all cursor-pointer bg-[#FAF8F2] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D]"
                      >
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#E3ECE5]">
                          <Image src={lp.image} alt={lp.title} fill sizes="240px" className="object-cover" />
                          <div className={`absolute inset-0 bg-gradient-to-t ${lp.accent}`} />
                        </div>
                        <div className="p-2.5">
                          <div className="text-xs font-extrabold text-[#142033] truncate">{lp.title}</div>
                          <div className="mt-1 flex items-center justify-between text-[10.5px] text-slate-600">
                            <span className="inline-flex items-center gap-1">
                              <GraduationCap className="w-3 h-3 text-[#14543D]" />
                              {matched.length} Concept{matched.length === 1 ? '' : 's'}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN (4 of 12 cols) */}
            <div className="lg:col-span-4 space-y-3.5">
              {/* 1. MY CLASS (Real Schedule + Revisions — Zero Fictional Lecture Times) */}
              <section
                aria-label="My Class"
                className="bg-white rounded-[20px] border border-[#E5E0D5] p-4 shadow-[0_2px_10px_rgba(20,32,51,0.03)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#14543D]" />
                    <h2 className="font-sans text-[15px] font-bold text-[#142033]">My Class</h2>
                  </div>
                  <select
                    value={weekFilter}
                    onChange={(e) => setWeekFilter(e.target.value as 'this_week' | 'next_week')}
                    aria-label="Filter schedule week"
                    className="text-xs font-semibold text-[#14543D] bg-[#FAF8F2] border border-[#E5E0D5] rounded-lg px-2 py-1 cursor-pointer"
                  >
                    <option value="this_week">This Week</option>
                    <option value="next_week">Next Week</option>
                  </select>
                </div>

                {combinedSchedule.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#FAF8F2] border border-[#EAE5D9] space-y-2">
                    <p className="text-xs text-slate-600">
                      No study sessions scheduled yet. Plan your next lesson or revision session.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowScheduleModal(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-semibold hover:bg-[#104431] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Plan Session</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {combinedSchedule.slice(0, 4).map((sess) => (
                      <div
                        key={sess.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F2] hover:bg-[#E3ECE5]/50 border border-[#EAE5D9]"
                      >
                        <button
                          type="button"
                          onClick={() => openConceptDirect(sess.conceptId || sess.title)}
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-xl bg-[#E3ECE5] text-[#14543D] flex items-center justify-center shrink-0">
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#142033] truncate">{sess.title}</div>
                            <div className="text-[10.5px] text-slate-500 truncate">
                              {sess.subject} · {sess.when}
                            </div>
                          </div>
                        </button>
                        {!sess.id.startsWith('rev_') && (
                          <button
                            type="button"
                            onClick={() => handleRemoveSession(sess.id)}
                            aria-label={`Remove ${sess.title}`}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowScheduleModal(true)}
                      className="w-full py-1.5 rounded-xl border border-dashed border-[#14543D]/40 text-xs font-semibold text-[#14543D] hover:bg-[#E3ECE5]/40 cursor-pointer"
                    >
                      + Plan Another Session
                    </button>
                  </div>
                )}
              </section>

              {/* 2. QUICK TOOLS (4 Functional Tools Matching Reference 1) */}
              <section
                aria-label="Quick Tools"
                className="bg-white rounded-[20px] border border-[#E5E0D5] p-4 shadow-[0_2px_10px_rgba(20,32,51,0.03)]"
              >
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="w-4 h-4 text-[#14543D]" />
                  <h2 className="font-sans text-[15px] font-bold text-[#142033]">Quick Tools</h2>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    {
                      id: 'note',
                      label: 'Create Note',
                      icon: NotebookPen,
                      color: 'text-[#14543D]',
                      bg: 'bg-[#FAF8F2] hover:bg-[#E3ECE5]/60',
                      onClick: () => setShowNotesModal(true),
                    },
                    {
                      id: 'upload',
                      label: isUploading ? 'Uploading...' : 'Upload Material',
                      icon: Upload,
                      color: 'text-emerald-700',
                      bg: 'bg-[#FAF8F2] hover:bg-[#E3ECE5]/60',
                      onClick: () => docUploadRef.current?.click(),
                    },
                    {
                      id: 'scan',
                      label: 'Scan & Learn',
                      icon: ScanLine,
                      color: 'text-teal-700',
                      bg: 'bg-[#FAF8F2] hover:bg-[#E3ECE5]/60',
                      onClick: () => scanUploadRef.current?.click(),
                    },
                    {
                      id: 'xira',
                      label: 'Ask XIRA',
                      icon: Sparkles,
                      color: 'text-violet-600',
                      bg: 'bg-[#F2ECFF] hover:bg-[#E9E0FC]',
                      onClick: () => router.push('/xira'),
                    },
                  ].map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={tool.onClick}
                        className={`flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-2xl border border-[#EAE5D9] transition-all cursor-pointer ${tool.bg}`}
                      >
                        <Icon className={`w-5 h-5 ${tool.color}`} />
                        <span className="text-[10.5px] font-semibold text-[#142033] text-center leading-tight">
                          {tool.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3. YOUR PROGRESS (Verified Evidence Donut — Zero Fictional Numbers) */}
              <section
                aria-label="Your Progress"
                className="bg-white rounded-[20px] border border-[#E5E0D5] p-4 shadow-[0_2px_10px_rgba(20,32,51,0.03)]"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#14543D]" />
                    <h2 className="font-sans text-[15px] font-bold text-[#142033]">Your Progress</h2>
                  </div>
                  <Link
                    href="/passport"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#14543D] hover:underline"
                  >
                    <span>View Details</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>

                <div className="flex items-center gap-4">
                  <div className="relative w-24 h-24 shrink-0">
                    <svg viewBox="0 0 84 84" className="w-full h-full -rotate-90">
                      <circle cx="42" cy="42" r={donutRadius} fill="none" stroke="#E3ECE5" strokeWidth="9" />
                      <circle
                        cx="42"
                        cy="42"
                        r={donutRadius}
                        fill="none"
                        stroke="#14543D"
                        strokeWidth="9"
                        strokeLinecap="round"
                        strokeDasharray={donutCircumference}
                        strokeDashoffset={donutOffset}
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center font-sans text-lg font-extrabold text-[#142033]">
                      {progressStats.overallPercent}%
                    </div>
                  </div>

                  <div className="flex-1 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#14543D]" /> Mastered
                      </span>
                      <span className="font-bold text-[#142033]">{progressStats.mastered}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> In Progress
                      </span>
                      <span className="font-bold text-[#142033]">{progressStats.inProgress}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Not Started
                      </span>
                      <span className="font-bold text-[#142033]">{progressStats.notStarted}</span>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <HomeMobileBottomNav />

      {/* =====================================================================
          LEARNING PATHS ACCESSIBLE OVERLAY MODAL (Replaces Inline Expansion)
         ===================================================================== */}
      {pathsOverlayMode && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Learning Paths Explorer"
          onClick={() => setPathsOverlayMode(null)}
        >
          <div
            className="bg-[#FDFCF8] rounded-[24px] border border-[#E2DDD0] shadow-2xl w-full max-w-4xl max-h-[86dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {pathsOverlayMode === 'all' ? (
              <>
                <div className="shrink-0 px-5 py-4 border-b border-[#EAE5D9] bg-[#FAF8F2] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#142033]">Learning Paths</h2>
                    <p className="text-xs text-slate-600">
                      Structured, prerequisite-aware journeys built from real XPEDITION concepts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPathsOverlayMode(null)}
                    aria-label="Close Learning Paths overlay"
                    className="w-8 h-8 rounded-full bg-white border border-[#E2DDD0] hover:bg-[#EFECE3] flex items-center justify-center text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Search & Category Filter */}
                <div className="shrink-0 px-5 py-3 border-b border-[#EFECE3] flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={pathsSearch}
                      onChange={(e) => setPathsSearch(e.target.value)}
                      placeholder="Filter learning paths..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl bg-white border border-[#DDD7C8] text-xs text-[#142033]"
                    />
                  </div>
                  {['All', 'AI & Data', 'Engineering', 'Science'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setPathsCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        pathsCategory === cat
                          ? 'bg-[#14543D] text-white'
                          : 'bg-[#F2EFE7] text-slate-700 hover:bg-[#E3ECE5]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Scrollable Paths Grid */}
                <div className="flex-1 min-h-0 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {LEARNING_PATHS.filter((lp) => {
                    const matchCat = pathsCategory === 'All' || lp.category === pathsCategory;
                    const q = pathsSearch.trim().toLowerCase();
                    const matchQ = !q || lp.title.toLowerCase().includes(q) || lp.description.toLowerCase().includes(q);
                    return matchCat && matchQ;
                  }).map((lp) => {
                    const ordered = allConcepts.filter((c) =>
                      lp.subjectMatchers.some((m) => c.subject.toLowerCase().includes(m))
                    );
                    const completedCount = ordered.filter((c) =>
                      (store?.concepts || []).some((sc) => sc.id === c.id && (sc.masteryPercentage || 0) >= 80)
                    ).length;
                    const pct = ordered.length > 0 ? Math.round((completedCount / ordered.length) * 100) : 0;

                    return (
                      <div
                        key={lp.id}
                        className="rounded-2xl bg-white border border-[#E5E0D5] flex flex-col shadow-xs"
                      >
                        <div className="relative h-32 w-full rounded-t-2xl overflow-hidden bg-[#E3ECE5] shrink-0">
                          <Image src={lp.image} alt={lp.title} fill sizes="380px" className="object-cover" />
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-[10.5px] font-bold">
                                {lp.category}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-500">
                                {ordered.length} Concepts
                              </span>
                            </div>
                            <h3 className="text-base font-extrabold text-[#142033] mt-1.5">{lp.title}</h3>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{lp.description}</p>
                            <p className="text-[11px] text-slate-500 mt-1.5">
                              <strong>Prerequisites:</strong> {lp.prerequisites.join(', ')}
                            </p>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-slate-600">
                                {completedCount} of {ordered.length} mastered
                              </span>
                              <span className="font-bold text-[#14543D]">{pct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#E3ECE5] overflow-hidden">
                              <div className="h-full rounded-full bg-[#14543D]" style={{ width: `${pct}%` }} />
                            </div>
                            <button
                              type="button"
                              onClick={() => setPathsOverlayMode(lp.id)}
                              className="w-full py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              {completedCount > 0 ? 'Continue Path →' : 'Explore Path →'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              (() => {
                const lp = LEARNING_PATHS.find((p) => p.id === pathsOverlayMode);
                if (!lp) return null;
                const ordered = allConcepts.filter((c) =>
                  lp.subjectMatchers.some((m) => c.subject.toLowerCase().includes(m))
                );
                const storeConcepts = store?.concepts || [];
                const completedSet = new Set(
                  storeConcepts.filter((sc) => (sc.masteryPercentage || 0) >= 80).map((sc) => sc.id)
                );
                const recommended = ordered.find((c) => !completedSet.has(c.id)) || ordered[0];

                return (
                  <>
                    <div className="shrink-0 px-5 py-4 border-b border-[#EAE5D9] bg-[#FAF8F2] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => setPathsOverlayMode('all')}
                          className="px-2.5 py-1.5 rounded-xl bg-white border border-[#DDD7C8] hover:bg-[#EFECE3] text-xs font-semibold text-[#142033] cursor-pointer shrink-0"
                        >
                          ← All Paths
                        </button>
                        <h2 className="text-lg font-extrabold text-[#142033] truncate">{lp.title}</h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPathsOverlayMode(null)}
                        aria-label="Close overlay"
                        className="w-8 h-8 rounded-full bg-white border border-[#E2DDD0] hover:bg-[#EFECE3] flex items-center justify-center text-slate-700 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-white rounded-2xl border border-[#E5E0D5] p-4">
                        <div className="sm:col-span-4 relative aspect-[16/9] rounded-xl overflow-hidden bg-[#E3ECE5]">
                          <Image src={lp.image} alt={lp.title} fill sizes="280px" className="object-cover" />
                        </div>
                        <div className="sm:col-span-8 space-y-2">
                          <p className="text-sm text-[#142033] leading-relaxed">{lp.description}</p>
                          <p className="text-xs text-slate-600">
                            <strong>Prerequisites:</strong> {lp.prerequisites.join(', ')} ·{' '}
                            <strong>Progress:</strong> {completedSet.size} mastered / {ordered.length} concepts
                          </p>
                          {recommended && (
                            <button
                              type="button"
                              onClick={() => {
                                setPathsOverlayMode(null);
                                openConceptDirect(recommended.id);
                              }}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-bold cursor-pointer"
                            >
                              <span>
                                {completedSet.size > 0 ? `Continue: ${recommended.title}` : `Start Learning: ${recommended.title}`}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#14543D]">
                          Ordered Concepts ({ordered.length})
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {ordered.map((c, idx) => {
                            const done = completedSet.has(c.id);
                            const isRec = recommended?.id === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  setPathsOverlayMode(null);
                                  openConceptDirect(c.id);
                                }}
                                className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                  isRec
                                    ? 'bg-[#E3ECE5]/60 border-[#14543D]'
                                    : 'bg-white hover:bg-[#FAF8F2] border-[#E5E0D5]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                                      done ? 'bg-[#14543D] text-white' : 'bg-[#E3ECE5] text-[#14543D]'
                                    }`}
                                  >
                                    {done ? '✓' : idx + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#142033] truncate">{c.title}</div>
                                    <div className="text-[10.5px] text-slate-500 truncate">
                                      {done ? 'Mastered' : isRec ? 'Recommended Next' : c.subject}
                                    </div>
                                  </div>
                                </div>
                                <Play className="w-3.5 h-3.5 text-[#14543D] shrink-0 fill-current" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* Plan Study Session Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleAddSession} className="bg-[#FDFCF8] rounded-2xl border border-[#E2DDD0] shadow-2xl max-w-md w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#142033]">Plan Study Session</h3>
              <button type="button" onClick={() => setShowScheduleModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <input
              required
              value={newSessionTitle}
              onChange={(e) => setNewSessionTitle(e.target.value)}
              placeholder="Topic or lesson name (e.g. Neural Networks)"
              className="w-full px-3 py-2 rounded-xl border border-[#DDD7C8] bg-white text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newSessionSubject}
                onChange={(e) => setNewSessionSubject(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#DDD7C8] bg-white text-xs"
              >
                {CANONICAL_SUBJECTS.map((s) => (
                  <option key={s.id} value={s.label}>{s.label}</option>
                ))}
              </select>
              <input
                value={newSessionWhen}
                onChange={(e) => setNewSessionWhen(e.target.value)}
                placeholder="When (e.g. Today, 5:00 PM)"
                className="px-3 py-2 rounded-xl border border-[#DDD7C8] bg-white text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setShowScheduleModal(false)} className="px-3 py-1.5 rounded-xl bg-[#EFECE3] text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-semibold">Save Session</button>
            </div>
          </form>
        </div>
      )}

      {/* Shared Create Note Modal */}
      {showNotesModal && (
        <div className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FDFCF8] rounded-2xl border border-[#E2DDD0] shadow-2xl max-w-lg w-full p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#142033]">Personal Study Notes</h3>
              <button type="button" onClick={() => setShowNotesModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <textarea
              rows={8}
              value={notesText}
              onChange={(e) => {
                setNotesText(e.target.value);
                try {
                  window.localStorage.setItem(`xpedition_notes_${ownerId}`, e.target.value);
                } catch {}
              }}
              placeholder="Write your notes, key formulas, or questions..."
              className="w-full rounded-xl border border-[#DDD7C8] bg-white p-3 text-xs text-[#142033]"
            />
            <div className="flex justify-end">
              <button type="button" onClick={() => setShowNotesModal(false)} className="px-4 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-semibold">
                Save &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

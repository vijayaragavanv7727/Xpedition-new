'use client';

/**
 * XPEDITION Phase 7D.6 — Student Course Dashboard (/courses)
 *
 * Marketplace-style educational course hub:
 *  - Featured Courses, Search & Category/Level Filters
 *  - My Courses & Continue Learning (synced from local/cloud lesson progress)
 *  - Earned Certificates shortcut + Campus Ambassador Program banner
 *  - Strict honesty: Free courses, Instructor = "XPEDITION AI Instructor",
 *    no fabricated ratings, student counts, or third-party accreditations.
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  GraduationCap,
  Search,
  Award,
  PlayCircle,
  Clock,
  Layers,
  Users,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Code2,
} from 'lucide-react';
import { XPEDITION_COURSES, getAllCourseLessonsFlat } from '@/lib/courses/courseCatalog';

interface LocalCertSummary {
  certificateId: string;
  courseId: string;
  courseTitle: string;
  scorePct: number;
  issuedAt: string;
  verificationToken: string;
}

export default function CoursesDashboardPage() {
  const coursesPreviewEnabled = process.env.NEXT_PUBLIC_COURSES_PREVIEW_ENABLED === 'true';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [level, setLevel] = useState<string>('All');
  const [activeTab, setActiveTab] = useState<'explore' | 'my_courses' | 'certificates'>('explore');
  const [progressMap, setProgressMap] = useState<Record<string, { completed: number; total: number; lastLessonId?: string }>>({});
  const [certs, setCerts] = useState<LocalCertSummary[]>([]);

  useEffect(() => {
    const map: Record<string, { completed: number; total: number; lastLessonId?: string }> = {};
    for (const course of XPEDITION_COURSES) {
      const flat = getAllCourseLessonsFlat(course);
      let completed = 0;
      let lastLessonId: string | undefined;
      for (const item of flat) {
        try {
          const raw = window.localStorage.getItem(`xp_course_lesson_${course.id}_${item.lesson.id}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.completed) completed += 1;
            if (!lastLessonId || parsed.elapsedSec > 0) {
              lastLessonId = item.lesson.id;
            }
          }
        } catch {
          // ignore storage errors
        }
      }
      map[course.id] = { completed, total: flat.length, lastLessonId };
    }
    setProgressMap(map);

    try {
      const rawCerts = window.localStorage.getItem('xp_issued_certificates_v1');
      if (rawCerts) {
        const parsed = JSON.parse(rawCerts);
        if (Array.isArray(parsed)) setCerts(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const categories = ['All', 'Programming', 'Artificial Intelligence', 'Databases', 'Developer Tools'];
  const levels = ['All', 'Beginner to Advanced', 'Beginner', 'Intermediate'];

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return XPEDITION_COURSES.filter((c) => {
      if (category !== 'All' && c.category !== category) return false;
      if (level !== 'All' && c.level !== level) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.modules.some((m) => m.title.toLowerCase().includes(q))
      );
    });
  }, [query, category, level]);

  const startedCourses = useMemo(
    () =>
      XPEDITION_COURSES.filter((c) => {
        const p = progressMap[c.id];
        return p && (p.completed > 0 || Boolean(p.lastLessonId));
      }),
    [progressMap]
  );

  if (!coursesPreviewEnabled) {
    return (
      <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-10 md:px-8">
        <div className="max-w-3xl mx-auto rounded-3xl border border-emerald-900/15 bg-white p-8 shadow-sm space-y-5 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-emerald-50 text-[#14543d]">
            <GraduationCap className="w-4 h-4" />
            Upcoming · Phase 7D-R Production
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#142033]">
            XPEDITION Flagship Video Courses Are In Production
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
            Our five flagship video courses with the XPEDITION AI Professor studio are currently in production and
            will open once quality verification is complete. Meanwhile, all interactive learning tools are live today:
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/learn"
              className="px-4 py-2.5 rounded-xl bg-[#14543d] text-white text-xs font-semibold hover:bg-[#0f4230] transition"
            >
              Open Adaptive Classroom
            </Link>
            <Link
              href="/code-lab"
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#142033] text-xs font-semibold hover:border-[#14543d] transition"
            >
              Open Code Lab (Python &amp; SQL)
            </Link>
            <Link
              href="/laboratory"
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#142033] text-xs font-semibold hover:border-[#14543d] transition"
            >
              Explore 100 Virtual Labs
            </Link>
            <Link
              href="/campus-ambassador"
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-[#142033] text-xs font-semibold hover:border-[#14543d] transition"
            >
              Campus Ambassador Program
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Hero Header */}
        <section className="rounded-2xl border border-emerald-900/15 bg-gradient-to-br from-[#0e3f2d] via-[#14543d] to-[#1a6b4e] text-white p-6 md:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                <GraduationCap className="w-3.5 h-3.5" />
                XPEDITION Structured Courses · Free &amp; Open
              </div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                Master Practical Skills with Buddy AI Instructor
              </h1>
              <p className="text-sm md:text-base text-emerald-50/90 leading-relaxed">
                Structured curriculum with Dual Teaching Modes (Synchronized Lecture Mode + Interactive Code Mode),
                sandboxed exercises, and server-verified completion certificates.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/code-lab"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#14543d] text-sm font-semibold hover:bg-emerald-50 transition"
              >
                <Code2 className="w-4 h-4" />
                Open Code Lab
              </Link>
              <Link
                href="/campus-ambassador"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-sm font-semibold hover:bg-white/25 transition"
              >
                <Users className="w-4 h-4" />
                Campus Ambassador
              </Link>
            </div>
          </div>

          {/* Search & Tab Controls */}
          <div className="mt-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            <div className="relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-emerald-900/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search courses, modules, Python, AI, SQL, Git, Prompt Engineering..."
                aria-label="Search courses"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-black/20 p-1 rounded-xl">
              {(
                [
                  ['explore', `All Courses (${XPEDITION_COURSES.length})`],
                  ['my_courses', `My Courses (${startedCourses.length})`],
                  ['certificates', `Certificates (${certs.length})`],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeTab === tabKey ? 'bg-white text-[#14543d]' : 'text-emerald-100 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Continue Learning Strip */}
        {startedCourses.length > 0 && activeTab === 'explore' && (
          <section className="rounded-2xl border border-emerald-900/10 bg-white dark:bg-slate-900/80 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold flex items-center gap-2">
                <PlayCircle className="w-4 h-4 text-[#14543d]" />
                Continue Learning
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {startedCourses.map((course) => {
                const prog = progressMap[course.id] || { completed: 0, total: 1 };
                const pct = Math.round((prog.completed / Math.max(1, prog.total)) * 100);
                const resumeId = prog.lastLessonId || course.modules[0]?.lessons[0]?.id;
                return (
                  <Link
                    key={course.id}
                    href={`/courses/${course.id}/learn/${resumeId}`}
                    className="group rounded-xl border border-slate-200 dark:border-slate-700 p-4 hover:border-[#14543d] transition flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#14543d]">
                        {course.category}
                      </span>
                      <h3 className="font-bold text-sm mt-0.5 group-hover:text-[#14543d]">{course.title}</h3>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                        <span>
                          {prog.completed} / {prog.total} lessons
                        </span>
                        <span className="font-semibold">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-[#14543d] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Explore Tab */}
        {activeTab === 'explore' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      category === cat
                        ? 'bg-[#14543d] text-white border-[#14543d]'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-[#14543d]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                aria-label="Filter by difficulty level"
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {levels.map((lv) => (
                  <option key={lv} value={lv}>
                    Level: {lv}
                  </option>
                ))}
              </select>
            </div>

            {filteredCourses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-600">
                No courses matched &ldquo;{query}&rdquo;. Try clearing your search filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredCourses.map((course) => {
                  const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
                  const prog = progressMap[course.id];
                  const pct = prog ? Math.round((prog.completed / Math.max(1, prog.total)) * 100) : 0;
                  return (
                    <article
                      key={course.id}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full bg-emerald-50 text-[#14543d] dark:bg-emerald-950/60 dark:text-emerald-300">
                            {course.category}
                          </span>
                          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                            {course.priceLabel}
                          </span>
                        </div>
                        <div>
                          <h3 className="text-lg font-bold leading-snug">{course.title}</h3>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                            {course.subtitle}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5" />
                            {course.modules.length} modules · {totalLessons} lessons
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />~{course.estimatedHours} hrs
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#14543d]" />
                          Instructor: <strong className="text-slate-700 dark:text-slate-200">{course.instructor}</strong>
                          <span>· {course.level}</span>
                        </div>
                      </div>

                      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {pct > 0 && (
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] text-slate-500">
                              <span>Progress</span>
                              <span className="font-semibold text-[#14543d]">{pct}%</span>
                            </div>
                            <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div className="h-full bg-[#14543d]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/courses/${course.id}`}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold hover:bg-[#0f4230] transition"
                          >
                            {pct > 0 ? 'Continue Course' : 'Explore Syllabus'}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href={`/courses/${course.id}/assessment`}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#14543d] transition"
                            title="Final Certificate Assessment"
                          >
                            <Award className="w-4 h-4 text-[#14543d]" />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* My Courses Tab */}
        {activeTab === 'my_courses' && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            {startedCourses.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <BookOpen className="w-8 h-8 text-[#14543d] mx-auto" />
                <h3 className="font-bold">You haven&apos;t started a course yet</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Pick any of our 5 free original courses to begin learning with Buddy AI Instructor.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('explore')}
                  className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold"
                >
                  Browse Courses
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {startedCourses.map((course) => {
                  const prog = progressMap[course.id];
                  const pct = prog ? Math.round((prog.completed / Math.max(1, prog.total)) * 100) : 0;
                  return (
                    <div
                      key={course.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <h3 className="font-bold text-sm">{course.title}</h3>
                        <p className="text-xs text-slate-500">
                          {prog?.completed || 0} / {prog?.total || 0} lessons completed ({pct}%)
                        </p>
                      </div>
                      <Link
                        href={`/courses/${course.id}`}
                        className="px-3.5 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold shrink-0"
                      >
                        Resume
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Certificates Tab */}
        {activeTab === 'certificates' && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            {certs.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <Award className="w-8 h-8 text-[#14543d] mx-auto" />
                <h3 className="font-bold">No certificates issued yet</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                  Pass any course&apos;s server-verified final assessment (minimum 70%) to earn an official XPEDITION
                  verifiable certificate with QR code and PDF download.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('explore')}
                  className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold"
                >
                  Choose a Course
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {certs.map((cert) => (
                  <div
                    key={cert.certificateId}
                    className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14543d]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified · Score {cert.scorePct}%
                      </div>
                      <h3 className="font-bold text-sm">{cert.courseTitle}</h3>
                      <p className="text-[11px] text-slate-500 font-mono">{cert.certificateId}</p>
                    </div>
                    <Link
                      href={`/certificates/${encodeURIComponent(cert.certificateId)}`}
                      className="px-3.5 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold shrink-0"
                    >
                      View Certificate
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Campus Ambassador & Course Studio Footer Strip */}
        <section className="rounded-2xl border border-emerald-900/15 bg-white dark:bg-slate-900/80 p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold">Represent XPEDITION on Your Campus</h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
              Join the XPEDITION Campus Ambassador Program to share free practical courses, earn verified leadership
              recognition, and receive a digital appointment letter. No monetary fees or commissions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href="/campus-ambassador"
              className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-xs font-semibold hover:bg-[#0f4230] transition"
            >
              Apply as Ambassador
            </Link>
            <Link
              href="/admin/course-studio"
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#14543d] transition"
            >
              Course Studio
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

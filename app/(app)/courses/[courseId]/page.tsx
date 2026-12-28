'use client';

/**
 * XPEDITION Phase 7D.6 — Course Overview & Syllabus (/courses/[courseId])
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { getAllCourseLessonsFlat, getCourseById } from '@/lib/courses/courseCatalog';

export default function CourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = typeof params?.courseId === 'string' ? params.courseId : '';
  const course = getCourseById(courseId);

  const [completedMap, setCompletedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!course) return;
    const flat = getAllCourseLessonsFlat(course);
    const next: Record<string, boolean> = {};
    for (const item of flat) {
      try {
        const raw = window.localStorage.getItem(`xp_course_lesson_${course.id}_${item.lesson.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed.completed) next[item.lesson.id] = true;
        }
      } catch {
        // ignore
      }
    }
    setCompletedMap(next);
  }, [course]);

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="text-xl font-bold">Course not found</h1>
        <p className="text-sm text-slate-600">The requested course identifier does not exist in the catalog.</p>
        <Link href="/courses" className="px-4 py-2 rounded-xl bg-[#14543d] text-white text-sm font-semibold">
          Back to Courses
        </Link>
      </div>
    );
  }

  const allLessons = getAllCourseLessonsFlat(course);
  const completedCount = allLessons.filter((l) => completedMap[l.lesson.id]).length;
  const pct = Math.round((completedCount / Math.max(1, allLessons.length)) * 100);
  const firstIncomplete = allLessons.find((l) => !completedMap[l.lesson.id]) || allLessons[0];

  return (
    <div className="min-h-screen bg-[#f6f8f6] text-[#142033] px-4 py-6 md:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14543d] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to All Courses
        </Link>

        {/* Course Banner */}
        <section className="rounded-2xl border border-emerald-900/15 bg-gradient-to-br from-[#0e3f2d] via-[#14543d] to-[#1a6b4e] text-white p-6 md:p-8 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-full bg-white/15 font-semibold">{course.category}</span>
                <span className="px-2.5 py-1 rounded-full bg-white/15 font-semibold">{course.level}</span>
                <span className="px-2.5 py-1 rounded-full bg-amber-400/25 text-amber-100 font-semibold">
                  {course.priceLabel}
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold">{course.title}</h1>
              <p className="text-sm text-emerald-50/90 leading-relaxed">{course.subtitle}</p>
              <div className="flex flex-wrap gap-4 text-xs text-emerald-100 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Instructor: <strong>{course.instructor}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  {course.modules.length} modules · {allLessons.length} lessons
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />~{course.estimatedHours} hours
                </span>
              </div>
              <p className="text-[11px] text-emerald-200/85">{course.reviewNote}</p>
            </div>

            <div className="flex flex-col gap-3 min-w-[230px] bg-white/10 border border-white/20 rounded-2xl p-4">
              <div className="flex justify-between text-xs">
                <span>Your Progress</span>
                <span className="font-bold">{pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-black/25 overflow-hidden">
                <div className="h-full bg-emerald-300" style={{ width: `${pct}%` }} />
              </div>
              <Link
                href={`/courses/${course.id}/learn/${firstIncomplete.lesson.id}`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#14543d] text-sm font-bold hover:bg-emerald-50 transition"
              >
                <Play className="w-4 h-4" />
                {completedCount > 0 ? 'Continue Learning' : 'Start Module 1'}
              </Link>
              <Link
                href={`/courses/${course.id}/assessment`}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 transition"
              >
                <Award className="w-4 h-4" />
                Final Assessment (Pass ≥ {course.certificatePassPct}%)
              </Link>
            </div>
          </div>
        </section>

        {/* Outcomes, Prerequisites & Practical Project */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <section className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold">What You Will Learn</h2>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300">
              {course.learningOutcomes.map((o, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#14543d] shrink-0 mt-0.5" />
                  <span>{o}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div>
              <h2 className="text-sm font-bold mb-1.5">Prerequisites</h2>
              <ul className="list-disc pl-5 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                {course.prerequisites.map((p, idx) => (
                  <li key={idx}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-bold flex items-center gap-1.5 mb-1">
                <Wrench className="w-4 h-4 text-[#14543d]" />
                Capstone Project
              </h2>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{course.practicalProjectTitle}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{course.practicalProjectBrief}</p>
            </div>
          </section>
        </div>

        {/* Full Module & Lesson Syllabus */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#14543d]" />
            Complete Syllabus ({course.modules.length} Modules)
          </h2>
          <div className="space-y-3">
            {course.modules.map((mod) => (
              <div
                key={mod.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#14543d]">
                      Module {mod.moduleNumber}
                    </span>
                    <h3 className="text-base font-bold">{mod.title}</h3>
                  </div>
                  <p className="text-xs text-slate-500 max-w-md">{mod.objective}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {mod.lessons.map((lesson, idx) => {
                    const done = Boolean(completedMap[lesson.id]);
                    return (
                      <Link
                        key={lesson.id}
                        href={`/courses/${course.id}/learn/${lesson.id}`}
                        className="group rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 hover:border-[#14543d] transition flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold group-hover:text-[#14543d] truncate">
                            {idx + 1}. {lesson.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{lesson.summary}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-slate-500">{lesson.estimatedMinutes}m</span>
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Play className="w-4 h-4 text-slate-400 group-hover:text-[#14543d]" />
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

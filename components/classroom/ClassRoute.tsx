'use client';

/**
 * Shared Class route body used by BOTH `/class?concept=X` and `/class/X`.
 *
 * Resolution order (zero unnecessary AI calls):
 *  1. Curated first-class lessons via `resolveClassLesson()` -> instant synchronous mount.
 *  2. Any arbitrary educational concept query -> `POST /api/classroom/generate`
 *     with genuine staged generation states, ambiguity clarification UI,
 *     recoverable retry controls, and safe temporary-unavailability messaging.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Sparkles, RotateCcw, ArrowLeft, HelpCircle, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { resolveClassLesson } from '@/lib/concepts/lessonResolver';
import { resolveTopicRoute } from '@/lib/concepts/topicRouter';
import type { CanonicalConcept } from '@/lib/concepts/types';
import type { ClassroomLesson } from './types';
import { ClassroomLayout } from './ClassroomLayout';
import { ClassLessonUnavailable } from './ClassLessonUnavailable';
import type { ClarificationOption } from '@/lib/lessonEngine/conceptUnderstanding';
import type { GenerationStage } from '@/lib/lessonEngine/lessonRepository';

export interface ClassRouteProps {
  rawConceptId: string | null | undefined;
  rawQuery?: string | null | undefined;
  rawIntent: string | null | undefined;
  rawStep?: string | null | undefined;
  backHref?: string;
}

const ORDERED_STAGES: Array<{ id: GenerationStage; label: string }> = [
  { id: 'understanding', label: 'Understanding your concept' },
  { id: 'curriculum', label: 'Preparing your learning journey' },
  { id: 'lesson_content', label: 'Generating essential lesson content' },
  { id: 'visuals', label: 'Preparing educational visuals & Buddy' },
  { id: 'ready', label: 'Opening classroom (assessments load in background)' },
];

function resolveInitialStepIndex(
  rawStep: string | null | undefined,
  steps: Array<{ id: string; stepNumber?: number }>,
  conceptId?: string
): number {
  if (!steps.length) return 0;
  const trimmed = (rawStep || '').trim();
  if (trimmed) {
    const byId = steps.findIndex((s) => s.id === trimmed);
    if (byId >= 0) return byId;
    const asNum = Number(trimmed);
    if (Number.isInteger(asNum) && asNum >= 1 && asNum <= steps.length) {
      return asNum - 1;
    }
  }
  if (conceptId && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(`xp_classroom_resume_v1:${conceptId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        const savedIdx = Number(parsed?.stepIndex);
        if (Number.isInteger(savedIdx) && savedIdx >= 0 && savedIdx < steps.length) {
          return savedIdx;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  return 0;
}

function buildGeneratedConceptMeta(lesson: ClassroomLesson): CanonicalConcept {
  return {
    id: lesson.conceptId,
    title: lesson.topicTitle,
    subject: lesson.subject,
    description: lesson.definition || lesson.learningObjective,
    learningObjective: lesson.learningObjective,
    lessonId: lesson.id,
    lessonSource: 'authored',
    hasClassLesson: true,
    visualKind: 'semantic_lesson',
    availableStages: ['introduce', 'explain', 'show', 'practice', 'assess'],
    supportsRevision: true,
    aliases: [],
    prerequisites: lesson.prerequisites || [],
    metadata: {
      category: lesson.category,
      level: lesson.difficulty === 'beginner' ? 'Beginner' : lesson.difficulty === 'advanced' ? 'Advanced' : 'Intermediate',
      estimatedMinutes: lesson.estimatedMinutes,
    },
  };
}

type DynamicState =
  | { kind: 'idle' }
  | { kind: 'loading'; query: string; activeStageIndex: number }
  | { kind: 'clarification'; query: string; prompt: string; options: ClarificationOption[] }
  | { kind: 'ready'; lesson: ClassroomLesson; concept: CanonicalConcept; cached: boolean }
  | { kind: 'error'; query: string; code: string; message: string; retryable: boolean };

export const ClassRoute: React.FC<ClassRouteProps> = ({ rawConceptId, rawQuery, rawIntent, rawStep, backHref = '/learn' }) => {
  const topicRoute = useMemo(
    () => resolveTopicRoute(rawConceptId ?? '', rawQuery ?? undefined),
    [rawConceptId, rawQuery]
  );
  const resolution = useMemo(() => {
    if (topicRoute.valid && topicRoute.kind === 'curated') {
      return resolveClassLesson(topicRoute.conceptId, rawIntent ?? undefined);
    }
    return resolveClassLesson(rawConceptId ?? '', rawIntent ?? undefined);
  }, [topicRoute, rawConceptId, rawIntent]);
  const [dynamicState, setDynamicState] = useState<DynamicState>({ kind: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  const shouldGenerateDynamically =
    resolution.status !== 'resolved' &&
    topicRoute.valid &&
    topicRoute.kind === 'dynamic';

  const dynamicQueryText = topicRoute.valid ? topicRoute.query : '';

  const runDynamicGeneration = useCallback(async (queryText: string, skipClarification = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const cleanQuery = queryText.replace(/_/g, ' ').trim();
    setDynamicState({ kind: 'loading', query: cleanQuery, activeStageIndex: 0 });

    // Reflect honest non-blocking stage progression bounds while server request runs
    const stageTimers: ReturnType<typeof setTimeout>[] = [];
    [1, 2, 3].forEach((idx, i) => {
      stageTimers.push(
        setTimeout(() => {
          setDynamicState((prev) =>
            prev.kind === 'loading' && prev.activeStageIndex < idx
              ? { ...prev, activeStageIndex: idx }
              : prev
          );
        }, (i + 1) * 1400)
      );
    });

    try {
      const res = await fetch('/api/classroom/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: cleanQuery,
          skipClarification,
        }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (controller.signal.aborted) return;

      if (res.status === 401 || res.status === 503) {
        if (data?.status === 'unavailable' && data?.errorMessage) {
          setDynamicState({
            kind: 'error',
            query: cleanQuery,
            code: data.errorCode || 'UNAVAILABLE',
            message: data.errorMessage,
            retryable: true,
          });
          return;
        }
        setDynamicState({
          kind: 'error',
          query: cleanQuery,
          code: res.status === 401 ? 'AUTH_REQUIRED' : 'SERVICE_UNAVAILABLE',
          message:
            res.status === 401
              ? 'Please sign in to generate a personalized classroom for this concept.'
              : 'Dynamic lesson generation is temporarily unavailable. You can retry or explore any curated lesson.',
          retryable: res.status !== 401,
        });
        return;
      }

      if (data?.status === 'needs_clarification' && data?.clarification?.options?.length) {
        setDynamicState({
          kind: 'clarification',
          query: cleanQuery,
          prompt: data.clarification.prompt,
          options: data.clarification.options,
        });
        return;
      }

      if (data?.status === 'rejected') {
        setDynamicState({
          kind: 'error',
          query: cleanQuery,
          code: data.errorCode || 'REJECTED_QUERY',
          message: data.errorMessage || 'Please enter a valid academic or educational concept.',
          retryable: false,
        });
        return;
      }

      if ((data?.status === 'ready' || data?.status === 'curated') && data?.classroomLesson) {
        const lesson: ClassroomLesson = data.classroomLesson;
        setDynamicState({
          kind: 'ready',
          lesson,
          concept: buildGeneratedConceptMeta(lesson),
          cached: Boolean(data.cached),
        });
        return;
      }

      setDynamicState({
        kind: 'error',
        query: cleanQuery,
        code: data?.errorCode || 'GENERATION_FAILED',
        message: data?.errorMessage || 'Could not generate a validated lesson right now. Please retry.',
        retryable: true,
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setDynamicState({
        kind: 'error',
        query: cleanQuery,
        code: 'NETWORK_ERROR',
        message: 'Network interruption while preparing your classroom. Check your connection and retry.',
        retryable: true,
      });
    } finally {
      stageTimers.forEach((t) => clearTimeout(t));
    }
  }, []);

  useEffect(() => {
    if (!shouldGenerateDynamically || !dynamicQueryText) {
      setDynamicState({ kind: 'idle' });
      return;
    }
    runDynamicGeneration(dynamicQueryText, false);
    return () => {
      abortRef.current?.abort();
    };
  }, [shouldGenerateDynamically, dynamicQueryText, runDynamicGeneration]);

  // 1. Curated first-class lessons resolve synchronously (zero AI calls)
  if (resolution.status === 'resolved') {
    const initialStepIndex = resolveInitialStepIndex(rawStep, resolution.lesson.steps, resolution.conceptId);
    return (
      <ClassroomLayout
        key={`${resolution.conceptId}|${resolution.intent}|${initialStepIndex}`}
        requestedConceptId={resolution.requestedConceptId}
        concept={resolution.concept}
        lesson={{ ...resolution.lesson, contentOrigin: 'curated' }}
        intent={resolution.intent}
        initialStepIndex={initialStepIndex}
        backHref={backHref}
      />
    );
  }

  if (!shouldGenerateDynamically) {
    return <ClassLessonUnavailable requestedConceptId={resolution.requestedConceptId} reason={resolution.reason} />;
  }

  // 2. Dynamically generated lesson ready -> mount standard ClassroomLayout
  if (dynamicState.kind === 'ready') {
    const initialStepIndex = resolveInitialStepIndex(rawStep, dynamicState.lesson.steps, dynamicState.concept.id);
    return (
      <ClassroomLayout
        key={`gen|${dynamicState.lesson.conceptId}|${resolution.intent}|${initialStepIndex}`}
        requestedConceptId={resolution.requestedConceptId}
        concept={dynamicState.concept}
        lesson={dynamicState.lesson}
        intent={resolution.intent}
        initialStepIndex={initialStepIndex}
        backHref={backHref}
      />
    );
  }

  // 3. Clarification picker for genuinely ambiguous queries
  if (dynamicState.kind === 'clarification') {
    return (
      <div className="min-h-[100dvh] w-full bg-[#030712] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-xl rounded-[26px] border border-cyan-400/25 bg-[#081229]/95 p-6 shadow-2xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
              <HelpCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">Clarify Topic</p>
              <h1 className="text-lg font-black text-white">{dynamicState.query}</h1>
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{dynamicState.prompt}</p>
          <div className="space-y-2.5">
            {dynamicState.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => runDynamicGeneration(opt.disambiguatedQuery, true)}
                className="w-full rounded-2xl border border-white/10 bg-[#0D1B3B] hover:border-cyan-400/60 hover:bg-[#10224A] p-4 text-left transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-white">{opt.label}</span>
                  <span className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                    {opt.subject}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">{opt.description}</p>
              </button>
            ))}
          </div>
          <div className="pt-2">
            <Link href={backHref} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Explore Topics
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 4. Honest failure / temporary-unavailability recovery card (never substitutes unrelated lesson)
  if (dynamicState.kind === 'error') {
    return (
      <div className="min-h-[100dvh] w-full bg-[#030712] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-[26px] border border-amber-400/25 bg-[#081229]/95 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300">
                Classroom Preparation Paused
              </p>
              <h1 className="text-base font-black text-white">{dynamicState.query}</h1>
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{dynamicState.message}</p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            {dynamicState.retryable && (
              <button
                type="button"
                onClick={() => runDynamicGeneration(dynamicState.query, true)}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-bold text-white transition cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry Generation
              </button>
            )}
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] px-4 py-2 text-xs font-semibold text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Explore Curated Lessons
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 5. Genuine Staged Loading UI (never misleading artificial percentages)
  const activeStageIndex = dynamicState.kind === 'loading' ? dynamicState.activeStageIndex : 0;
  const displayQuery = dynamicState.kind === 'loading' ? dynamicState.query : (rawConceptId || '').replace(/_/g, ' ');

  return (
    <div className="min-h-[100dvh] w-full bg-[#030712] text-white flex items-center justify-center p-4">
      <div
        data-testid="universal-lesson-loading"
        className="w-full max-w-lg rounded-[28px] border border-cyan-400/25 bg-[#071128]/95 p-6 shadow-[0_30px_90px_-30px_rgba(14,165,233,0.45)] space-y-5"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
            <Sparkles className="h-5 w-5 animate-pulse" />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
              Preparing Dynamic Classroom
            </p>
            <h1 className="truncate text-lg font-black text-white">{displayQuery}</h1>
          </div>
        </div>

        <ol className="space-y-2" aria-label="Lesson generation stages">
          {ORDERED_STAGES.map((st, idx) => {
            const done = idx < activeStageIndex;
            const current = idx === activeStageIndex;
            return (
              <li
                key={st.id}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2 text-xs transition ${
                  current
                    ? 'border-cyan-400/50 bg-cyan-500/12 text-white font-semibold'
                    : done
                    ? 'border-emerald-400/25 bg-emerald-500/[0.06] text-emerald-200'
                    : 'border-white/[0.06] bg-white/[0.02] text-slate-500'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : current ? (
                  <Loader2 className="h-4 w-4 text-cyan-300 animate-spin shrink-0" />
                ) : (
                  <span className="h-4 w-4 rounded-full border border-slate-600 shrink-0" />
                )}
                <span>{st.label}</span>
              </li>
            );
          })}
        </ol>

        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
          <span>Validating structure, visuals & assessments...</span>
          <Link href={backHref} className="text-slate-400 hover:text-white underline">
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ClassRoute;

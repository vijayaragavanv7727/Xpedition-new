'use client';

/**
 * Shared Class route body used by BOTH `/class?concept=X` and `/class/X`.
 *
 * It calls the one authoritative resolver and mounts ClassroomLayout with a key
 * of `conceptId|intent`, so every concept switch is a full, clean remount.
 */

import React, { useMemo } from 'react';
import { resolveClassLesson } from '@/lib/concepts/lessonResolver';
import { ClassroomLayout } from './ClassroomLayout';
import { ClassLessonUnavailable } from './ClassLessonUnavailable';

export interface ClassRouteProps {
  rawConceptId: string | null | undefined;
  rawIntent: string | null | undefined;
  rawStep?: string | null | undefined;
  backHref?: string;
}

function resolveInitialStepIndex(
  rawStep: string | null | undefined,
  steps: Array<{ id: string; stepNumber?: number }>
): number {
  if (!rawStep || !steps.length) return 0;
  const trimmed = rawStep.trim();
  if (!trimmed) return 0;
  const byId = steps.findIndex((s) => s.id === trimmed);
  if (byId >= 0) return byId;
  const asNum = Number(trimmed);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= steps.length) {
    return asNum - 1;
  }
  return 0;
}

export const ClassRoute: React.FC<ClassRouteProps> = ({ rawConceptId, rawIntent, rawStep, backHref = '/learn' }) => {
  const resolution = useMemo(() => resolveClassLesson(rawConceptId ?? '', rawIntent ?? undefined), [rawConceptId, rawIntent]);

  if (resolution.status !== 'resolved') {
    return <ClassLessonUnavailable requestedConceptId={resolution.requestedConceptId} reason={resolution.reason} />;
  }

  const initialStepIndex = resolveInitialStepIndex(rawStep, resolution.lesson.steps);

  return (
    <ClassroomLayout
      key={`${resolution.conceptId}|${resolution.intent}|${initialStepIndex}`}
      requestedConceptId={resolution.requestedConceptId}
      concept={resolution.concept}
      lesson={resolution.lesson}
      intent={resolution.intent}
      initialStepIndex={initialStepIndex}
      backHref={backHref}
    />
  );
};

export default ClassRoute;

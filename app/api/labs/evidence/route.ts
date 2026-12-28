/**
 * XPEDITION Phase 7C.10 — Practical Virtual Lab Progress & Evidence Cloud Sync API
 *
 * Routes:
 *   GET  /api/labs/evidence[?experimentId=...]
 *     Loads authenticated learner's Virtual Laboratory progress, observations,
 *     and verified practical scores from hosted Supabase `learner_lesson_progress`
 *     (namespaced under `concept_slug = 'lab__' + experimentId`, protected by
 *     `auth.uid() = user_id` RLS — zero new live database migration required).
 *
 *   POST /api/labs/evidence
 *     - mode = 'checkpoint': saves in-progress lab observations & procedure step index.
 *     - mode = 'assessment' (default): validates practical completion server-side
 *       (observationsCount >= 2, scorePct >= 70) and persists idempotently without
 *       creating duplicate records or duplicate rewards.
 *     - Fails honestly with HTTP 503 if hosted Supabase write fails (never masks sync failure).
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { getExperimentById } from '@/lib/labs/experimentCatalog';
import { defaultLessonRepository, type LearnerLessonProgressRecord } from '@/lib/lessonEngine/lessonRepository';
import { currentAuthEnv, resolveAuthMode } from '@/lib/auth/authMode';

export const runtime = 'nodejs';

const LAB_SLUG_PREFIX = 'lab__';

function toLabRecord(row: LearnerLessonProgressRecord) {
  const experimentId = row.conceptSlug.startsWith(LAB_SLUG_PREFIX)
    ? row.conceptSlug.slice(LAB_SLUG_PREFIX.length)
    : row.conceptSlug;
  let storedMeta: Record<string, any> = {};
  try {
    if (row.notesText && row.notesText.trim().startsWith('{')) {
      storedMeta = JSON.parse(row.notesText);
    }
  } catch {
    storedMeta = {};
  }
  const observations = Array.isArray(storedMeta.observations) ? storedMeta.observations : [];
  const observationsCount = Math.max(
    Number(storedMeta.observationsCount) || 0,
    observations.length,
    row.completedStepIds.length
  );
  return {
    experimentId,
    observationsCount,
    observations,
    scorePct: row.masteryScore,
    completed: row.completed,
    stepIndex: row.currentStepIndex,
    updatedAt: row.updatedAt,
    verifiedAt: typeof storedMeta.verifiedAt === 'string' ? storedMeta.verifiedAt : null,
  };
}

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return (
        errorResponse ||
        NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 })
      );
    }

    const rateLimitRes = await enforceRateLimits(user.id, API_RATE_LIMITS.userRead);
    if (rateLimitRes) return rateLimitRes;

    const { searchParams } = new URL(request.url);
    const experimentId = String(searchParams.get('experimentId') || '').trim();

    if (experimentId) {
      const exp = getExperimentById(experimentId);
      if (!exp) {
        return NextResponse.json({ error: 'Unknown laboratory experiment ID.' }, { status: 400 });
      }
      const row = await defaultLessonRepository.getLearnerProgress(
        user.id,
        `${LAB_SLUG_PREFIX}${exp.id}`
      );
      return NextResponse.json(
        {
          ok: true,
          persistedToCloud: resolveAuthMode(currentAuthEnv()) === 'supabase',
          record: row ? toLabRecord(row) : null,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { records, fromCloud } = await defaultLessonRepository.listLearnerProgressByPrefix(
      user.id,
      LAB_SLUG_PREFIX
    );
    return NextResponse.json(
      {
        ok: true,
        persistedToCloud: fromCloud,
        records: records.map(toLabRecord),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/labs/evidence GET] Error:', err);
    return NextResponse.json({ error: 'Unable to load laboratory progress.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return (
        errorResponse ||
        NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 })
      );
    }

    const rateLimitRes = await enforceRateLimits(user.id, API_RATE_LIMITS.userWrite);
    if (rateLimitRes) return rateLimitRes;

    const parsed = await readJsonBodyWithLimit(request, 32 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }

    const body = (parsed.value || {}) as Record<string, any>;
    const mode = body.mode === 'checkpoint' ? 'checkpoint' : 'assessment';
    const experimentId = String(body.experimentId || '').trim();
    const scorePct = Number(body.scorePct ?? 0);
    const observationsCount = Math.max(0, Math.floor(Number(body.observationsCount) || 0));
    const stepIndex = Math.max(0, Math.min(30, Math.floor(Number(body.stepIndex) || 0)));
    const incomingObservations = Array.isArray(body.observations) ? body.observations.slice(-20) : [];

    const exp = getExperimentById(experimentId);
    if (!exp) {
      return NextResponse.json({ error: 'Unknown laboratory experiment ID.' }, { status: 400 });
    }

    if (mode === 'assessment') {
      if (!Number.isFinite(observationsCount) || observationsCount < 2) {
        return NextResponse.json(
          { error: 'Practical verification requires at least 2 recorded simulation observations.' },
          { status: 400 }
        );
      }
      if (!Number.isFinite(scorePct) || scorePct < 70 || scorePct > 100) {
        return NextResponse.json(
          { error: 'Practical mastery requires a verified assessment score of at least 70%.' },
          { status: 400 }
        );
      }
    }

    const labSlug = `${LAB_SLUG_PREFIX}${exp.id}`;
    const existing = await defaultLessonRepository.getLearnerProgress(user.id, labSlug);
    let existingMeta: Record<string, any> = {};
    try {
      if (existing?.notesText && existing.notesText.trim().startsWith('{')) {
        existingMeta = JSON.parse(existing.notesText);
      }
    } catch {
      existingMeta = {};
    }

    const alreadyVerified = Boolean(existing?.completed);
    const verifiedNow = mode === 'assessment';
    const nextCompleted = alreadyVerified || verifiedNow;
    const nextScore = verifiedNow
      ? Math.max(existing?.masteryScore ?? 0, Math.round(scorePct))
      : existing?.masteryScore ?? 0;
    const mergedObservations =
      incomingObservations.length > 0
        ? incomingObservations
        : Array.isArray(existingMeta.observations)
          ? existingMeta.observations
          : [];
    const nextObsCount = Math.max(
      observationsCount,
      mergedObservations.length,
      Number(existingMeta.observationsCount) || 0
    );
    const verifiedAt =
      typeof existingMeta.verifiedAt === 'string'
        ? existingMeta.verifiedAt
        : verifiedNow
          ? new Date().toISOString()
          : null;

    const metaJson = JSON.stringify({
      experimentId: exp.id,
      conceptSlug: exp.conceptSlug,
      modelVersion: exp.modelVersion,
      observationsCount: nextObsCount,
      observations: mergedObservations.slice(-15),
      verifiedAt,
    }).slice(0, 19500);

    const persistRes = await defaultLessonRepository.saveLearnerProgressDetailed(user.id, {
      conceptSlug: labSlug,
      currentStepIndex: Math.max(existing?.currentStepIndex ?? 0, stepIndex),
      completedStepIds: Array.from(
        new Set([
          ...(existing?.completedStepIds || []),
          ...(verifiedNow ? ['practical_verified'] : []),
        ])
      ).slice(0, 30),
      masteryScore: nextScore,
      notesText: metaJson,
      flashcardState: {},
      assessmentResults: verifiedNow
        ? [
            ...(existing?.assessmentResults || []).slice(-10),
            {
              questionId: `lab_${exp.id}`,
              correct: true,
              timestamp: Date.now(),
            },
          ]
        : existing?.assessmentResults || [],
      completed: nextCompleted,
      updatedAt: Date.now(),
    });

    const isCloudRequired = resolveAuthMode(currentAuthEnv()) === 'supabase';
    if (!persistRes.saved || (isCloudRequired && !persistRes.persistedToCloud)) {
      console.error('[API /api/labs/evidence POST] Cloud persistence failed:', persistRes.error);
      return NextResponse.json(
        {
          ok: false,
          persistedToCloud: false,
          error: persistRes.error || 'Unable to persist laboratory progress to cloud right now.',
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        mode,
        verified: nextCompleted,
        alreadyVerified,
        rewardGranted: verifiedNow && !alreadyVerified,
        persistedToCloud: persistRes.persistedToCloud,
        evidenceType: nextCompleted ? 'practical_virtual_lab_verified' : 'virtual_lab_checkpoint',
        userId: user.id,
        experimentId: exp.id,
        conceptSlug: exp.conceptSlug,
        scorePct: nextScore,
        observationsCount: nextObsCount,
        modelVersion: exp.modelVersion,
        verifiedAt: verifiedAt || new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/labs/evidence POST] Error:', err);
    return NextResponse.json(
      { error: 'Unable to save practical lab progress.' },
      { status: 500 }
    );
  }
}

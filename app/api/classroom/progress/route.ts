import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultLessonRepository } from '@/lib/lessonEngine/lessonRepository';
import { defaultAdaptiveLearningService } from '@/lib/adaptive/adaptiveService';
import { currentAuthEnv, resolveAuthMode } from '@/lib/auth/authMode';

export const runtime = 'nodejs';

/**
 * Normalizes a concept slug/ID for consistent cloud storage across Classroom and API callers.
 * Accepts lowercase alphanumerics, underscores, and hyphens (e.g. `neural-networks`, `covalent_bonding`).
 */
function normalizeConceptSlug(raw: unknown): string {
  const s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s || s.length > 80 || !/^[a-z0-9_-]+$/.test(s)) return '';
  return s;
}

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) return errorResponse!;

    const rl = await enforceRateLimits(user.id, API_RATE_LIMITS.userRead);
    if (rl) return rl;

    const { searchParams } = new URL(request.url);
    const conceptSlug = normalizeConceptSlug(
      searchParams.get('concept') || searchParams.get('conceptSlug') || searchParams.get('conceptId')
    );
    if (!conceptSlug) {
      return NextResponse.json({ error: 'Valid concept slug is required' }, { status: 400 });
    }

    const progress = await defaultLessonRepository.getLearnerProgress(user.id, conceptSlug);
    return NextResponse.json(
      { success: true, progress },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[API /api/classroom/progress GET] Error:', err?.message || err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) return errorResponse!;

    const rl = await enforceRateLimits(user.id, API_RATE_LIMITS.userWrite);
    if (rl) return rl;

    const parsed = await readJsonBodyWithLimit(request, 32 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    const body = (parsed.value && typeof parsed.value === 'object' ? parsed.value : {}) as Record<string, any>;
    const conceptSlug = normalizeConceptSlug(body.conceptSlug ?? body.conceptId);
    if (!conceptSlug) {
      return NextResponse.json({ error: 'Valid conceptSlug is required' }, { status: 400 });
    }

    // Load existing progress so monotonic progress & completion are preserved across devices
    // and duplicate submissions never regress completed status or erase saved notes.
    const existing = await defaultLessonRepository.getLearnerProgress(user.id, conceptSlug);

    // Phase 3 anti-tampering guard: clients cannot self-certify high masteryScore without
    // server-verified assessment evidence. When verified BKT mastery exists, use it;
    // otherwise cap raw client engagement mastery at the weak-engagement ceiling (25).
    const serverMastery = defaultAdaptiveLearningService.getConceptMastery(user.id, conceptSlug);
    const clientMasteryRaw = Math.max(0, Math.min(100, Math.round(Number(body.masteryScore) || 0)));
    const authoritativeMasteryScore =
      serverMastery.verifiedAttempts > 0
        ? Math.round(serverMastery.pMastery * 100)
        : Math.max(existing?.masteryScore ?? 0, Math.min(25, clientMasteryRaw));

    const requestedStepIndex = Math.max(
      0,
      Math.min(50, Math.floor(Number(body.currentStepIndex ?? body.stepIndex) || 0))
    );
    const incomingCompletedSteps = Array.isArray(body.completedStepIds)
      ? body.completedStepIds.slice(0, 50).map((s: any) => String(s).slice(0, 64))
      : [];
    const mergedCompletedStepIds = Array.from(
      new Set([...(existing?.completedStepIds || []), ...incomingCompletedSteps])
    ).slice(0, 50);

    const isCompleted = Boolean(body.completed) || Boolean(existing?.completed);

    if (Boolean(body.completed) && !existing?.completed) {
      defaultAdaptiveLearningService.ingestClientEvidence(user.id, {
        conceptSlug,
        eventType: 'lesson_completed',
        idempotencyKey: `progress_complete_${conceptSlug}_${typeof body.lessonVersionId === 'string' ? body.lessonVersionId.slice(0, 32) : 'v1'}`,
        provenance: 'classroom',
      });
    }

    const result = await defaultLessonRepository.saveLearnerProgressDetailed(user.id, {
      conceptSlug,
      lessonVersionId:
        typeof body.lessonVersionId === 'string'
          ? body.lessonVersionId.slice(0, 80)
          : existing?.lessonVersionId,
      currentStepIndex: requestedStepIndex,
      completedStepIds: mergedCompletedStepIds,
      masteryScore: authoritativeMasteryScore,
      notesText:
        typeof body.notesText === 'string'
          ? body.notesText.slice(0, 20000)
          : existing?.notesText || '',
      flashcardState:
        body.flashcardState && typeof body.flashcardState === 'object'
          ? body.flashcardState
          : existing?.flashcardState || {},
      assessmentResults: Array.isArray(body.assessmentResults)
        ? body.assessmentResults.slice(0, 100)
        : existing?.assessmentResults || [],
      completed: isCompleted,
      updatedAt: Date.now(),
    });

    const isCloudRequired = resolveAuthMode(currentAuthEnv()) === 'supabase';
    if (!result.saved || (isCloudRequired && !result.persistedToCloud)) {
      console.error('[API /api/classroom/progress POST] Cloud persistence failed:', result.error);
      return NextResponse.json(
        {
          success: false,
          persistedToCloud: false,
          error: result.error || 'Unable to persist classroom progress to cloud right now.',
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        success: true,
        persistedToCloud: result.persistedToCloud,
        conceptSlug,
        currentStepIndex: requestedStepIndex,
        completed: isCompleted,
        masteryScore: authoritativeMasteryScore,
        masteryState: serverMastery.state,
        updatedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[API /api/classroom/progress POST] Error:', err?.message || err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

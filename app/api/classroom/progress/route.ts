import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultLessonRepository } from '@/lib/lessonEngine/lessonRepository';
import { defaultAdaptiveLearningService } from '@/lib/adaptive/adaptiveService';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) return errorResponse!;

    const rl = await enforceRateLimits(user.id, API_RATE_LIMITS.userRead);
    if (rl) return rl;

    const { searchParams } = new URL(request.url);
    const conceptSlug = (searchParams.get('concept') || '').trim().toLowerCase();
    if (!conceptSlug || conceptSlug.length > 80 || !/^[a-z0-9_]+$/.test(conceptSlug)) {
      return NextResponse.json({ error: 'Valid concept slug is required' }, { status: 400 });
    }

    const progress = await defaultLessonRepository.getLearnerProgress(user.id, conceptSlug);
    return NextResponse.json({ success: true, progress });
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
    const conceptSlug = String(body.conceptSlug || '').trim().toLowerCase();
    if (!conceptSlug || conceptSlug.length > 80 || !/^[a-z0-9_]+$/.test(conceptSlug)) {
      return NextResponse.json({ error: 'Valid conceptSlug is required' }, { status: 400 });
    }

    // Phase 3 anti-tampering guard: clients cannot self-certify high masteryScore without
    // server-verified assessment evidence. When verified BKT mastery exists, use it;
    // otherwise cap raw client engagement mastery at the weak-engagement ceiling (25).
    const serverMastery = defaultAdaptiveLearningService.getConceptMastery(user.id, conceptSlug);
    const clientMasteryRaw = Math.max(0, Math.min(100, Math.round(Number(body.masteryScore) || 0)));
    const authoritativeMasteryScore =
      serverMastery.verifiedAttempts > 0
        ? Math.round(serverMastery.pMastery * 100)
        : Math.min(25, clientMasteryRaw);

    if (body.completed) {
      defaultAdaptiveLearningService.ingestClientEvidence(user.id, {
        conceptSlug,
        eventType: 'lesson_completed',
        idempotencyKey: `progress_complete_${conceptSlug}_${typeof body.lessonVersionId === 'string' ? body.lessonVersionId.slice(0, 32) : 'v1'}`,
        provenance: 'classroom',
      });
    }

    const saved = await defaultLessonRepository.saveLearnerProgress(user.id, {
      conceptSlug,
      lessonVersionId: typeof body.lessonVersionId === 'string' ? body.lessonVersionId.slice(0, 80) : undefined,
      currentStepIndex: Math.max(0, Math.min(50, Number(body.currentStepIndex) || 0)),
      completedStepIds: Array.isArray(body.completedStepIds)
        ? body.completedStepIds.slice(0, 50).map((s: any) => String(s).slice(0, 64))
        : [],
      masteryScore: authoritativeMasteryScore,
      notesText: typeof body.notesText === 'string' ? body.notesText.slice(0, 20000) : '',
      flashcardState: body.flashcardState && typeof body.flashcardState === 'object' ? body.flashcardState : {},
      assessmentResults: Array.isArray(body.assessmentResults) ? body.assessmentResults.slice(0, 100) : [],
      completed: Boolean(body.completed),
      updatedAt: Date.now(),
    });

    return NextResponse.json({
      success: saved,
      masteryScore: authoritativeMasteryScore,
      masteryState: serverMastery.state,
    });
  } catch (err: any) {
    console.error('[API /api/classroom/progress POST] Error:', err?.message || err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

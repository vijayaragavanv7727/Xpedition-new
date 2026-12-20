import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultLessonRepository } from '@/lib/lessonEngine/lessonRepository';
import { toClassroomLesson } from '@/lib/lessonEngine/lessonSchema';

export const runtime = 'nodejs';

/**
 * GET /api/classroom/generate/[runId]
 * Owner-isolated durable generation status check / resume endpoint.
 */
export async function GET(request: Request, { params }: { params: { runId: string } }) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) return errorResponse!;

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.userRead);
    if (rateLimitResponse) return rateLimitResponse;

    const runId = String(params?.runId || '').trim();
    if (!runId || runId.length > 96 || !/^[a-zA-Z0-9_-]+$/.test(runId)) {
      return NextResponse.json({ error: 'Invalid runId' }, { status: 400 });
    }

    const run = await defaultLessonRepository.getRunForUser(runId, user.id);
    if (!run) {
      return NextResponse.json({ error: 'Generation run not found' }, { status: 404 });
    }

    return NextResponse.json({
      runId: run.runId,
      stage: run.stage,
      status: run.status,
      conceptSlug: run.conceptSlug,
      lessonVersionId: run.lessonVersionId,
      lesson: run.lesson,
      classroomLesson: run.lesson ? toClassroomLesson(run.lesson) : undefined,
      errorCode: run.errorCode,
      errorMessage: run.errorMessage,
      updatedAt: run.updatedAt,
    });
  } catch (err: any) {
    console.error('[API /api/classroom/generate/[runId]] Error:', err?.message || err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

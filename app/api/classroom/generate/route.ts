import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultUniversalLessonPipeline } from '@/lib/lessonEngine/generationPipeline';
import type { AcademicDifficulty } from '@/lib/lessonEngine/conceptUnderstanding';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * POST /api/classroom/generate
 *
 * Resolves any educational concept query:
 *  - Curated first-class concepts -> instant zero-AI resolution
 *  - Cached generated concepts    -> instant zero-AI resolution
 *  - Ambiguous concepts           -> structured clarification options
 *  - Unsafe/invalid queries       -> safe rejection
 *  - New concepts                 -> staged free-first generation (Groq -> Gemini Free)
 */
export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiLesson);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ status: 'rejected', error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = (parsedBody.value && typeof parsedBody.value === 'object' ? parsedBody.value : {}) as Record<string, any>;
    const query = typeof body.query === 'string' ? body.query.trim() : '';

    if (!query || query.length < 2 || query.length > 220) {
      return NextResponse.json(
        { status: 'rejected', errorCode: 'INVALID_QUERY', errorMessage: 'Please enter an educational concept (2–220 characters).' },
        { status: 400 }
      );
    }

    const rawDiff = String(body.difficulty || '').toLowerCase();
    const difficulty: AcademicDifficulty | undefined =
      rawDiff === 'beginner' || rawDiff === 'intermediate' || rawDiff === 'advanced' ? rawDiff : undefined;

    const rawLang = String(body.language || 'english').toLowerCase();
    const language: 'english' | 'tanglish' | 'tamil' =
      rawLang === 'tanglish' || rawLang === 'tamil' ? rawLang : 'english';

    const result = await defaultUniversalLessonPipeline.run({
      query,
      userId: user.id,
      difficulty,
      language,
      skipClarification: Boolean(body.skipClarification),
      bypassCache: Boolean(body.bypassCache),
    });

    const httpStatus =
      result.status === 'rejected'
        ? 400
        : result.status === 'unavailable'
        ? result.errorCode === 'QUOTA_EXCEEDED' || result.errorCode === 'RATE_LIMITED'
          ? 429
          : 503
        : 200;

    return NextResponse.json(result, { status: httpStatus });
  } catch (err: any) {
    console.error('[API /api/classroom/generate] Error:', err?.message || err);
    return NextResponse.json(
      {
        status: 'unavailable',
        stage: 'failed',
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'Lesson generation temporarily unavailable. Please try again shortly.',
      },
      { status: 500 }
    );
  }
}

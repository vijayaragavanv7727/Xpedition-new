import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { resolveLessonRequestIdentity } from '@/lib/concepts/routeConceptResolution';
import { defaultSupabasePersistence } from '@/lib/persistence';

export const runtime = 'nodejs';

/**
 * POST /api/user/attempt
 * Idempotently records an attempt and updates learner mastery.
 */
export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.userWrite);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = parsedBody.value as Record<string, any>;
    if (!body || !body.attempt) {
      return NextResponse.json({ error: 'Missing attempt record' }, { status: 400 });
    }
    const userId = user.id;

    // Exact concept identity: no default concept. Canonical ids are normalised to
    // the registry id/title; learner goal-graph ids must be sent explicitly.
    const identity = resolveLessonRequestIdentity({
      conceptId: body.conceptId ?? body.attempt?.conceptId,
      conceptName: body.conceptName ?? body.attempt?.conceptName,
    });
    if (!identity.ok) {
      return NextResponse.json({ error: identity.error }, { status: 400 });
    }
    const { attempt } = body;
    const { conceptId, conceptName } = identity;

    const result = await defaultSupabasePersistence.recordAttempt({
      userId,
      attempt,
      conceptId,
      conceptName,
    });

    return NextResponse.json({
      success: result.success,
      isDuplicate: result.isDuplicate,
      attemptId: attempt.id,
    });
  } catch (err: any) {
    console.error('[API /api/user/attempt POST] Error:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

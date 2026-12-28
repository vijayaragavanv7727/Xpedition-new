/**
 * XPEDITION Phase 7C-R — Non-Blocking Asynchronous Classroom Assessment Endpoint
 *
 * Route: POST /api/classroom/assessments
 * Prepares or returns cached, validated assessment questions asynchronously
 * AFTER the learner has already entered the Classroom.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { validateRawTopicInput } from '@/lib/concepts/topicRouter';
import { prepareAssessmentNonBlocking } from '@/lib/classroom/assessmentPrepService';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) return errorResponse!;

    const rl = await enforceRateLimits(user.id, API_RATE_LIMITS.userRead);
    if (rl) return rl;

    const parsed = await readJsonBodyWithLimit(request, 16 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }
    const body = (parsed.value || {}) as Record<string, any>;
    const topicCheck = validateRawTopicInput(body.conceptTitle || body.conceptSlug);
    if (!('ok' in topicCheck)) {
      return NextResponse.json({ error: topicCheck.message }, { status: 400 });
    }

    const bundle = await prepareAssessmentNonBlocking({
      conceptSlug: String(body.conceptSlug || topicCheck.cleaned),
      conceptTitle: String(body.conceptTitle || topicCheck.cleaned),
      subject: typeof body.subject === 'string' ? body.subject.slice(0, 60) : undefined,
      version: typeof body.version === 'string' ? body.version.slice(0, 24) : 'v1',
      keyPoints: Array.isArray(body.keyPoints)
        ? body.keyPoints.slice(0, 6).map((k: any) => String(k).slice(0, 200))
        : [],
    });

    // Server-side answer integrity: strip `correctOptionId` before returning to client
    // (or return safe question stems for client quiz UI while keeping verification server-side)
    return NextResponse.json(
      {
        ok: true,
        ...bundle,
        questions: bundle.questions.map(({ id, prompt, options, difficulty }) => ({
          id,
          prompt,
          options,
          difficulty,
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('[API /api/classroom/assessments POST] Error:', err?.message || err);
    return NextResponse.json(
      { ok: false, state: 'failed', error: 'Unable to prepare assessments right now. You can retry anytime.' },
      { status: 500 }
    );
  }
}

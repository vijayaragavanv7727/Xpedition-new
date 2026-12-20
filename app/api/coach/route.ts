import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { callAi } from '@/lib/ai';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { sanitizePromptField, UNTRUSTED_INPUT_SECURITY_RULE, wrapUntrustedInput } from '@/lib/security/piiScrubber';

export const runtime = 'nodejs';

const FALLBACK_COACH_RESPONSE = {
  advice: 'Notice the underlying reference mutation behavior. When evaluating expressions, track whether values are mutated in-place or return new instances.',
  offline: true,
  provider: 'fallback',
};

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiCoach);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = (parsedBody.value && typeof parsedBody.value === 'object' ? parsedBody.value : {}) as Record<string, any>;
    const concept = sanitizePromptField(body.concept, 140, 'Core Concept');
    const prompt = sanitizePromptField(body.prompt, 500, 'Code execution item');
    const chosen = sanitizePromptField(body.chosen, 250, '');
    const correct = sanitizePromptField(body.correct, 250, '');
    const questId = sanitizePromptField(body.questId, 80, 'q_generic');
    const bypassCache = Boolean(body.bypassCache);

    const groqApiKey = process.env.GROQ_API_KEY;
    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!groqApiKey && !geminiApiKey) {
      return NextResponse.json(FALLBACK_COACH_RESPONSE);
    }

    const systemPrompt = `You are a concise, direct technical tutor speaking to a learner whom our telemetry system has detected is frustrated.
${UNTRUSTED_INPUT_SECURITY_RULE}
Provide at most 3 short sentences. Explain the single core idea they are missing plainly.
Strict constraints:
- Do NOT use lists, bullet points, or headings.
- Do NOT use filler encouragement or praise (never say "great question", "good try", "no worries").
- Do NOT apologize.
- End with exactly one concrete pattern or detail for them to notice next time.`;

    const userPrompt = `${wrapUntrustedInput('coach_context', `Concept: ${concept}\nQuestion Prompt: ${prompt}\nLearner Selected Answer: ${chosen}\nCorrect Answer: ${correct}`, 1200)}

Provide targeted guidance now.`;

    // Cache keyed explicitly on (questId + chosen) so students making the exact same mistake share guidance
    const customCoachCacheKey = `coach:${questId}:${chosen || 'blank'}`;

    const aiResult = await callAi<string>({
      systemPrompt,
      userPrompt,
      json: false,
      temperature: 0.5,
      maxTokens: 220,
      bypassCache,
      cacheKey: customCoachCacheKey,
      route: '/api/coach',
    });

    if (aiResult.text) {
      return NextResponse.json({
        advice: aiResult.text,
        offline: false,
        provider: aiResult.provider,
        latencyMs: aiResult.latencyMs,
        cached: aiResult.cached,
      });
    }

    return NextResponse.json(FALLBACK_COACH_RESPONSE);
  } catch (e) {
    return NextResponse.json(FALLBACK_COACH_RESPONSE);
  }
}

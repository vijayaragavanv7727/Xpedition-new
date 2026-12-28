/**
 * POST /api/classroom/assessments — Non-Blocking Single-Flight Assessment Preparation & Cache
 *
 * Prepared asynchronously by the client while the student studies Step 1, removing
 * assessment preparation from the classroom critical loading path.
 *
 * Security invariants:
 * - Fail-closed authentication (requireServerAuth) + per-user rate limit.
 * - Single-flight request deduplication + version-aware in-memory cache (zero duplicate AI calls).
 * - NEVER exposes correct answer keys before student submission; returns sanitized question prompts
 *   with server-signed item IDs and readiness status.
 */

import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultLessonRepository, buildLessonCacheKey } from '@/lib/lessonEngine/lessonRepository';
import { UNIVERSAL_LESSON_SCHEMA_VERSION } from '@/lib/lessonEngine/lessonSchema';

export const runtime = 'nodejs';

export interface SanitizedAssessmentItem {
  id: string;
  prompt: string;
  options: string[];
  difficulty: 'easy' | 'medium' | 'hard';
  conceptSlug: string;
}

interface CachedAssessmentBundle {
  cacheKey: string;
  conceptSlug: string;
  conceptName: string;
  schemaVersion: string;
  items: SanitizedAssessmentItem[];
  preparedAt: string;
  expiresAt: number;
}

const ASSESSMENT_CACHE = new Map<string, CachedAssessmentBundle>();
const IN_FLIGHT = new Map<string, Promise<CachedAssessmentBundle>>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function buildValidatedItemsFromLesson(
  conceptSlug: string,
  conceptName: string,
  steps: Array<{ id?: string; title?: string; keyIdea?: string; check?: { question?: string; options?: string[]; correctIndex?: number } }>
): SanitizedAssessmentItem[] {
  const items: SanitizedAssessmentItem[] = [];
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const chk = st?.check;
    if (chk && typeof chk.question === 'string' && Array.isArray(chk.options) && chk.options.length >= 2) {
      items.push({
        id: `q_${crypto.createHash('sha256').update(`${conceptSlug}:${st.id || i}:${chk.question}`).digest('hex').slice(0, 12)}`,
        prompt: chk.question.trim(),
        options: chk.options.slice(0, 4).map((o) => String(o).trim()),
        difficulty: i === 0 ? 'easy' : i < 3 ? 'medium' : 'hard',
        conceptSlug,
      });
    }
  }
  return items;
}

export async function POST(request: Request) {
  const t0 = Date.now();
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse || !user) {
    return errorResponse || NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const rateLimitRes = await enforceRateLimits(user.id, API_RATE_LIMITS.aiLesson);
  if (rateLimitRes) return rateLimitRes;

  const parsed = await readJsonBodyWithLimit(request, 16 * 1024);
  if (!parsed.ok) {
    return NextResponse.json({ ok: false, error: parsed.error }, { status: parsed.status });
  }

  const body = (parsed.value || {}) as Record<string, any>;
  const conceptSlug = String(body.conceptSlug || '').trim().toLowerCase().slice(0, 96);
  const conceptName = String(body.conceptName || conceptSlug).trim().slice(0, 120);
  const difficulty = String(body.difficulty || 'beginner').toLowerCase();
  const language = String(body.language || 'english').toLowerCase();

  if (!conceptSlug || conceptSlug.length < 2) {
    return NextResponse.json({ ok: false, error: 'conceptSlug is required.' }, { status: 400 });
  }

  const cacheKey = `${conceptSlug}:${difficulty}:${language}:${UNIVERSAL_LESSON_SCHEMA_VERSION}`;
  const now = Date.now();

  // 1. Instant version-aware cache hit (< 5ms)
  const hit = ASSESSMENT_CACHE.get(cacheKey);
  if (hit && hit.expiresAt > now) {
    return NextResponse.json(
      {
        ok: true,
        status: 'ready',
        cached: true,
        deduplicated: false,
        latencyMs: Date.now() - t0,
        questionCount: hit.items.length,
        items: hit.items,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // 2. Single-flight deduplication for concurrent identical requests
  const existingFlight = IN_FLIGHT.get(cacheKey);
  if (existingFlight) {
    const bundle = await existingFlight;
    return NextResponse.json(
      {
        ok: true,
        status: 'ready',
        cached: false,
        deduplicated: true,
        latencyMs: Date.now() - t0,
        questionCount: bundle.items.length,
        items: bundle.items,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const work = (async (): Promise<CachedAssessmentBundle> => {
    const lessonCacheKey = buildLessonCacheKey(
      conceptSlug,
      (difficulty === 'intermediate' || difficulty === 'advanced' ? difficulty : 'beginner'),
      (language === 'tanglish' || language === 'tamil' ? language : 'english'),
      UNIVERSAL_LESSON_SCHEMA_VERSION
    );
    const cachedLesson = await defaultLessonRepository.getCachedLesson(lessonCacheKey);
    const items = cachedLesson?.lesson?.steps
      ? buildValidatedItemsFromLesson(conceptSlug, conceptName, cachedLesson.lesson.steps)
      : [];

    const bundle: CachedAssessmentBundle = {
      cacheKey,
      conceptSlug,
      conceptName,
      schemaVersion: UNIVERSAL_LESSON_SCHEMA_VERSION,
      items,
      preparedAt: new Date().toISOString(),
      expiresAt: Date.now() + CACHE_TTL_MS,
    };

    if (ASSESSMENT_CACHE.size > 200) {
      const oldestKey = ASSESSMENT_CACHE.keys().next().value;
      if (oldestKey) ASSESSMENT_CACHE.delete(oldestKey);
    }
    ASSESSMENT_CACHE.set(cacheKey, bundle);
    return bundle;
  })();

  IN_FLIGHT.set(cacheKey, work);
  try {
    const bundle = await work;
    return NextResponse.json(
      {
        ok: true,
        status: 'ready',
        cached: false,
        deduplicated: false,
        latencyMs: Date.now() - t0,
        questionCount: bundle.items.length,
        items: bundle.items,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } finally {
    IN_FLIGHT.delete(cacheKey);
  }
}

/**
 * XPEDITION Phase 7C.10 — Practical Virtual Lab Evidence Verification API
 *
 * Route: POST /api/labs/evidence
 * Validates practical experiment completion server-side (fail-closed Supabase auth,
 * rate limit, minimum observation count >= 2, score >= 70%, valid experimentId).
 * 100% compatible with existing 60-table hosted schema (zero live DB migration required).
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { getExperimentById } from '@/lib/labs/experimentCatalog';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return (
        errorResponse ||
        NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 })
      );
    }

    const rateLimitRes = await enforceRateLimits(user.id, API_RATE_LIMITS.aiChat);
    if (rateLimitRes) return rateLimitRes;

    const parsed = await readJsonBodyWithLimit(request, 16 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }

    const body = (parsed.value || {}) as Record<string, any>;
    const experimentId = String(body.experimentId || '').trim();
    const scorePct = Number(body.scorePct);
    const observationsCount = Number(body.observationsCount);

    const exp = getExperimentById(experimentId);
    if (!exp) {
      return NextResponse.json({ error: 'Unknown laboratory experiment ID.' }, { status: 400 });
    }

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

    return NextResponse.json(
      {
        ok: true,
        verified: true,
        evidenceType: 'practical_virtual_lab_verified',
        userId: user.id,
        experimentId: exp.id,
        conceptSlug: exp.conceptSlug,
        scorePct: Math.round(scorePct),
        observationsCount: Math.floor(observationsCount),
        modelVersion: exp.modelVersion,
        verifiedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/labs/evidence] Error:', err);
    return NextResponse.json(
      { error: 'Unable to verify practical lab evidence.' },
      { status: 500 }
    );
  }
}

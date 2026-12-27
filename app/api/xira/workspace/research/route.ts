/**
 * XPEDITION Phase 4B.1 — XIRA Source-Grounded Educational Research API
 *
 * Route: POST /api/xira/workspace/research
 * - Queries Wikipedia, OpenAlex, and arXiv (strictly ₹0, legally open APIs).
 * - Never fabricates URLs, papers, or citations.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { runEducationalResearch } from '@/lib/xira/workspace/researchEngine';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return (
        errorResponse ||
        NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 })
      );
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiChat);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 16 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }

    const body = (parsedBody.value || {}) as Record<string, any>;
    const query = String(body.query || '').trim();
    if (!query) {
      return NextResponse.json({ error: 'Research query is required.' }, { status: 400 });
    }

    const result = await runEducationalResearch(query);
    return NextResponse.json(
      { ok: true, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/xira/workspace/research] Error:', err);
    return NextResponse.json(
      { error: 'Educational research service encountered an error.' },
      { status: 500 }
    );
  }
}

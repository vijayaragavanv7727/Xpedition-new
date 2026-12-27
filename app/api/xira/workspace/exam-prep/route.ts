/**
 * XPEDITION Phase 4B.1 — Previous-Year Question Paper (PYQ) Intelligence API
 *
 * Route: POST /api/xira/workspace/exam-prep
 * - Analyzes uploaded previous-year question papers + optional public academic refs.
 * - Never invents past exam questions; clearly labels AI practice questions vs actual PYQs.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { sanitizePromptField } from '@/lib/security/piiScrubber';
import { buildExamPrepAnalysis } from '@/lib/xira/workspace/examPrepEngine';
import { runEducationalResearch } from '@/lib/xira/workspace/researchEngine';
import type { XiraDocumentRecord } from '@/lib/xira/workspace/types';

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

    const parsedBody = await readJsonBodyWithLimit(request, 128 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }

    const body = (parsedBody.value || {}) as Record<string, any>;
    const subjectName = sanitizePromptField(body.subjectName, 120, '');
    if (!subjectName) {
      return NextResponse.json(
        { error: 'Subject name is required for exam paper analysis.' },
        { status: 400 }
      );
    }

    const institution = sanitizePromptField(body.institution, 120, '') || undefined;
    const subjectCode = sanitizePromptField(body.subjectCode, 40, '') || undefined;
    const regulation = sanitizePromptField(body.regulation, 60, '') || undefined;
    const yearRange = sanitizePromptField(body.yearRange, 40, '') || undefined;
    const uploadedDocuments: XiraDocumentRecord[] = Array.isArray(body.documents)
      ? body.documents.slice(0, 8)
      : [];

    // Fetch legally accessible public references for the subject (zero paid keys)
    const searchQuery = [subjectName, subjectCode, institution].filter(Boolean).join(' ');
    const research = await runEducationalResearch(searchQuery);

    const analysis = buildExamPrepAnalysis({
      institution,
      subjectName,
      subjectCode,
      regulation,
      yearRange,
      uploadedDocuments,
      publicRefs: research.citations.slice(0, 4),
    });

    return NextResponse.json(
      { ok: true, analysis },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/xira/workspace/exam-prep] Error:', err);
    return NextResponse.json(
      { error: 'Unable to complete exam paper analysis right now.' },
      { status: 500 }
    );
  }
}

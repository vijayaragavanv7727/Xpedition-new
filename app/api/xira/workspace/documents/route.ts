/**
 * XPEDITION Phase 4B.1 — XIRA Secure Document Upload & Extraction API
 *
 * Route: POST /api/xira/workspace/documents
 * - Authenticated users only (`requireServerAuth`).
 * - Magic-byte signature + MIME + extension validation (PDF, DOCX, TXT, PNG, JPEG).
 * - Blocks executables, scripts, oversized files (> 8 MB), > 120 pages.
 * - Page-aware chunking + SHA-256 integrity hash + honest scanned-PDF reporting.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import {
  extractDocumentRecord,
  validateUploadedDocument,
} from '@/lib/xira/workspace/documentIntelligence';

export const runtime = 'nodejs';
export const maxDuration = 45;

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return (
        errorResponse ||
        NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 })
      );
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiExtractSyllabus);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const externalAiConsentGiven = formData.get('externalAiConsent') === 'true';

    if (!file) {
      return NextResponse.json({ error: 'No document file was provided.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const validation = validateUploadedDocument(file.name, file.type || '', buffer);

    if (!validation.ok || !validation.kind) {
      return NextResponse.json(
        { error: validation.error || 'Unsupported or invalid document file.' },
        { status: 400 }
      );
    }

    const document = await extractDocumentRecord({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      buffer,
      kind: validation.kind,
      externalAiConsentGiven,
    });

    return NextResponse.json(
      {
        ok: true,
        document,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/xira/workspace/documents] Error:', err);
    return NextResponse.json(
      { error: 'Unable to process the uploaded document safely.' },
      { status: 500 }
    );
  }
}

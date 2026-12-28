/**
 * XPEDITION Phase 7D.7 — Public Certificate Verification API
 *
 * GET /api/certificates/verify?token=<token> (or ?id=<certificateId>)
 * Restricted public disclosure: never leaks student email, userId, or private metadata.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  lookupCertificateInMemory,
  redactCertificateForPublicVerify,
} from '@/lib/courses/certificationEngine';

export async function GET(request: NextRequest) {
  const token = (request.nextUrl.searchParams.get('token') || '').trim();
  const id = (request.nextUrl.searchParams.get('id') || '').trim();
  const lookupKey = token || id;

  if (!lookupKey || lookupKey.length < 6) {
    return NextResponse.json(
      {
        found: false,
        valid: false,
        status: 'not_found',
        error: 'A valid verification token or certificate ID is required.',
      },
      { status: 400 }
    );
  }

  const record = lookupCertificateInMemory(lookupKey);
  const publicView = redactCertificateForPublicVerify(record);

  return NextResponse.json(publicView, { status: publicView.found ? 200 : 404 });
}

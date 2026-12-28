/**
 * XPEDITION Phase 7D.8 + 7D.9 — Campus Ambassador & Admin Review API
 *
 * GET   /api/ambassadors             -> Authenticated learner's ambassador record (or all if ?scope=admin & admin)
 * POST  /api/ambassadors             -> Submit application OR claim referral (with anti-abuse checks)
 * PATCH /api/ambassadors             -> Admin-only approve/reject/suspend OR revoke certificate (strict 403)
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  appendAdminAuditLog,
  createAmbassadorApplication,
  getAmbassadorByUserInMemory,
  isAuthorizedAdmin,
  listAdminAuditLogs,
  listAllAmbassadorsInMemory,
  recordVerifiedReferral,
  reviewAmbassadorApplication,
  saveAmbassadorInMemory,
  type AmbassadorApplication,
} from '@/lib/ambassadors/ambassadorEngine';
import {
  listAllCertificatesInMemory,
  lookupCertificateInMemory,
  registerIssuedCertificateInMemory,
  revokeCertificateRecord,
} from '@/lib/courses/certificationEngine';

export async function GET(request: NextRequest) {
  const supabase = createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const user = authData.user;
  const scope = request.nextUrl.searchParams.get('scope');
  const admin = isAuthorizedAdmin(user.email, user.app_metadata);

  if (scope === 'admin') {
    if (!admin) {
      return NextResponse.json({ error: 'Forbidden: administrator privileges required.' }, { status: 403 });
    }
    return NextResponse.json({
      applications: listAllAmbassadorsInMemory(),
      certificates: listAllCertificatesInMemory(),
      auditLogs: listAdminAuditLogs(),
    });
  }

  let app = getAmbassadorByUserInMemory(user.id);
  if (!app) {
    try {
      const { data: row } = await supabase
        .from('learner_lesson_progress')
        .select('progress_data')
        .eq('user_id', user.id)
        .eq('concept_slug', 'ambassador__profile')
        .maybeSingle();
      const stored = (row?.progress_data as { application?: AmbassadorApplication } | null)?.application;
      if (stored) {
        app = stored;
        saveAmbassadorInMemory(stored);
      }
    } catch {
      // ignore fallback read error
    }
  }

  return NextResponse.json({ application: app, isAdmin: admin });
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return NextResponse.json({ error: 'Please sign in to apply to the Campus Ambassador Program.' }, { status: 401 });
  }

  const user = authData.user;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (body.action === 'record_referral') {
    const referralCode = typeof body.referralCode === 'string' ? body.referralCode.trim().toUpperCase() : '';
    const targetApp = listAllAmbassadorsInMemory().find((a) => a.referralCode === referralCode);
    if (!targetApp) {
      return NextResponse.json({ error: 'Referral code not found.' }, { status: 404 });
    }
    const result = recordVerifiedReferral(targetApp, user.id);
    if (!result.accepted) {
      return NextResponse.json({ error: result.reason, result }, { status: 400 });
    }
    saveAmbassadorInMemory(targetApp);
    return NextResponse.json({ ok: true, result });
  }

  const created = createAmbassadorApplication({
    userId: user.id,
    fullName: String(body.fullName || ''),
    collegeName: String(body.collegeName || ''),
    department: String(body.department || ''),
    yearOfStudy: String(body.yearOfStudy || ''),
    outreachChannel: (['linkedin', 'campus_club', 'workshop', 'other_community'].includes(
      String(body.outreachChannel)
    )
      ? body.outreachChannel
      : 'campus_club') as AmbassadorApplication['outreachChannel'],
    outreachProofUrlOrSummary: String(body.outreachProofUrlOrSummary || ''),
    motivation: String(body.motivation || ''),
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  saveAmbassadorInMemory(created.application);

  let persistedToCloud = false;
  try {
    const { error: upsertErr } = await supabase.from('learner_lesson_progress').upsert(
      {
        user_id: user.id,
        concept_slug: 'ambassador__profile',
        progress_pct: 50,
        completed: false,
        progress_data: {
          kind: 'xpedition_ambassador_v1',
          application: created.application,
          updatedAt: new Date().toISOString(),
        },
      },
      { onConflict: 'user_id,concept_slug' }
    );
    persistedToCloud = !upsertErr;
  } catch {
    persistedToCloud = false;
  }

  return NextResponse.json({
    ok: true,
    application: created.application,
    persistedToCloud,
  });
}

export async function PATCH(request: NextRequest) {
  const supabase = createClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Authentication service is not configured.' }, { status: 503 });
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData?.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const user = authData.user;
  if (!isAuthorizedAdmin(user.email, user.app_metadata)) {
    return NextResponse.json({ error: 'Forbidden: administrator privileges required.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const actorEmail = user.email || user.id;

  if (body.action === 'revoke_certificate') {
    const certId = typeof body.certificateId === 'string' ? body.certificateId.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason : 'Revoked by administrator';
    const existing = lookupCertificateInMemory(certId);
    if (!existing) {
      return NextResponse.json({ error: 'Certificate not found.' }, { status: 404 });
    }
    const revoked = revokeCertificateRecord(existing, reason);
    registerIssuedCertificateInMemory(revoked);
    appendAdminAuditLog({
      actorEmail,
      action: 'revoke_certificate',
      targetId: certId,
      detail: reason,
    });
    return NextResponse.json({ ok: true, certificate: revoked });
  }

  const targetUserId = typeof body.userId === 'string' ? body.userId.trim() : '';
  const decision = body.decision as 'approved' | 'rejected' | 'suspended' | 'under_review';
  const reason = typeof body.reason === 'string' ? body.reason : undefined;

  if (!targetUserId || !['approved', 'rejected', 'suspended', 'under_review'].includes(decision)) {
    return NextResponse.json({ error: 'Valid userId and decision are required.' }, { status: 400 });
  }

  const existing = getAmbassadorByUserInMemory(targetUserId);
  if (!existing) {
    return NextResponse.json({ error: 'Ambassador application not found.' }, { status: 404 });
  }

  const updated = reviewAmbassadorApplication(existing, decision, actorEmail, reason);
  saveAmbassadorInMemory(updated);
  appendAdminAuditLog({
    actorEmail,
    action: `ambassador_${decision}`,
    targetId: updated.ambassadorId,
    detail: reason || `Status changed to ${decision}`,
  });

  return NextResponse.json({ ok: true, application: updated });
}

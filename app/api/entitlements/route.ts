/**
 * XPEDITION Phase 7E.11 — Server-Authoritative Entitlements API
 *
 * GET  /api/entitlements  -> Returns authenticated learner's resolved entitlements (401 if signed out)
 * POST /api/entitlements  -> Admin-only grant or revoke action (strict 403 for non-admins)
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  appendAdminAuditLog,
  isAuthorizedAdmin,
  listAdminAuditLogs,
} from '@/lib/ambassadors/ambassadorEngine';
import {
  createAuthorizedGrant,
  getAllEntitlementGrantsInMemory,
  resolveUserEntitlements,
  revokeEntitlementGrant,
  upsertEntitlementGrantInMemory,
  type EntitlementGrantRecord,
} from '@/lib/entitlements/entitlementEngine';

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
  if (scope === 'admin') {
    if (!isAuthorizedAdmin(user.email, user.app_metadata)) {
      return NextResponse.json({ error: 'Forbidden: administrator privileges required.' }, { status: 403 });
    }
    return NextResponse.json({
      grants: getAllEntitlementGrantsInMemory(),
      auditLogs: listAdminAuditLogs(),
      paymentsEnabled: false,
    });
  }
  const grants = getAllEntitlementGrantsInMemory().filter((g) => g.userId === user.id);

  // Also hydrate any persisted grants from learner_lesson_progress (`entitlement__grants`)
  try {
    const { data: row } = await supabase
      .from('learner_lesson_progress')
      .select('progress_data')
      .eq('user_id', user.id)
      .eq('concept_slug', 'entitlement__grants')
      .maybeSingle();
    const persisted = (row?.progress_data as { grants?: EntitlementGrantRecord[] } | null)?.grants;
    if (Array.isArray(persisted)) {
      for (const g of persisted) {
        if (!grants.some((x) => x.grantId === g.grantId)) {
          grants.push(g);
        }
      }
    }
  } catch {
    // ignore optional cloud hydration fallback
  }

  const resolved = resolveUserEntitlements(user.id, grants);
  return NextResponse.json({
    entitlements: resolved,
    paymentsEnabled: false,
  });
}

export async function POST(request: NextRequest) {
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

  if (body.action === 'revoke') {
    const grantId = String(body.grantId || '').trim();
    const existing = getAllEntitlementGrantsInMemory().find((g) => g.grantId === grantId);
    if (!existing) {
      return NextResponse.json({ error: 'Entitlement grant not found.' }, { status: 404 });
    }
    const revoked = revokeEntitlementGrant(existing, String(body.reason || 'Revoked by admin'));
    upsertEntitlementGrantInMemory(revoked);
    appendAdminAuditLog({
      actorEmail,
      action: 'entitlement_revoke',
      targetId: grantId,
      detail: revoked.revocationReason || 'Revoked',
    });
    return NextResponse.json({ ok: true, grant: revoked });
  }

  const created = createAuthorizedGrant({
    userId: String(body.userId || ''),
    tier: body.tier === 'ambassador_reward' ? 'ambassador_reward' : 'premium_grant',
    source: body.source === 'ambassador_milestone' ? 'ambassador_milestone' : 'admin_promo',
    grantedBy: actorEmail,
    reason: String(body.reason || ''),
    durationDays: Number(body.durationDays || 30),
    idempotencyKey: String(body.idempotencyKey || ''),
    existingGrants: getAllEntitlementGrantsInMemory(),
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 400 });
  }

  if (!created.deduplicated) {
    upsertEntitlementGrantInMemory(created.grant);
    appendAdminAuditLog({
      actorEmail,
      action: 'entitlement_grant',
      targetId: created.grant.grantId,
      detail: `Granted ${created.grant.tier} to ${created.grant.userId} for ${body.durationDays || 30}d`,
    });
  }

  return NextResponse.json({
    ok: true,
    grant: created.grant,
    deduplicated: created.deduplicated,
  });
}

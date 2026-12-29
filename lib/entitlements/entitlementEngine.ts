/**
 * XPEDITION Phase 7E.11 — Server-Authoritative Premium Entitlements Engine
 *
 * Non-Commercial Technical Architecture:
 *   - ZERO real payment collection or billing checkout in Phase 7E.
 *   - ZERO unapproved pricing or subscription periods advertised.
 *   - Supports Free vs Premium feature gates, configurable durations,
 *     strict UTC expiration checks, admin-authorized promotional grants,
 *     Ambassador non-cash reward grants, and replay/abuse prevention.
 */

export type EntitlementTier = 'free' | 'premium_grant' | 'ambassador_reward';

export type EntitlementFeatureKey =
  | 'adaptive_classroom'
  | 'virtual_laboratories'
  | 'code_lab_wasm'
  | 'world_3d'
  | 'xira_standard'
  | 'xira_extended_context'
  | 'priority_course_access'
  | 'passport_share_studio';

export interface EntitlementGrantRecord {
  grantId: string;
  userId: string;
  tier: EntitlementTier;
  source: 'default_free' | 'admin_promo' | 'ambassador_milestone';
  grantedBy: string;
  reason: string;
  idempotencyKey: string;
  startsAt: string;
  expiresAt: string | null; // null = non-expiring (e.g., default free)
  revokedAt?: string;
  revocationReason?: string;
  createdAt: string;
}

export interface ResolvedUserEntitlements {
  userId: string;
  activeTier: EntitlementTier;
  isPremiumActive: boolean;
  expiresAt: string | null;
  features: Record<EntitlementFeatureKey, boolean>;
  paymentsEnabled: false;
  activeGrantId: string | null;
}

const FREE_FEATURES: Record<EntitlementFeatureKey, boolean> = {
  adaptive_classroom: true,
  virtual_laboratories: true,
  code_lab_wasm: true,
  world_3d: true,
  xira_standard: true,
  xira_extended_context: false,
  priority_course_access: false,
  passport_share_studio: true,
};

const PREMIUM_FEATURES: Record<EntitlementFeatureKey, boolean> = {
  adaptive_classroom: true,
  virtual_laboratories: true,
  code_lab_wasm: true,
  world_3d: true,
  xira_standard: true,
  xira_extended_context: true,
  priority_course_access: true,
  passport_share_studio: true,
};

export function isGrantCurrentlyActive(grant: EntitlementGrantRecord, nowMs = Date.now()): boolean {
  if (grant.revokedAt) return false;
  const startMs = Date.parse(grant.startsAt);
  if (Number.isFinite(startMs) && startMs > nowMs) return false;
  if (grant.expiresAt) {
    const expMs = Date.parse(grant.expiresAt);
    if (Number.isFinite(expMs) && expMs <= nowMs) return false;
  }
  return true;
}

export function resolveUserEntitlements(
  userId: string,
  grants: EntitlementGrantRecord[],
  nowMs = Date.now()
): ResolvedUserEntitlements {
  const activePremiumGrants = grants
    .filter((g) => g.userId === userId && g.tier !== 'free' && isGrantCurrentlyActive(g, nowMs))
    .sort((a, b) => {
      const aExp = a.expiresAt ? Date.parse(a.expiresAt) : Number.MAX_SAFE_INTEGER;
      const bExp = b.expiresAt ? Date.parse(b.expiresAt) : Number.MAX_SAFE_INTEGER;
      return bExp - aExp;
    });

  const best = activePremiumGrants[0] || null;
  if (!best) {
    return {
      userId,
      activeTier: 'free',
      isPremiumActive: false,
      expiresAt: null,
      features: { ...FREE_FEATURES },
      paymentsEnabled: false,
      activeGrantId: null,
    };
  }

  return {
    userId,
    activeTier: best.tier,
    isPremiumActive: true,
    expiresAt: best.expiresAt,
    features: { ...PREMIUM_FEATURES },
    paymentsEnabled: false,
    activeGrantId: best.grantId,
  };
}

export function createAuthorizedGrant(params: {
  userId: string;
  tier: 'premium_grant' | 'ambassador_reward';
  source: 'admin_promo' | 'ambassador_milestone';
  grantedBy: string;
  reason: string;
  durationDays: number;
  idempotencyKey: string;
  existingGrants: EntitlementGrantRecord[];
}): { ok: true; grant: EntitlementGrantRecord; deduplicated: boolean } | { ok: false; error: string } {
  const cleanUser = params.userId.trim();
  const cleanKey = params.idempotencyKey.trim();
  if (!cleanUser) return { ok: false, error: 'Target userId is required.' };
  if (!cleanKey || cleanKey.length < 4) return { ok: false, error: 'idempotencyKey is required.' };
  if (!Number.isFinite(params.durationDays) || params.durationDays < 1 || params.durationDays > 365) {
    return { ok: false, error: 'durationDays must be between 1 and 365.' };
  }

  // Idempotent replay protection
  const duplicate = params.existingGrants.find(
    (g) => g.userId === cleanUser && g.idempotencyKey === cleanKey
  );
  if (duplicate) {
    return { ok: true, grant: duplicate, deduplicated: true };
  }

  const now = new Date();
  const expires = new Date(now.getTime() + Math.floor(params.durationDays) * 86400_000);
  const grant: EntitlementGrantRecord = {
    grantId: `XP-ENT-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random()
      .toString(36)
      .slice(2, 8)
      .toUpperCase()}`,
    userId: cleanUser,
    tier: params.tier,
    source: params.source,
    grantedBy: params.grantedBy,
    reason: params.reason.trim() || 'Authorized XPEDITION grant',
    idempotencyKey: cleanKey,
    startsAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    createdAt: now.toISOString(),
  };

  return { ok: true, grant, deduplicated: false };
}

export function revokeEntitlementGrant(
  grant: EntitlementGrantRecord,
  reason: string
): EntitlementGrantRecord {
  return {
    ...grant,
    revokedAt: new Date().toISOString(),
    revocationReason: reason.trim() || 'Revoked by administrator',
  };
}

// In-process store for immediate preview/dev evaluation (backed by Supabase Migration 014 once approved)
const entGlobal = globalThis as unknown as {
  __xpeditionEntitlementGrants?: EntitlementGrantRecord[];
};

export function getAllEntitlementGrantsInMemory(): EntitlementGrantRecord[] {
  if (!entGlobal.__xpeditionEntitlementGrants) {
    entGlobal.__xpeditionEntitlementGrants = [];
  }
  return entGlobal.__xpeditionEntitlementGrants;
}

export function upsertEntitlementGrantInMemory(grant: EntitlementGrantRecord): void {
  const list = getAllEntitlementGrantsInMemory();
  const idx = list.findIndex((g) => g.grantId === grant.grantId);
  if (idx >= 0) list[idx] = grant;
  else list.unshift(grant);
}

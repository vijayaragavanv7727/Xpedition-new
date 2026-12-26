/**
 * XPEDITION Phase 4.1 — Unified XPEDITION ID Identity Contract
 *
 * Establishes Supabase `auth.users(id)` UUID as the single canonical XPEDITION ID
 * shared across:
 *   1. XPEDITION adaptive learning platform (web)
 *   2. XIRA standalone AI assistant
 *   3. XPEDITION World browser game
 *   4. Future Godot-based Android game
 *   5. Future standalone desktop game
 *
 * Enforces safe identity normalization and verified-email account-linking rules.
 */

export type XpeditionProductId =
  | 'xpedition_web'
  | 'xira_ai'
  | 'xpedition_world'
  | 'xpedition_android_godot'
  | 'xpedition_desktop';

export const XPEDITION_SUPPORTED_PRODUCTS: readonly XpeditionProductId[] = [
  'xpedition_web',
  'xira_ai',
  'xpedition_world',
  'xpedition_android_godot',
  'xpedition_desktop',
] as const;

export type XpeditionAuthProvider = 'google' | 'email' | 'apple' | 'unknown';

export interface SupabaseUserLike {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  last_sign_in_at?: string | null;
  created_at?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
  identities?: Array<{
    provider?: string;
    identity_data?: Record<string, unknown>;
  }> | null;
}

export interface XpeditionIdentity {
  /** Canonical cross-product UUID (`auth.users.id`). */
  xpeditionId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string;
  avatarUrl: string | null;
  primaryProvider: XpeditionAuthProvider;
  linkedProviders: string[];
  lastSignInAt: string | null;
  supportedProducts: readonly XpeditionProductId[];
}

export interface IdentityLinkEvaluation {
  allowed: boolean;
  reason:
    | 'verified_email_match'
    | 'unverified_existing_email'
    | 'unverified_incoming_email'
    | 'email_mismatch'
    | 'missing_email';
}

function normalizeProvider(raw: unknown): XpeditionAuthProvider {
  if (typeof raw !== 'string') return 'unknown';
  const lower = raw.trim().toLowerCase();
  if (lower === 'google') return 'google';
  if (lower === 'email') return 'email';
  if (lower === 'apple') return 'apple';
  return 'unknown';
}

/**
 * Safely extracts a learner display name from Supabase + Google OAuth metadata.
 */
export function extractUserDisplayName(user: SupabaseUserLike): string {
  const meta = user.user_metadata || {};
  const candidates = [
    meta.display_name,
    meta.full_name,
    meta.name,
    meta.given_name,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim().slice(0, 80);
    }
  }
  if (typeof user.email === 'string' && user.email.includes('@')) {
    const local = user.email.split('@')[0]?.trim();
    if (local) return local.slice(0, 80);
  }
  return 'Learner';
}

/**
 * Safely extracts an HTTPS avatar URL (e.g., Google profile photo) while rejecting
 * non-HTTPS or scriptable URLs.
 */
export function extractUserAvatarUrl(user: SupabaseUserLike): string | null {
  const meta = user.user_metadata || {};
  const raw =
    typeof meta.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta.picture === 'string'
        ? meta.picture
        : null;
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Maps a Supabase authenticated user into the canonical cross-product XPEDITION ID.
 */
export function deriveXpeditionIdentity(user: SupabaseUserLike): XpeditionIdentity {
  const appMeta = user.app_metadata || {};
  const primaryProvider = normalizeProvider(appMeta.provider);

  const providersSet = new Set<string>();
  if (primaryProvider !== 'unknown') providersSet.add(primaryProvider);
  if (Array.isArray(appMeta.providers)) {
    for (const p of appMeta.providers) {
      if (typeof p === 'string' && p.trim()) providersSet.add(p.trim().toLowerCase());
    }
  }
  if (Array.isArray(user.identities)) {
    for (const id of user.identities) {
      if (typeof id?.provider === 'string' && id.provider.trim()) {
        providersSet.add(id.provider.trim().toLowerCase());
      }
    }
  }

  const emailVerified = Boolean(
    user.email_confirmed_at ||
      (user.user_metadata && user.user_metadata.email_verified === true) ||
      primaryProvider === 'google'
  );

  return {
    xpeditionId: user.id,
    email: typeof user.email === 'string' && user.email.trim() ? user.email.trim() : null,
    emailVerified,
    displayName: extractUserDisplayName(user),
    avatarUrl: extractUserAvatarUrl(user),
    primaryProvider,
    linkedProviders: Array.from(providersSet).sort(),
    lastSignInAt: user.last_sign_in_at ?? null,
    supportedProducts: XPEDITION_SUPPORTED_PRODUCTS,
  };
}

/**
 * Enforces safe account-linking policy:
 * NEVER merge or link an incoming provider onto an existing account unless BOTH
 * emails exist, match case-insensitively, AND both sides are cryptographically
 * verified. Prevents pre-hijacking via unverified email signups.
 */
export function evaluateIdentityLinkSafety(
  existingAccount: { email?: string | null; emailVerified: boolean },
  incomingIdentity: { provider: string; email?: string | null; emailVerified: boolean }
): IdentityLinkEvaluation {
  const existingEmail = existingAccount.email?.trim().toLowerCase() || '';
  const incomingEmail = incomingIdentity.email?.trim().toLowerCase() || '';

  if (!existingEmail || !incomingEmail) {
    return { allowed: false, reason: 'missing_email' };
  }
  if (existingEmail !== incomingEmail) {
    return { allowed: false, reason: 'email_mismatch' };
  }
  if (!existingAccount.emailVerified) {
    return { allowed: false, reason: 'unverified_existing_email' };
  }
  if (!incomingIdentity.emailVerified) {
    return { allowed: false, reason: 'unverified_incoming_email' };
  }
  return { allowed: true, reason: 'verified_email_match' };
}

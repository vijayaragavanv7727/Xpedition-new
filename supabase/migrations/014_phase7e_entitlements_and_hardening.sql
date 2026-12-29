-- =============================================================================
-- XPEDITION Phase 7E — Additive Migration 014
-- Server-Authoritative Premium Entitlements & Ambassador Eligibility Config
--
-- IMPORTANT:
--   * Strictly additive; zero real payment billing tables activated.
--   * DO NOT apply to hosted Supabase without explicit owner authorization.
--   * Rehearsed in isolated local Docker PostgreSQL 16.
-- =============================================================================

BEGIN;

-- 1. Server-Authoritative User Entitlement Grants (Free / Promo / Ambassador Rewards)
CREATE TABLE IF NOT EXISTS public.user_entitlement_grants (
  grant_id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL CHECK (tier IN ('free', 'premium_grant', 'ambassador_reward')),
  source TEXT NOT NULL CHECK (source IN ('default_free', 'admin_promo', 'ambassador_milestone')),
  granted_by TEXT NOT NULL,
  reason TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_entitlement_grants_user_active
  ON public.user_entitlement_grants(user_id, expires_at)
  WHERE revoked_at IS NULL;

-- 2. Configurable Ambassador Eligibility Settings (preserves Phase 7D-R course prerequisite)
CREATE TABLE IF NOT EXISTS public.ambassador_eligibility_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  require_course_completion BOOLEAN NOT NULL DEFAULT TRUE,
  minimum_completed_courses INTEGER NOT NULL DEFAULT 1 CHECK (minimum_completed_courses >= 0),
  referral_threshold INTEGER NOT NULL DEFAULT 5 CHECK (referral_threshold >= 1),
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.ambassador_eligibility_config (id, require_course_completion, minimum_completed_courses, referral_threshold, updated_by)
VALUES (1, TRUE, 1, 5, 'phase_7e_seed')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- Row-Level Security (RLS)
-- =============================================================================
ALTER TABLE public.user_entitlement_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ambassador_eligibility_config ENABLE ROW LEVEL SECURITY;

-- Learners can only read their own entitlement grants (mutations are server/admin-only)
CREATE POLICY entitlement_grants_owner_select ON public.user_entitlement_grants
  FOR SELECT USING (auth.uid() = user_id);

-- Eligibility configuration is readable by authenticated users, writable only by service role
CREATE POLICY ambassador_eligibility_read ON public.ambassador_eligibility_config
  FOR SELECT USING (true);

COMMIT;

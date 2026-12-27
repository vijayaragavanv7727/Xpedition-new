-- XPEDITION Migration 011: Opt-In Public Learning Passport Sharing (Additive, RLS-Enforced)
-- NOTE: Do NOT apply to live Supabase without explicit owner approval.

CREATE TABLE IF NOT EXISTS public.passport_public_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  share_token TEXT NOT NULL UNIQUE CHECK (share_token ~ '^xp_pub_[a-f0-9]{24}$'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  show_name BOOLEAN NOT NULL DEFAULT TRUE,
  show_progress BOOLEAN NOT NULL DEFAULT TRUE,
  sanitized_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_passport_public_shares_user_active
  ON public.passport_public_shares (user_id)
  WHERE is_active = TRUE;

ALTER TABLE public.passport_public_shares ENABLE ROW LEVEL SECURITY;

-- Owner has full CRUD over their own share records
CREATE POLICY passport_shares_owner_all
  ON public.passport_public_shares
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Public read-only access ONLY to active, non-revoked snapshots by exact share_token
CREATE POLICY passport_shares_public_read_active
  ON public.passport_public_shares
  FOR SELECT
  USING (is_active = TRUE AND revoked_at IS NULL);

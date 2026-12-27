-- XPEDITION Migration 011: Opt-In Public Learning Passport Sharing (Hardened, Zero-Enumeration RLS)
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

-- Restrict direct table access: anon CANNOT query or enumerate passport_public_shares
REVOKE ALL ON public.passport_public_shares FROM PUBLIC;
REVOKE ALL ON public.passport_public_shares FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.passport_public_shares TO authenticated;

-- Owner has full CRUD over their own share records ONLY
DROP POLICY IF EXISTS passport_shares_owner_all ON public.passport_public_shares;
CREATE POLICY passport_shares_owner_all
  ON public.passport_public_shares
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Drop any legacy broad public read policy to prevent direct table enumeration
DROP POLICY IF EXISTS passport_shares_public_read_active ON public.passport_public_shares;

-- Hardened exact-token lookup RPC (prevents enumeration, pins search_path, returns sanitized snapshot ONLY)
CREATE OR REPLACE FUNCTION public.get_public_passport_by_token(p_token TEXT)
RETURNS TABLE (
  share_token TEXT,
  sanitized_snapshot JSONB,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_token IS NULL OR p_token !~ '^xp_pub_[a-f0-9]{24}$' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT s.share_token, s.sanitized_snapshot, s.updated_at
  FROM public.passport_public_shares s
  WHERE s.share_token = p_token
    AND s.is_active = TRUE
    AND s.revoked_at IS NULL
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_passport_by_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_passport_by_token(TEXT) TO anon, authenticated;

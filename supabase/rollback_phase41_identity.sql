-- =============================================================================
-- XPEDITION Phase 4.1 — Rollback for Migration 008 (XPEDITION Identity)
-- =============================================================================
-- Reverses 20261227_008_phase41_xpedition_identity.sql cleanly without
-- affecting existing user accounts or Phase 0–4 tables.
-- =============================================================================

DROP FUNCTION IF EXISTS public.xp_delete_user_data_v1();
DROP FUNCTION IF EXISTS public.xp_ensure_profile_v1(TEXT, TEXT, TEXT);

-- Restore original handle_new_user() definition from supabase/schema.sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    updated_at = NOW();

  INSERT INTO public.users (id, email, display_name, created_at)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NOW()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS last_sign_in_at,
  DROP COLUMN IF EXISTS auth_provider,
  DROP COLUMN IF EXISTS avatar_url;

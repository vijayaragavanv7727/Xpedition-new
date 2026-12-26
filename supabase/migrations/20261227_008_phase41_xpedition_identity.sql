-- =============================================================================
-- XPEDITION Phase 4.1 — Migration 008: Unified XPEDITION ID Identity Hardening
-- =============================================================================
-- Additive, idempotent, zero-downtime migration:
--   1. Extends `public.profiles` with optional Google/cross-product metadata
--      (`avatar_url`, `auth_provider`, `last_sign_in_at`).
--   2. Hardens `public.handle_new_user()` so Google OAuth `full_name`/`name`/
--      `avatar_url`/`picture` populate cleanly and neither null emails nor
--      pre-existing email rows can crash signup or create duplicate profiles.
--   3. Adds `public.xp_ensure_profile_v1()` for idempotent, caller-scoped
--      profile reconciliation (`auth.uid()` only).
--   4. Adds `public.xp_delete_user_data_v1()` for atomic, caller-scoped erasure
--      of all learner data across Phase 0–4 tables (zero IDOR; anon revoked).
-- =============================================================================

-- 1. Strictly additive columns on public.profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS auth_provider TEXT DEFAULT 'email',
  ADD COLUMN IF NOT EXISTS last_sign_in_at TIMESTAMPTZ;

-- 2. Harden handle_new_user() trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_display_name TEXT;
  v_raw_avatar TEXT;
  v_avatar_url TEXT;
  v_provider TEXT;
  v_safe_email TEXT;
BEGIN
  v_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Learner'
  );

  v_raw_avatar := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data->>'avatar_url'), ''),
    NULLIF(trim(NEW.raw_user_meta_data->>'picture'), '')
  );

  IF v_raw_avatar IS NOT NULL AND v_raw_avatar ~* '^https://' THEN
    v_avatar_url := v_raw_avatar;
  ELSE
    v_avatar_url := NULL;
  END IF;

  v_provider := COALESCE(
    NULLIF(trim(to_jsonb(NEW)->'raw_app_meta_data'->>'provider'), ''),
    'email'
  );

  v_safe_email := COALESCE(
    NULLIF(trim(NEW.email), ''),
    NEW.id::text || '@no-email.xpedition.local'
  );

  INSERT INTO public.profiles (
    id, email, display_name, avatar_url, auth_provider, last_sign_in_at, created_at, updated_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_display_name,
    v_avatar_url,
    v_provider,
    NOW(),
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = COALESCE(EXCLUDED.email, public.profiles.email),
    display_name = COALESCE(NULLIF(public.profiles.display_name, ''), EXCLUDED.display_name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    auth_provider = COALESCE(EXCLUDED.auth_provider, public.profiles.auth_provider),
    last_sign_in_at = NOW(),
    updated_at = NOW();

  INSERT INTO public.users (id, email, display_name, created_at)
  VALUES (
    NEW.id,
    v_safe_email,
    v_display_name,
    NOW()
  )
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- Ensure trigger remains attached idempotently
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Caller-scoped idempotent profile reconciliation RPC
CREATE OR REPLACE FUNCTION public.xp_ensure_profile_v1(
  p_display_name TEXT DEFAULT NULL,
  p_avatar_url TEXT DEFAULT NULL,
  p_auth_provider TEXT DEFAULT NULL
)
RETURNS public.profiles AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.profiles;
  v_clean_avatar TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_avatar_url IS NOT NULL AND trim(p_avatar_url) ~* '^https://' THEN
    v_clean_avatar := trim(p_avatar_url);
  ELSE
    v_clean_avatar := NULL;
  END IF;

  INSERT INTO public.profiles (
    id, display_name, avatar_url, auth_provider, last_sign_in_at, created_at, updated_at
  )
  VALUES (
    v_uid,
    COALESCE(NULLIF(trim(p_display_name), ''), 'Learner'),
    v_clean_avatar,
    COALESCE(NULLIF(trim(p_auth_provider), ''), 'email'),
    NOW(),
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name = COALESCE(NULLIF(trim(p_display_name), ''), public.profiles.display_name),
    avatar_url = COALESCE(v_clean_avatar, public.profiles.avatar_url),
    auth_provider = COALESCE(NULLIF(trim(p_auth_provider), ''), public.profiles.auth_provider),
    last_sign_in_at = NOW(),
    updated_at = NOW()
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.xp_ensure_profile_v1(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_ensure_profile_v1(TEXT, TEXT, TEXT) TO authenticated, service_role;

-- 4. Caller-scoped atomic user-data erasure RPC (no p_user_id parameter -> zero IDOR)
CREATE OR REPLACE FUNCTION public.xp_delete_user_data_v1()
RETURNS JSONB AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_tables_cleared INT := 0;
  v_tbl TEXT;
  v_col_type TEXT;
  v_user_id_tables TEXT[] := ARRAY[
    'learner_recommendations',
    'learner_misconceptions',
    'learner_revision_schedules',
    'learner_concept_mastery',
    'learner_evidence_events',
    'learner_lesson_progress',
    'xira_generative_image_jobs',
    'xira_private_image_uploads',
    'classroom_telemetry',
    'classroom_sessions',
    'xira_memories',
    'attempts',
    'quest_attempts',
    'served_questions',
    'user_module_progress',
    'mastery',
    'goals',
    'learner_profile',
    'study_sessions',
    'reward_arms',
    'game_state',
    'world_state',
    'passport_snapshots',
    'experiment_assignments',
    'assessments',
    'feedback',
    'guild_members',
    'matchmaking_queue'
  ];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  FOREACH v_tbl IN ARRAY v_user_id_tables LOOP
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      SELECT atttypid::regtype::text INTO v_col_type
      FROM pg_attribute
      WHERE attrelid = to_regclass('public.' || v_tbl)
        AND attname = 'user_id'
        AND NOT attisdropped;

      IF v_col_type = 'uuid' THEN
        EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', v_tbl) USING v_uid;
        v_tables_cleared := v_tables_cleared + 1;
      ELSIF v_col_type IS NOT NULL THEN
        EXECUTE format('DELETE FROM public.%I WHERE user_id = $1', v_tbl) USING v_uid::text;
        v_tables_cleared := v_tables_cleared + 1;
      END IF;
    END IF;
  END LOOP;

  IF to_regclass('public.peer_quests') IS NOT NULL THEN
    DELETE FROM public.peer_quests WHERE author_user_id = v_uid;
    v_tables_cleared := v_tables_cleared + 1;
  END IF;

  IF to_regclass('public.raid_sessions') IS NOT NULL THEN
    DELETE FROM public.raid_sessions WHERE player1_id = v_uid OR player2_id = v_uid;
    v_tables_cleared := v_tables_cleared + 1;
  END IF;

  DELETE FROM public.profiles WHERE id = v_uid;
  DELETE FROM public.users WHERE id = v_uid;
  v_tables_cleared := v_tables_cleared + 2;

  RETURN jsonb_build_object(
    'deleted_user_id', v_uid,
    'tables_cleared', v_tables_cleared
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.xp_delete_user_data_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_delete_user_data_v1() TO authenticated, service_role;

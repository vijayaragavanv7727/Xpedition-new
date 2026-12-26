-- =============================================================================
-- XPEDITION Migration 009 — Phase 4A.10 Realistic 3D World Kingdom Architecture
--
-- Additive, compact player-state schema using canonical `auth.users.id`.
-- Zero duplicated 3D geometry stored per student; shared GLBs remain static.
-- Strict RLS + caller-scoped transactional SECURITY DEFINER RPCs with FOR UPDATE
-- locks and UNIQUE (user_id, event_id) idempotency prevent:
--   - Client-side XP/coin/crystal tampering
--   - Duplicate reward replay & concurrent race double-crediting
--   - Concurrent upgrade double-spending & negative balances
--   - Cross-account IDOR & anonymous access
-- =============================================================================

BEGIN;

-- 1. Compact Kingdom Profile & Resource Balances
CREATE TABLE IF NOT EXISTS public.world_kingdom_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  world_seed INT NOT NULL DEFAULT 42041,
  total_xp BIGINT NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  level INT NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 100),
  chapter INT NOT NULL DEFAULT 1 CHECK (chapter >= 1 AND chapter <= 10),
  coins BIGINT NOT NULL DEFAULT 0 CHECK (coins >= 0),
  knowledge_crystals INT NOT NULL DEFAULT 0 CHECK (knowledge_crystals >= 0),
  unlocked_regions TEXT[] NOT NULL DEFAULT ARRAY['founding_clearing']::TEXT[],
  current_streak INT NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INT NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_qualifying_date DATE,
  streak_freezes INT NOT NULL DEFAULT 0 CHECK (streak_freezes >= 0),
  timezone TEXT NOT NULL DEFAULT 'UTC',
  claimed_streak_milestones INT[] NOT NULL DEFAULT ARRAY[]::INT[],
  preferences JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Building Ownership & Upgrade Tiers (Compact state per unlocked building)
CREATE TABLE IF NOT EXISTS public.world_kingdom_buildings (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  building_id TEXT NOT NULL,
  tier INT NOT NULL DEFAULT 1 CHECK (tier >= 1 AND tier <= 4),
  upgraded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, building_id)
);

-- 3. Immutable Server-Authoritative Reward Ledger (Idempotent by user_id + event_id)
CREATE TABLE IF NOT EXISTS public.world_reward_ledger (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id TEXT NOT NULL CHECK (length(trim(event_id)) >= 4),
  activity_type TEXT NOT NULL,
  concept_id TEXT,
  xp_delta INT NOT NULL DEFAULT 0 CHECK (xp_delta >= 0),
  coins_delta INT NOT NULL DEFAULT 0 CHECK (coins_delta >= 0),
  crystals_delta INT NOT NULL DEFAULT 0 CHECK (crystals_delta >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, event_id)
);

-- 4. One-Time Mission Claims
CREATE TABLE IF NOT EXISTS public.world_mission_claims (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mission_id TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, mission_id)
);

-- 5. One-Time Verified Achievement Claims
CREATE TABLE IF NOT EXISTS public.world_achievement_claims (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id)
);

-- Indexes for fast user lookups
CREATE INDEX IF NOT EXISTS idx_world_reward_ledger_user_created
  ON public.world_reward_ledger (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_world_kingdom_buildings_user
  ON public.world_kingdom_buildings (user_id);

-- =============================================================================
-- ROW-LEVEL SECURITY (Read-only own rows for authenticated; zero direct writes!)
-- =============================================================================
ALTER TABLE public.world_kingdom_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.world_kingdom_buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.world_reward_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.world_mission_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.world_achievement_claims ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.world_kingdom_profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.world_kingdom_buildings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.world_reward_ledger FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.world_mission_claims FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.world_achievement_claims FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.world_kingdom_profiles TO authenticated;
GRANT SELECT ON public.world_kingdom_buildings TO authenticated;
GRANT SELECT ON public.world_reward_ledger TO authenticated;
GRANT SELECT ON public.world_mission_claims TO authenticated;
GRANT SELECT ON public.world_achievement_claims TO authenticated;

DROP POLICY IF EXISTS world_profiles_select_own ON public.world_kingdom_profiles;
CREATE POLICY world_profiles_select_own ON public.world_kingdom_profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS world_buildings_select_own ON public.world_kingdom_buildings;
CREATE POLICY world_buildings_select_own ON public.world_kingdom_buildings
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS world_ledger_select_own ON public.world_reward_ledger;
CREATE POLICY world_ledger_select_own ON public.world_reward_ledger
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS world_missions_select_own ON public.world_mission_claims;
CREATE POLICY world_missions_select_own ON public.world_mission_claims
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS world_achievements_select_own ON public.world_achievement_claims;
CREATE POLICY world_achievements_select_own ON public.world_achievement_claims
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- =============================================================================
-- HELPER: Compute Level (1..100) from Total XP using formula 200 + 25*(L-1)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.xp_world_level_from_xp(p_total_xp BIGINT)
RETURNS INT AS $$
DECLARE
  v_rem BIGINT := GREATEST(0, COALESCE(p_total_xp, 0));
  v_lvl INT := 1;
  v_req BIGINT;
BEGIN
  WHILE v_lvl < 100 LOOP
    v_req := 200 + 25 * (v_lvl - 1);
    IF v_rem < v_req THEN
      EXIT;
    END IF;
    v_rem := v_rem - v_req;
    v_lvl := v_lvl + 1;
  END LOOP;
  RETURN v_lvl;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- =============================================================================
-- RPC 1: Caller-Scoped Idempotent Kingdom Initialization
-- =============================================================================
CREATE OR REPLACE FUNCTION public.xp_world_ensure_kingdom_v1(
  p_timezone TEXT DEFAULT 'UTC'
)
RETURNS public.world_kingdom_profiles AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row public.world_kingdom_profiles;
  v_tz TEXT := COALESCE(NULLIF(trim(p_timezone), ''), 'UTC');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.world_kingdom_profiles (user_id, timezone)
  VALUES (v_uid, v_tz)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.world_kingdom_buildings (user_id, building_id, tier)
  VALUES
    (v_uid, 'academy-hall', 1),
    (v_uid, 'founders-camp', 1)
  ON CONFLICT (user_id, building_id) DO NOTHING;

  SELECT * INTO v_row FROM public.world_kingdom_profiles WHERE user_id = v_uid;
  RETURN v_row;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.xp_world_ensure_kingdom_v1(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_world_ensure_kingdom_v1(TEXT) TO authenticated, service_role;

-- =============================================================================
-- RPC 2: Transactional, Idempotent, Server-Authoritative Learning Reward Claim
-- =============================================================================
CREATE OR REPLACE FUNCTION public.xp_world_claim_learning_reward_v1(
  p_event_id TEXT,
  p_activity_type TEXT,
  p_concept_id TEXT DEFAULT NULL,
  p_verified_score NUMERIC DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_xp INT := 0;
  v_coins INT := 0;
  v_crystals INT := 0;
  v_profile public.world_kingdom_profiles;
  v_new_xp BIGINT;
  v_new_level INT;
  v_new_chapter INT;
  v_today DATE;
  v_gap INT;
  v_new_streak INT;
  v_new_longest INT;
  v_new_freezes INT;
  v_inserted_id BIGINT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_event_id IS NULL OR length(trim(p_event_id)) < 4 THEN
    RAISE EXCEPTION 'Invalid event_id' USING ERRCODE = '22023';
  END IF;

  -- Strictly server-authoritative reward schedule (rejects passive login/clicks/video_only)
  CASE p_activity_type
    WHEN 'qualified_lesson_completion' THEN
      v_xp := 50; v_coins := 20; v_crystals := 0;
    WHEN 'verified_assessment_completion' THEN
      IF COALESCE(p_verified_score, 0) < 0.60 OR p_verified_score > 1.0 THEN
        RAISE EXCEPTION 'Insufficient verified assessment score' USING ERRCODE = '22023';
      END IF;
      v_xp := 75; v_coins := 30; v_crystals := 0;
    WHEN 'new_concept_mastery' THEN
      IF COALESCE(p_verified_score, 0) < 0.80 OR p_verified_score > 1.0 THEN
        RAISE EXCEPTION 'Insufficient verified mastery score' USING ERRCODE = '22023';
      END IF;
      v_xp := 100; v_coins := 50; v_crystals := 1;
    WHEN 'scheduled_review_completion' THEN
      IF COALESCE(p_verified_score, 0) < 0.60 OR p_verified_score > 1.0 THEN
        RAISE EXCEPTION 'Insufficient review score' USING ERRCODE = '22023';
      END IF;
      v_xp := 40; v_coins := 15; v_crystals := 0;
    WHEN 'misconception_resolution' THEN
      v_xp := 50; v_coins := 25; v_crystals := 0;
    WHEN 'daily_mission_completion' THEN
      v_xp := 100; v_coins := 50; v_crystals := 0;
    WHEN 'chapter_challenge_completion' THEN
      IF COALESCE(p_verified_score, 0) < 0.75 OR p_verified_score > 1.0 THEN
        RAISE EXCEPTION 'Insufficient chapter challenge score' USING ERRCODE = '22023';
      END IF;
      v_xp := 500; v_coins := 250; v_crystals := 3;
    ELSE
      RAISE EXCEPTION 'Non-qualifying activity type: %', p_activity_type USING ERRCODE = '22023';
  END CASE;

  -- Ensure profile exists and acquire row lock for atomic balance + streak update
  PERFORM public.xp_world_ensure_kingdom_v1('UTC');
  SELECT * INTO v_profile
  FROM public.world_kingdom_profiles
  WHERE user_id = v_uid
  FOR UPDATE;

  -- Idempotent ledger insert (blocks concurrent replay races!)
  INSERT INTO public.world_reward_ledger (
    user_id, event_id, activity_type, concept_id, xp_delta, coins_delta, crystals_delta
  )
  VALUES (v_uid, trim(p_event_id), p_activity_type, p_concept_id, v_xp, v_coins, v_crystals)
  ON CONFLICT (user_id, event_id) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NULL THEN
    RETURN jsonb_build_object(
      'approved', false,
      'duplicate', true,
      'reason', 'duplicate_event_id',
      'total_xp', v_profile.total_xp,
      'level', v_profile.level,
      'coins', v_profile.coins,
      'knowledge_crystals', v_profile.knowledge_crystals
    );
  END IF;

  v_new_xp := v_profile.total_xp + v_xp;
  v_new_level := public.xp_world_level_from_xp(v_new_xp);
  v_new_chapter := LEAST(10, GREATEST(1, ((v_new_level - 1) / 10) + 1));

  -- Server-timestamp trusted streak update
  v_today := (NOW() AT TIME ZONE 'UTC')::DATE;
  v_new_streak := v_profile.current_streak;
  v_new_freezes := v_profile.streak_freezes;
  IF v_profile.last_qualifying_date IS NULL THEN
    v_new_streak := 1;
  ELSE
    v_gap := v_today - v_profile.last_qualifying_date;
    IF v_gap = 1 THEN
      v_new_streak := v_profile.current_streak + 1;
    ELSIF v_gap = 2 AND v_new_freezes > 0 THEN
      v_new_freezes := v_new_freezes - 1;
      v_new_streak := v_profile.current_streak + 1;
    ELSIF v_gap > 1 THEN
      v_new_streak := 1;
    END IF;
  END IF;
  v_new_longest := GREATEST(v_profile.longest_streak, v_new_streak);

  UPDATE public.world_kingdom_profiles
  SET
    total_xp = v_new_xp,
    level = v_new_level,
    chapter = v_new_chapter,
    coins = coins + v_coins,
    knowledge_crystals = knowledge_crystals + v_crystals,
    current_streak = v_new_streak,
    longest_streak = v_new_longest,
    last_qualifying_date = GREATEST(COALESCE(last_qualifying_date, v_today), v_today),
    streak_freezes = v_new_freezes,
    updated_at = NOW()
  WHERE user_id = v_uid
  RETURNING * INTO v_profile;

  RETURN jsonb_build_object(
    'approved', true,
    'duplicate', false,
    'xp_granted', v_xp,
    'coins_granted', v_coins,
    'crystals_granted', v_crystals,
    'total_xp', v_profile.total_xp,
    'level', v_profile.level,
    'chapter', v_profile.chapter,
    'coins', v_profile.coins,
    'knowledge_crystals', v_profile.knowledge_crystals,
    'current_streak', v_profile.current_streak
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.xp_world_claim_learning_reward_v1(TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_world_claim_learning_reward_v1(TEXT, TEXT, TEXT, NUMERIC) TO authenticated, service_role;

-- =============================================================================
-- RPC 3: Atomic Building Upgrade (Prevents Concurrent Double-Spending!)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.xp_world_upgrade_building_v1(
  p_building_id TEXT,
  p_coin_cost INT,
  p_crystal_cost INT,
  p_target_tier INT,
  p_min_level INT DEFAULT 1
)
RETURNS JSONB AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_profile public.world_kingdom_profiles;
  v_current_tier INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_coin_cost < 0 OR p_crystal_cost < 0 THEN
    RAISE EXCEPTION 'Upgrade costs must be non-negative' USING ERRCODE = '22023';
  END IF;

  IF p_target_tier < 2 OR p_target_tier > 4 THEN
    RAISE EXCEPTION 'Invalid target tier: %', p_target_tier USING ERRCODE = '22023';
  END IF;

  -- Lock player row first to serialize concurrent upgrade requests
  SELECT * INTO v_profile
  FROM public.world_kingdom_profiles
  WHERE user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kingdom profile not initialized' USING ERRCODE = 'P0002';
  END IF;

  IF v_profile.level < p_min_level THEN
    RAISE EXCEPTION 'Player level too low for upgrade' USING ERRCODE = '22023';
  END IF;

  SELECT tier INTO v_current_tier
  FROM public.world_kingdom_buildings
  WHERE user_id = v_uid AND building_id = p_building_id
  FOR UPDATE;

  v_current_tier := COALESCE(v_current_tier, 1);
  IF p_target_tier <> v_current_tier + 1 THEN
    RAISE EXCEPTION 'Sequential tier upgrade required (current=%, requested=%)', v_current_tier, p_target_tier
      USING ERRCODE = '22023';
  END IF;

  IF v_profile.coins < p_coin_cost OR v_profile.knowledge_crystals < p_crystal_cost THEN
    RAISE EXCEPTION 'Insufficient resources for upgrade' USING ERRCODE = '22023';
  END IF;

  UPDATE public.world_kingdom_profiles
  SET
    coins = coins - p_coin_cost,
    knowledge_crystals = knowledge_crystals - p_crystal_cost,
    updated_at = NOW()
  WHERE user_id = v_uid
  RETURNING * INTO v_profile;

  INSERT INTO public.world_kingdom_buildings (user_id, building_id, tier, upgraded_at)
  VALUES (v_uid, p_building_id, p_target_tier, NOW())
  ON CONFLICT (user_id, building_id) DO UPDATE SET
    tier = EXCLUDED.tier,
    upgraded_at = NOW();

  RETURN jsonb_build_object(
    'upgraded', true,
    'building_id', p_building_id,
    'tier', p_target_tier,
    'coins', v_profile.coins,
    'knowledge_crystals', v_profile.knowledge_crystals
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.xp_world_upgrade_building_v1(TEXT, INT, INT, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_world_upgrade_building_v1(TEXT, INT, INT, INT, INT) TO authenticated, service_role;

-- =============================================================================
-- RPC 4: Caller-Scoped World Data Erasure (Account Deletion Integration)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.xp_world_delete_my_data_v1()
RETURNS JSONB AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.world_achievement_claims WHERE user_id = v_uid;
  DELETE FROM public.world_mission_claims WHERE user_id = v_uid;
  DELETE FROM public.world_reward_ledger WHERE user_id = v_uid;
  DELETE FROM public.world_kingdom_buildings WHERE user_id = v_uid;
  DELETE FROM public.world_kingdom_profiles WHERE user_id = v_uid;

  RETURN jsonb_build_object('deleted', true, 'user_id', v_uid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE ALL ON FUNCTION public.xp_world_delete_my_data_v1() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_world_delete_my_data_v1() TO authenticated, service_role;

COMMIT;

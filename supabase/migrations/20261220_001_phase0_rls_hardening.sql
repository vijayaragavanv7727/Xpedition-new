-- =============================================================================
-- XPEDITION Phase 0 Migration: RLS & Security Hardening
-- Migration ID: 20261220_001_phase0_rls_hardening.sql
-- Scope: Narrowly scoped idempotent RLS/security remediation for 6 audit gaps.
--
-- IMPORTANT: Test locally against PostgreSQL (npm run test:rls) before
-- applying to production Supabase project `trkiwjifuaaeitvyxwpb`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Pin search_path on SECURITY DEFINER trigger function handle_new_user()
-- -----------------------------------------------------------------------------
ALTER FUNCTION public.handle_new_user() SET search_path = public, pg_temp;

-- -----------------------------------------------------------------------------
-- 2. Prevent self-approval privilege escalation on public.peer_quests
--    (Authors may draft/edit/delete ONLY unapproved quests with plays = 0;
--     only authenticated users may view approved peer quests.)
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view approved peer quests" ON public.peer_quests;
DROP POLICY IF EXISTS "Authors can manage own peer quests" ON public.peer_quests;
DROP POLICY IF EXISTS "Authenticated users can view approved peer quests" ON public.peer_quests;
DROP POLICY IF EXISTS "Authors can insert unapproved peer quests" ON public.peer_quests;
DROP POLICY IF EXISTS "Authors can update own unapproved peer quests" ON public.peer_quests;
DROP POLICY IF EXISTS "Authors can delete own unapproved peer quests" ON public.peer_quests;

CREATE POLICY "Authenticated users can view approved peer quests" ON public.peer_quests
  FOR SELECT USING (
    auth.role() = 'authenticated'
    AND (approved = TRUE OR auth.uid() = author_user_id)
  );

CREATE POLICY "Authors can insert unapproved peer quests" ON public.peer_quests
  FOR INSERT WITH CHECK (
    auth.uid() = author_user_id
    AND COALESCE(approved, FALSE) = FALSE
    AND COALESCE(plays, 0) = 0
  );

CREATE POLICY "Authors can update own unapproved peer quests" ON public.peer_quests
  FOR UPDATE
  USING (auth.uid() = author_user_id AND approved = FALSE)
  WITH CHECK (
    auth.uid() = author_user_id
    AND approved = FALSE
    AND COALESCE(plays, 0) = 0
  );

CREATE POLICY "Authors can delete own unapproved peer quests" ON public.peer_quests
  FOR DELETE USING (auth.uid() = author_user_id AND approved = FALSE);

-- -----------------------------------------------------------------------------
-- 3. Restrict public.guild_members SELECT to actual co-members only
--    (Uses SECURITY DEFINER helper with pinned search_path to avoid RLS recursion.)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_guild_member(p_guild_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.guild_members gm
     WHERE gm.guild_id = p_guild_id
       AND gm.user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_guild_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_guild_member(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION public.is_guild_member(UUID) TO authenticated;

DROP POLICY IF EXISTS "Guild members can view co-members" ON public.guild_members;
CREATE POLICY "Guild members can view co-members" ON public.guild_members
  FOR SELECT USING (
    auth.uid() = user_id OR public.is_guild_member(guild_id)
  );

-- -----------------------------------------------------------------------------
-- 4. Prevent arbitrary player2_id targeting & reassignment on public.raid_sessions
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_raid_participant_reassignment()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.player1_id IS DISTINCT FROM OLD.player1_id
     OR NEW.player2_id IS DISTINCT FROM OLD.player2_id THEN
    RAISE EXCEPTION 'raid session participants cannot be reassigned'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_raid_participant_reassignment ON public.raid_sessions;
CREATE TRIGGER trg_prevent_raid_participant_reassignment
  BEFORE UPDATE ON public.raid_sessions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_raid_participant_reassignment();

DROP POLICY IF EXISTS "Participants can view and manage own raid sessions" ON public.raid_sessions;
DROP POLICY IF EXISTS "Participants can view own raid sessions" ON public.raid_sessions;
DROP POLICY IF EXISTS "Player1 can create valid raid sessions" ON public.raid_sessions;
DROP POLICY IF EXISTS "Participants can update own raid sessions" ON public.raid_sessions;
DROP POLICY IF EXISTS "Player1 can delete own raid sessions" ON public.raid_sessions;

CREATE POLICY "Participants can view own raid sessions" ON public.raid_sessions
  FOR SELECT USING (auth.uid() = player1_id OR auth.uid() = player2_id);

CREATE POLICY "Player1 can create valid raid sessions" ON public.raid_sessions
  FOR INSERT WITH CHECK (
    auth.uid() = player1_id
    AND (
      (COALESCE(is_ai_partner, FALSE) = TRUE AND player2_id = auth.uid())
      OR EXISTS (
        SELECT 1
          FROM public.matchmaking_queue q
         WHERE q.user_id = player2_id
           AND q.status = 'queued'
      )
    )
  );

CREATE POLICY "Participants can update own raid sessions" ON public.raid_sessions
  FOR UPDATE
  USING (auth.uid() = player1_id OR auth.uid() = player2_id)
  WITH CHECK (auth.uid() = player1_id OR auth.uid() = player2_id);

CREATE POLICY "Player1 can delete own raid sessions" ON public.raid_sessions
  FOR DELETE USING (auth.uid() = player1_id);

-- -----------------------------------------------------------------------------
-- 5. Harden public.feedback against anonymous table flooding
--    (Require authenticated session + bounded body length, rating & route checks.)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'feedback_body_length_check'
  ) THEN
    ALTER TABLE public.feedback
      ADD CONSTRAINT feedback_body_length_check
      CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'feedback_rating_range_check'
  ) THEN
    ALTER TABLE public.feedback
      ADD CONSTRAINT feedback_rating_range_check
      CHECK (rating IS NULL OR rating BETWEEN 1 AND 5) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'feedback_route_length_check'
  ) THEN
    ALTER TABLE public.feedback
      ADD CONSTRAINT feedback_route_length_check
      CHECK (route IS NULL OR char_length(route) <= 256) NOT VALID;
  END IF;
END;
$$;

DROP POLICY IF EXISTS "Anyone can submit feedback" ON public.feedback;
DROP POLICY IF EXISTS "Authenticated users can submit bounded feedback" ON public.feedback;
CREATE POLICY "Authenticated users can submit bounded feedback" ON public.feedback
  FOR INSERT WITH CHECK (
    auth.role() = 'authenticated'
    AND char_length(btrim(body)) BETWEEN 1 AND 2000
    AND (rating IS NULL OR rating BETWEEN 1 AND 5)
    AND (route IS NULL OR char_length(route) <= 256)
  );

-- -----------------------------------------------------------------------------
-- 6. Add owner-only DELETE policies on classroom_telemetry & generation_jobs
--    (Guarded with to_regclass so additive rollout succeeds when optional tables are absent.)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.classroom_telemetry') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can delete own classroom telemetry" ON public.classroom_telemetry;
    CREATE POLICY "Users can delete own classroom telemetry" ON public.classroom_telemetry
      FOR DELETE USING (auth.uid() = user_id);
  END IF;

  IF to_regclass('public.generation_jobs') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Users can delete own generation jobs" ON public.generation_jobs;
    CREATE POLICY "Users can delete own generation jobs" ON public.generation_jobs
      FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 7. Support up to 24-hour (86400s) free-tier daily quota windows in xp_rate_limit_hit
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.xp_rate_limit_hit(p_bucket TEXT, p_window_seconds INT, p_max INT)
RETURNS TABLE (allowed BOOLEAN, hits INT, reset_at TIMESTAMPTZ)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_count INT;
  v_oldest TIMESTAMPTZ;
  v_window INTERVAL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_bucket IS NULL OR p_bucket !~ '^[a-z0-9_.:-]{1,64}$'
     OR p_window_seconds IS NULL OR p_window_seconds < 1 OR p_window_seconds > 86400
     OR p_max IS NULL OR p_max < 1 OR p_max > 10000 THEN
    RAISE EXCEPTION 'invalid rate limit arguments' USING ERRCODE = '22023';
  END IF;
  v_window := make_interval(secs => p_window_seconds);

  PERFORM pg_advisory_xact_lock(hashtext(v_uid::TEXT || ':' || p_bucket));

  DELETE FROM public.rate_limit_hits
   WHERE user_id = v_uid AND bucket = p_bucket AND hit_at <= clock_timestamp() - v_window;

  SELECT COUNT(*)::INT, MIN(hit_at) INTO v_count, v_oldest
    FROM public.rate_limit_hits
   WHERE user_id = v_uid AND bucket = p_bucket;

  IF v_count >= p_max THEN
    RETURN QUERY SELECT FALSE, v_count, v_oldest + v_window;
    RETURN;
  END IF;

  INSERT INTO public.rate_limit_hits (user_id, bucket, hit_at) VALUES (v_uid, p_bucket, clock_timestamp());
  RETURN QUERY SELECT TRUE, v_count + 1, COALESCE(v_oldest, clock_timestamp()) + v_window;
END;
$$;

REVOKE ALL ON FUNCTION public.xp_rate_limit_hit(TEXT, INT, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.xp_rate_limit_hit(TEXT, INT, INT) FROM anon;
GRANT EXECUTE ON FUNCTION public.xp_rate_limit_hit(TEXT, INT, INT) TO authenticated;

COMMIT;

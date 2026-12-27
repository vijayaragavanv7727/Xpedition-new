-- ============================================================================
-- XPEDITION Phase 4.6 — PostgreSQL Query Performance & Cache Retention (007)
-- Target Supabase Project: trkiwjifuaaeitvyxwpb
-- Strictly additive: modifies ZERO tables, columns, or RLS policies.
-- Do NOT execute against live production without a verified backup & approval.
-- ============================================================================

-- 1. Composite indexes for hot learner classroom & adaptive mastery read paths
DO $$
BEGIN
  IF to_regclass('public.classroom_sessions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_classroom_sessions_user_updated
      ON public.classroom_sessions (user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_classroom_sessions_user_concept
      ON public.classroom_sessions (user_id, concept_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_learner_evidence_user_occurred
  ON public.learner_evidence_events (user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_learner_mastery_user_pmastery
  ON public.learner_concept_mastery (user_id, p_mastery ASC);

-- 2. Cache expiration indexes to support bounded TTL pruning without Seq Scans
CREATE INDEX IF NOT EXISTS idx_xira_multimedia_expires
  ON public.xira_multimedia_resources (expires_at);

CREATE INDEX IF NOT EXISTS idx_xira_expl_cache_expires
  ON public.xira_explanation_cache (expires_at);

CREATE INDEX IF NOT EXISTS idx_xira_public_gen_expires
  ON public.xira_public_generated_visuals (expires_at);

CREATE INDEX IF NOT EXISTS idx_xira_gen_jobs_expires
  ON public.xira_generative_image_jobs (expires_at);

CREATE INDEX IF NOT EXISTS idx_xira_private_uploads_expires
  ON public.xira_private_image_uploads (expires_at);

-- 3. Bounded service_role-only cache retention pruner (prevents unbounded growth)
CREATE OR REPLACE FUNCTION public.xp_prune_expired_caches_v1(p_limit INTEGER DEFAULT 500)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cap INTEGER := GREATEST(1, LEAST(COALESCE(p_limit, 500), 5000));
  v_mm INTEGER := 0;
  v_expl INTEGER := 0;
  v_pub_gen INTEGER := 0;
  v_uploads INTEGER := 0;
  v_recs INTEGER := 0;
BEGIN
  WITH doomed AS (
    SELECT resource_id FROM public.xira_multimedia_resources
    WHERE expires_at <= NOW()
    ORDER BY expires_at ASC
    LIMIT v_cap
  )
  DELETE FROM public.xira_multimedia_resources t USING doomed d WHERE t.resource_id = d.resource_id;
  GET DIAGNOSTICS v_mm = ROW_COUNT;

  WITH doomed AS (
    SELECT cache_key FROM public.xira_explanation_cache
    WHERE expires_at <= NOW()
    ORDER BY expires_at ASC
    LIMIT v_cap
  )
  DELETE FROM public.xira_explanation_cache t USING doomed d WHERE t.cache_key = d.cache_key;
  GET DIAGNOSTICS v_expl = ROW_COUNT;

  WITH doomed AS (
    SELECT cache_key FROM public.xira_public_generated_visuals
    WHERE expires_at <= NOW()
    ORDER BY expires_at ASC
    LIMIT v_cap
  )
  DELETE FROM public.xira_public_generated_visuals t USING doomed d WHERE t.cache_key = d.cache_key;
  GET DIAGNOSTICS v_pub_gen = ROW_COUNT;

  WITH doomed AS (
    SELECT upload_token FROM public.xira_private_image_uploads
    WHERE expires_at <= NOW()
    ORDER BY expires_at ASC
    LIMIT v_cap
  )
  DELETE FROM public.xira_private_image_uploads t USING doomed d WHERE t.upload_token = d.upload_token;
  GET DIAGNOSTICS v_uploads = ROW_COUNT;

  WITH doomed AS (
    SELECT id FROM public.learner_recommendations
    WHERE expires_at <= NOW()
    ORDER BY expires_at ASC
    LIMIT v_cap
  )
  DELETE FROM public.learner_recommendations t USING doomed d WHERE t.id = d.id;
  GET DIAGNOSTICS v_recs = ROW_COUNT;

  RETURN jsonb_build_object(
    'multimedia_pruned', v_mm,
    'explanations_pruned', v_expl,
    'public_generated_pruned', v_pub_gen,
    'private_uploads_pruned', v_uploads,
    'recommendations_pruned', v_recs
  );
END;
$$;

REVOKE ALL ON FUNCTION public.xp_prune_expired_caches_v1(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.xp_prune_expired_caches_v1(INTEGER) TO service_role;

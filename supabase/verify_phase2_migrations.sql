-- ============================================================================
-- XPEDITION Phase 2A — Pre-Migration & Post-Migration Verification Queries
-- Target Supabase Project: trkiwjifuaaeitvyxwpb (READ-ONLY VERIFICATION)
-- Run Section 1 BEFORE applying migrations 001 -> 002 -> 003.
-- Run Section 2 AFTER applying migrations 001 -> 002 -> 003.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECTION 1: PRE-MIGRATION CHECKS (Data Preservation & Baseline Snapshot)
-- ----------------------------------------------------------------------------
SELECT current_database() AS db_name, current_user AS active_role, NOW() AS checked_at;

SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Record existing row counts prior to migration for post-migration preservation check
SELECT
  (SELECT count(*) FROM public.profiles) AS profiles_count,
  (SELECT count(*) FROM public.classroom_sessions) AS classroom_sessions_count,
  (SELECT count(*) FROM public.classroom_telemetry) AS classroom_telemetry_count;

-- ----------------------------------------------------------------------------
-- SECTION 2: POST-MIGRATION CHECKS (RLS, Tables, Indexes & Security Definer RPCs)
-- ----------------------------------------------------------------------------
-- 2.1 Verify all 12 Phase 1 + Phase 2 tables exist and have RLS ENABLED
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'concepts',
    'concept_aliases',
    'generated_lesson_versions',
    'lesson_generation_runs',
    'learner_lesson_progress',
    'xira_explanation_cache',
    'xira_model_registry',
    'xira_visual_assets',
    'xira_knowledge_sources',
    'xira_knowledge_chunks',
    'xira_retrieval_cache',
    'xira_model_evaluations'
  )
ORDER BY tablename;

-- 2.2 Verify zero public tables have RLS disabled unexpectedly
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
  AND rowsecurity = FALSE
ORDER BY tablename;

-- 2.3 Verify curated-protection SECURITY DEFINER RPCs exist
SELECT proname, prosecdef
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND proname IN (
    'xp_upsert_generated_lesson',
    'xp_cache_xira_explanation',
    'xp_upsert_xira_visual_asset'
  )
ORDER BY proname;

-- 2.4 Verify single-flight deduplication partial unique index exists
SELECT indexname, tablename
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'idx_lesson_gen_runs_active_dedup',
    'idx_xira_visual_assets_concept_step',
    'idx_xira_visual_assets_hash',
    'idx_xira_model_evals_owner'
  )
ORDER BY indexname;

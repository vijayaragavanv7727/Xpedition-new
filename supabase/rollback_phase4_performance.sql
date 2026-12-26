-- ============================================================================
-- XPEDITION Phase 4.6 — Rollback for Migration 007 (Performance Indexes & Pruner)
-- Drops ONLY objects created by Migration 007; preserves all Phase 0–3A.2 data.
-- ============================================================================

DROP FUNCTION IF EXISTS public.xp_prune_expired_caches_v1(INTEGER);

DROP INDEX IF EXISTS public.idx_classroom_sessions_user_updated;
DROP INDEX IF EXISTS public.idx_classroom_sessions_user_concept;
DROP INDEX IF EXISTS public.idx_learner_evidence_user_occurred;
DROP INDEX IF EXISTS public.idx_learner_mastery_user_pmastery;
DROP INDEX IF EXISTS public.idx_xira_multimedia_expires;
DROP INDEX IF EXISTS public.idx_xira_expl_cache_expires;
DROP INDEX IF EXISTS public.idx_xira_public_gen_expires;
DROP INDEX IF EXISTS public.idx_xira_gen_jobs_expires;
DROP INDEX IF EXISTS public.idx_xira_private_uploads_expires;

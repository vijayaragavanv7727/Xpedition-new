-- ============================================================================
-- XPEDITION Phase 3A.2 — Rollback Script for Migration 006 (Generative Images)
-- Removes ONLY Phase 3A.2 tables & RPC without touching Phase 0–3A.1 tables.
-- ============================================================================

DROP FUNCTION IF EXISTS public.xp_cancel_generative_image_job_v1(TEXT);
DROP TABLE IF EXISTS public.xira_public_generated_visuals;
DROP TABLE IF EXISTS public.xira_private_image_uploads;
DROP TABLE IF EXISTS public.xira_generative_image_jobs;

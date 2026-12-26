-- ============================================================================
-- XPEDITION Phase 3 — Rollback Script for Migration 004 (Adaptive Mastery)
-- Removes ONLY Phase 3 additive tables, trigger, and RPC without touching
-- Phase 0, Phase 1, or Phase 2 tables.
-- ============================================================================

DROP FUNCTION IF EXISTS public.xp_record_engagement_evidence_v1(TEXT, TEXT, TEXT, SMALLINT, JSONB);
DROP TRIGGER IF EXISTS trg_prevent_prerequisite_cycle ON public.concept_prerequisites;
DROP FUNCTION IF EXISTS public.xp_prevent_prerequisite_cycle();

DROP TABLE IF EXISTS public.learner_recommendations;
DROP TABLE IF EXISTS public.learner_misconceptions;
DROP TABLE IF EXISTS public.learner_revision_schedules;
DROP TABLE IF EXISTS public.learner_concept_mastery;
DROP TABLE IF EXISTS public.learner_evidence_events;
DROP TABLE IF EXISTS public.concept_prerequisites;

-- ============================================================================
-- XPEDITION Phase 3A.1 — Rollback Script for Migration 005 (Multimedia Cache)
-- Removes ONLY Phase 3A.1 tables and RPC without touching Phase 0–3 tables.
-- ============================================================================

DROP FUNCTION IF EXISTS public.xp_upsert_multimedia_resource_v1(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, TEXT, INTEGER, TEXT, INTEGER
);

DROP TABLE IF EXISTS public.xira_multimedia_provider_quota;
DROP TABLE IF EXISTS public.xira_multimedia_resources;

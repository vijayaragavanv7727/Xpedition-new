-- =============================================================================
-- XPEDITION Phase 7E — Rollback for Migration 014
-- =============================================================================

BEGIN;

DROP TABLE IF EXISTS public.ambassador_eligibility_config CASCADE;
DROP TABLE IF EXISTS public.user_entitlement_grants CASCADE;

COMMIT;

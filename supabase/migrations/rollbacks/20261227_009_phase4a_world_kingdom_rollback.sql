-- =============================================================================
-- Rollback for Migration 009 — Phase 4A.10 Realistic 3D World Kingdom Architecture
-- Safe, additive rollback that leaves Migrations 001–008 and learning data intact.
-- =============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.xp_world_delete_my_data_v1();
DROP FUNCTION IF EXISTS public.xp_world_upgrade_building_v1(TEXT, INT, INT, INT, INT);
DROP FUNCTION IF EXISTS public.xp_world_claim_learning_reward_v1(TEXT, TEXT, TEXT, NUMERIC);
DROP FUNCTION IF EXISTS public.xp_world_ensure_kingdom_v1(TEXT);
DROP FUNCTION IF EXISTS public.xp_world_level_from_xp(BIGINT);

DROP TABLE IF EXISTS public.world_achievement_claims;
DROP TABLE IF EXISTS public.world_mission_claims;
DROP TABLE IF EXISTS public.world_reward_ledger;
DROP TABLE IF EXISTS public.world_kingdom_buildings;
DROP TABLE IF EXISTS public.world_kingdom_profiles;

COMMIT;

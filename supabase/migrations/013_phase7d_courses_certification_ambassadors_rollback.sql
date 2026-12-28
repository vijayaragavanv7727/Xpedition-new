-- =============================================================================
-- XPEDITION Phase 7D — Rollback for Migration 013
-- Safely removes only the additive Phase 7D tables without touching Phases 0-7C.
-- =============================================================================

BEGIN;

DROP TABLE IF EXISTS public.admin_audit_logs CASCADE;
DROP TABLE IF EXISTS public.ambassador_referrals CASCADE;
DROP TABLE IF EXISTS public.ambassador_applications CASCADE;
DROP TABLE IF EXISTS public.issued_certificates CASCADE;
DROP TABLE IF EXISTS public.course_assessment_attempts CASCADE;
DROP TABLE IF EXISTS public.course_enrollments CASCADE;
DROP TABLE IF EXISTS public.course_lessons CASCADE;
DROP TABLE IF EXISTS public.course_modules CASCADE;
DROP TABLE IF EXISTS public.courses CASCADE;

COMMIT;

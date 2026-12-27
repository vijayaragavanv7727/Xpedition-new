-- Rollback for XPEDITION Migration 011: Opt-In Public Learning Passport Sharing
DROP POLICY IF EXISTS passport_shares_public_read_active ON public.passport_public_shares;
DROP POLICY IF EXISTS passport_shares_owner_all ON public.passport_public_shares;
DROP INDEX IF EXISTS idx_passport_public_shares_user_active;
DROP TABLE IF EXISTS public.passport_public_shares;

-- ==============================================================================
-- Rollback for Migration 010 (Phase 4B.1 XIRA Workspace)
-- ==============================================================================
DROP TRIGGER IF EXISTS trg_xira_messages_touch_conv ON public.xira_messages;
DROP FUNCTION IF EXISTS public.xp_touch_xira_conversation();
DROP TABLE IF EXISTS public.xira_generated_artifacts CASCADE;
DROP TABLE IF EXISTS public.xira_research_sources CASCADE;
DROP TABLE IF EXISTS public.xira_document_chunks CASCADE;
DROP TABLE IF EXISTS public.xira_documents CASCADE;
DROP TABLE IF EXISTS public.xira_messages CASCADE;
DROP TABLE IF EXISTS public.xira_conversations CASCADE;

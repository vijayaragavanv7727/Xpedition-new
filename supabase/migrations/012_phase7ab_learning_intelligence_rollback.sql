-- Rollback for 012_phase7ab_learning_intelligence.sql
DROP POLICY IF EXISTS "k2r_evidence_owner_select" ON public.knowledge_to_reality_evidence;
DROP POLICY IF EXISTS "fsrs_review_cards_owner_all" ON public.fsrs_review_cards;
DROP TABLE IF EXISTS public.knowledge_to_reality_evidence;
DROP TABLE IF EXISTS public.fsrs_review_cards;

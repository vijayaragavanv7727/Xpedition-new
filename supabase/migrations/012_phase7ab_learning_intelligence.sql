-- ============================================================================
-- XPEDITION Phase 7A + 7B — Optional Additive Learning Intelligence Schema
-- Migration: 012_phase7ab_learning_intelligence.sql
--
-- SAFETY NOTE:
-- All Phase 7A + 7B features work seamlessly against the existing 60-table
-- hosted schema (001-011). This optional migration adds dedicated persistence
-- tables for FSRS-4.5 review logs and Knowledge-to-Reality practical gates.
-- DO NOT apply to live hosted Supabase without explicit owner approval.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.fsrs_review_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'new' CHECK (state IN ('new', 'learning', 'review', 'relearning')),
  stability DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (stability >= 0 AND stability <= 365),
  difficulty DOUBLE PRECISION NOT NULL DEFAULT 5 CHECK (difficulty >= 1 AND difficulty <= 10),
  reps INTEGER NOT NULL DEFAULT 0 CHECK (reps >= 0),
  lapses INTEGER NOT NULL DEFAULT 0 CHECK (lapses >= 0),
  scheduled_days INTEGER NOT NULL DEFAULT 0 CHECK (scheduled_days >= 0),
  last_reviewed_at TIMESTAMPTZ,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, concept_slug)
);

CREATE TABLE IF NOT EXISTS public.knowledge_to_reality_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mapping_id TEXT NOT NULL,
  concept_slug TEXT NOT NULL,
  practical_experiment_id TEXT NOT NULL,
  verified_mastery_at_unlock DOUBLE PRECISION NOT NULL CHECK (verified_mastery_at_unlock >= 0 AND verified_mastery_at_unlock <= 1),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, mapping_id)
);

CREATE INDEX IF NOT EXISTS idx_fsrs_review_cards_user_due
  ON public.fsrs_review_cards (user_id, next_review_at);

CREATE INDEX IF NOT EXISTS idx_k2r_evidence_user
  ON public.knowledge_to_reality_evidence (user_id, concept_slug);

ALTER TABLE public.fsrs_review_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_to_reality_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fsrs_review_cards_owner_all" ON public.fsrs_review_cards;
CREATE POLICY "fsrs_review_cards_owner_all"
  ON public.fsrs_review_cards
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "k2r_evidence_owner_select" ON public.knowledge_to_reality_evidence;
CREATE POLICY "k2r_evidence_owner_select"
  ON public.knowledge_to_reality_evidence
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

REVOKE ALL ON public.fsrs_review_cards FROM anon;
REVOKE ALL ON public.knowledge_to_reality_evidence FROM anon;

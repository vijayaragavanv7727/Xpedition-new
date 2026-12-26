-- ============================================================================
-- XPEDITION Phase 3 — Adaptive Mastery & Personalized Learning Migration (004)
-- Target Supabase Project: trkiwjifuaaeitvyxwpb
-- Strictly additive: modifies ZERO existing Phase 0 / Phase 1 / Phase 2 tables.
-- Do NOT execute against live production without a verified backup & approval.
-- ============================================================================

-- 1. Concept Prerequisites DAG (shared public educational metadata, cycle-protected)
CREATE TABLE IF NOT EXISTS public.concept_prerequisites (
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  prerequisite_slug TEXT NOT NULL CHECK (prerequisite_slug ~ '^[a-z0-9_]{2,80}$'),
  required_mastery NUMERIC(4,3) NOT NULL DEFAULT 0.650 CHECK (required_mastery >= 0.100 AND required_mastery <= 0.990),
  subject TEXT NOT NULL DEFAULT 'General',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (concept_slug, prerequisite_slug),
  CONSTRAINT chk_no_self_prerequisite CHECK (concept_slug <> prerequisite_slug)
);

CREATE INDEX IF NOT EXISTS idx_concept_prereqs_prereq
  ON public.concept_prerequisites (prerequisite_slug);

-- Prevent cycles in concept_prerequisites via recursive CTE trigger
CREATE OR REPLACE FUNCTION public.xp_prevent_prerequisite_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_has_cycle BOOLEAN;
BEGIN
  WITH RECURSIVE walk(node) AS (
    SELECT NEW.prerequisite_slug
    UNION
    SELECT cp.prerequisite_slug
    FROM public.concept_prerequisites cp
    JOIN walk w ON cp.concept_slug = w.node
  )
  SELECT EXISTS (SELECT 1 FROM walk WHERE node = NEW.concept_slug) INTO v_has_cycle;

  IF v_has_cycle THEN
    RAISE EXCEPTION 'Prerequisite cycle detected involving % -> %', NEW.concept_slug, NEW.prerequisite_slug
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.xp_prevent_prerequisite_cycle() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_prevent_prerequisite_cycle ON public.concept_prerequisites;
CREATE TRIGGER trg_prevent_prerequisite_cycle
  BEFORE INSERT OR UPDATE ON public.concept_prerequisites
  FOR EACH ROW EXECUTE FUNCTION public.xp_prevent_prerequisite_cycle();

-- 2. Learner Evidence Events (append-only, idempotent per user)
CREATE TABLE IF NOT EXISTS public.learner_evidence_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  event_type TEXT NOT NULL CHECK (event_type IN (
    'lesson_started',
    'lesson_completed',
    'question_attempted',
    'question_correct',
    'question_incorrect',
    'hint_requested',
    'concept_revised',
    'assessment_completed',
    'misconception_identified',
    'mastery_reassessed'
  )),
  evidence_strength TEXT NOT NULL CHECK (evidence_strength IN (
    'weak_engagement',
    'verified_assessment',
    'diagnostic_signal'
  )),
  idempotency_key TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 6 AND 128),
  provenance TEXT NOT NULL DEFAULT 'classroom' CHECK (provenance IN (
    'classroom',
    'adaptive_assessment',
    'spaced_revision',
    'xira_tutor',
    'server_reassessment'
  )),
  question_id TEXT,
  difficulty TEXT CHECK (difficulty IS NULL OR difficulty IN ('beginner', 'intermediate', 'advanced')),
  hints_used SMALLINT NOT NULL DEFAULT 0 CHECK (hints_used >= 0 AND hints_used <= 10),
  response_time_ms INTEGER CHECK (response_time_ms IS NULL OR (response_time_ms >= 0 AND response_time_ms <= 3600000)),
  misconception_code TEXT,
  server_graded BOOLEAN NOT NULL DEFAULT FALSE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_learner_evidence_idempotency UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_learner_evidence_user_concept
  ON public.learner_evidence_events (user_id, concept_slug, occurred_at DESC);

-- 3. Learner Concept Mastery (server-authoritative BKT state)
CREATE TABLE IF NOT EXISTS public.learner_concept_mastery (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  p_mastery NUMERIC(6,5) NOT NULL DEFAULT 0.15000 CHECK (p_mastery >= 0.01000 AND p_mastery <= 0.99000),
  state TEXT NOT NULL DEFAULT 'not_started' CHECK (state IN (
    'not_started',
    'emerging',
    'developing',
    'proficient',
    'mastered',
    'revision_required'
  )),
  evidence_confidence NUMERIC(5,4) NOT NULL DEFAULT 0.0000 CHECK (evidence_confidence >= 0 AND evidence_confidence <= 1),
  verified_attempts INTEGER NOT NULL DEFAULT 0 CHECK (verified_attempts >= 0),
  verified_correct INTEGER NOT NULL DEFAULT 0 CHECK (verified_correct >= 0),
  verified_incorrect INTEGER NOT NULL DEFAULT 0 CHECK (verified_incorrect >= 0),
  unique_correct_question_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  weak_engagement_count INTEGER NOT NULL DEFAULT 0 CHECK (weak_engagement_count >= 0),
  hint_count INTEGER NOT NULL DEFAULT 0 CHECK (hint_count >= 0),
  bkt_params JSONB NOT NULL DEFAULT '{"pL0":0.15,"pT":0.18,"pG":0.22,"pS":0.10,"calibrationStatus":"initial_heuristic_uncalibrated"}'::jsonb,
  last_verified_at TIMESTAMPTZ,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, concept_slug)
);

CREATE INDEX IF NOT EXISTS idx_learner_mastery_user_state
  ON public.learner_concept_mastery (user_id, state);

-- 4. Learner Revision Schedules (UTC spaced-repetition state)
CREATE TABLE IF NOT EXISTS public.learner_revision_schedules (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  stability_days NUMERIC(6,2) NOT NULL DEFAULT 1.00 CHECK (stability_days >= 0.50 AND stability_days <= 180.00),
  difficulty_factor NUMERIC(4,2) NOT NULL DEFAULT 5.00 CHECK (difficulty_factor >= 1.00 AND difficulty_factor <= 10.00),
  repetitions INTEGER NOT NULL DEFAULT 0 CHECK (repetitions >= 0),
  lapses INTEGER NOT NULL DEFAULT 0 CHECK (lapses >= 0),
  last_reviewed_at TIMESTAMPTZ,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day'),
  last_rewarded_date_utc DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, concept_slug)
);

CREATE INDEX IF NOT EXISTS idx_learner_revision_due
  ON public.learner_revision_schedules (user_id, next_review_at ASC);

-- 5. Learner Misconceptions (corroborated & resolvable conceptual errors)
CREATE TABLE IF NOT EXISTS public.learner_misconceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  misconception_code TEXT NOT NULL CHECK (misconception_code ~ '^[a-z0-9_]{3,64}$'),
  category TEXT NOT NULL DEFAULT 'conceptual_gap',
  description TEXT NOT NULL,
  remediation_strategy TEXT NOT NULL,
  supporting_evidence_ids TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  corroborating_count SMALLINT NOT NULL DEFAULT 1 CHECK (corroborating_count >= 1),
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.400 CHECK (confidence >= 0 AND confidence <= 1),
  status TEXT NOT NULL DEFAULT 'suspected' CHECK (status IN ('suspected', 'active', 'resolved')),
  first_observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  CONSTRAINT uq_learner_misconception_code UNIQUE (user_id, concept_slug, misconception_code)
);

CREATE INDEX IF NOT EXISTS idx_learner_misconceptions_active
  ON public.learner_misconceptions (user_id, status, concept_slug);

-- 6. Learner Recommendations Snapshot (explainable ranked recommendations)
CREATE TABLE IF NOT EXISTS public.learner_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  action_type TEXT NOT NULL CHECK (action_type IN (
    'learn_prerequisite',
    'remediate_misconception',
    'spaced_revision',
    'practice_assessment',
    'advance_next'
  )),
  recommended_difficulty TEXT NOT NULL CHECK (recommended_difficulty IN ('beginner', 'intermediate', 'advanced')),
  priority_score NUMERIC(6,2) NOT NULL CHECK (priority_score >= 0 AND priority_score <= 100),
  reason_code TEXT NOT NULL,
  explanation TEXT NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_learner_recommendations_user
  ON public.learner_recommendations (user_id, priority_score DESC, generated_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (Strictly Enforced — Zero Cross-User Leakage & Anti-Tamper)
-- ============================================================================

ALTER TABLE public.concept_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_evidence_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_concept_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_revision_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_misconceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_recommendations ENABLE ROW LEVEL SECURITY;

-- concept_prerequisites: authenticated read-only; writes strictly service-role/admin
DROP POLICY IF EXISTS concept_prereqs_auth_read ON public.concept_prerequisites;
CREATE POLICY concept_prereqs_auth_read
  ON public.concept_prerequisites FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND concept_slug IS NOT NULL);

-- learner_evidence_events: strict owner read only (inserts validated through RPC / service-role)
DROP POLICY IF EXISTS learner_evidence_owner_select ON public.learner_evidence_events;
CREATE POLICY learner_evidence_owner_select
  ON public.learner_evidence_events FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- learner_concept_mastery: strict owner read only (prevents direct client mastery spoofing!)
DROP POLICY IF EXISTS learner_mastery_owner_select ON public.learner_concept_mastery;
CREATE POLICY learner_mastery_owner_select
  ON public.learner_concept_mastery FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- learner_revision_schedules: strict owner read only (prevents direct schedule/reward tampering!)
DROP POLICY IF EXISTS learner_revision_owner_select ON public.learner_revision_schedules;
CREATE POLICY learner_revision_owner_select
  ON public.learner_revision_schedules FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- learner_misconceptions: strict owner read only
DROP POLICY IF EXISTS learner_misconceptions_owner_select ON public.learner_misconceptions;
CREATE POLICY learner_misconceptions_owner_select
  ON public.learner_misconceptions FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- learner_recommendations: strict owner read & dismiss/delete only
DROP POLICY IF EXISTS learner_recommendations_owner_select ON public.learner_recommendations;
CREATE POLICY learner_recommendations_owner_select
  ON public.learner_recommendations FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS learner_recommendations_owner_delete ON public.learner_recommendations;
CREATE POLICY learner_recommendations_owner_delete
  ON public.learner_recommendations FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ============================================================================
-- VALIDATED SECURITY DEFINER RPC: Weak Engagement Evidence Recording
-- ============================================================================
-- Allows authenticated clients to log non-graded engagement signals idempotently
-- without EVER permitting direct mastery inflation or forged server_graded=true.

CREATE OR REPLACE FUNCTION public.xp_record_engagement_evidence_v1(
  p_concept_slug TEXT,
  p_event_type TEXT,
  p_idempotency_key TEXT,
  p_hints_used SMALLINT DEFAULT 0,
  p_metadata JSONB DEFAULT '{}'::jsonb
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_event_id UUID;
  v_hints SMALLINT := GREATEST(0, LEAST(10, COALESCE(p_hints_used, 0)));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_event_type NOT IN ('lesson_started', 'lesson_completed', 'question_attempted', 'hint_requested') THEN
    RAISE EXCEPTION 'Only non-graded engagement events may be recorded via client RPC' USING ERRCODE = '42501';
  END IF;

  IF p_concept_slug !~ '^[a-z0-9_]{2,80}$' THEN
    RAISE EXCEPTION 'Invalid concept_slug' USING ERRCODE = '22023';
  END IF;

  -- Concurrency-safe atomic insert: under parallel identical idempotency_key submissions,
  -- PostgreSQL blocks conflicting transactions until the winner commits/rolls back, then
  -- DO NOTHING prevents 23505 errors and avoids double-incrementing weak_engagement_count.
  FOR attempt IN 1..2 LOOP
    INSERT INTO public.learner_evidence_events (
      user_id, concept_slug, event_type, evidence_strength, idempotency_key,
      provenance, hints_used, server_graded, metadata
    )
    VALUES (
      v_uid, p_concept_slug, p_event_type, 'weak_engagement', p_idempotency_key,
      'classroom', v_hints, FALSE, COALESCE(p_metadata, '{}'::jsonb)
    )
    ON CONFLICT (user_id, idempotency_key) DO NOTHING
    RETURNING id INTO v_event_id;

    IF v_event_id IS NOT NULL THEN
      -- New event inserted: atomically upsert mastery row capped at weak-engagement emerging level
      INSERT INTO public.learner_concept_mastery (
        user_id, concept_slug, p_mastery, state, weak_engagement_count, hint_count, last_activity_at, updated_at
      )
      VALUES (
        v_uid, p_concept_slug, 0.15000, 'emerging', 1, v_hints, NOW(), NOW()
      )
      ON CONFLICT (user_id, concept_slug) DO UPDATE SET
        weak_engagement_count = public.learner_concept_mastery.weak_engagement_count + 1,
        hint_count = public.learner_concept_mastery.hint_count + v_hints,
        last_activity_at = NOW(),
        updated_at = NOW();

      RETURN v_event_id;
    END IF;

    -- Conflict occurred: fetch the committed winner's UUID without re-incrementing counters
    SELECT id INTO v_event_id
    FROM public.learner_evidence_events
    WHERE user_id = v_uid AND idempotency_key = p_idempotency_key;

    IF v_event_id IS NOT NULL THEN
      RETURN v_event_id;
    END IF;
  END LOOP;

  RAISE EXCEPTION 'Unable to resolve idempotent engagement event' USING ERRCODE = '40001';
END;
$$;

REVOKE ALL ON FUNCTION public.xp_record_engagement_evidence_v1(TEXT, TEXT, TEXT, SMALLINT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_record_engagement_evidence_v1(TEXT, TEXT, TEXT, SMALLINT, JSONB) TO authenticated, service_role;

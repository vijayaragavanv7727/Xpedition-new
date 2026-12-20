-- =============================================================================
-- XPEDITION Phase 1 Migration: Universal Lesson Generation, Caching & Progress
-- Migration ID: 20261220_002_phase1_universal_lessons.sql
-- Scope: Strictly additive, idempotent tables, indexes, RLS policies, and RPCs.
--
-- Design guarantees:
--   1. Shared educational content (`concepts`, `concept_aliases`,
--      `generated_lesson_versions`, `xira_explanation_cache`) is reusable across
--      authenticated learners and separated from private student records.
--   2. Private learner records (`learner_lesson_progress`, `lesson_generation_runs`)
--      enforce strict `auth.uid() = user_id` isolation.
--   3. Curated concepts (`content_origin = 'curated'`) cannot be overwritten by
--      generated lessons.
--   4. Concurrent duplicate generation requests are deduplicated via partial
--      unique index on `lesson_generation_runs(cache_key)`.
--
-- IMPORTANT: Test locally against PostgreSQL (npm run test:rls) and verify
-- production backup before applying to production project `trkiwjifuaaeitvyxwpb`.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Canonical Concepts Catalog (Shared Educational Metadata)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.concepts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  canonical_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  academic_domain TEXT NOT NULL DEFAULT 'General',
  content_origin TEXT NOT NULL DEFAULT 'generated'
    CHECK (content_origin IN ('curated', 'generated')),
  default_difficulty TEXT NOT NULL DEFAULT 'intermediate'
    CHECK (default_difficulty IN ('beginner', 'intermediate', 'advanced')),
  complexity_score INT NOT NULL DEFAULT 5 CHECK (complexity_score BETWEEN 1 AND 10),
  prerequisites JSONB NOT NULL DEFAULT '[]'::jsonb,
  related_concepts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_concepts_subject ON public.concepts(subject);
CREATE INDEX IF NOT EXISTS idx_concepts_origin ON public.concepts(content_origin);

-- -----------------------------------------------------------------------------
-- 2. Concept Aliases (Case-insensitive / abbreviation / typo canonical lookup)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.concept_aliases (
  alias_normalized TEXT PRIMARY KEY,
  concept_id UUID NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_concept_aliases_concept ON public.concept_aliases(concept_id);

-- -----------------------------------------------------------------------------
-- 3. Generated Lesson Versions (Shared Validated Lessons, Versioned & Cacheable)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.generated_lesson_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  concept_id UUID NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  cache_key TEXT UNIQUE NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  language TEXT NOT NULL DEFAULT 'english',
  schema_version TEXT NOT NULL DEFAULT '1.0.0',
  content_version INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ready'
    CHECK (status IN ('ready', 'flagged', 'deprecated')),
  curriculum_json JSONB NOT NULL,
  lesson_json JSONB NOT NULL,
  visual_specs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  sources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  provider_usage_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  cache_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gen_lesson_versions_lookup
  ON public.generated_lesson_versions(concept_id, difficulty, language, status);
CREATE INDEX IF NOT EXISTS idx_gen_lesson_versions_expires
  ON public.generated_lesson_versions(cache_expires_at);

-- -----------------------------------------------------------------------------
-- 4. Durable Lesson Generation Runs (Resumable Stages + Single-Flight Dedup)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lesson_generation_runs (
  run_id TEXT PRIMARY KEY,
  cache_key TEXT NOT NULL,
  concept_slug TEXT NOT NULL,
  requested_query TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'understanding'
    CHECK (stage IN ('understanding', 'curriculum', 'lesson_content', 'visuals', 'buddy', 'assessments', 'ready', 'failed')),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'ready', 'failed')),
  partial_state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  lesson_version_id UUID REFERENCES public.generated_lesson_versions(id) ON DELETE SET NULL,
  provider_used TEXT,
  error_code TEXT,
  error_message TEXT,
  retry_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_lesson_gen_runs_user ON public.lesson_generation_runs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_lesson_gen_runs_cache_key ON public.lesson_generation_runs(cache_key);
CREATE UNIQUE INDEX IF NOT EXISTS idx_lesson_gen_runs_active_dedup
  ON public.lesson_generation_runs(cache_key)
  WHERE status IN ('queued', 'running');

-- -----------------------------------------------------------------------------
-- 5. Private Learner Lesson Progress (Strictly Isolated Per auth.uid())
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.learner_lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_slug TEXT NOT NULL,
  lesson_version_id UUID REFERENCES public.generated_lesson_versions(id) ON DELETE SET NULL,
  current_step_index INT NOT NULL DEFAULT 0 CHECK (current_step_index >= 0),
  completed_step_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  mastery_score INT NOT NULL DEFAULT 0 CHECK (mastery_score BETWEEN 0 AND 100),
  notes_text TEXT DEFAULT '' CHECK (char_length(COALESCE(notes_text, '')) <= 20000),
  flashcard_state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  assessment_results_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, concept_slug)
);
CREATE INDEX IF NOT EXISTS idx_learner_lesson_progress_user ON public.learner_lesson_progress(user_id, updated_at DESC);

-- -----------------------------------------------------------------------------
-- 6. Shared XIRA Contextual Explanation Cache (Non-PII Reusable Explanations)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.xira_explanation_cache (
  cache_key TEXT PRIMARY KEY,
  concept_slug TEXT NOT NULL,
  step_id TEXT NOT NULL,
  action_type TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'english',
  reply_text TEXT NOT NULL CHECK (char_length(reply_text) BETWEEN 1 AND 3000),
  provider_used TEXT,
  hit_count INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days')
);
CREATE INDEX IF NOT EXISTS idx_xira_expl_cache_concept ON public.xira_explanation_cache(concept_slug, step_id);

-- -----------------------------------------------------------------------------
-- 7. Row Level Security Policies
-- -----------------------------------------------------------------------------
ALTER TABLE public.concepts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concept_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generated_lesson_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_generation_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_explanation_cache ENABLE ROW LEVEL SECURITY;

-- Shared educational tables: authenticated read-only directly; writes strictly via validated RPCs
DROP POLICY IF EXISTS "Authenticated users can read concepts" ON public.concepts;
CREATE POLICY "Authenticated users can read concepts" ON public.concepts
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can read concept aliases" ON public.concept_aliases;
CREATE POLICY "Authenticated users can read concept aliases" ON public.concept_aliases
  FOR SELECT USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can read ready generated lessons" ON public.generated_lesson_versions;
CREATE POLICY "Authenticated users can read ready generated lessons" ON public.generated_lesson_versions
  FOR SELECT USING (auth.role() = 'authenticated' AND status = 'ready');

DROP POLICY IF EXISTS "Authenticated users can read cached xira explanations" ON public.xira_explanation_cache;
CREATE POLICY "Authenticated users can read cached xira explanations" ON public.xira_explanation_cache
  FOR SELECT USING (auth.role() = 'authenticated' AND expires_at > NOW());

-- Private learner tables: strict owner isolation
DROP POLICY IF EXISTS "Users can manage own lesson generation runs" ON public.lesson_generation_runs;
CREATE POLICY "Users can manage own lesson generation runs" ON public.lesson_generation_runs
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can manage own learner lesson progress" ON public.learner_lesson_progress;
CREATE POLICY "Users can manage own learner lesson progress" ON public.learner_lesson_progress
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 8. Controlled SECURITY DEFINER RPCs for Shared Catalog Writes
--    (Prevents overwriting curated concepts & validates authenticated callers.)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.xp_upsert_generated_lesson(
  p_slug TEXT,
  p_canonical_name TEXT,
  p_subject TEXT,
  p_academic_domain TEXT,
  p_difficulty TEXT,
  p_language TEXT,
  p_schema_version TEXT,
  p_cache_key TEXT,
  p_complexity_score INT,
  p_curriculum_json JSONB,
  p_lesson_json JSONB,
  p_visual_specs_json JSONB,
  p_sources_json JSONB,
  p_provider_usage_json JSONB,
  p_aliases TEXT[] DEFAULT ARRAY[]::TEXT[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_concept_id UUID;
  v_origin TEXT;
  v_version_id UUID;
  v_alias TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9_]{2,80}$' THEN
    RAISE EXCEPTION 'invalid concept slug' USING ERRCODE = '22023';
  END IF;

  SELECT id, content_origin INTO v_concept_id, v_origin
    FROM public.concepts
   WHERE slug = p_slug;

  IF v_origin = 'curated' THEN
    RAISE EXCEPTION 'curated concept cannot be overwritten by generated content' USING ERRCODE = '42501';
  END IF;

  IF v_concept_id IS NULL THEN
    INSERT INTO public.concepts (
      slug, canonical_name, subject, academic_domain,
      content_origin, default_difficulty, complexity_score
    ) VALUES (
      p_slug, p_canonical_name, p_subject, COALESCE(NULLIF(p_academic_domain, ''), p_subject),
      'generated', p_difficulty, GREATEST(1, LEAST(10, COALESCE(p_complexity_score, 5)))
    )
    RETURNING id INTO v_concept_id;
  ELSE
    UPDATE public.concepts
       SET canonical_name = p_canonical_name,
           subject = p_subject,
           academic_domain = COALESCE(NULLIF(p_academic_domain, ''), p_subject),
           updated_at = NOW()
     WHERE id = v_concept_id;
  END IF;

  IF p_aliases IS NOT NULL THEN
    FOREACH v_alias IN ARRAY p_aliases LOOP
      IF v_alias IS NOT NULL AND char_length(btrim(v_alias)) BETWEEN 2 AND 120 THEN
        INSERT INTO public.concept_aliases (alias_normalized, concept_id)
        VALUES (lower(btrim(v_alias)), v_concept_id)
        ON CONFLICT (alias_normalized) DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.generated_lesson_versions (
    concept_id, cache_key, difficulty, language, schema_version, content_version, status,
    curriculum_json, lesson_json, visual_specs_json, sources_json, provider_usage_json,
    cache_expires_at, updated_at
  ) VALUES (
    v_concept_id, p_cache_key, p_difficulty, COALESCE(NULLIF(p_language, ''), 'english'),
    COALESCE(NULLIF(p_schema_version, ''), '1.0.0'), 1, 'ready',
    p_curriculum_json, p_lesson_json, COALESCE(p_visual_specs_json, '[]'::jsonb),
    COALESCE(p_sources_json, '[]'::jsonb), COALESCE(p_provider_usage_json, '{}'::jsonb),
    NOW() + INTERVAL '30 days', NOW()
  )
  ON CONFLICT (cache_key) DO UPDATE SET
    content_version = public.generated_lesson_versions.content_version + 1,
    status = 'ready',
    curriculum_json = EXCLUDED.curriculum_json,
    lesson_json = EXCLUDED.lesson_json,
    visual_specs_json = EXCLUDED.visual_specs_json,
    sources_json = EXCLUDED.sources_json,
    provider_usage_json = EXCLUDED.provider_usage_json,
    cache_expires_at = NOW() + INTERVAL '30 days',
    updated_at = NOW()
  RETURNING id INTO v_version_id;

  RETURN v_version_id;
END;
$$;

REVOKE ALL ON FUNCTION public.xp_upsert_generated_lesson(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT, JSONB, JSONB, JSONB, JSONB, JSONB, TEXT[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_upsert_generated_lesson(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT, JSONB, JSONB, JSONB, JSONB, JSONB, TEXT[]
) TO authenticated;

CREATE OR REPLACE FUNCTION public.xp_cache_xira_explanation(
  p_cache_key TEXT,
  p_concept_slug TEXT,
  p_step_id TEXT,
  p_action_type TEXT,
  p_language TEXT,
  p_reply_text TEXT,
  p_provider_used TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_cache_key IS NULL OR char_length(p_cache_key) > 160 OR p_reply_text IS NULL OR char_length(p_reply_text) > 3000 THEN
    RAISE EXCEPTION 'invalid xira cache payload' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.xira_explanation_cache (
    cache_key, concept_slug, step_id, action_type, language, reply_text, provider_used, hit_count, expires_at
  ) VALUES (
    p_cache_key, p_concept_slug, p_step_id, p_action_type, COALESCE(NULLIF(p_language, ''), 'english'),
    p_reply_text, p_provider_used, 1, NOW() + INTERVAL '30 days'
  )
  ON CONFLICT (cache_key) DO UPDATE SET
    reply_text = EXCLUDED.reply_text,
    provider_used = EXCLUDED.provider_used,
    hit_count = public.xira_explanation_cache.hit_count + 1,
    expires_at = NOW() + INTERVAL '30 days';
END;
$$;

REVOKE ALL ON FUNCTION public.xp_cache_xira_explanation(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_cache_xira_explanation(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

COMMIT;

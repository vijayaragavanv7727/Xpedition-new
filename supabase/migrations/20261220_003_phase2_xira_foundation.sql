-- ============================================================================
-- XPEDITION Phase 2 + XIRA AI Foundation — Additive Database Migration (003)
-- Target Supabase Project: trkiwjifuaaeitvyxwpb
-- Strictly additive: modifies ZERO existing Phase 0 / Phase 1 tables.
-- Do NOT execute against live production without a verified backup & approval.
-- ============================================================================

-- 1. XIRA Model Registry (versioned metadata for third-party, deterministic & SLM models)
CREATE TABLE IF NOT EXISTS public.xira_model_registry (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('groq', 'gemini', 'xira_slm', 'deterministic')),
  model_identifier TEXT NOT NULL,
  base_model TEXT,
  adapter_version TEXT,
  origin TEXT NOT NULL CHECK (origin IN ('third_party_free_tier', 'deterministic_engine', 'open_weight_slm_adapter', 'local_compatible_endpoint')),
  license TEXT NOT NULL,
  quantization TEXT,
  capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluation_status TEXT NOT NULL DEFAULT 'pipeline_ready_untrained',
  is_paid BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. XIRA Visual Asset Registry & Cache (never overwrites curated_assets)
CREATE TABLE IF NOT EXISTS public.xira_visual_assets (
  cache_key TEXT PRIMARY KEY,
  concept_slug TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  spec_version TEXT NOT NULL DEFAULT '1.0.0',
  provider TEXT NOT NULL CHECK (provider IN ('curated_assets', 'programmatic_svg', 'wikimedia_commons', 'interactive_simulation', 'optional_comfyui_flux', 'safe_fallback')),
  model_id TEXT,
  attribution TEXT,
  license TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  validation_status TEXT NOT NULL CHECK (validation_status IN ('validated', 'fallback', 'rejected')),
  storage_ref TEXT,
  visual_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  quality_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_visual_assets_concept_step
  ON public.xira_visual_assets (concept_slug, step_id);

CREATE INDEX IF NOT EXISTS idx_xira_visual_assets_hash
  ON public.xira_visual_assets (content_hash);

-- 3. XIRA Public OER Knowledge Sources (strictly non-PII open-licensed references)
CREATE TABLE IF NOT EXISTS public.xira_knowledge_sources (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  publisher TEXT NOT NULL,
  subject TEXT NOT NULL,
  license TEXT NOT NULL,
  source_url TEXT,
  is_public_oer BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_public_oer = TRUE),
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. XIRA Knowledge Chunks (deduplicated via content_hash; zero student records)
CREATE TABLE IF NOT EXISTS public.xira_knowledge_chunks (
  chunk_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL REFERENCES public.xira_knowledge_sources(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  content TEXT NOT NULL,
  content_hash TEXT NOT NULL UNIQUE,
  license TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_knowledge_chunks_subject
  ON public.xira_knowledge_chunks (subject);

-- 5. XIRA Retrieval Cache (bounded TTL query cache)
CREATE TABLE IF NOT EXISTS public.xira_retrieval_cache (
  query_hash TEXT PRIMARY KEY,
  query_text TEXT NOT NULL,
  retrieval_mode TEXT NOT NULL CHECK (retrieval_mode IN ('lexical_bm25', 'hybrid_embedding')),
  result_payload JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. XIRA Model Evaluation Records (owner-scoped experimental evaluation audit)
CREATE TABLE IF NOT EXISTS public.xira_model_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id TEXT NOT NULL,
  dataset_version TEXT NOT NULL,
  split_name TEXT NOT NULL CHECK (split_name IN ('val', 'test')),
  metrics_json JSONB NOT NULL,
  evaluated_by UUID NOT NULL DEFAULT auth.uid(),
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_model_evals_owner
  ON public.xira_model_evaluations (evaluated_by, evaluated_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (Strictly Enforced)
-- ============================================================================

ALTER TABLE public.xira_model_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_visual_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_knowledge_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_retrieval_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_model_evaluations ENABLE ROW LEVEL SECURITY;

-- Shared read-only catalogs for authenticated users (explicit non-trivial predicates; writes via SECURITY DEFINER RPC or service role only)
DROP POLICY IF EXISTS xira_model_registry_auth_read ON public.xira_model_registry;
CREATE POLICY xira_model_registry_auth_read
  ON public.xira_model_registry FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND id IS NOT NULL);

DROP POLICY IF EXISTS xira_visual_assets_auth_read ON public.xira_visual_assets;
CREATE POLICY xira_visual_assets_auth_read
  ON public.xira_visual_assets FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND validation_status IN ('validated', 'fallback'));

DROP POLICY IF EXISTS xira_knowledge_sources_auth_read ON public.xira_knowledge_sources;
CREATE POLICY xira_knowledge_sources_auth_read
  ON public.xira_knowledge_sources FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND is_public_oer = TRUE);

DROP POLICY IF EXISTS xira_knowledge_chunks_auth_read ON public.xira_knowledge_chunks;
CREATE POLICY xira_knowledge_chunks_auth_read
  ON public.xira_knowledge_chunks FOR SELECT TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.xira_knowledge_sources s
      WHERE s.id = source_id AND s.is_public_oer = TRUE
    )
  );

DROP POLICY IF EXISTS xira_retrieval_cache_auth_read ON public.xira_retrieval_cache;
CREATE POLICY xira_retrieval_cache_auth_read
  ON public.xira_retrieval_cache FOR SELECT TO authenticated
  USING (expires_at > NOW());

-- Private owner-scoped model evaluation records (strict cross-user isolation)
DROP POLICY IF EXISTS xira_model_evals_owner_select ON public.xira_model_evaluations;
CREATE POLICY xira_model_evals_owner_select
  ON public.xira_model_evaluations FOR SELECT TO authenticated
  USING (evaluated_by = auth.uid());

DROP POLICY IF EXISTS xira_model_evals_owner_insert ON public.xira_model_evaluations;
CREATE POLICY xira_model_evals_owner_insert
  ON public.xira_model_evaluations FOR INSERT TO authenticated
  WITH CHECK (evaluated_by = auth.uid());

DROP POLICY IF EXISTS xira_model_evals_owner_delete ON public.xira_model_evaluations;
CREATE POLICY xira_model_evals_owner_delete
  ON public.xira_model_evaluations FOR DELETE TO authenticated
  USING (evaluated_by = auth.uid());

-- ============================================================================
-- SAFE SECURITY DEFINER RPCs (Curated Asset Overwrite Protection)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.xp_upsert_xira_visual_asset(
  p_cache_key TEXT,
  p_concept_slug TEXT,
  p_lesson_id TEXT,
  p_step_id TEXT,
  p_provider TEXT,
  p_license TEXT,
  p_content_hash TEXT,
  p_validation_status TEXT,
  p_attribution TEXT DEFAULT NULL,
  p_model_id TEXT DEFAULT NULL,
  p_storage_ref TEXT DEFAULT NULL,
  p_visual_payload JSONB DEFAULT '{}'::jsonb,
  p_quality_report JSONB DEFAULT '{}'::jsonb
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_provider TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT provider INTO v_existing_provider
  FROM public.xira_visual_assets
  WHERE cache_key = p_cache_key;

  IF v_existing_provider = 'curated_assets' AND p_provider <> 'curated_assets' THEN
    RAISE EXCEPTION 'Curated visual asset cannot be overwritten by generated visual' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.xira_visual_assets (
    cache_key, concept_slug, lesson_id, step_id, provider, license, content_hash,
    validation_status, attribution, model_id, storage_ref, visual_payload, quality_report,
    expires_at, updated_at
  )
  VALUES (
    p_cache_key, p_concept_slug, p_lesson_id, p_step_id, p_provider, p_license, p_content_hash,
    p_validation_status, p_attribution, p_model_id, p_storage_ref, p_visual_payload, p_quality_report,
    NOW() + INTERVAL '7 days', NOW()
  )
  ON CONFLICT (cache_key) DO UPDATE SET
    provider = EXCLUDED.provider,
    license = EXCLUDED.license,
    content_hash = EXCLUDED.content_hash,
    validation_status = EXCLUDED.validation_status,
    attribution = EXCLUDED.attribution,
    model_id = EXCLUDED.model_id,
    storage_ref = EXCLUDED.storage_ref,
    visual_payload = EXCLUDED.visual_payload,
    quality_report = EXCLUDED.quality_report,
    expires_at = EXCLUDED.expires_at,
    updated_at = NOW();

  RETURN p_cache_key;
END;
$$;

REVOKE ALL ON FUNCTION public.xp_upsert_xira_visual_asset(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.xp_upsert_xira_visual_asset(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB) TO authenticated;

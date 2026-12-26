-- ============================================================================
-- XPEDITION Phase 3A.1 — Universal Intelligent Multimedia Metadata Cache (005)
-- Target Supabase Project: trkiwjifuaaeitvyxwpb
-- Strictly additive: modifies ZERO existing Phase 0 / 1 / 2 / 3 tables.
-- Stores ONLY public educational multimedia metadata (ZERO student PII,
-- ZERO copyrighted video binaries).
-- Do NOT execute against live production without a verified backup & approval.
-- ============================================================================

-- 1. Shared Verified Educational Multimedia Resource Cache
CREATE TABLE IF NOT EXISTS public.xira_multimedia_resources (
  resource_id TEXT PRIMARY KEY CHECK (resource_id ~ '^[a-z0-9_]{6,96}$'),
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  lesson_step_id TEXT NOT NULL CHECK (length(lesson_step_id) BETWEEN 1 AND 80),
  media_type TEXT NOT NULL CHECK (media_type IN (
    'static_image',
    'educational_illustration',
    'scientific_diagram',
    'educational_video',
    'experiment_video',
    'gif_animation',
    'interactive_simulation',
    'math_graph',
    'procedural_3d',
    'external_3d_resource',
    'text_fallback'
  )),
  provider TEXT NOT NULL CHECK (provider IN (
    'wikimedia_commons',
    'youtube_official',
    'nasa_library',
    'openverse',
    'oer_curated',
    'xpedition_deterministic'
  )),
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 2 AND 200),
  description TEXT NOT NULL DEFAULT '',
  original_source_url TEXT NOT NULL CHECK (
    original_source_url ~ '^https://'
    AND original_source_url !~* '^https://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[::1\]|metadata\.google\.internal)'
  ),
  authorized_embed_url TEXT CHECK (
    authorized_embed_url IS NULL
    OR (
      authorized_embed_url ~ '^https://'
      AND authorized_embed_url !~* '^https://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[::1\]|metadata\.google\.internal)'
    )
  ),
  thumbnail_url TEXT CHECK (
    thumbnail_url IS NULL
    OR (
      thumbnail_url ~ '^https://'
      AND thumbnail_url !~* '^https://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[::1\]|metadata\.google\.internal)'
    )
  ),
  creator_or_org TEXT NOT NULL,
  license_name TEXT NOT NULL,
  license_url TEXT CHECK (license_url IS NULL OR license_url ~ '^https://'),
  attribution_text TEXT NOT NULL CHECK (length(trim(attribution_text)) >= 6),
  embedding_permission TEXT NOT NULL CHECK (embedding_permission IN ('allowed', 'external_link_only', 'unknown')),
  commercial_use_permission TEXT NOT NULL CHECK (commercial_use_permission IN ('allowed', 'non_commercial', 'unknown')),
  educational_relevance_score NUMERIC(5,4) NOT NULL CHECK (educational_relevance_score >= 0 AND educational_relevance_score <= 1),
  source_trust_score NUMERIC(5,4) NOT NULL CHECK (source_trust_score >= 0 AND source_trust_score <= 1),
  difficulty_level TEXT NOT NULL CHECK (difficulty_level IN ('beginner', 'intermediate', 'advanced')),
  language TEXT NOT NULL DEFAULT 'english' CHECK (language IN ('english', 'tanglish', 'tamil', 'unknown')),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR (duration_seconds >= 0 AND duration_seconds <= 7200)),
  verification_status TEXT NOT NULL CHECK (verification_status IN (
    'verified_live',
    'verified_fixture',
    'verified_deterministic',
    'external_link_only',
    'rejected'
  )),
  accessibility_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  selection_reason_codes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_xira_multimedia_concept_step
  ON public.xira_multimedia_resources (concept_slug, lesson_step_id, educational_relevance_score DESC);

CREATE INDEX IF NOT EXISTS idx_xira_multimedia_provider_expires
  ON public.xira_multimedia_resources (provider, expires_at);

-- 2. Provider Daily Quota Ledger (strictly server/service_role only — zero client read/write!)
CREATE TABLE IF NOT EXISTS public.xira_multimedia_provider_quota (
  provider TEXT NOT NULL CHECK (provider IN (
    'wikimedia_commons',
    'youtube_official',
    'nasa_library',
    'openverse',
    'oer_curated',
    'xpedition_deterministic'
  )),
  quota_date_utc DATE NOT NULL DEFAULT CURRENT_DATE,
  requests_used INTEGER NOT NULL DEFAULT 0 CHECK (requests_used >= 0),
  daily_limit INTEGER NOT NULL CHECK (daily_limit > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (provider, quota_date_utc)
);

-- ============================================================================
-- ROW LEVEL SECURITY (Strictly Enforced)
-- ============================================================================

ALTER TABLE public.xira_multimedia_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_multimedia_provider_quota ENABLE ROW LEVEL SECURITY;

-- Shared verified multimedia metadata: authenticated read-only, non-expired, non-rejected; anon sees 0!
DROP POLICY IF EXISTS xira_multimedia_resources_auth_read ON public.xira_multimedia_resources;
CREATE POLICY xira_multimedia_resources_auth_read
  ON public.xira_multimedia_resources FOR SELECT TO authenticated
  USING (
    auth.uid() IS NOT NULL
    AND verification_status IN ('verified_live', 'verified_deterministic', 'external_link_only')
    AND expires_at > NOW()
  );

-- xira_multimedia_provider_quota has NO policies for anon or authenticated (service_role bypasses RLS).

-- ============================================================================
-- VALIDATED SECURITY DEFINER RPC: Safe Public Multimedia Metadata Upsert
-- ============================================================================

CREATE OR REPLACE FUNCTION public.xp_upsert_multimedia_resource_v1(
  p_resource_id TEXT,
  p_concept_slug TEXT,
  p_lesson_step_id TEXT,
  p_media_type TEXT,
  p_provider TEXT,
  p_title TEXT,
  p_description TEXT,
  p_original_source_url TEXT,
  p_authorized_embed_url TEXT,
  p_thumbnail_url TEXT,
  p_creator_or_org TEXT,
  p_license_name TEXT,
  p_license_url TEXT,
  p_attribution_text TEXT,
  p_embedding_permission TEXT,
  p_commercial_use_permission TEXT,
  p_educational_relevance_score NUMERIC,
  p_source_trust_score NUMERIC,
  p_difficulty_level TEXT,
  p_language TEXT DEFAULT 'english',
  p_duration_seconds INTEGER DEFAULT NULL,
  p_verification_status TEXT DEFAULT 'verified_live',
  p_ttl_hours INTEGER DEFAULT 24
) RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_safe_ttl INTEGER := GREATEST(1, LEAST(168, COALESCE(p_ttl_hours, 24)));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_verification_status = 'rejected' THEN
    RAISE EXCEPTION 'Rejected multimedia resources cannot be cached as active' USING ERRCODE = '22023';
  END IF;

  -- Enforce YouTube short-term metadata caching ceiling (<= 6 hours)
  IF p_provider = 'youtube_official' THEN
    v_safe_ttl := LEAST(v_safe_ttl, 6);
  END IF;

  INSERT INTO public.xira_multimedia_resources (
    resource_id, concept_slug, lesson_step_id, media_type, provider, title, description,
    original_source_url, authorized_embed_url, thumbnail_url, creator_or_org,
    license_name, license_url, attribution_text, embedding_permission,
    commercial_use_permission, educational_relevance_score, source_trust_score,
    difficulty_level, language, duration_seconds, verification_status,
    retrieved_at, expires_at, updated_at
  )
  VALUES (
    p_resource_id, p_concept_slug, p_lesson_step_id, p_media_type, p_provider, p_title, COALESCE(p_description, ''),
    p_original_source_url, p_authorized_embed_url, p_thumbnail_url, p_creator_or_org,
    p_license_name, p_license_url, p_attribution_text, p_embedding_permission,
    p_commercial_use_permission, p_educational_relevance_score, p_source_trust_score,
    p_difficulty_level, COALESCE(p_language, 'english'), p_duration_seconds, p_verification_status,
    NOW(), NOW() + make_interval(hours => v_safe_ttl), NOW()
  )
  ON CONFLICT (resource_id) DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    authorized_embed_url = EXCLUDED.authorized_embed_url,
    thumbnail_url = EXCLUDED.thumbnail_url,
    educational_relevance_score = EXCLUDED.educational_relevance_score,
    source_trust_score = EXCLUDED.source_trust_score,
    verification_status = EXCLUDED.verification_status,
    retrieved_at = NOW(),
    expires_at = EXCLUDED.expires_at,
    updated_at = NOW();

  RETURN p_resource_id;
END;
$$;

REVOKE ALL ON FUNCTION public.xp_upsert_multimedia_resource_v1(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, TEXT, INTEGER, TEXT, INTEGER
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_upsert_multimedia_resource_v1(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, NUMERIC, TEXT, TEXT, INTEGER, TEXT, INTEGER
) TO authenticated, service_role;

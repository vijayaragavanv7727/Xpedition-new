-- ============================================================================
-- XPEDITION Phase 3A.2 — Generative Image Jobs, Private Uploads & Public
-- Educational Generated Visual Cache (Migration 006)
-- Target Supabase Project: trkiwjifuaaeitvyxwpb
-- Strictly additive: modifies ZERO existing Phase 0–3A.1 tables.
-- Do NOT execute against live production without a verified backup & approval.
-- ============================================================================

-- 1. Private Per-User Generative Image Jobs (strict user isolation & anti-tamper)
CREATE TABLE IF NOT EXISTS public.xira_generative_image_jobs (
  job_id TEXT PRIMARY KEY CHECK (job_id ~ '^imgjob_[a-zA-Z0-9_-]{6,64}$'),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL CHECK (length(idempotency_key) BETWEEN 6 AND 128),
  capability TEXT NOT NULL CHECK (capability IN (
    'imagine',
    'edit',
    'control',
    'enhance',
    'educational_illustration'
  )),
  visibility TEXT NOT NULL DEFAULT 'private_user' CHECK (visibility IN ('private_user', 'public_educational_cache')),
  status TEXT NOT NULL CHECK (status IN (
    'queued',
    'running',
    'completed',
    'failed',
    'cancelled',
    'provider_unavailable'
  )),
  provider_id TEXT NOT NULL,
  provider_state TEXT NOT NULL CHECK (provider_state IN (
    'disabled',
    'unconfigured',
    'unavailable',
    'experimental',
    'verified',
    'quota_exhausted'
  )),
  model_id TEXT NOT NULL,
  model_revision TEXT,
  concept_slug TEXT CHECK (concept_slug IS NULL OR concept_slug ~ '^[a-z0-9_]{2,80}$'),
  lesson_step_id TEXT,
  original_prompt TEXT NOT NULL,
  enhanced_prompt TEXT NOT NULL,
  width INTEGER CHECK (width IS NULL OR (width BETWEEN 64 AND 2048)),
  height INTEGER CHECK (height IS NULL OR (height BETWEEN 64 AND 2048)),
  seed INTEGER,
  artifact_json JSONB,
  error_code TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '24 hours'),
  CONSTRAINT uq_xira_gen_job_idempotency UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_xira_gen_jobs_user_created
  ON public.xira_generative_image_jobs (user_id, created_at DESC);

-- 2. Short-Lived Private Uploaded Reference Images (strictly owner-scoped, max 15 min TTL)
CREATE TABLE IF NOT EXISTS public.xira_private_image_uploads (
  upload_token TEXT PRIMARY KEY CHECK (upload_token ~ '^tmp_upload_[a-zA-Z0-9_-]{8,64}$'),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  width INTEGER NOT NULL CHECK (width BETWEEN 32 AND 4096),
  height INTEGER NOT NULL CHECK (height BETWEEN 32 AND 4096),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 8388608),
  exif_stripped BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes'),
  CONSTRAINT chk_private_upload_ttl CHECK (expires_at <= created_at + INTERVAL '15 minutes')
);

CREATE INDEX IF NOT EXISTS idx_xira_private_uploads_user_expires
  ON public.xira_private_image_uploads (user_id, expires_at);

-- 3. Public Educational Generated Visual Cache (ZERO private user prompts; explicit AI disclosure)
CREATE TABLE IF NOT EXISTS public.xira_public_generated_visuals (
  cache_key TEXT PRIMARY KEY CHECK (length(cache_key) BETWEEN 6 AND 160),
  concept_slug TEXT NOT NULL CHECK (concept_slug ~ '^[a-z0-9_]{2,80}$'),
  lesson_step_id TEXT NOT NULL,
  image_url TEXT NOT NULL CHECK (
    image_url ~ '^https://'
    AND image_url !~* '^https://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[::1\]|metadata\.google\.internal)'
  ),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  width INTEGER NOT NULL CHECK (width BETWEEN 256 AND 2048),
  height INTEGER NOT NULL CHECK (height BETWEEN 256 AND 2048),
  model_id TEXT NOT NULL,
  model_revision TEXT NOT NULL,
  license TEXT NOT NULL,
  seed INTEGER NOT NULL,
  is_ai_generated BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_ai_generated = TRUE),
  educational_disclaimer TEXT NOT NULL CHECK (length(trim(educational_disclaimer)) >= 12),
  programmatic_callouts JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days')
);

CREATE INDEX IF NOT EXISTS idx_xira_public_gen_concept
  ON public.xira_public_generated_visuals (concept_slug, lesson_step_id);

-- ============================================================================
-- ROW LEVEL SECURITY (Strictly Enforced)
-- ============================================================================

ALTER TABLE public.xira_generative_image_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_private_image_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xira_public_generated_visuals ENABLE ROW LEVEL SECURITY;

-- Jobs: strict owner read only (writes via service_role; cancel via validated RPC)
DROP POLICY IF EXISTS xira_gen_jobs_owner_select ON public.xira_generative_image_jobs;
CREATE POLICY xira_gen_jobs_owner_select
  ON public.xira_generative_image_jobs FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Private uploads: strict owner read & delete only (NEVER shared across users!)
DROP POLICY IF EXISTS xira_private_uploads_owner_select ON public.xira_private_image_uploads;
CREATE POLICY xira_private_uploads_owner_select
  ON public.xira_private_image_uploads FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND expires_at > NOW());

DROP POLICY IF EXISTS xira_private_uploads_owner_delete ON public.xira_private_image_uploads;
CREATE POLICY xira_private_uploads_owner_delete
  ON public.xira_private_image_uploads FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Public educational generated visuals: authenticated read-only when unexpired; anon sees 0!
DROP POLICY IF EXISTS xira_public_gen_visuals_auth_read ON public.xira_public_generated_visuals;
CREATE POLICY xira_public_gen_visuals_auth_read
  ON public.xira_public_generated_visuals FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL AND is_ai_generated = TRUE AND expires_at > NOW());

-- ============================================================================
-- VALIDATED SECURITY DEFINER RPC: Safe Owner Job Cancellation
-- ============================================================================

CREATE OR REPLACE FUNCTION public.xp_cancel_generative_image_job_v1(p_job_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_status TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT status INTO v_status
  FROM public.xira_generative_image_jobs
  WHERE job_id = p_job_id AND user_id = v_uid;

  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Job not found for authenticated user' USING ERRCODE = '42501';
  END IF;

  IF v_status IN ('completed', 'failed') THEN
    RAISE EXCEPTION 'Cannot cancel terminal job state: %', v_status USING ERRCODE = '22023';
  END IF;

  UPDATE public.xira_generative_image_jobs
  SET status = 'cancelled', updated_at = NOW()
  WHERE job_id = p_job_id AND user_id = v_uid;

  RETURN 'cancelled';
END;
$$;

REVOKE ALL ON FUNCTION public.xp_cancel_generative_image_job_v1(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.xp_cancel_generative_image_job_v1(TEXT) TO authenticated, service_role;

-- =============================================================================
-- XPEDITION Phase 7D — Additive Migration 013
-- Courses, Teaching Scripts, Server-Authoritative Assessments, Verifiable
-- Certificates, Campus Ambassador Program, and Admin Audit Logs.
--
-- IMPORTANT:
--   * Strictly additive; preserves all existing tables and student data.
--   * DO NOT apply to hosted Supabase without explicit owner authorization.
--   * Rehearsed locally; rollback provided in 013_..._rollback.sql.
-- =============================================================================

BEGIN;

-- 1. Structured Courses Catalog
CREATE TABLE IF NOT EXISTS public.courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  category TEXT NOT NULL,
  level TEXT NOT NULL,
  instructor TEXT NOT NULL DEFAULT 'XPEDITION AI Instructor',
  price_label TEXT NOT NULL DEFAULT 'Free',
  estimated_hours NUMERIC(5,1) NOT NULL DEFAULT 1.0,
  certificate_pass_pct INTEGER NOT NULL DEFAULT 70 CHECK (certificate_pass_pct BETWEEN 50 AND 100),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','script','visuals','narration','review','assessment','preview','published','rolled_back')),
  version INTEGER NOT NULL DEFAULT 1,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Course Modules
CREATE TABLE IF NOT EXISTS public.course_modules (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  module_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  UNIQUE (course_id, module_number)
);
CREATE INDEX IF NOT EXISTS idx_course_modules_course_id ON public.course_modules(course_id);

-- 3. Course Lessons & Versioned TeachingScriptV1 JSON
CREATE TABLE IF NOT EXISTS public.course_lessons (
  id TEXT PRIMARY KEY,
  module_id TEXT NOT NULL REFERENCES public.course_modules(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  lesson_order INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  estimated_minutes INTEGER NOT NULL DEFAULT 10,
  teaching_script JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_course_lessons_course_id ON public.course_lessons(course_id);

-- 4. Student Course Enrollments & Resume State
CREATE TABLE IF NOT EXISTS public.course_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  last_lesson_id TEXT,
  completed_lessons JSONB NOT NULL DEFAULT '[]'::jsonb,
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_user ON public.course_enrollments(user_id);

-- 5. Server-Authoritative Assessment Attempts
CREATE TABLE IF NOT EXISTS public.course_assessment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  score_pct INTEGER NOT NULL CHECK (score_pct BETWEEN 0 AND 100),
  pass_threshold_pct INTEGER NOT NULL DEFAULT 70,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  answers_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_user_course ON public.course_assessment_attempts(user_id, course_id);

-- 6. Issued Verifiable Certificates (with revocation & restricted public verify)
CREATE TABLE IF NOT EXISTS public.issued_certificates (
  certificate_id TEXT PRIMARY KEY,
  verification_token TEXT NOT NULL UNIQUE,
  integrity_hash TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  student_display_name TEXT NOT NULL,
  course_title TEXT NOT NULL,
  score_pct INTEGER NOT NULL CHECK (score_pct BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_cert_user_course
  ON public.issued_certificates(user_id, course_id)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_issued_certificates_token ON public.issued_certificates(verification_token);

-- 7. Campus Ambassador Applications
CREATE TABLE IF NOT EXISTS public.ambassador_applications (
  ambassador_id TEXT PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  college_name TEXT NOT NULL,
  department TEXT NOT NULL,
  year_of_study TEXT NOT NULL,
  outreach_channel TEXT NOT NULL CHECK (outreach_channel IN ('linkedin','campus_club','workshop','other_community')),
  outreach_proof TEXT NOT NULL,
  motivation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','approved','rejected','suspended')),
  referral_code TEXT NOT NULL UNIQUE,
  referral_threshold INTEGER NOT NULL DEFAULT 5 CHECK (referral_threshold >= 1),
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Anti-Abuse Campus Ambassador Referrals (prevents self-referral & duplicate credit)
CREATE TABLE IF NOT EXISTS public.ambassador_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ambassador_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ambassador_user_id <> referred_user_id),
  UNIQUE (ambassador_user_id, referred_user_id)
);
CREATE INDEX IF NOT EXISTS idx_ambassador_referrals_amb ON public.ambassador_referrals(ambassador_user_id);

-- 9. Admin Audit Logs (immutable append-only governance trail)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_id TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- =============================================================================
-- Row-Level Security (RLS)
-- =============================================================================
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issued_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ambassador_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ambassador_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public read of published courses/modules/lessons
CREATE POLICY courses_public_read ON public.courses FOR SELECT USING (status = 'published');
CREATE POLICY course_modules_public_read ON public.course_modules FOR SELECT USING (true);
CREATE POLICY course_lessons_public_read ON public.course_lessons FOR SELECT USING (true);

-- Strict per-user isolation on enrollments, attempts, certificates, and ambassador applications
CREATE POLICY enrollments_owner_all ON public.course_enrollments
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY attempts_owner_select ON public.course_assessment_attempts
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY certificates_owner_select ON public.issued_certificates
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY ambassador_owner_select ON public.ambassador_applications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY ambassador_owner_insert ON public.ambassador_applications
  FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'pending');

CREATE POLICY referrals_ambassador_select ON public.ambassador_referrals
  FOR SELECT USING (auth.uid() = ambassador_user_id);

COMMIT;

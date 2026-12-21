# XPEDITION Phase 2A — Infrastructure, Database RLS & Authentication Report

**Date:** 2026-12-21  
**Branch:** `phase-2-completion/xira-training-and-verification`  
**Target Supabase Project:** `trkiwjifuaaeitvyxwpb` (`https://trkiwjifuaaeitvyxwpb.supabase.co`)  
**Target GitHub Repository:** `https://github.com/vijayaragavanv7727/Xpedition-new.git`  
**Production Website:** `https://xpedition-new.vercel.app`

---

## 1. Local Environment Audit (Zero Secrets Exposed)
- `NEXT_PUBLIC_SUPABASE_URL`: **EMPTY** in `.env.local` (requires owner key from `trkiwjifuaaeitvyxwpb` — never reuse legacy `sdzxtkksqybwqugsmgpk`).
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: **EMPTY** in `.env.local` (publishable/anon key only; **never** place service-role key in `NEXT_PUBLIC_*`).
- `GROQ_API_KEY`, `GEMINI_API_KEY`, `PAID_AI_ENABLED=false`: **SET**.
- Fail-closed behavior verified: without Supabase env vars, protected routes redirect to `/login?error=auth_unavailable` and all 24 protected API routes return `503`.

## 2. Real PostgreSQL 16 RLS Verification (**33 / 33 PASSED**)
Executed on an isolated ephemeral Docker `postgres:16-alpine` container (`Docker 29.10.1`) loading `test/support/supabase-auth-shim.sql`, `supabase/schema.sql`, and all 3 additive migrations in strict order:
1. `supabase/migrations/20261220_001_phase0_rls_hardening.sql`
2. `supabase/migrations/20261220_002_phase1_universal_lessons.sql`
3. `supabase/migrations/20261220_003_phase2_xira_foundation.sql`

### Real Defect Caught & Fixed During Phase 2A
- Initial PG16 run flagged **`R0.2`** because `xira_model_registry` and `xira_knowledge_chunks` in migration `003` used `USING (TRUE)` instead of explicit semantic predicates.
- **Fix applied in `20261220_003_phase2_xira_foundation.sql`** (without weakening `R0.2`): tightened policies to require `auth.uid() IS NOT NULL` and verified `EXISTS (SELECT 1 FROM public.xira_knowledge_sources s WHERE s.id = source_id AND s.is_public_oer = TRUE)` on `xira_knowledge_chunks`.
- **Re-run result:** **`PHASE 4 RLS SUMMARY: 33 passed, 0 failed (PG16_RLS_EXIT=0)`**:
  - `R0.1–R0.2`: All public tables have RLS enabled; zero learner/catalog tables use sloppy `USING(true)`.
  - `R1–R5`: Cross-user session, attempt, XIRA memory, passport, telemetry, and shared rate-limit isolation verified.
  - `R6.1–R6.6`: All 6 Phase 0 audit gaps closed.
  - `R7.1–R7.5`: Phase 1 shared lesson reuse, curated overwrite block, private progress isolation, single-flight dedup index (`23505`), and XIRA explanation cache verified.
  - `R8.1–R8.3`: Phase 2 `xira_visual_assets` curated overwrite block, `xira_model_evaluations` cross-user isolation, and `xira_knowledge_sources`/`chunks` OER access verified.

## 3. Production Migration Verification Script
Created read-only SQL verification script `supabase/verify_phase2_migrations.sql` covering pre-migration baseline row counts, post-migration RLS checks across all 12 Phase 1+2 tables, `SECURITY DEFINER` RPC verification (`xp_upsert_generated_lesson`, `xp_cache_xira_explanation`, `xp_upsert_xira_visual_asset`), and unique/dedup index checks. Live production Supabase was **not** modified.

## 4. Authentication & OAuth Route Audit
- `app/auth/callback/route.ts`: Validates `next` parameter (`rawNext.startsWith('/') && !rawNext.startsWith('//')`, preventing open-redirect attacks), exchanges OAuth PKCE code via `supabase.auth.exchangeCodeForSession(code)`, binds `Set-Cookie` headers to redirect response, and safely redirects errors to `/login?error=...`.
- `app/auth/signout/route.ts`: Calls `supabase.auth.signOut()` and explicitly expires all `sb-*` / `auth-token` / `supabase` cookies (`maxAge: 0`).
- `middleware.ts`: Blocks `/assets-manifest.json` (`404`), refreshes sessions via `supabase.auth.getUser()`, redirects unauthenticated protected paths to `/login?next=...`, and fails closed when Supabase credentials are absent.
- **Expected Supabase Auth Callback URLs (to verify in Dashboard `BLK-05`):**
  - Site URL: `https://xpedition-new.vercel.app`
  - Redirect URLs: `https://xpedition-new.vercel.app/auth/callback` and `http://localhost:3000/auth/callback`
  - Live two-user hosted Auth verification: **PENDING owner credentials (`BLK-01` / `BLK-05`)**.

## 5. GitHub & Vercel Verification
- Git `origin` verified: `https://github.com/vijayaragavanv7727/Xpedition-new.git`.
- Windows Git Credential Manager verified via `git credential-manager github list`: currently authenticated as **`vijayaragavan7727`** (old account). No credentials were deleted; owner switch commands documented in `docs/XPEDITION_PRODUCTION_CHECKLIST.md`.
- Vercel dashboard linkage & `PAID_AI_ENABLED=false` env verification require owner dashboard login (`BLK-03`).

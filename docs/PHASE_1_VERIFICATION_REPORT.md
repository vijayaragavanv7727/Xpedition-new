# XPEDITION — Phase 1 Verification Report, Deployment Checklist & Rollback Plan

**Date:** 2026-12-20  
**Branch:** `phase-1/universal-lesson-engine` (branched from Phase 0 checkpoint `ccb11a6`)  
**Canonical Workspace:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production`  
**Target GitHub Repository:** `https://github.com/vijayaragavanv7727/Xpedition-new.git`  
**Target Supabase Project:** `trkiwjifuaaeitvyxwpb`  
**Production URL:** `https://xpedition-new.vercel.app`

---

## 1. Executive Verification Summary

| Verification Category | Status | Evidence |
|---|---|---|
| TypeScript (`npm run typecheck`) | **PASS** | `tsc --noEmit` exited `0` (0 errors) |
| ESLint (`npm run lint`) | **PASS** | `next lint` exited `0` (0 errors; pre-existing warnings only) |
| Next.js Production Build (`npm run build`) | **PASS** | Compiled & generated 55/55 static pages + all 23 API routes (`BUILD_EXIT=0`) |
| Automated Regression & Phase 1 Suites (Mocked/Unit) | **PASS** | **404 passed, 0 failed** across 14 automated suites |
| Real PostgreSQL 16 RLS Suite (`phase4Rls.pg.test.ts`) | **PASS (Local PG16)** | **30 passed, 0 failed** on ephemeral Docker `postgres:16-alpine` (25 Phase 0 + 5 Phase 1 checks, Milestone 2 on unchanged migrations) |
| Live Free-Tier AI Generation E2E Smoke (`Photosynthesis`) | **PASS (Real API)** | `PAID_AI_ENABLED=false`, Groq free tier (`openai/gpt-oss-20b`), `16.7s`, 6 adaptive steps, 3 verified sources, 3 flashcards, 3 MCQs, 1 short-answer |
| Local Production Server Smoke (`next start -p 3099`) | **PASS** | `/api/health`, `/login`, `/class` (curated & dynamic), `/learn`, Neural images (`10/10` on disk, HTTP 200), `/assets-manifest.json` (`404`), protected APIs fail-closed (`503` without Supabase creds) |
| Secret Exposure & Workspace Isolation | **PASS** | 0 real secrets in tracked/untracked source files; Documents duplicate workspace untouched at `2f81d4d`; 0 ASHOKA/unrelated projects touched |
| Live Hosted Supabase (`trkiwjifuaaeitvyxwpb`) & Vercel Dashboard | **PENDING (External)** | Blocked on owner credentials/dashboard login (`BLK-01`..`BLK-05`) |

**Total Verified Automated Assertions:** **434 passed, 0 failed** (404 unit/integration/security/classroom + 30 real PostgreSQL 16 RLS) + **1 real free-tier live E2E generation**.

---

## 2. Detailed Test Matrix (Real vs. Mocked Breakdown)

### 2.1 Deterministic Automated Suites (Mocked AI / Local Harness)
| Suite | Scope | Result |
|---|---|---|
| `test/phase1UniversalEngine.test.ts` | Concept normalization, ambiguity/abuse rejection, curated 0-AI preservation, staged E2E across CS/Math/Biology/Physics/Engineering, XSS/SQL/citation validation, bounded 1-attempt repair, Groq→Gemini failover & quota caps, shared cache/dedup/recovery/private progress, all 12 visual kinds & Buddy Web Speech Node degradation | **9 passed, 0 failed** |
| `test/phase0SecurityStabilization.test.ts` | All 23 authenticated API routes, PII scrubbing, rate limits, body limits, Neural Networks step 2/3 visual mapping, 13 curated lessons | **9 passed, 0 failed** |
| `test/conceptIdentity.test.ts` | Canonical concept registry & alias resolution | **23 passed, 0 failed** |
| `test/phase3Security.test.ts` | Auth, routing & security invariants | **30 passed, 0 failed** |
| `test/phase4ProductionSecurity.test.ts` | Production security controls & fail-closed guards | **40 passed, 0 failed** |
| `test/neuralNetwork.test.ts` | Neural Networks 10-step engine & visuals | **11 passed, 0 failed** |
| `test/runSecurityRemediationTest.js` | Security remediation verification | **52 passed, 0 failed** |
| `test/runUXCorrectionAndVisualTest.js` | Classroom grid proportions & visual UX invariants (fixed stale literal check in Milestone 0) | **10 passed, 0 failed** |
| `test/runXiraWorkspaceTest.js` | XIRA workspace & contextual prompts | **16 passed, 0 failed** |
| `test/runTests.js` | Core intelligence, retrieval, grounding, prompt-injection & feedback loop | **76 passed, 0 failed** |
| `test/classTeachingQuality.test.ts` | Learner audit, mastery evidence, anti-leak checks | **20 passed, 0 failed** |
| `test/classVisualSystem.test.ts` | Buddy asset, stage-aware Smart Board, flashcards, tools modal | **9 passed, 0 failed** |
| `test/classTeachingContent.test.ts` | Curated theory quality & worked example numeric accuracy | **9 passed, 0 failed** |
| `test/runPhase5HardeningTest.js` | Production config, circuit breaker, rate limiter, redaction logger, health route, DDL | **90 passed, 0 failed** |

### 2.2 Real Local Database Verification (Real PostgreSQL 16)
| Suite | Environment | Result |
|---|---|---|
| `test/phase4Rls.pg.test.ts` | Real PostgreSQL 16 (`postgres:16-alpine` Docker container) executing `supabase/schema.sql` + `20261220_001_phase0_rls_hardening.sql` + `20261220_002_phase1_universal_lessons.sql` + Supabase `auth.uid()` shim | **30 passed, 0 failed** (25 Phase 0 + 5 Phase 1 checks `R7.1–R7.5`: shared read of ready generated lessons, curated overwrite block, cross-user `learner_lesson_progress` isolation, cross-user `lesson_generation_runs` isolation, single-flight dedup index enforcement) |

> *Transparency note:* Docker Desktop daemon was active during Milestone 2 when all 30/30 real PG16 RLS checks passed; the migration files and RLS test suite were not modified afterward. Live hosted Supabase (`trkiwjifuaaeitvyxwpb`) RLS verification remains **PENDING** until `BLK-01`/`BLK-02` are completed by the owner.

### 2.3 Real Free-Tier Provider Live Verification
| Test | Configuration | Observed Real Output |
|---|---|---|
| Single Live E2E Generation (`Photosynthesis`, `difficulty=beginner`, `allowNetworkGrounding=true`) | `PAID_AI_ENABLED=false`, real `GROQ_API_KEY` from local `.env.local` (never printed) | **PASS** — `status=ready`, latency `16,711 ms`, provider `groq`, model `openai/gpt-oss-20b`, `6` adaptive steps, `3` server-verified sources, `3` flashcards, `3` MCQs, `1` short-answer, full stage trace `understanding→curriculum→lesson_content→visuals→buddy→assessments→ready`. |

> *Real-world defect caught and fixed via live test:* Live Groq output initially surfaced two real LLM JSON variations (returning `buddyScript` as a plain string and truncating oversized repair payloads at 7,500 chars) and Gemini 2.5 Flash thinking-mode latency (>22s). Fixed cleanly by normalizing string/object `buddyScript`, making the bounded repair pass compact/untruncated with ID-based merging, and setting `thinkingConfig: { thinkingBudget: 0 }` on `gemini-2.5-*` models.

### 2.4 Local Production Server Smoke Verification (`next start -H 127.0.0.1 -p 3099`)
- `GET /api/health` → `200`
- `GET /login` → `200`
- `GET /class?concept=neural_network_basics&step=2` → `200`
- `GET /class?concept=neural_network_basics&step=3` → `200`
- `GET /class?concept=dc_motor` → `200`
- `GET /class?concept=photosynthesis` → `200` (dynamic universal classroom shell)
- `GET /learn?tab=explore&q=photosynthesis` → `200`
- `GET /images/neural-network/step-02-activation-functions.jpeg` → `200` (465,727 bytes; all 10 Neural Networks files verified intact)
- `GET /images/neural-network/step-03-forward-propagation.png` → `200` (2,449,431 bytes)
- `GET /assets-manifest.json` → `404`
- `POST /api/classroom/generate` (no Supabase creds) → `503` (fail-closed)
- `GET /api/classroom/progress` → `503` (fail-closed)
- `POST /api/chat` → `503` (fail-closed)
- `POST /api/speak` → `503` (fail-closed)
- `GET /api/user/state` → `503` (fail-closed)

---

## 3. Security Verification Checklist

- [x] All 23 protected API routes (including new `/api/classroom/generate`, `/api/classroom/generate/[runId]`, `/api/classroom/progress`) enforce `requireServerAuth`, `enforceRateLimits`, and `readJsonBodyWithLimit`.
- [x] Fail-closed `503` behavior verified when Supabase env vars are missing — zero unauthenticated free-tier AI consumption possible.
- [x] PII scrubber (`lib/security/piiScrubber.ts`) strips emails, phone numbers, API keys, and tokens before external AI calls; untrusted user/web text wrapped with `wrapUntrustedInput` + `UNTRUSTED_INPUT_SECURITY_RULE`.
- [x] `validateUniversalLesson` and `validateVisualSpec` reject `<script>`, `javascript:`, `on*=`, `<iframe>`, `DROP TABLE`, `; rm -rf`, and `child_process`; never execute AI-generated HTML/JS.
- [x] Server-verified citation allowlist strips any fabricated/unverified URLs before persistence or rendering.
- [x] `PAID_AI_ENABLED=false` and `SARVAM_TTS_ENABLED=false` enforced by default.
- [x] Secret scan across all tracked and non-`.env` untracked files found **0 real secrets** (only 1 synthetic redaction fixture `sk-abcdef...` inside `test/phase0SecurityStabilization.test.ts`).

---

## 4. Free-Tier Cost & Quota Considerations

- **Current Spend:** \$0/month (strictly card-free).
- **Per-Concept Generation Cost (Uncached):** ~3–4 compact Groq free-tier calls (~6k–8k total tokens across 1 curriculum pass + 2–3 step batches).
- **Cached / Curated Concept Cost:** 0 AI calls (all 13 curated concepts + any previously generated concept in `generated_lesson_versions`).
- **XIRA Cost Reduction:** Quick-action buttons (`Why?`, `Explain simpler`, `Give an example`, `Give me a hint`, `Go deeper`) cache non-PII answers in `xira_explanation_cache` so repeated classroom queries across students hit the DB cache instead of AI APIs.
- **Groq Free-Tier Caution:** Groq free-tier models enforce per-minute token (TPM) and daily request/token ceilings that vary by model and can change without notice. `AiOrchestrator` enforces `AI_DAILY_REQUEST_LIMIT` (default `500`), `AI_DAILY_TOKEN_LIMIT` (default `450000`), exponential backoff, circuit breaking, and automatic failover to Gemini Free Tier (`gemini-2.5-flash` with `thinkingBudget: 0`).

---

## 5. Known Limitations & External Setup Requirements

1. **Live Supabase Credentials Not Yet Configured Locally (`BLK-01`):** `.env.local` has empty `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Live two-user Auth/RLS and live DB caching against `trkiwjifuaaeitvyxwpb` must be verified once populated.
2. **Production Migrations Not Yet Applied (`BLK-02`):** Both `20261220_001_phase0_rls_hardening.sql` and `20261220_002_phase1_universal_lessons.sql` await owner backup confirmation and manual execution in Supabase SQL Editor.
3. **Live Browser Classroom Walkthrough:** Verified SSR/production-server HTTP 200 and full automated/unit suites; interactive authenticated browser walkthrough on a live Supabase-backed session is pending `BLK-01`.
4. **Live Groq Visual Diversity:** In the live `Photosynthesis` test, `openai/gpt-oss-20b` selected `process_diagram` across all 6 steps (valid and accurate for a biochemical pathway, though prompt-tuning in Phase 2 can encourage mixing `labeled_component`, `comparison`, and `step_transformation` across steps).
5. **Vercel & GitHub Account Hygiene (`BLK-03`, `BLK-04`, `BLK-05`):** Confirm Vercel Git linkage to `vijayaragavanv7727/Xpedition-new`, switch Windows GCM from `vijayaragavan7727` to `vijayaragavanv7727`, and verify Google OAuth redirect URLs in `trkiwjifuaaeitvyxwpb`.

---

## 6. Production Deployment Checklist (Owner-Executed)

1. **Backup First:** In Supabase Dashboard → `trkiwjifuaaeitvyxwpb` → Database → Backups, confirm a recent snapshot/backup before applying SQL migrations.
2. **Apply Migrations in Order (SQL Editor on `trkiwjifuaaeitvyxwpb`):**
   - Step A: Execute `supabase/migrations/20261220_001_phase0_rls_hardening.sql`
   - Step B: Execute `supabase/migrations/20261220_002_phase1_universal_lessons.sql`
   - Verify all 6 Phase 1 tables exist with `rowsecurity = true` in `pg_tables`.
3. **Configure Environment Variables (Local `.env.local` & Vercel Production):**
   - `NEXT_PUBLIC_SUPABASE_URL=https://trkiwjifuaaeitvyxwpb.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key from trkiwjifuaaeitvyxwpb>`
   - `GROQ_API_KEY=<free-tier key>`
   - `GEMINI_API_KEY=<free-tier key>`
   - `PAID_AI_ENABLED=false`
   - `SARVAM_TTS_ENABLED=false`
   - `AI_DAILY_REQUEST_LIMIT=500`
   - `AI_DAILY_TOKEN_LIMIT=450000`
   - Never reuse legacy Supabase ref `sdzxtkksqybwqugsmgpk`.
4. **Verify Auth & Git Linkage:**
   - Supabase Auth → URL Configuration: Site URL `https://xpedition-new.vercel.app`, Redirect URL `https://xpedition-new.vercel.app/auth/callback`.
   - Vercel Project Settings → Git: linked to `vijayaragavanv7727/Xpedition-new` (`main`).
5. **Merge & Deploy:**
   - Switch local Windows GCM to `vijayaragavanv7727`.
   - Review `git diff main..phase-1/universal-lesson-engine`, merge into `main`, push to `origin`, and monitor Vercel build.
6. **Post-Deploy Live Smoke Test:**
   - Sign in as a real student account on `https://xpedition-new.vercel.app`.
   - Verify curated `/class?concept=neural_network_basics` (Step 2 = Activation Functions, Step 3 = Forward Propagation, 0 AI calls).
   - Search an arbitrary topic (e.g., `Photosynthesis` or `Binary Search`), verify staged loading, programmatic visuals, Buddy Web Speech Play/Pause/Stop, XIRA quick actions, and instant cached reload on second visit.

---

## 7. Rollback Instructions

- **Application Rollback (Zero-Downtime):**
  - On Vercel: Dashboard → Deployments → select the previous healthy deployment → **Promote to Production**.
  - In Git: `git revert <phase1-merge-commit>` (never force-push `main`).
- **Database Rollback (Additive Migration Safety):**
  - Because `20261220_002_phase1_universal_lessons.sql` is 100% additive and does not modify any existing Phase 0 tables, rolling back the app code works immediately even with the Phase 1 tables still present.
  - If a full schema removal is ever desired after verifying no retained user progress is needed:
    ```sql
    DROP FUNCTION IF EXISTS public.xp_cache_xira_explanation(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
    DROP FUNCTION IF EXISTS public.xp_upsert_generated_lesson(TEXT, TEXT, TEXT, TEXT, TEXT, SMALLINT, TEXT, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, TEXT[]);
    DROP TABLE IF EXISTS public.xira_explanation_cache;
    DROP TABLE IF EXISTS public.learner_lesson_progress;
    DROP TABLE IF EXISTS public.lesson_generation_runs;
    DROP TABLE IF EXISTS public.generated_lesson_versions;
    DROP TABLE IF EXISTS public.concept_aliases;
    DROP TABLE IF EXISTS public.concepts;
    ```

---

## 8. Release Readiness Assessment

- **Local Engineering Readiness:** **READY** — All locally achievable acceptance criteria are satisfied (434/434 automated tests including 30/30 real PG16 RLS, 1 real free-tier Groq E2E pass, clean `typecheck`, `lint`, `next build`, and `next start` smoke verification).
- **Production Deployment Readiness:** **CONDITIONAL (Pending External Owner Steps)** — Requires completing `BLK-01` through `BLK-05` (populating `trkiwjifuaaeitvyxwpb` credentials, backing up & applying the two SQL migrations, verifying Vercel/OAuth settings, and running a live authenticated 2-user smoke check).

---

## 9. Phase 2 Integration Recommendations

1. **Hybrid Visual Provider Plug-In (Using `VisualProviderRegistry`):**
   - Plug in a **Wikimedia Commons / OpenStax Educational Reference Provider** (strict CC-BY / CC0 / Public Domain license + attribution enforcement, cached in Supabase Storage free tier ≤ 1 GB) for anatomy, geography, astronomy, and historical photographs while keeping programmatic SVG/KaTeX for math, CS, circuits, and processes.
   - Plug in optional **ComfyUI** provider only when a healthy remote/local GPU worker URL is explicitly configured (`COMFYUI_ENABLED=true`), with automatic fallback to programmatic visuals.
2. **Visual Diversity & Interactive Simulations:**
   - Encourage curriculum blueprints to assign varied visual kinds across steps (`labeled_component`, `comparison`, `math_graph`, `step_transformation`, `flowchart`) rather than repeating one kind.
   - Add lightweight interactive sliders/toggles inside `math_graph` and `step_transformation` (declarative parameter bindings only — never arbitrary AI code).
3. **Distributed Rate Limiting:**
   - Add optional Upstash Redis free-tier / Supabase-backed rate-limit store behind `lib/security/rateLimiter.ts` for strict cross-instance rate limiting across serverless Vercel invocations.
4. **Content Quality & Review Loop:**
   - Add an admin/instructor review flag on `generated_lesson_versions` (`status = 'verified'` vs `'ready'`) and a "Report inaccuracy" button so community corrections improve cached shared lessons for all future learners.

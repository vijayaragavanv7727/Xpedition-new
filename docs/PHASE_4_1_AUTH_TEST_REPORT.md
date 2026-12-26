# XPEDITION Phase 4.1 — Authentication Test, PG16 RLS, Build & UI Verification Report

- **Date:** 2026-12-27
- **Branch:** `phase-4.1/xpedition-identity-authentication`
- **Verification Scope:** Local automated tests, real Docker PostgreSQL 16 engine, Next.js production build, static client-bundle secret scan, and real headless Chromium UI/security/performance verification.
- **Honest Verification Boundary:** Live Google OAuth sign-in against Google production servers and live hosted Supabase GoTrue (`trkiwjifuaaeitvyxwpb`) are **NOT yet verified** because `.env.local` currently lacks the owner's `NEXT_PUBLIC_SUPABASE_ANON_KEY` and Google Cloud OAuth Client ID/Secret. All local/mocked vs. real DB/Chromium tests are explicitly separated below.

---

## 1. Executive Summary Matrix

| Verification Gate | Result | Details |
|---|---|---|
| **Phase 4.1 Auth Reliability Suite (20 Scenarios + CSP)** | **PASS (21/21)** | `test/phase41AuthReliability.test.ts` (unit/integration/invariant tests) |
| **Real Docker PostgreSQL 16 Identity & RLS (Migration 008)** | **PASS (7/7)** | `test/phase41IdentityRls.pg.test.ts` (real PG 16.16 engine + rollback/reapply) |
| **All Real Docker PostgreSQL 16 Suites (6 Suites Total)** | **PASS (72/72)** | Phase 0–4.1: `phase4Rls` (33), `phase3AdaptiveRls` (18), `phase41IdentityRls` (7), `phase3a1` (5), `phase3a2` (5), `phase4PgExplain` (4) |
| **All TypeScript Regression Suites** | **PASS (48/48)** | Every `test/*.test.ts` suite passed with 0 failures |
| **All Python CPU Regression Tests** | **PASS (10/10)** | `test_model_lab_cpu.py` (4/4) + `test_vision_runner_cpu.py` (6/6) |
| **TypeScript Typecheck (`npm run typecheck`)** | **PASS (0 errors)** | Clean `tsc --noEmit` |
| **ESLint (`npm run lint`)** | **PASS (0 errors)** | Zero new warnings introduced |
| **Production Build (`npm run build`)** | **PASS (55/55 pages)** | Compiled cleanly; `/class/[conceptId]` held at `289 kB`, `/login` `193 kB` (+4 kB) |
| **Static Bundle Secret & Obsolete Ref Scan** | **PASS (0 leaks)** | 113 `.next/static/**/*.js` chunks scanned (`gsk_`, `AIza`, `GOCSPX-`, `service_role`, `sdzxtkksqybwqugsmgpk`, `YOUTUBE_API_KEY`) |
| **Stage J Real Chromium UI, Security & Perf QA** | **PASS (0 failures)** | Desktop (`1280x800`) + Mobile (`390x844`) visual screenshots verified; 0 broken images; 0 page errors; 0 horizontal overflow |
| **Real Hosted Google OAuth & Live Supabase E2E** | **PENDING OWNER** | Blocked solely on owner configuring `trkiwjifuaaeitvyxwpb` anon key & Google Cloud OAuth credentials |

---

## 2. All 20 Mandatory Auth Test Scenarios (`test/phase41AuthReliability.test.ts`)

| # | Scenario | Verification Type | Status |
|---|---|---|---|
| 1 | Google GIS SHA-256 nonce generation, uniqueness & verification | Unit (Web Crypto) | **PASS** |
| 2 | Invalid OAuth callback error sanitization & missing code handling | Source/route invariant | **PASS** |
| 3 | Missing/expired session fail-closed (`401` / `503`, never fake user) | Unit (`evaluateServerAuth`) | **PASS** |
| 4 | Returning user `/login` auto-redirect (respecting `?switch=1`, `recovery`, `error`) | Middleware invariant | **PASS** |
| 5 | Middleware cookie-options preservation (`copyCookiesWithOptions`) | Middleware invariant | **PASS** |
| 6 | Concurrent token refresh dedup (6 parallel calls -> 1 `refreshSession()`) | Unit (async concurrency) | **PASS** |
| 7 | Interrupted login / OAuth callback replay recovery (`getUser()` fallback) | Route invariant | **PASS** |
| 8 | Transient network error bounded exponential backoff recovery | Unit (mocked fetch failure) | **PASS** |
| 9 | Open-redirect (`//`, `/\`, `https:`, `javascript:`, `/%2f`, CRLF, auth loop) & localhost origin | Unit (`redirectSafety.ts`) | **PASS** |
| 10 | Duplicate profile prevention (idempotent `ON CONFLICT` & `xp_ensure_profile_v1`) | Migration 008 + PG16 | **PASS** |
| 11 | Protected routes (`/home`, `/profile`, `/passport`, `/admin`, etc.) vs public `/passport/[id]` | Unit + live Chromium | **PASS** |
| 12 | Logout clears `sb-*` cookies, sets `Cache-Control: no-store`, preserves origin | Route invariant | **PASS** |
| 13 | Cross-user shared-device local storage purge (`AuthIdentitySync`) | Component invariant | **PASS** |
| 14 | Email/password anti-enumeration errors & minimal Google scopes (`openid email profile`) | Component invariant | **PASS** |
| 15 | Password reset (`resetPasswordForEmail`) + `token_hash` recovery callback + `updateUser` | Component + route + Chromium | **PASS** |
| 16 | Account-linking safety (rejects unverified emails & email mismatches) | Unit (`evaluateIdentityLinkSafety`) | **PASS** |
| 17 | Auth listener cleanup (`onAuthStateChange`, `BroadcastChannel`, `storage`, `visibilitychange`) | Unit + component invariant | **PASS** |
| 18 | HTTP `429` & rate-limit handling (zero retry storms: 1 attempt only) | Unit (`retryTransientAuthCall`) | **PASS** |
| 19 | Account deletion fresh-reauth check (`<= 15 min`, `REAUTH_REQUIRED`), confirmation, zero IDOR | Unit + route + PG16 | **PASS** |
| 20 | Cross-platform XPEDITION ID mapping across all 5 products & HTTPS-only avatars | Unit (`deriveXpeditionIdentity`) | **PASS** |
| 21 | Strict CSP allowlisting `https://accounts.google.com` & `https://lh3.googleusercontent.com` | Config invariant | **PASS** |

---

## 3. Real Docker PostgreSQL 16 Verification (`phase41IdentityRls.pg.test.ts`)

Real PostgreSQL `16.16` caught two genuine SQL defects during testing that were immediately fixed in Migration `008`:
1. `classroom_sessions` / legacy tables have `TEXT` `user_id` columns alongside `UUID` tables — fixed `xp_delete_user_data_v1()` to inspect `pg_attribute.atttypid` so both `UUID` and `TEXT` `user_id` columns delete cleanly with exact types.
2. `public.peer_quests` uses `author_user_id` (not `sender_id`) — fixed in `xp_delete_user_data_v1()`.

All **7/7** Phase 4.1 PG16 checks + all **65/65** existing PG16 checks (**72/72 total**) passed, including full Migration 008 rollback (`rollback_phase41_identity.sql`) and clean reapplication.

---

## 4. Stage J — Real Chromium UI Preservation & Performance Comparison

Measured on compiled production server (`next start`, `scripts/phase41_chromium_qa.mjs`, output saved to `test/artifacts/phase41/chromium_qa_results.json`):

| Route | Viewport | Phase 4 Baseline First Load JS | Phase 4.1 First Load JS | Warm FCP / LCP | CLS | TBT | Broken Imgs / Errors |
|---|---|---|---|---|---|---|---|
| `/login` | Desktop `1280x800` | `189 kB` | **`193 kB`** (+4 kB) | **132 ms / 132 ms** (cold: 376 ms) | `0.0333` | **0 ms** | 0 / 0 |
| `/login` | Mobile `390x844` | `189 kB` | **`193 kB`** | **108 ms / 108 ms** | `0.0222` | **0 ms** | 0 / 0 |
| `/login?mode=signup` | Desktop `1280x800` | `189 kB` | **`193 kB`** | **80 ms / 80 ms** | `0.0333` | **0 ms** | 0 / 0 |
| `/login?mode=recovery` | Desktop `1280x800` | N/A | **`193 kB`** | **84 ms / 84 ms** | `0.0027` | **0 ms** | 0 / 0 |
| `/privacy` | Desktop `1280x800` | `101 kB` | **`101 kB`** (0 kB) | **92 ms / 92 ms** | `0.0034` | **0 ms** | 0 / 0 |
| `/class/[conceptId]` | Desktop `1280x800` | `289 kB` | **`289 kB`** (0 kB) | **148 ms / 260 ms** | `0.0933` | **0 ms** | 0 / 0 page errors |
| `/xira` | Desktop `1280x800` | `249 kB` | **`249 kB`** (0 kB) | Verified HTTP 200 | Verified | **0 ms** | 0 / 0 page errors |
| `/world` | Desktop `1280x800` | `96.7 kB` | **`97.2 kB`** (+0.5 kB) | **148 ms / 160 ms** | `0.0000` | **0 ms** | 0 / 0 page errors |

### Live Production Security Probes (`next start`)
- `GET /home` (unauthenticated) -> redirected cleanly to `/login?error=auth_unavailable&next=%2Fhome` (fail-closed verified!).
- `GET /profile` (unauthenticated) -> redirected cleanly to `/login?error=auth_unavailable&next=%2Fprofile` (fail-closed verified!).
- `GET /auth/callback?next=//evil.com` -> HTTP `307` redirect to safe `/login?error=auth_unavailable` (zero `evil.com` leakage!).
- Visual screenshots (`login_desktop.png`, `signup_desktop.png`, `login_mobile.png`, `world_desktop.png`) directly inspected: **zero UI/UX redesign**, warm study login screen and COC Stage 1 World theme preserved intact.

# XPEDITION — Phase 7E Execution Plan

1. **Protected Course Scope Hygiene (Section 3):**
   - Gate draft Phase 7D courses behind `NEXT_PUBLIC_COURSES_PREVIEW_ENABLED === 'true'` (default `false`), removing incomplete courses from the normal sidebar/mobile quick-access strip and showing an honest "Flagship Courses In Production (Phase 7D-R)" notice on `/courses` while preserving all course, certification, and ambassador code.
2. **Phase 7E.4 — Genuine Code Lab Runtimes:**
   - Install `sql.js` (MIT) and copy `sql-wasm.wasm` to `public/wasm/sql-wasm.wasm` for 100% self-hosted genuine **SQLite3 WASM** execution (lazy-loaded on first SQL run, full DDL/DML/JOIN/GROUP BY/CTE support).
   - Add dedicated isolated Web Worker (`public/workers/pyodideWorker.js`) loading genuine **Pyodide CPython WASM** (`MPL-2.0`) lazily on first Python run with `stdin` input buffer, hard cancellation (`worker.terminate()`), timeout guard, network globals stripped post-init, and honest runtime status badge (`Pyodide CPython WASM` vs `Offline Educational Fallback`).
   - Update `next.config.mjs` CSP strictly to add `'wasm-unsafe-eval'`, `worker-src 'self' blob:`, and `https://cdn.jsdelivr.net` for Pyodide WASM loading while keeping `'self'` isolation intact.
   - Keep C, C++, and Java explicitly non-executable and clearly labeled.
3. **Phase 7E.11 — Server-Authoritative Premium Entitlements:**
   - Create `lib/entitlements/entitlementEngine.ts` (Free vs Premium feature matrix, configurable durations, expiration checks, admin promotional & Ambassador non-cash grants, replay/abuse protection, zero real payments).
   - Create `app/api/entitlements/route.ts` (`GET` current learner entitlements; `POST` admin-only grant/revoke with fail-closed `403`).
4. **Phase 7E.10 — Campus Ambassador Eligibility Gate:**
   - Add configurable `requireCourseCompletion` prerequisite tracking in `lib/ambassadors/ambassadorEngine.ts` (preserving the planned Phase 7D-R course completion prerequisite without bypassing it, while supporting isolated test fixtures).
5. **Phase 7E.5 + 7E.8 — World WebGL Recovery & Cloud Sync Hygiene:**
   - Verify `webglcontextlost` / `webglcontextrestored` handling and resource cleanup in `KingdomWorld3D.tsx`.
   - Add `lib/persistence/syncHealth.ts` for user-scoped sync queue telemetry, logout cleanup verification, and honest sync status reporting.
6. **Phase 7E.13 — Additive Migration `014` + Isolated Docker PostgreSQL 16 Rehearsal:**
   - Author `supabase/migrations/014_phase7e_entitlements_and_hardening.sql` + rollback.
   - Rehearse Migrations `012`, `013`, and `014` (apply → verify tables/RLS/constraints/anti-self-referral → rollback → reapply) in an isolated Docker `postgres:16-alpine` container. Never touch hosted Supabase.
7. **Verification, Documentation & Preview Push:**
   - Write `test/phase7ePlatform.test.ts` covering all Phase 7E upgrades.
   - Run `typecheck`, `lint`, all regression suites, `next build`, and Playwright verification.
   - Write all 10 mandatory Phase 7E documents, commit cleanly, push to `origin/phase-4b/audit-and-precision`, and STOP before Phase 7D-R.

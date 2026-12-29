# XPEDITION — Phase 7E Security & Privacy Report

## 1. Cost & Experimental AI Flag Audit
Verified via `.env.local` and `npx vercel env ls preview` (no secret values printed):
- `PAID_AI_ENABLED=false`
- `SARVAM_TTS_ENABLED=false`
- `COMFYUI_ENABLED=false`
- `XIRA_SLM_ENABLED=false`
- `XIRA_SLM_RELEASE_GATE_PASSED=false`
- `XIRA_GENERATIVE_IMAGE_ENABLED=false`
- `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false`

## 2. Code Lab Isolation & CSP Review
- **Zero Server-Side Code Execution:** Python, JavaScript, SQL, and HTML/CSS run 100% inside the browser.
- **SQLite3 WASM (`sql.js`, MIT):** Loaded from `'self'` (`/wasm/sql-wasm.wasm`) with zero external network calls and resettable in-memory database.
- **Pyodide CPython WASM (`MPL-2.0`):** Loaded lazily inside `/workers/pyodideWorker.js`; `self.fetch` and `self.XMLHttpRequest` are stripped immediately after WASM initialization; hard cancellation terminates the worker (`worker.terminate()`); `js.window`/`js.document`/`pyodide_http` blocked defensively.
- **CSP (`next.config.mjs`):** Tightly scoped (`script-src` adds `'wasm-unsafe-eval'` and `https://cdn.jsdelivr.net`; `worker-src 'self' blob:`; `frame-ancestors 'none'`).

## 3. Authorization, Entitlements & Anti-Abuse Controls
- **Admin Endpoints (`/api/admin/courses`, `/api/ambassadors` PATCH, `/api/entitlements` POST):** Fail closed with HTTP `403` unless user email is in `ADMIN_EMAILS` or Supabase `app_metadata.role === 'admin'`.
- **Assessments & Certificates (`/api/courses/assessment`, `/api/certificates/verify`):** Answer keys never sent to browser; grading is strictly server-side; public verification uses restricted disclosure (no `userId` or email).
- **Premium Entitlements (`/api/entitlements`):** Server-authoritative with idempotency keys, UTC expiration enforcement, revocation support, and `paymentsEnabled: false`.
- **Cloud Sync Logout Hygiene (`lib/persistence/syncHealth.ts`):** `purgeAllUserScopedLocalData()` removes all user-scoped queues and cached records on sign-out to prevent shared-device leakage.

## 4. Database RLS & Service-Role Isolation
- All 13 tables across pending Migrations `012`, `013`, and `014` passed isolated Docker PostgreSQL 16 verification with **13/13 tables having RLS enabled**.
- `SUPABASE_SERVICE_ROLE_KEY` is never exposed to client bundles.

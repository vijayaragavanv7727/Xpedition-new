# XPEDITION — Phase 7E-FINAL Security & Privacy Report

## 1. Hosted Supabase (`trkiwjifuaaeitvyxwpb`) Security State
- **73/73** public tables have Row-Level Security (RLS) enabled (verified live post-migration).
- **Pre-migration backup:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\backups\pre-phase7e-2026-12-29\` (outside Git).
- **Post-migration backup:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\backups\post-phase7e-2026-12-29\` (`roles.sql` 358 B, `schema.sql` 188,212 B, `data.sql` 195,225 B; SHA-256 verified; excludes Supabase-managed `auth.*` internals and Storage object binaries).
- **Hosted Anon Write Denial:** Live PostgREST `POST` with `anon` key to `user_entitlement_grants`, `issued_certificates`, `admin_audit_logs`, `ambassador_applications`, and `course_assessment_attempts` all returned HTTP `401`.
- **Two-User RLS Isolation & Constraints:** Verified in isolated PostgreSQL 17 restored-backup rehearsal (`Self-referral blocked by CHECK`, `Entitlement replay blocked by UNIQUE(user_id, idempotency_key)`, User 2 sees `0` of User 1's rows).

## 2. Pyodide & SQLite WASM Code Lab Isolation
- `public/workers/pyodideWorker.js` strips `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `importScripts`, and `navigator.sendBeacon` immediately after Pyodide WASM core loads.
- `lib/codelab/wasmRuntimes.ts` defensively blocks `js.window`, `js.document`, and `pyodide_http` bridge identifiers, enforces a 25s cold-load / execution timeout, and supports instant cancellation via `worker.terminate()`.
- `sql.js` (`public/wasm/sql-wasm.wasm`, MIT) runs 100% locally in memory with zero server or Supabase access.

## 3. Cost & Experimental AI Flags (Verified `false`)
- `PAID_AI_ENABLED=false`
- `SARVAM_TTS_ENABLED=false`
- `COMFYUI_ENABLED=false`
- `XIRA_SLM_ENABLED=false`
- `XIRA_SLM_RELEASE_GATE_PASSED=false`
- `XIRA_GENERATIVE_IMAGE_ENABLED=false`
- `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED=false`
- **Additional Expenditure:** `₹0`.

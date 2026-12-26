# XPEDITION Phase 4.1 — Unified XPEDITION ID Architecture

## 1. Canonical Identity Model

**XPEDITION ID** is the single canonical learner identifier anchored on Supabase `auth.users(id)` (`UUID`). Every learner has **one** account and **one** UUID across all authorized XPEDITION products:

| Product Surface | Product ID (`XpeditionProductId`) | Primary Auth Mechanism | Shared Data Boundary |
|---|---|---|---|
| XPEDITION Adaptive Learning Web | `xpedition_web` | GIS ID-token / OAuth PKCE / Email | `profiles`, `mastery`, `learner_*`, `attempts`, `classroom_sessions` |
| XIRA Standalone AI Assistant | `xira_ai` | Shared Supabase JWT / XPEDITION ID | `xira_memories`, `xira_generative_image_jobs`, `learner_*` |
| XPEDITION World Browser Game | `xpedition_world` | Shared Supabase session cookie | `world_state`, `game_state`, `mastery`, `passport_snapshots` |
| Future Godot Android Game | `xpedition_android_godot` | Android Credential Manager -> `signInWithIdToken` | Same `auth.users(id)` UUID & RLS policies |
| Future Standalone Desktop Game | `xpedition_desktop` | System browser PKCE + localhost/custom-URI loopback | Same `auth.users(id)` UUID & RLS policies |

Implemented in [`lib/auth/xpeditionIdentity.ts`](../lib/auth/xpeditionIdentity.ts):
- `deriveXpeditionIdentity(user)` normalizes Supabase `User` metadata (including Google `full_name`, `name`, `picture`, `avatar_url`, and `app_metadata.providers`) into a single `XpeditionIdentity` contract.
- Rejects non-HTTPS avatar URLs (`javascript:`, `http:`, `data:`) cleanly to `null`.
- Enforces `evaluateIdentityLinkSafety(existing, incoming)` — NEVER auto-merges or links accounts unless BOTH emails match case-insensitively AND both are verified.

---

## 2. Database Migration 008 (Additive & Reversible)

- **Migration file:** `supabase/migrations/20261227_008_phase41_xpedition_identity.sql`
- **Rollback file:** `supabase/rollback_phase41_identity.sql`
- **Production status:** **LOCAL ONLY — NOT applied to live Supabase (`trkiwjifuaaeitvyxwpb`)** pending owner backup & authorization.

### Summary of Migration 008 Changes
1. **Additive columns on `public.profiles`:** `avatar_url TEXT`, `auth_provider TEXT DEFAULT 'email'`, `last_sign_in_at TIMESTAMPTZ`.
2. **Hardened `public.handle_new_user()` trigger (`SECURITY DEFINER`, `SET search_path = public, pg_temp`):**
   - Extracts `display_name` with precedence `display_name -> full_name -> name -> email local part -> 'Learner'`.
   - Validates `avatar_url` / `picture` strictly against `^https://`.
   - Safely reads `raw_app_meta_data->>'provider'` via `to_jsonb(NEW)` for full compatibility.
   - Guarantees non-null email fallback (`<id>@no-email.xpedition.local`) and `ON CONFLICT DO NOTHING` on `public.users` + `ON CONFLICT (id) DO UPDATE` on `public.profiles` so duplicate profiles and signup constraint crashes cannot occur.
3. **`public.xp_ensure_profile_v1(p_display_name, p_avatar_url, p_auth_provider)`:**
   - Caller-scoped (`auth.uid()`), idempotent profile reconciliation; `PUBLIC` and `anon` explicitly revoked.
4. **`public.xp_delete_user_data_v1()`:**
   - Caller-scoped (`auth.uid()`, zero `p_user_id` parameter -> zero IDOR by construction); `PUBLIC` and `anon` explicitly revoked.
   - Dynamically checks `pg_attribute` column type (`uuid` vs `text`) and atomically clears all caller-owned rows across all Phase 0–4 tables (`learner_*`, `xira_*`, `classroom_*`, `attempts`, `mastery`, `world_state`, `game_state`, `peer_quests`, `raid_sessions`, `profiles`, `users`).

Verified in real Docker PostgreSQL 16 (`test/phase41IdentityRls.pg.test.ts`: **7/7 passing**, including full rollback & clean reapplication).

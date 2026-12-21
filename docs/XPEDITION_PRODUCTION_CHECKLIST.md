# XPEDITION — Consolidated Owner Production Deployment Checklist

All local engineering, 33/33 real PostgreSQL 16 RLS checks, 6/6 real headless Chromium browser checks, 258-record Stage B dataset validation, and production build checks are complete. Complete the following external owner actions in order before promoting to production:

---

## 1. Supabase Configuration (`trkiwjifuaaeitvyxwpb`)
- [ ] Open Supabase Dashboard → Organization **College Projects** → Project **`trkiwjifuaaeitvyxwpb`**.
- [ ] Go to **Project Settings → API** and copy:
  - `NEXT_PUBLIC_SUPABASE_URL=https://trkiwjifuaaeitvyxwpb.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable / anon key>` (NEVER copy `service_role` into `NEXT_PUBLIC_*`, NEVER reuse legacy `sdzxtkksqybwqugsmgpk`).
- [ ] Add both values to local `.env.local` and Vercel Production Environment Variables.

## 2. Database Backup & Additive Migrations (`001` → `002` → `003`)
- [ ] Verify a fresh database backup/snapshot exists in Supabase Dashboard → Database → Backups.
- [ ] Run Section 1 of `supabase/verify_phase2_migrations.sql` in SQL Editor to record baseline counts.
- [ ] Execute migrations strictly in order:
  1. `supabase/migrations/20261220_001_phase0_rls_hardening.sql`
  2. `supabase/migrations/20261220_002_phase1_universal_lessons.sql`
  3. `supabase/migrations/20261220_003_phase2_xira_foundation.sql`
- [ ] Run Section 2 of `supabase/verify_phase2_migrations.sql` and confirm:
  - All 12 Phase 1 + Phase 2 tables show `rowsecurity = true`.
  - Zero public tables show `rowsecurity = false`.
  - All 3 `SECURITY DEFINER` RPCs and all 4 indexes exist.

## 3. Supabase Authentication & Two-User Verification
- [ ] In Supabase Dashboard → Authentication → URL Configuration:
  - Site URL: `https://xpedition-new.vercel.app`
  - Redirect URLs: `https://xpedition-new.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`
- [ ] Confirm Email Auth and Google OAuth Client ID/Secret are enabled.
- [ ] Perform two-user isolation smoke test with two test student accounts (verify User B cannot view User A's progress, notes, or private evaluations).

## 4. GitHub Credential Switch & Vercel Verification
- [ ] Switch Windows Git Credential Manager from `vijayaragavan7727` to `vijayaragavanv7727`:
  ```powershell
  git credential-manager github logout vijayaragavan7727
  git credential-manager github login
  ```
- [ ] In Vercel Dashboard → `xpedition-new` → Settings → Git, confirm connected repository is `vijayaragavanv7727/Xpedition-new` (`main`).
- [ ] Confirm Vercel Environment Variables include:
  - `PAID_AI_ENABLED=false`
  - `SARVAM_TTS_ENABLED=false`
  - `XIRA_SLM_ENABLED=false`
  - `XIRA_WIKIMEDIA_ENABLED=true`
  - `COMFYUI_ENABLED=false`
  - `GROQ_API_KEY` and `GEMINI_API_KEY` (server-only, never `NEXT_PUBLIC_*`)
- [ ] Review diff, merge `phase-2-completion/xira-training-and-verification` → `main`, push to `origin`, and verify live deployment on `https://xpedition-new.vercel.app`.

## 5. Rollback Plan
- **App Rollback:** Promote previous healthy deployment in Vercel Dashboard, or `git revert <merge-commit>` (never force-push).
- **DB Rollback:** Migrations `001`, `002`, and `003` are strictly additive; rolling back app code requires zero destructive schema changes. Drop statements are preserved in `docs/PHASE_1_VERIFICATION_REPORT.md` and `docs/PHASE_2_VERIFICATION_REPORT.md`.

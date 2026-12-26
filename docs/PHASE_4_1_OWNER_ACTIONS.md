# XPEDITION Phase 4.1 — Consolidated Owner Action Checklist

Every local code, migration, test, and build task for Phase 4.1 is complete. The external actions below require **your direct account login / authorization** because Antigravity does not modify live Supabase, Google Cloud Console, Vercel, or GitHub without explicit owner execution.

All actions below maintain **₹0 additional expenditure**.

---

## Action 1 — Configure Local `.env.local` & Vercel Environment Variables (Supabase `trkiwjifuaaeitvyxwpb`)

- **Console URL:** `https://supabase.com/dashboard/project/trkiwjifuaaeitvyxwpb/settings/api`
- **Section:** `Project Settings -> API` (never use obsolete `sdzxtkksqybwqugsmgpk`)
- **Current State:** `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are currently empty in local `.env.local`.
- **Target Settings (in local `.env.local` AND Vercel Project Settings -> Environment Variables for Production + Preview):**
  - `NEXT_PUBLIC_SUPABASE_URL=https://trkiwjifuaaeitvyxwpb.supabase.co`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<copy publishable/anon key from trkiwjifuaaeitvyxwpb>`
  - Keep `NEXT_PUBLIC_XPEDITION_DEV_AUTH_BYPASS` unset in Vercel Production/Preview.
  - Keep all 7 experimental AI flags `false` (`PAID_AI_ENABLED`, `SARVAM_TTS_ENABLED`, `COMFYUI_ENABLED`, `XIRA_SLM_ENABLED`, `XIRA_SLM_RELEASE_GATE_PASSED`, `XIRA_GENERATIVE_IMAGE_ENABLED`, `XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED`).
- **Why Required:** Enables real Supabase Auth & RLS against the correct college project.
- **Security Note:** Never place `SUPABASE_SERVICE_ROLE_KEY` in any `NEXT_PUBLIC_*` variable.
- **Cost:** ₹0.
- **Verification:** Restart local `npm run dev` and open `/login` — `"Sign-in is unavailable"` disappears.
- **Rollback:** Clear or revert env vars in `.env.local` / Vercel.

---

## Action 2 — Configure Google Cloud OAuth Consent Screen & Web Client ID

- **Console URL:** `https://console.cloud.google.com/apis/credentials` and `https://console.cloud.google.com/apis/credentials/consent`
- **Section:** `APIs & Services -> OAuth consent screen` + `Credentials -> Create OAuth 2.0 Client ID (Web application)`
- **Target Settings (Consent Screen):**
  - App name: `XPEDITION`
  - User type: `External`
  - Publishing status: **`In production`** (removes the 100-test-user limit & 7-day refresh token expiry)
  - Scopes: **`openid`**, **`email`**, **`profile`** ONLY (zero Gmail/Drive/Contacts scopes)
  - Homepage: `https://xpedition-new.vercel.app/login`
  - Privacy Policy: `https://xpedition-new.vercel.app/privacy`
  - Terms of Service: `https://xpedition-new.vercel.app/terms`
  - Support email: your verified college/project Google account email
- **Target Settings (Web OAuth Client ID):**
  - Authorized JavaScript origins:
    - `https://xpedition-new.vercel.app`
    - `http://localhost:3000`
  - Authorized redirect URIs:
    - `https://trkiwjifuaaeitvyxwpb.supabase.co/auth/v1/callback`
- **Environment Variable (Optional ₹0 GIS XPEDITION-Branded Sign-In):**
  - Copy ONLY the **Client ID** (`*.apps.googleusercontent.com`) into `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in `.env.local` and Vercel.
  - Copy BOTH **Client ID** and **Client Secret** into **Supabase Dashboard** (Action 3) — NEVER put the Client Secret in `.env.local` public variables or Git!
- **Cost:** ₹0.
- **Verification:** Google sign-in prompts with **XPEDITION** branding on your origin via GIS (with PKCE fallback).
- **Rollback:** Remove `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (reverts instantly to OAuth PKCE fallback) or disable provider in Supabase.

---

## Action 3 — Enable Google Provider & Redirect Allowlist in Supabase Dashboard

- **Console URL:** `https://supabase.com/dashboard/project/trkiwjifuaaeitvyxwpb/auth/providers` and `https://supabase.com/dashboard/project/trkiwjifuaaeitvyxwpb/auth/url-configuration`
- **Target Settings:**
  1. `Authentication -> Providers -> Google`:
     - Enable Google provider.
     - Paste Google **Client ID** and **Client Secret** from Action 2.
     - Keep **"Skip nonce check"** **OFF** (disabled) so Supabase cryptographically validates the GIS SHA-256 nonce!
  2. `Authentication -> URL Configuration`:
     - Site URL: `https://xpedition-new.vercel.app`
     - Additional Redirect URLs:
       - `https://xpedition-new.vercel.app/auth/callback`
       - `http://localhost:3000/auth/callback`
  3. `Authentication -> Providers -> Email`:
     - Keep `Confirm email` **ON** for email/password security (Google OAuth already verifies email and bypasses email confirmation automatically).
     - Note: Built-in Supabase SMTP is capped at **2 emails/hour**; configure a free Custom SMTP (e.g., Resend/Brevo) before high-volume email/password signups.
- **Cost:** ₹0.
- **Verification:** Test Google Sign-In on `http://localhost:3000/login` with an isolated test Google account — confirm direct entry into `/home` (or `/onboarding` for first-time user) with zero email confirmation prompt and preserved session on page reload.
- **Rollback:** Disable Google provider toggle in Supabase Dashboard.

---

## Action 4 — Back Up Live Supabase & Apply Migrations 001–008 (When Authorized)

- **Console URL:** `https://supabase.com/dashboard/project/trkiwjifuaaeitvyxwpb/sql`
- **Prerequisite:** Take a fresh manual SQL backup/export of `trkiwjifuaaeitvyxwpb` FIRST.
- **Migration Order:** Apply pending migrations sequentially through `20261227_008_phase41_xpedition_identity.sql`.
- **Rollback Available:** `supabase/rollback_phase41_identity.sql` (verified cleanly in local PG16).
- **Cost:** ₹0.

---

## Action 5 — Verify Legal Contact & Support Mailbox Before Public Launch

- **Files:** `lib/legal/legalConfig.ts`
- **Action:** Replace placeholder `support@xpeditionedu.com` and `Xpedition Learning Systems` with your real monitored support email and college/team legal operator name, then flip `legalEntityVerified: true` and `supportEmailVerified: true`.

---

## Action 6 — Git Push & Vercel Production Deployment (Separate Explicit Owner Approval)

- Once Actions 1–4 are verified locally, push branch `phase-4.1/xpedition-identity-authentication` to `https://github.com/vijayaragavanv7727/Xpedition-new.git` (or merge into `main`) and verify live deployment at `https://xpedition-new.vercel.app`.

# XPEDITION Phase 4.1 — Complete Authentication Audit & Root-Cause Analysis

- **Date:** 2026-12-27
- **Branch:** `phase-4.1/xpedition-identity-authentication` (from verified Phase 4 checkpoint `f280b69`)
- **Production URL:** `https://xpedition-new.vercel.app`
- **Target Supabase Project Reference:** `trkiwjifuaaeitvyxwpb` (obsolete `sdzxtkksqybwqugsmgpk` verified absent from all runtime code and static bundles)
- **Additional Expenditure:** ₹0

---

## 1. End-to-End Authentication Flow (Post-Phase 4.1 Hardening)

```mermaid
flowchart TD
    U[Learner Browser] -->|/ or protected route| MW[Next.js Middleware<br/>getUser + full cookie-options copy]
    MW -->|Authenticated on / or /login| DEST[Sanitized ?next= or /home]
    MW -->|Unauthenticated on protected route| LOGIN[/login?next=sanitized]
    LOGIN --> CARD[AuthCard UI<br/>Preserved Visual Design]

    CARD -->|Option B: NEXT_PUBLIC_GOOGLE_CLIENT_ID set| GIS[Google Identity Services + FedCM<br/>SHA-256 Nonce on XPEDITION origin]
    GIS -->|ID Token + rawNonce| IDTOK[supabase.auth.signInWithIdToken]
    GIS -->|Unavailable / Blocked / Dismissed| OAUTH[Option A Fallback:<br/>supabase.auth.signInWithOAuth PKCE<br/>scopes: openid email profile]

    CARD -->|Email/Password Sign In / Up / Reset| EMAIL[Supabase GoTrue Email Auth<br/>Anti-enumeration + bounded retry]

    OAUTH --> CB[/auth/callback<br/>PKCE code + replay check]
    EMAIL -->|Confirm / Recovery Link| CBOTP[/auth/callback<br/>token_hash + verifyOtp]

    IDTOK --> TRIG[PG Trigger handle_new_user<br/>Migration 008 Idempotent Profile]
    CB --> TRIG
    CBOTP -->|type=recovery| REC[/login?mode=recovery<br/>updateUser password]
    CBOTP -->|type=signup/email| TRIG
    TRIG --> SYNC[AuthIdentitySync<br/>Single-flight Refresh + Cross-Tab Sync]
    SYNC --> DEST
```

---

## 2. Distinction Between Observed Friction Sources

Not every authentication prompt has the same origin:

| Observed Behavior | Actual Root Cause | Controllable by XPEDITION? |
|---|---|---|
| Google displays `trkiwjifuaaeitvyxwpb.supabase.co` during OAuth redirect | Standard Supabase OAuth redirect routes through Supabase's hostname unless a paid Supabase Custom Domain (\$10/mo) is purchased OR Google Identity Services (`signInWithIdToken`) runs directly on the XPEDITION origin | **Yes (at ₹0)** via Option B GIS ID-token flow (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`), with Option A OAuth PKCE fallback |
| Google asks for 2FA / security challenge / new-device verification | Google Account security enforcement (owned by Google, protects learner account) | **No — must never be bypassed** |
| Google re-asks consent screen on returning login | Unverified/Testing-mode OAuth app or forced `prompt: 'consent'` | **Yes** — never pass `prompt: 'consent'`, use minimal scopes (`openid email profile`), publish Google OAuth app to Production |
| Unexpected Supabase email confirmation screen | Supabase `Confirm email` setting on **Email/Password** signups (Google OAuth already returns `email_verified=true` and does NOT trigger Supabase email confirmation when properly linked) | **Yes** — keep email verification enabled for email/password security; ensure Google OAuth uses verified Google identity directly |
| Returning user forced to re-authenticate | (1) `middleware.ts` stripped `httpOnly`/`sameSite`/`secure`/`maxAge` when copying refreshed cookies onto redirects; (2) `/login` had no middleware redirect for authenticated sessions | **Yes — fixed in Phase 4.1** |
| Broken local OAuth or failed email confirmation / password reset links | (1) `/auth/callback` ignored `token_hash` OTP links; (2) `NEXT_PUBLIC_APP_URL` overrode `http://localhost:3000`; (3) duplicate callback replay errored out | **Yes — fixed in Phase 4.1** |

---

## 3. All 12 Audited Root Causes & Engineering Remediations

| # | Area | Pre-4.1 Root Cause | Phase 4.1 Fix |
|---|---|---|---|
| 1 | Google Branding | `AuthCard.tsx` only called `signInWithOAuth`, exposing `<ref>.supabase.co` | Added GIS ID-token flow (`lib/auth/googleIdentity.ts` + `signInWithIdToken` with SHA-256 nonce) + PKCE fallback |
| 2 | Cookie Stripping | `middleware.ts` lines 95 & 107 called `redirectResp.cookies.set(c.name, c.value)` stripping `httpOnly`, `sameSite`, `secure`, `maxAge`, `path` | Added `copyCookiesWithOptions` using `target.cookies.set(cookie)` |
| 3 | Returning User `/login` | Authenticated returning users visiting `/login` were not redirected cleanly; `AuthCard` only checked cached `getSession()` | Middleware auto-redirects authenticated `/login` visitors to sanitized `?next=` (respecting `?switch=1`, `?mode=recovery`, `?error=`); `AuthCard` verifies with `getUser()` |
| 4 | `?next=` Ignored & Open Redirect | `app/login/page.tsx` ignored `?next=`; `AuthCard` hardcoded `?next=/home`; callback check failed to block `/\evil.com`, control chars, or `/login` loops | Created `lib/auth/redirectSafety.ts` (`sanitizeNextPath`, `resolveCallbackOrigin`, `resolveBrowserAuthOrigin`) wired across login, card, callback & middleware |
| 5 | Callback Missing OTP & Replay | `app/auth/callback/route.ts` handled only `?code=`, failed on `?token_hash=&type=` (email confirmation/recovery), broke localhost when `NEXT_PUBLIC_APP_URL` was set, and errored on replay | Added `verifyOtp` for allowlisted `EmailOtpType`, replay recovery via `getUser()`, `Cache-Control: no-store`, and localhost-safe origin resolution |
| 6 | Enumeration & Missing Reset | `mapSupabaseError` disclosed `"already exists"` and `"No account with that email"`; `resetSent` state had no UI trigger or recovery update handler | Sanitized error mapping to prevent account enumeration; added unobtrusive `Forgot password?` action and `mode=recovery` password-update flow |
| 7 | Concurrent Refresh Races | No single-flight lock or cross-tab auth sync — concurrent refreshes could trigger Supabase refresh-token reuse revocation | Created `lib/auth/sessionManager.ts` with single-flight `createSessionRefreshCoordinator`, 429-safe bounded retry, and `BroadcastChannel` + `storage` cross-tab sync |
| 8 | Trigger Metadata & Null Safety | `handle_new_user()` ignored Google `full_name`/`name`/`avatar_url`/`picture` and could fail on `public.users.email NOT NULL` / email collisions | Created reversible **Migration `008`** hardening `handle_new_user()`, adding `xp_ensure_profile_v1()` and `avatar_url`/`auth_provider`/`last_sign_in_at` |
| 9 | Account Deletion Gaps | `clearUserState` only wiped 3 tables and `/api/user/delete` lacked session-freshness reauthentication check | Added `isSessionFreshForSensitiveAction` (`<= 15 min`, `403 REAUTH_REQUIRED`) + atomic caller-scoped `xp_delete_user_data_v1()` RPC across all Phase 0–4 tables |
| 10 | CSP Blocking GIS | `next.config.mjs` CSP omitted `https://accounts.google.com` and `https://lh3.googleusercontent.com` | Strictly allowlisted `https://accounts.google.com` (`script-src`, `style-src`, `connect-src`, `frame-src`) and `https://lh3.googleusercontent.com` (`img-src`) without wildcards |
| 11 | Local Env Status | `.env.local` currently has empty `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (awaiting owner credentials for `trkiwjifuaaeitvyxwpb`) | Verified fail-closed behavior in production (`503` / `/login?error=auth_unavailable`) and documented exact owner steps in `PHASE_4_1_OWNER_ACTIONS.md` |
| 12 | Unverified Legal Strings | `lib/legal/legalConfig.ts` listed placeholder operator/support strings without marking verification state | Added explicit `legalEntityVerified: false` and `supportEmailVerified: false` flags + XPEDITION ID / Google scope disclosure in `app/privacy/page.tsx` |

# XPEDITION Phase 4.1 — Android (Godot) & Desktop Auth Readiness Blueprint

> **Scope Note:** No Android Studio, Godot SDK, or 3D game code was installed or developed during Phase 4.1. This document defines the architecture-ready identity blueprint so the future Godot Android game and standalone desktop game share the exact same canonical **XPEDITION ID** (`auth.users.id` UUID) without creating separate accounts.

---

## 1. Shared Identity Principle

- **Single Canonical Account:** Both web (`xpedition_web`, `xira_ai`, `xpedition_world`) and future native clients (`xpedition_android_godot`, `xpedition_desktop`) authenticate against the same Supabase project (`trkiwjifuaaeitvyxwpb`) and receive the same `auth.users.id` UUID (`XpeditionIdentity.xpeditionId`).
- **Unified Persistence & RLS:** All game/learning tables (`world_state`, `game_state`, `mastery`, `learner_concept_mastery`, `passport_snapshots`) already isolate rows by `auth.uid()`, so an authenticated Android or Desktop client automatically reads and writes the learner's exact unified progression with zero schema duplication.

---

## 2. Recommended Android Google Sign-In Flow (Godot 4.x)

1. **NEVER use embedded Android `WebView` for Google OAuth:** Google blocks OAuth inside WebViews (`disallowed_useragent`) for phishing protection.
2. **Use Native Android Credential Manager API** (`androidx.credentials` + `com.google.android.libraries.identity.googleid`) via a thin Godot Android Plugin:
   - Generates a fresh 256-bit `rawNonce` on-device and passes `SHA-256(rawNonce)` to `GetGoogleIdOption`.
   - Receives a signed Google ID Token natively from Google Play Services.
   - Exchanges the token directly with Supabase via `POST /auth/v1/token?grant_type=id_token` (`provider: "google"`, `id_token`, `nonce: rawNonce`) — identical to Web Option B!
3. **Fallback Browser Flow (if Credential Manager unavailable):** Launch Android **Chrome Custom Tabs** with PKCE + verified **Android App Links** (`https://xpedition-new.vercel.app/.well-known/assetlinks.json`) or registered custom URI scheme (`xpedition://auth/callback`) added to Supabase Redirect URLs.

---

## 3. Google Cloud OAuth Client Configuration for Future Android Build

When Android development begins in a future phase:
- Create a **separate Android OAuth 2.0 Client ID** in the **same Google Cloud Project** as the Web Client ID (do NOT reuse the Web Client Secret on Android — Android clients do not use client secrets!).
- Bind the Android OAuth Client ID to:
  - Application Package Name (e.g., `com.xpedition.world` — final package ID TBD by owner).
  - **Debug SHA-1 & SHA-256** signing certificate fingerprints (local dev builds).
  - **Release / Google Play App Signing SHA-1 & SHA-256** fingerprints (production Play Store builds).
- Pass the **Web Client ID** as `serverClientId` in Android Credential Manager so Google mints an ID token whose `aud` claim matches the Web Client ID registered in Supabase Auth!
- Register any additional client IDs in Supabase Dashboard `Authentication -> Providers -> Google -> Authorized Client IDs`.

---

## 4. Secure Token Storage & Google Play Data Safety Readiness

- **Android Token Storage:** Persist Supabase `refresh_token` and `access_token` exclusively in Android **Keystore-backed `EncryptedSharedPreferences`** (or DataStore + Tink AEAD) — NEVER plaintext `user://` files in Godot!
- **Desktop Token Storage:** Use OS-native keychain (`Windows Credential Manager` / `macOS Keychain` / `libsecret` on Linux) + system browser PKCE loopback (`http://127.0.0.1:<ephemeral_port>/callback`).
- **Google Play Account Deletion Policy Compliance:** Google Play requires apps that allow account creation to provide BOTH an in-app deletion path AND a web deletion URL. XPEDITION already exposes `POST /api/user/delete` (backed by Migration 008's `xp_delete_user_data_v1()`) and `/profile` Privacy controls; a public web deletion-request instructions link can be referenced directly in Play Console Data Safety once `auth.users` admin purge is wired.

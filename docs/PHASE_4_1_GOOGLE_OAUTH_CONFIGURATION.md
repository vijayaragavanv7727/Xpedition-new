# XPEDITION Phase 4.1 — Google OAuth & Identity Services Configuration

## 1. Option A vs. Option B Evidence-Based Comparison (₹0 Constraint)

| Dimension | Option A: Supabase OAuth PKCE Redirect (`signInWithOAuth`) | Option B: Google Identity Services + FedCM (`signInWithIdToken`) |
|---|---|---|
| **Domain Shown to User** | Shows `trkiwjifuaaeitvyxwpb.supabase.co` unless a paid Supabase Custom Domain (\$10/mo add-on) is purchased | Shows **XPEDITION** directly on `xpedition-new.vercel.app` (and `localhost` in dev) at **₹0** |
| **Security & Replay Defense** | PKCE (`code_verifier` / `code_challenge`) via `/auth/callback` | 256-bit cryptographic Web Crypto nonce: `SHA-256(rawNonce)` sent to Google, `rawNonce` verified by Supabase `signInWithIdToken` |
| **Scopes Requested** | `openid email profile` only | `openid email profile` only (ID token claims) |
| **Browser / Adblocker Resilience** | Works universally across all browsers & strict tracking prevention | Requires `https://accounts.google.com` script/FedCM; can be suppressed by browser cooldown or strict privacy extensions |
| **Additional Cost** | ₹0 | ₹0 |
| **Decision** | **Automatic Fallback** (always ready) | **Primary when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is configured** |

> **Honesty Note:** Google does not guarantee hiding the Supabase hostname in *every* fallback flow — whenever a learner falls back to Option A (for example, if FedCM/GIS is blocked by an adblocker or browser privacy setting), Google's standard OAuth redirect screen displays the Supabase project domain unless a custom Supabase Auth domain is used in the future.

---

## 2. Minimal Identity Scopes & Non-Intrusive UX

- **Requested scopes:** `openid`, `email`, `profile` ONLY.
- **Explicitly excluded:** Gmail, Google Drive, Contacts, Calendar, YouTube write scopes, or any restricted/sensitive Google API scope (eliminates paid CASA security assessment requirements!).
- **Returning-user behavior:** `AuthCard.tsx` intentionally does **NOT** pass `prompt: 'consent'` in `signInWithOAuth` options so returning learners are not forced through repeated consent screens.
- **No imitation UI:** Uses only official Google Identity Services (`https://accounts.google.com/gsi/client`) or official Google OAuth redirect; never fakes Google sign-in prompts.

---

## 3. Google Cloud OAuth Consent Screen & Branding Requirements

Before external learners sign in publicly:
1. **Application Name:** `XPEDITION`
2. **User Type:** `External`
3. **Publishing Status:** Move from `Testing` (hard-capped at 100 test users + 7-day token expiry) to **`In production`**.
4. **Authorized Domains:** Add your production domain once verified (note: `vercel.app` shared subdomains cannot pass Google Search Console domain-ownership verification for OAuth Brand Verification; displaying a custom verified logo on Google's consent screen requires owning a custom domain in the future, though basic `openid`/`email`/`profile` sign-in works immediately without sensitive-scope verification).
5. **Required Public URLs (Already Live in App):**
   - Homepage: `https://xpedition-new.vercel.app/login`
   - Privacy Policy: `https://xpedition-new.vercel.app/privacy`
   - Terms of Service: `https://xpedition-new.vercel.app/terms`
6. **Web Client Authorized JavaScript Origins:**
   - `https://xpedition-new.vercel.app`
   - `http://localhost:3000` (local development)
7. **Web Client Authorized Redirect URIs:**
   - `https://trkiwjifuaaeitvyxwpb.supabase.co/auth/v1/callback`
8. **CSP Configuration (`next.config.mjs`):**
   - Strictly allowlists `https://accounts.google.com` (`script-src`, `style-src`, `connect-src`, `frame-src`) and `https://lh3.googleusercontent.com` (`img-src`).
9. **Secrets Hygiene:**
   - Only the public Client ID goes into `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (optional GIS).
   - The Google **Client Secret** goes **ONLY** into Supabase Dashboard (`Authentication -> Providers -> Google`) — NEVER into `.env.local` public variables, Next.js code, or Git.

# XPEDITION — Phase 6.3 Authentication Branding & Google OAuth Architecture Report

**Date:** 2026-12-28  
**Supabase Project:** `trkiwjifuaaeitvyxwpb`  
**Android Package ID:** `com.xpedition.app`  
**Android Deep-Link Callback:** `com.xpedition.app://auth/callback`  
**Budget:** ₹0

---

## 1. Root Cause of `trkiwjifuaaeitvyxwpb.supabase.co` Appearing During Google Sign-In

When a student signs in with Google via standard Supabase OAuth PKCE (`supabase.auth.signInWithOAuth`), Google's consent screen displays the **host domain of the OAuth `redirect_uri`**, which by default is:

```
https://trkiwjifuaaeitvyxwpb.supabase.co/auth/v1/callback
```

Because Supabase Free Tier does not include a Custom Domain add-on (which requires Supabase Pro + Custom Domain add-on + a paid custom domain), the standard browser PKCE redirect path shows `trkiwjifuaaeitvyxwpb.supabase.co` unless one of the free-tier alternatives below is enabled.

---

## 2. What Phase 6 Implemented (Zero-Cost, Production-Safe)

### A. Android Chrome Custom Tabs OAuth + Deep-Link Return (`com.xpedition.app://auth/callback`)
- Google blocks OAuth inside embedded Android WebViews with `403 Error: disallowed_useragent`.
- In `components/AuthCard.tsx` and `lib/android/nativeBridge.ts`:
  - When running inside the XPEDITION Android app (`isAndroidNativeApp()`), tapping **Continue with Google** calls `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: 'com.xpedition.app://auth/callback', skipBrowserRedirect: true, scopes: 'openid email profile' } })` and opens the URL in **Android Chrome Custom Tabs** (`@capacitor/browser`) styled with XPEDITION's `#14543D` forest-green toolbar.
  - When Google/Supabase completes authentication, Android routes `com.xpedition.app://auth/callback?code=...` back to `MainActivity` via the registered `<intent-filter>` in `AndroidManifest.xml`, automatically closes the Custom Tab, and exchanges the PKCE code for an authenticated XPEDITION session.

### B. Free-Tier Branded Sign-In Path Already Built Into XPEDITION (`signInWithIdToken` / Google GIS)
- `lib/auth/googleIdentity.ts` already implements **Google Identity Services (GIS)** with a fresh 256-bit cryptographic SHA-256 nonce + `supabase.auth.signInWithIdToken({ provider: 'google', token, nonce })`.
- When `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is configured, web users see **"Sign in to XPEDITION with Google"** directly on XPEDITION's origin — **without redirecting through `trkiwjifuaaeitvyxwpb.supabase.co` at all**, at **₹0 cost**.

---

## 3. Honest Assessment of Remaining Owner Console Steps (₹0)

To display **XPEDITION** (with logo) and enable Android deep-link return on hosted Supabase `trkiwjifuaaeitvyxwpb`, the owner needs to complete these **3 free dashboard settings** (cannot be automated without Google Cloud Console & Supabase Auth UI access):

1. **Supabase Auth → URL Configuration → Redirect URLs** (₹0):
   - Add `com.xpedition.app://auth/callback` to **Additional Redirect URLs** in Supabase Dashboard (`https://supabase.com/dashboard/project/trkiwjifuaaeitvyxwpb/auth/url-configuration`).
2. **Google Cloud Console → OAuth Consent Screen** (₹0):
   - Set **App name:** `XPEDITION`
   - Upload the official XPEDITION logo (`public/apple-touch-icon.png` or `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png`).
   - Add authorized domains (`vercel.app`, `supabase.co`).
3. **Optional — Eliminate `trkiwjifuaaeitvyxwpb.supabase.co` completely on Web & Android (₹0):**
   - Create a Web OAuth Client ID in Google Cloud Console (authorized JS origins: your Vercel Preview/Production URL), add it to Supabase Google Provider **Authorized Client IDs**, and set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in Vercel Environment Variables.
   - *(Note: For standard PKCE redirect flows on web without GIS, hiding `trkiwjifuaaeitvyxwpb.supabase.co` completely requires Supabase Custom Domains, which is a paid add-on and intentionally NOT enabled under the ₹0 constraint.)*

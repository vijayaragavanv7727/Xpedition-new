# XPEDITION — Phase 6.1 Android Architecture Decision Record (ADR)

**Status:** Approved for Phase 6 Implementation  
**Date:** 2026-12-28  
**Branch:** `phase-6/android-application`  
**Rollback Checkpoint:** `rollback-pre-phase-6` (`262ab12`)  
**Budget Constraint:** ₹0 additional expenditure

---

## 1. Context & Architectural Objective

XPEDITION is an integrated, AI-powered adaptive educational platform built on **Next.js 14 (App Router)**, **React 18**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL + Auth + Storage)**, **Three.js / React Three Fiber** (real-time 3D World with 100 levels and 10 chapters), **KaTeX**, **jsPDF**, and **Groq / Gemini / YouTube / Wikimedia** server-side API routes (35 page routes, 34 API routes).

Phase 6 requires delivering **one unified, installable Android application** (`XPEDITION`, package `com.xpedition.app`) that preserves **100% of existing features** — Home, Learn/Autocomplete, Universal Lesson Engine, Interactive Classroom (Buddy + Smart Board + Save & Exit), XIRA AI Workspace (conversation management + PDF uploads), Knowledge Quest (BKT + FSRS), Real-Time 3D World (all 100 levels), Knowledge Passport 2.0 (QR verification + Share Studio), Profile, 5 Appearance Themes, and Mirror-Glass Design System — with genuine native Android integration (lifecycle, hardware back button, Chrome Custom Tabs OAuth, deep links, status bar theming, native share sheet, offline fallback, and Play Store compliance).

---

## 2. Architecture Candidates Evaluated

| Criterion | **Option A: Capacitor 7 Hybrid Native Android Shell (SELECTED)** | Option B: React Native / Expo Full Rewrite | Option C: Custom Raw Kotlin WebView Shell | Option D: PWA / Trusted Web Activity (TWA) |
|---|---|---|---|---|
| **1. Feature Parity (100% of Web App)** | **Full (100%)** — reuses all 35 Next.js pages, 34 server APIs, adaptive engine, and Passport 2.0 | Low without multi-month rewrite of every page & simulation | High, but fragile JS↔Native bridging | High, but no native offline fallback UI or plugin hooks |
| **2. Real-Time 3D World (Three.js / R3F, 100 Levels)** | **Full WebGL2 hardware acceleration** inside Chromium System WebView + mobile DPR/pause hooks | Requires rebuilding entire Three.js/drei scene with `expo-gl` (limited WebGL2/drei parity) | WebGL2 works, but no standardized lifecycle/battery pause plugins | WebGL2 works, no native thermal/lifecycle bridge |
| **3. Interactive Classroom & STEM Simulations** | **Full** — SVG/Canvas simulations, KaTeX, YouTube embeds, annotated scientific images work unchanged | Requires rewriting all STEM simulations & KaTeX renderers | Works, manual media/audio-focus integration | Works, limited native audio-focus/back-button control |
| **4. Visual Design System (5 Themes + Mirror-Glass)** | **Exact visual parity** across Nature, Midnight, Ocean, AMOLED, System + native Android StatusBar sync | Requires porting all CSS tokens, backdrop-filter, and animations | Parity, manual StatusBar/insets plumbing | Parity, limited StatusBar sync in Preview mode |
| **5. Native Android Lifecycle & Back Button** | **Official `@capacitor/app`** (`backButton`, `appStateChange`, `appUrlOpen`) + custom Kotlin hooks | Native | Manual Kotlin `OnBackPressedDispatcher` | Browser back only; no Save & Exit interception |
| **6. Google OAuth & Authentication** | **Chrome Custom Tabs (`@capacitor/browser`) + Deep Link (`com.xpedition.app://auth/callback`)** + future Credential Manager ready | Native Google Sign-In SDK | Manual Custom Tabs + Intent filter | Browser-bound; poor custom-scheme callback control |
| **7. Native Share Sheet (Passport PNG/PDF/Links)** | **Official `@capacitor/share` + `@capacitor/filesystem`** | Native | Manual `Intent.ACTION_SEND` + FileProvider | `navigator.share` only (limited file reliability) |
| **8. File Uploads (XIRA PDFs) & Scoped Storage** | **Native Android `ACTION_GET_CONTENT` / Scoped Storage** via WebView `onShowFileChooser` (no broad storage permission) | Native document picker | Manual `WebChromeClient.onShowFileChooser` | Browser file input |
| **9. Offline Support & Graceful Fallback** | **Bundled local offline shell (`android/app/src/main/assets/public/offline.html`) + `@capacitor/network`** + localStorage cached notes/flashcards/resume | Native SQLite/AsyncStorage | Manual asset error handler | Service worker only (fragile across cold offline launch) |
| **10. Security & Secret Isolation** | **All AI/DB secrets remain server-side on Vercel**; APK contains zero API keys; `network_security_config.xml` enforces HTTPS-only; `debuggable=false` in release | Same if backend-driven | Same, higher risk of custom WebView bridge XSS | HTTPS-only, requires custom domain Digital Asset Links |
| **11. Play Store Policy Compliance (API 35+)** | **Full** — targets `compileSdk 35` / `targetSdk 35`, `minSdk 24`, builds both signed APK & AAB | Full | Full | Requires verified custom domain + `assetlinks.json` |
| **12. Cost (₹0 Constraint)** | **₹0** (Apache 2.0 / MIT open-source Capacitor + official Android SDK + Temurin JDK) | ₹0 | ₹0 | ₹0 (but custom domain costs money for TWA branding) |
| **13. Maintenance Velocity (Single Team)** | **Highest** — web + Android share one React/TypeScript codebase; web updates reflect immediately while native shell updates via Play Store | Lowest (2 separate codebases) | Medium | High, but constrained capabilities |

---

## 3. Selected Architecture: Capacitor 7 + Custom Native Android Integrations

### Architecture Diagram
```
┌─────────────────────────────────────────────────────────────────────────┐
│                    XPEDITION Android App (com.xpedition.app)            │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Native Android Shell (Java/Kotlin, API 35, minSdk 24)             │  │
│  │ • Adaptive Launcher Icon + Android 12+ SplashScreen               │  │
│  │ • Edge-to-Edge Safe Area + Dynamic StatusBar/NavBar Theme Sync    │  │
│  │ • Deep Links: com.xpedition.app://auth/callback                   │  │
│  │ • Chrome Custom Tabs (@capacitor/browser) for Google OAuth        │  │
│  │ • Native Share (@capacitor/share) + Scoped Storage File Picker    │  │
│  │ • Hardware Back Button Interceptor (@capacitor/app)               │  │
│  │ • Network Monitor (@capacitor/network) + Bundled Offline Fallback │  │
│  │ • HTTPS-Only Network Security Config + Restricted Allowed Origins │  │
│  └───────────────────────────────┬───────────────────────────────────┘  │
│                                  │ Capacitor JS↔Native Bridge           │
│  ┌───────────────────────────────▼───────────────────────────────────┐  │
│  │ XPEDITION Web Core (lib/android/nativeBridge.ts + Next.js App)    │  │
│  │ • Hosted HTTPS Origin (Vercel Preview / Future Production URL)    │  │
│  │ • Home • Learn • Classroom (Buddy + Smart Board) • XIRA           │  │
│  │ • 3D World (WebGL2, 100 Levels, Mobile DPR & Background Pause)    │  │
│  │ • Passport 2.0 (QR + Share Studio) • Profile • 5 Themes           │  │
│  └───────────────────────────────┬───────────────────────────────────┘  │
│                                  │ HTTPS + Supabase RLS                 │
│  ┌───────────────────────────────▼───────────────────────────────────┐  │
│  │ Cloud Backend: Next.js APIs (Vercel) + Supabase (trkiwjifuaaeitvyxwpb) │
│  │ • All Groq, Gemini, YouTube, Service-Role keys stay server-side   │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Key Architectural Decisions
1. **Remote HTTPS Origin with Bundled Offline Shell (`server.url` + `errorPath`):**
   - XPEDITION relies on 34 dynamic Next.js App Router API endpoints (`/api/xira/*`, `/api/classroom/*`, `/api/passport/public`, `/api/user/*`), SSR auth cookies, and server-side AI providers. Therefore, the Capacitor shell loads the verified HTTPS origin (`https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app`, configurable via `CAPACITOR_SERVER_URL` for future production promotion) with `allowNavigation` strictly scoped to the XPEDITION origin and Supabase/Google auth origins.
   - When the device is offline at launch or loses connection during navigation, Capacitor serves the bundled local `offline.html` fallback (styled in XPEDITION's Nature/Dark palette with Retry + cached-mode guidance) and displays a live offline banner inside the app via `@capacitor/network`.
2. **Zero-Regression Web Compatibility:**
   - Every Capacitor plugin call in `lib/android/nativeBridge.ts` is guarded by runtime `isAndroidNativeApp()` detection so desktop browsers, mobile browsers, and Vercel SSR builds continue working with zero overhead and zero errors.
3. **Auth Branding Strategy (Honest ₹0 Assessment):**
   - On Android, launching Google OAuth inside **Chrome Custom Tabs** (`@capacitor/browser`) with the custom scheme redirect `com.xpedition.app://auth/callback` prevents Google's `disallowed_useragent` WebView block and returns smoothly to the app.
   - Completely replacing `trkiwjifuaaeitvyxwpb.supabase.co` on the Google OAuth consent screen for web/PKCE flows requires either: (a) a paid Supabase Custom Domain add-on, or (b) configuring Google Cloud OAuth Consent Screen + Android OAuth Client ID with **Android Credential Manager (`signInWithIdToken`)** (₹0, requires owner Google Cloud Console setup — documented step-by-step in `docs/PHASE_6_AUTH_BRANDING_REPORT.md`).

---

## 4. Local Environment Audit (2026-12-28)

- **Host OS:** Windows 11 Home Single Language (`10.0.26300`)
- **CPU:** Intel Core Ultra 5 225U (12 cores)
- **RAM:** 15.46 GB
- **Free Disk (C:):** 171.88 GB
- **Node.js / npm:** `v22.14.0` / `10.9.2`
- **Toolchain Provisioning:** User-local Eclipse Temurin JDK 21 (`%USERPROFILE%\.local\jdk-21`) + official Google Android CLI (`android`) + Android SDK (`platforms;android-35`, `build-tools;35.0.0`, `platform-tools`). Zero paid tools, zero admin elevation required.

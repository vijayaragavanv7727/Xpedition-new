# XPEDITION — Phase 7C-R Android Compatibility Report

**Date:** 2026-12-28  
**Package ID:** `com.xpedition.app`  
**Current Native Test APK:** `android-builds/XPEDITION-Android-v1.0.1-test.apk` (`versionCode: 2`, `versionName: 1.0.1`)

---

## 1. Native Android Shell Audit

- **Capacitor Origin (`capacitor.config.ts`):** Points directly to `https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app` with `cleartext: false`, `androidScheme: 'https'`, `allowMixedContent: false`, and strict `allowNavigation` allowlist (Preview domain, Supabase `trkiwjifuaaeitvyxwpb`, Google OAuth).
- **WebView Configuration (`MainActivity.java`):** Hardware acceleration enabled, DOM storage & database enabled, mixed content disabled, media playback without forced gesture enabled, automatic `webView.clearCache(true)` on version upgrade.
- **Status Bar Contrast (`lib/android/nativeBridge.ts` + `AndroidNativeHost.tsx`):**
  - `nature`: `#F8F7F2` background + dark icons (`Style.Light`)
  - `ocean`: `#EEF6FB` background + dark icons (`Style.Light`)
  - `midnight`: `#0B1220` background + light icons (`Style.Dark`)
  - `amoled`: `#000000` background + light icons (`Style.Dark`)
  - `overlaysWebView: false` across all 5 appearance themes (including System Default).
- **World Background Lifecycle:** `KingdomWorld3D.tsx` listens to both `visibilitychange` and `ANDROID_LIFECYCLE_EVENT`, switching R3F `frameloop` to `'demand'` when backgrounded to preserve battery and prevent WebGL context kills.

---

## 2. Native APK Rebuild Decision

- **Decision:** **No native APK rebuild is required for Phase 7C-R.**
- **Reason:** All Phase 7C-R fixes (universal topic-to-classroom router, 5-stage progressive 3D World loader, Android WebView capability detection & Safe 3D Graphics Mode, SWR navigation cache, non-blocking assessment endpoint, and Classroom/Laboratory cloud sync) reside in the hosted Next.js Preview application served to `com.xpedition.app` v1.0.1.
- **Owner Cache Note:** After Vercel finishes deploying the latest `phase-4b/audit-and-precision` commit, force-close and reopen XPEDITION v1.0.1 (or clear Android app cache once if Android WebView cached an earlier JS chunk).

---

## 3. Physical Android Owner Verification Checklist

Because no physical Android device was attached to ADB during this session (`adb devices` returned empty), please verify on your physical Android phone after Preview deploys:

1. **Topic Search & Classroom Routing:** Open Learn → search & select `Database Management Systems (DBMS & SQL)` and `Data Structures & Algorithms (DSA)` → confirm Classroom opens cleanly without *"The concept id in the link is not valid."*
2. **World 3D Loading:** Tap **World** → confirm the Stage 1–5 progress indicator appears briefly and genuine 3D terrain, buildings, villagers, and waterfall render within seconds in `LOW` mode (no 2-minute black screen).
3. **Navigation Speed:** Switch between Home, Learn, Passport, Profile, and Laboratory (via Home mobile card) → confirm smooth transitions without repeated freezes.
4. **Classroom Save & Exit + Cloud Continuity:** Advance a step in Classroom, tap Exit → **Save & Exit**, then open the same lesson on laptop → confirm step resumes accurately.
5. **Status Bar Contrast:** Toggle Nature, Midnight, Ocean, and AMOLED in Profile → Settings → Appearance → confirm status bar icons stay readable.

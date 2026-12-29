# XPEDITION — Phase 7E-FINAL Android Engineering & Build Report

- **Package Identity:** `com.xpedition.app` (preserved)
- **Version:** `versionCode: 3`, `versionName: "1.0.2-dev"` (incremented from `versionCode 2` / `1.0.1`)
- **Capacitor Plugins Synced (7):** `@capacitor/app@9.0.3`, `@capacitor/browser@9.0.3`, `@capacitor/filesystem@9.0.0`, `@capacitor/network@9.0.3`, `@capacitor/share@9.0.3`, `@capacitor/splash-screen@9.0.3`, `@capacitor/status-bar@9.0.4`
- **Server Origin:** `https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app` (strict HTTPS, `cleartext: false`, `allowMixedContent: false`, bundled `offline.html`)
- **OAuth Handoff:** Native Chrome Custom Tabs targets `${activeOrigin}/auth/callback?android_handoff=1` → returns PKCE code cleanly to `com.xpedition.app://auth/callback` without consuming it in Custom Tabs' cookie jar or redirecting to obsolete deployments.
- **World 3D & Lab Mobile Safeguards:** 5-stage progressive 3D loader, `frameloop` pause on background/tab-hide, safe graphics mode, local `<Environment>` + `<Lightformer>` panels (zero external HDRI fetches), conflict-free OrbitControls.
- **Code Lab Mobile Safeguards:** Lazy-loaded SQLite3 WASM (`sql.js`) + isolated Pyodide CPython WASM Web Worker with 25s cold-load budget, `stdin` input field, Cancel Run, and Reset Runtime.

## Verified Gradle Build Artifacts (`JDK 21` + `Gradle 8.14.3` + `lintVitalRelease` Passed)
- **Debug Test APK:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\android\app\build\outputs\apk\debug\app-debug.apk`
  - **SHA-256:** `4D2176926A18209A35CC3F9157F0643322C3CE7624A404B2EAED5BE94A5B2180`
- **Unsigned Development AAB:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\android\app\build\outputs\bundle\release\app-release.aab`
  - **SHA-256:** `A61DE9D0FF14C9CAB169ABEF69450E583C493395CA606EE8F87B46AA8EA3C02E`

## Physical Handset Verification Status (`BLOCKED` — No Device Connected)
- `adb devices` confirmed **0 physical Android devices** attached.
- **Do NOT claim physical device verification.** Install `app-debug.apk` on your Android handset (`adb install -r app-debug.apk` or direct APK transfer) to verify live touch, Google OAuth handoff, World 3D WebGL, Virtual Labs, and Code Lab keyboard behavior.

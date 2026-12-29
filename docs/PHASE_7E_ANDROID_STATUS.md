# XPEDITION — Phase 7E Android Application Status

- **Package Identity:** `com.xpedition.app` (preserved)
- **Current Version:** `versionCode: 2`, `versionName: 1.0.1` (`android/app/build.gradle`)
- **Capacitor Version:** `@capacitor/core` `^9.2.1`, `@capacitor/android` `^9.2.1`
- **Configured Server Origin:** `https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app` (strict HTTPS, `cleartext: false`, `allowMixedContent: false`)
- **Offline Fallback:** Bundled `android-web-shell/offline.html`
- **OAuth Handoff:** `app/auth/callback/route.ts` supports `?android_handoff=1` redirecting PKCE code back to `com.xpedition.app://auth/callback` without consuming it in Custom Tabs' isolated cookie jar.
- **Status Bar & Safe Areas:** `overlaysWebView: false`, `style: 'DARK'`, `backgroundColor: '#14543D'`.
- **Signing Continuity:** Release signing reads `XPEDITION_KEYSTORE_PATH` / `XPEDITION_KEY_ALIAS` env vars without modifying or committing keystores.

## Native Rebuild Determination
- Because Capacitor loads the live HTTPS Preview origin directly and no native Kotlin/Gradle/AndroidManifest changes were required in Phase 7E, all Phase 7E web upgrades (Pyodide/SQLite WASM Code Lab, Entitlements API, Course Scope Gate, Cloud Sync Hygiene) are automatically reflected inside the existing `v1.0.1` Android shell upon Vercel Preview deployment.
- **Honest Validation Boundary:** Mobile layout (`390×844`) was verified in headless Chromium emulation. **Physical Android handset testing has NOT yet been performed** in Phase 7E and remains pending owner device verification.

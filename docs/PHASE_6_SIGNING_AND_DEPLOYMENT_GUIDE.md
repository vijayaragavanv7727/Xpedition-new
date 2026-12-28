# XPEDITION — Android Build, Signing & Release Readiness Guide (Phase 6)

**Application Name:** XPEDITION  
**Package ID:** `com.xpedition.app`  
**Version:** `1.0.0` (`versionCode: 1`)  
**SDK Targets:** `minSdk 24` (Android 7.0+) | `compileSdk 36` | `targetSdk 36` (Exceeds Google Play API 35+ policy)

---

## 1. Local Build Artifacts (Outside Git)

Generated in `android-builds/` (Git-ignored):

- **`XPEDITION-Android-v1.0.0-test.apk`** — Debug-signed installable test APK for direct installation on Android phones or emulators via USB/ADB or file transfer.
- **`XPEDITION-Android-v1.0.0-unsigned.aab`** — Release-mode Android App Bundle (`debuggable = false`) ready for Play Store signing once the owner creates a private release keystore.

---

## 2. Installing the Test APK on an Android Phone

1. Transfer `android-builds/XPEDITION-Android-v1.0.0-test.apk` to your Android device (USB cable, Drive, or `adb install -r android-builds/XPEDITION-Android-v1.0.0-test.apk`).
2. Tap the APK on your Android phone and allow installation from your file manager if prompted.
3. Open **XPEDITION** from the launcher.

> **Note:** For Google Sign-In deep-link return (`com.xpedition.app://auth/callback`), ensure `com.xpedition.app://auth/callback` is added to **Supabase → Authentication → URL Configuration → Redirect URLs** (see `docs/PHASE_6_AUTH_BRANDING_REPORT.md`).

---

## 3. Generating a Private Release Keystore (Owner-Only, Never Commit to Git)

Store your release keystore **outside the Git repository** (e.g., `C:\Users\VIJAYA RAGAVAN\Backups\xpedition\android-release\xpedition-upload.jks`) and keep an encrypted offline backup:

```powershell
$env:JAVA_HOME = "$env:USERPROFILE\.local\jdk-21"
& "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -v `
  -keystore "C:\Users\VIJAYA RAGAVAN\Backups\xpedition\android-release\xpedition-upload.jks" `
  -alias xpedition-upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

---

## 4. Building a Signed Play Store Release AAB (Phase 7 Ready)

Set the signing environment variables in your local terminal (never commit them):

```powershell
$env:XPEDITION_KEYSTORE_PATH = "C:\Users\VIJAYA RAGAVAN\Backups\xpedition\android-release\xpedition-upload.jks"
$env:XPEDITION_KEYSTORE_PASSWORD = "<your-keystore-password>"
$env:XPEDITION_KEY_ALIAS = "xpedition-upload"
$env:XPEDITION_KEY_PASSWORD = "<your-key-password>"
$env:CAPACITOR_SERVER_URL = "https://xpedition-new.vercel.app"

npx cap sync android
Set-Location android
.\gradlew.bat bundleRelease
```

The signed AAB will be produced at `android\app\build\outputs\bundle\release\app-release.aab`.

---

## 5. Security Guarantees Verified

- `android:allowBackup="false"` — prevents ADB backup extraction of local storage/cookies.
- `android:usesCleartextTraffic="false"` + `network_security_config.xml` — strict HTTPS-only traffic.
- `WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)` — WebView remote debugging disabled in release builds.
- `debuggable false` in `release` buildType.
- Zero AI API keys, Supabase service-role keys, or credentials embedded in APK/AAB (all secrets remain server-side on Vercel).
- Minimal Android permissions (`INTERNET`, `ACCESS_NETWORK_STATE` only — zero location, contacts, SMS, or broad storage permissions).

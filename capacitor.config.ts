import type { CapacitorConfig } from '@capacitor/cli';

/**
 * XPEDITION Phase 6 — Capacitor Android Configuration
 *
 * Security & Architecture:
 * - Loads the verified HTTPS XPEDITION origin (Preview by default during Phase 6;
 *   override via CAPACITOR_SERVER_URL for production promotion in Phase 7).
 * - Strict HTTPS only (`cleartext: false`, `androidScheme: 'https'`).
 * - Restricted `allowNavigation` list prevents untrusted external origins from
 *   taking over the authenticated WebView.
 * - Bundled local `offline.html` fallback renders immediately when launched or
 *   navigated without internet connectivity.
 */
const DEFAULT_SERVER_URL =
  'https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app';

const serverUrl = (process.env.CAPACITOR_SERVER_URL || DEFAULT_SERVER_URL).trim();

const config: CapacitorConfig = {
  appId: 'com.xpedition.app',
  appName: 'XPEDITION',
  webDir: 'android-web-shell',
  server: {
    url: serverUrl,
    androidScheme: 'https',
    cleartext: false,
    errorPath: 'offline.html',
    allowNavigation: [
      'xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app',
      'xpedition-new.vercel.app',
      'trkiwjifuaaeitvyxwpb.supabase.co',
      'accounts.google.com',
      '*.googleusercontent.com',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: '#14543D',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: '#14543D',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'DARK',
      backgroundColor: '#14543D',
    },
  },
};

export default config;

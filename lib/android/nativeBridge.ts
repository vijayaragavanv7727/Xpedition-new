'use client';

/**
 * XPEDITION Phase 6 — Native Android Capacitor Bridge
 *
 * Provides safe, zero-regression native Android integrations when running inside
 * the Capacitor Android app (`com.xpedition.app`), while degrading cleanly to
 * standard browser APIs on desktop/mobile web and SSR.
 */

import type { EffectiveAppearanceTheme } from '@/lib/ui/appearanceTheme';

export const XPEDITION_ANDROID_PACKAGE_ID = 'com.xpedition.app';
export const XPEDITION_ANDROID_DEEP_LINK_SCHEME = 'com.xpedition.app';
export const XPEDITION_ANDROID_AUTH_CALLBACK_URI = 'com.xpedition.app://auth/callback';

export const ANDROID_BACK_EVENT = 'xpedition:android-back';
export const ANDROID_LIFECYCLE_EVENT = 'xpedition:app-lifecycle';
export const ANDROID_NETWORK_EVENT = 'xpedition:network-status';

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
}

function getCapacitorGlobal(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { Capacitor?: CapacitorGlobal };
  return win.Capacitor ?? null;
}

export function isCapacitorNative(): boolean {
  try {
    const cap = getCapacitorGlobal();
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function isAndroidNativeApp(): boolean {
  try {
    const cap = getCapacitorGlobal();
    return Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android');
  } catch {
    return false;
  }
}

export interface StatusBarThemeSpec {
  backgroundColor: string;
  /** 'LIGHT' = light text/icons on dark bar; 'DARK' = dark text/icons on light bar */
  iconStyle: 'LIGHT' | 'DARK';
}

export function getStatusBarSpecForTheme(
  effectiveTheme: EffectiveAppearanceTheme
): StatusBarThemeSpec {
  switch (effectiveTheme) {
    case 'midnight':
      return { backgroundColor: '#0B1220', iconStyle: 'LIGHT' };
    case 'amoled':
      return { backgroundColor: '#000000', iconStyle: 'LIGHT' };
    case 'ocean':
      return { backgroundColor: '#EEF6FB', iconStyle: 'DARK' };
    case 'nature':
    default:
      return { backgroundColor: '#F8F7F2', iconStyle: 'DARK' };
  }
}

/**
 * Synchronizes Android native StatusBar color and icon contrast with XPEDITION's
 * active appearance theme (Nature, Midnight, Ocean, AMOLED, System).
 */
export async function syncAndroidStatusBarForTheme(
  effectiveTheme: EffectiveAppearanceTheme
): Promise<boolean> {
  if (!isAndroidNativeApp()) return false;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    const spec = getStatusBarSpecForTheme(effectiveTheme);
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: spec.backgroundColor });
    await StatusBar.setStyle({
      style: spec.iconStyle === 'LIGHT' ? Style.Dark : Style.Light,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens an external OAuth URL inside Android Chrome Custom Tabs so Google OAuth
 * is never blocked by Android WebView's disallowed_useragent restriction.
 */
export async function openAndroidOAuthBrowser(url: string): Promise<boolean> {
  if (!isAndroidNativeApp()) return false;
  try {
    const { Browser } = await import('@capacitor/browser');
    await Browser.open({
      url,
      presentationStyle: 'fullscreen',
      toolbarColor: '#14543D',
    });
    return true;
  } catch {
    return false;
  }
}

export async function closeAndroidOAuthBrowser(): Promise<void> {
  if (!isAndroidNativeApp()) return;
  try {
    const { Browser } = await import('@capacitor/browser');
    await Browser.close();
  } catch {
    // Ignore if already closed
  }
}

/**
 * Parses an incoming Android deep link (`com.xpedition.app://auth/callback?code=...`
 * or `https://<host>/...`) and returns a safe internal app route path.
 */
export function resolveDeepLinkToAppPath(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === `${XPEDITION_ANDROID_DEEP_LINK_SCHEME}:`) {
      const host = parsed.hostname.toLowerCase();
      const pathname = parsed.pathname.replace(/^\/+/, '');
      const combined = pathname ? `/${host}/${pathname}` : `/${host}`;
      if (combined === '/auth/callback') {
        const params = new URLSearchParams(parsed.search);
        // Also support hash fragment tokens if returned implicitly
        if (parsed.hash && parsed.hash.length > 1) {
          const hashParams = new URLSearchParams(parsed.hash.slice(1));
          hashParams.forEach((v, k) => {
            if (!params.has(k)) params.set(k, v);
          });
        }
        const qs = params.toString();
        return qs ? `/auth/callback?${qs}` : '/auth/callback';
      }
      if (
        combined.startsWith('/home') ||
        combined.startsWith('/learn') ||
        combined.startsWith('/class') ||
        combined.startsWith('/world') ||
        combined.startsWith('/passport') ||
        combined.startsWith('/profile') ||
        combined.startsWith('/xira')
      ) {
        return `${combined}${parsed.search}`;
      }
      return '/home';
    }

    if (parsed.protocol === 'https:') {
      const allowedHosts = new Set([
        'xpedition-new.vercel.app',
        'xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app',
      ]);
      if (allowedHosts.has(parsed.hostname.toLowerCase())) {
        return `${parsed.pathname}${parsed.search}` || '/home';
      }
    }
  } catch {
    return null;
  }
  return null;
}

export interface NativeShareInput {
  title: string;
  text: string;
  url?: string | null;
  /** Optional base64 PNG/PDF data URL (e.g. from Passport Share Studio) */
  dataUrl?: string | null;
  fileName?: string;
}

/**
 * Shares text, links, or generated Passport media cards using Android's native
 * Share Sheet (`@capacitor/share` + `@capacitor/filesystem`), falling back to
 * Web Share API on browsers.
 */
export async function nativeShareContent(
  input: NativeShareInput
): Promise<'shared' | 'unavailable' | 'cancelled'> {
  if (isAndroidNativeApp()) {
    try {
      const { Share } = await import('@capacitor/share');
      let fileUri: string | undefined;

      if (input.dataUrl && input.dataUrl.includes(',')) {
        try {
          const { Filesystem, Directory } = await import('@capacitor/filesystem');
          const base64Data = input.dataUrl.split(',')[1];
          const safeFileName = (input.fileName || 'xpedition-passport.png').replace(
            /[^a-zA-Z0-9._-]/g,
            '_'
          );
          const written = await Filesystem.writeFile({
            path: `share/${safeFileName}`,
            data: base64Data,
            directory: Directory.Cache,
            recursive: true,
          });
          fileUri = written.uri;
        } catch {
          // Proceed with text/url share if cache write fails
        }
      }

      await Share.share({
        title: input.title,
        text: input.text,
        url: fileUri ? undefined : input.url || undefined,
        files: fileUri ? [fileUri] : undefined,
        dialogTitle: input.title,
      });
      return 'shared';
    } catch (err) {
      const msg = String(err || '').toLowerCase();
      if (msg.includes('cancel')) return 'cancelled';
      return 'unavailable';
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: input.title,
        text: input.text,
        url: input.url || undefined,
      });
      return 'shared';
    } catch (err) {
      const msg = String(err || '').toLowerCase();
      if (msg.includes('abort') || msg.includes('cancel')) return 'cancelled';
      return 'unavailable';
    }
  }

  return 'unavailable';
}

export interface AndroidLifecycleCallbacks {
  onExitPrompt?: () => void;
  onAppStateChange?: (isActive: boolean) => void;
  onDeepLink?: (appPath: string) => void;
}

/**
 * Registers Android hardware back-button interception, background/foreground
 * lifecycle hooks, and deep-link routing. Returns a cleanup function.
 */
export async function registerAndroidLifecycleHandlers(
  callbacks: AndroidLifecycleCallbacks = {}
): Promise<() => void> {
  if (!isAndroidNativeApp()) return () => {};

  const removers: Array<() => void> = [];
  let lastRootBackAt = 0;

  try {
    const { App } = await import('@capacitor/app');

    const backListener = await App.addListener('backButton', ({ canGoBack }) => {
      // 1. Allow active modals / Classroom Save & Exit to intercept back button
      const customEvent = new CustomEvent(ANDROID_BACK_EVENT, { cancelable: true });
      const notCancelled = window.dispatchEvent(customEvent);
      if (!notCancelled) {
        return;
      }

      // 2. Check if there is an open accessible dialog with a close button
      const openDialog = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
      if (openDialog) {
        const closeBtn = openDialog.querySelector<HTMLButtonElement>(
          'button[aria-label*="Close" i], button[aria-label*="Dismiss" i], button[data-close-modal="true"]'
        );
        if (closeBtn) {
          closeBtn.click();
          return;
        }
      }

      // 3. Navigate back in app history unless we are on a root tab
      const path = window.location.pathname;
      const isRootRoute = path === '/' || path === '/home' || path === '/login';
      if (!isRootRoute && (canGoBack || window.history.length > 1)) {
        window.history.back();
        return;
      }

      // 4. Double-press back within 2.2s to exit app cleanly
      const now = Date.now();
      if (now - lastRootBackAt < 2200) {
        App.exitApp();
      } else {
        lastRootBackAt = now;
        callbacks.onExitPrompt?.();
      }
    });
    removers.push(() => {
      void backListener.remove();
    });

    const stateListener = await App.addListener('appStateChange', ({ isActive }) => {
      window.dispatchEvent(
        new CustomEvent(ANDROID_LIFECYCLE_EVENT, { detail: { isActive } })
      );
      if (!isActive) {
        // Immediately stop Web Speech API Buddy narration & pause HTML media on background
        try {
          if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
          }
          document.querySelectorAll('audio, video').forEach((el) => {
            try {
              (el as HTMLMediaElement).pause();
            } catch {
              // ignore
            }
          });
        } catch {
          // ignore
        }
      }
      callbacks.onAppStateChange?.(isActive);
    });
    removers.push(() => {
      void stateListener.remove();
    });

    const urlListener = await App.addListener('appUrlOpen', ({ url }) => {
      void closeAndroidOAuthBrowser();
      const targetPath = resolveDeepLinkToAppPath(url);
      if (targetPath) {
        if (callbacks.onDeepLink) {
          callbacks.onDeepLink(targetPath);
        } else {
          window.location.href = targetPath;
        }
      }
    });
    removers.push(() => {
      void urlListener.remove();
    });
  } catch {
    // Graceful no-op outside native shell
  }

  return () => {
    removers.forEach((fn) => fn());
  };
}

/**
 * Subscribes to live network connectivity changes via `@capacitor/network`
 * on Android native and `window.online`/`window.offline` on browsers.
 */
export async function subscribeAndroidNetworkStatus(
  onChange: (connected: boolean, connectionType: string) => void
): Promise<() => void> {
  if (typeof window === 'undefined') return () => {};

  if (isAndroidNativeApp()) {
    try {
      const { Network } = await import('@capacitor/network');
      const initial = await Network.getStatus();
      onChange(initial.connected, initial.connectionType);
      const handle = await Network.addListener('networkStatusChange', (status) => {
        window.dispatchEvent(
          new CustomEvent(ANDROID_NETWORK_EVENT, { detail: status })
        );
        onChange(status.connected, status.connectionType);
      });
      return () => {
        void handle.remove();
      };
    } catch {
      // Fallback to browser events
    }
  }

  const handleOnline = () => onChange(true, 'unknown');
  const handleOffline = () => onChange(false, 'none');
  onChange(navigator.onLine, navigator.onLine ? 'unknown' : 'none');
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}

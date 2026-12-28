'use client';

/**
 * XPEDITION Phase 6 — Global Android Native Host
 *
 * Mounted once in RootLayout. Zero visual footprint on desktop/online web:
 * - Marks `data-android-app="true"` on <html> when inside Capacitor Android
 * - Syncs Android StatusBar color/icons with all 5 appearance themes
 * - Handles hardware Back Button (modal dismiss -> Classroom Save & Exit ->
 *   history back -> double-tap exit toast)
 * - Handles deep links (`com.xpedition.app://auth/callback`)
 * - Shows a crisp, non-intrusive offline banner when connectivity drops
 */

import React, { useEffect, useState } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import {
  isAndroidNativeApp,
  registerAndroidLifecycleHandlers,
  subscribeAndroidNetworkStatus,
  syncAndroidStatusBarForTheme,
} from '@/lib/android/nativeBridge';
import {
  APPEARANCE_THEME_SYNC_EVENT,
  resolveEffectiveAppearanceTheme,
} from '@/lib/ui/appearanceTheme';
import { flushQueuedProgressSyncs } from '@/lib/classroom/progressSyncQueue';

export const AndroidNativeHost: React.FC = () => {
  const [isOffline, setIsOffline] = useState(false);
  const [exitToastVisible, setExitToastVisible] = useState(false);

  useEffect(() => {
    const nativeAndroid = isAndroidNativeApp();
    if (nativeAndroid && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-android-app', 'true');
    }

    const syncBar = () => {
      if (!nativeAndroid) return;
      const eff = resolveEffectiveAppearanceTheme();
      void syncAndroidStatusBarForTheme(eff);
    };

    syncBar();

    const onThemeSync = () => syncBar();
    window.addEventListener(APPEARANCE_THEME_SYNC_EVENT, onThemeSync);

    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onSchemeChange = () => syncBar();
    mediaQuery?.addEventListener?.('change', onSchemeChange);

    let cleanupLifecycle: (() => void) | null = null;
    let cleanupNetwork: (() => void) | null = null;
    let toastTimer: ReturnType<typeof setTimeout> | null = null;

    void registerAndroidLifecycleHandlers({
      onExitPrompt: () => {
        setExitToastVisible(true);
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => setExitToastVisible(false), 2200);
      },
      onDeepLink: (appPath) => {
        window.location.href = appPath;
      },
    }).then((cleanup) => {
      cleanupLifecycle = cleanup;
    });

    void subscribeAndroidNetworkStatus((connected) => {
      setIsOffline(!connected);
      if (connected) {
        void flushQueuedProgressSyncs();
      }
    }).then((cleanup) => {
      cleanupNetwork = cleanup;
    });
    void flushQueuedProgressSyncs();

    return () => {
      window.removeEventListener(APPEARANCE_THEME_SYNC_EVENT, onThemeSync);
      mediaQuery?.removeEventListener?.('change', onSchemeChange);
      if (toastTimer) clearTimeout(toastTimer);
      cleanupLifecycle?.();
      cleanupNetwork?.();
    };
  }, []);

  if (!isOffline && !exitToastVisible) {
    return null;
  }

  return (
    <>
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          data-testid="xpedition-offline-banner"
          className="fixed top-2 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-24px)] max-w-md rounded-2xl border border-amber-400/40 bg-slate-900/95 text-white px-4 py-2.5 shadow-xl backdrop-blur-md flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <div className="text-xs leading-snug min-w-0 flex-1">
              <p className="font-semibold">You are offline</p>
              <p className="text-slate-300 truncate">
                Cached notes stay safe; AI &amp; videos need internet.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {exitToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[125] rounded-full bg-slate-900/92 text-white px-4 py-2 text-xs font-medium shadow-lg backdrop-blur-md"
        >
          Press back again to exit XPEDITION
        </div>
      )}
    </>
  );
};

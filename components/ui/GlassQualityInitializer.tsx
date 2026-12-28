'use client';

import { useEffect } from 'react';
import {
  applyGlassQualityToDocument,
  GLASS_QUALITY_STORAGE_KEY,
  readGlassQualityPreference,
} from '@/lib/ui/glassQuality';
import {
  APPEARANCE_THEME_STORAGE_KEY,
  APPEARANCE_THEME_SYNC_EVENT,
  applyAppearanceThemeToDocument,
  readAppearanceThemePreference,
} from '@/lib/ui/appearanceTheme';

/**
 * Mounts once in RootLayout to apply capability-detected `data-glass-quality`
 * and synchronized `data-theme` ("nature" | "midnight" | "ocean" | "amoled") across all pages.
 */
export function GlassQualityInitializer() {
  useEffect(() => {
    applyGlassQualityToDocument(readGlassQualityPreference());
    applyAppearanceThemeToDocument(readAppearanceThemePreference());

    const onStorage = (e: StorageEvent) => {
      if (e.key === GLASS_QUALITY_STORAGE_KEY) {
        applyGlassQualityToDocument(readGlassQualityPreference());
      }
      if (e.key === APPEARANCE_THEME_STORAGE_KEY) {
        applyAppearanceThemeToDocument(readAppearanceThemePreference());
      }
    };

    const onThemeEvent = () => {
      applyAppearanceThemeToDocument(readAppearanceThemePreference());
    };

    const motionMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const transMq = window.matchMedia?.('(prefers-reduced-transparency: reduce)');
    const darkMq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMqChange = () => applyGlassQualityToDocument(readGlassQualityPreference());
    const onColorSchemeChange = () => applyAppearanceThemeToDocument(readAppearanceThemePreference());

    window.addEventListener('storage', onStorage);
    window.addEventListener(APPEARANCE_THEME_SYNC_EVENT, onThemeEvent);
    motionMq?.addEventListener?.('change', onMqChange);
    transMq?.addEventListener?.('change', onMqChange);
    darkMq?.addEventListener?.('change', onColorSchemeChange);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(APPEARANCE_THEME_SYNC_EVENT, onThemeEvent);
      motionMq?.removeEventListener?.('change', onMqChange);
      transMq?.removeEventListener?.('change', onMqChange);
      darkMq?.removeEventListener?.('change', onColorSchemeChange);
    };
  }, []);

  return null;
}

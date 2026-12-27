'use client';

import { useEffect } from 'react';
import {
  applyGlassQualityToDocument,
  GLASS_QUALITY_STORAGE_KEY,
  readGlassQualityPreference,
} from '@/lib/ui/glassQuality';

/**
 * Mounts once in RootLayout to apply capability-detected & user-configured
 * `data-glass-quality` ("full" | "reduced" | "solid") across all pages.
 */
export function GlassQualityInitializer() {
  useEffect(() => {
    applyGlassQualityToDocument(readGlassQualityPreference());

    const onStorage = (e: StorageEvent) => {
      if (e.key === GLASS_QUALITY_STORAGE_KEY) {
        applyGlassQualityToDocument(readGlassQualityPreference());
      }
    };

    const motionMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const transMq = window.matchMedia?.('(prefers-reduced-transparency: reduce)');
    const onMqChange = () => applyGlassQualityToDocument(readGlassQualityPreference());

    window.addEventListener('storage', onStorage);
    motionMq?.addEventListener?.('change', onMqChange);
    transMq?.addEventListener?.('change', onMqChange);

    return () => {
      window.removeEventListener('storage', onStorage);
      motionMq?.removeEventListener?.('change', onMqChange);
      transMq?.removeEventListener?.('change', onMqChange);
    };
  }, []);

  return null;
}

/**
 * XPEDITION Phase 4B.4 — Performance-Adaptive Mirror-Glass Quality Controller
 *
 * Uses capability detection (CSS.supports, prefers-reduced-transparency,
 * prefers-reduced-motion, hardwareConcurrency/deviceMemory) + user preference.
 * Never relies solely on user-agent sniffing.
 */

export type GlassQualityPreference = 'auto' | 'full' | 'reduced' | 'solid';
export type EffectiveGlassQuality = 'full' | 'reduced' | 'solid';

export const GLASS_QUALITY_STORAGE_KEY = 'xp_glass_quality_pref_v1';

export function readGlassQualityPreference(): GlassQualityPreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(GLASS_QUALITY_STORAGE_KEY);
    if (raw === 'full' || raw === 'reduced' || raw === 'solid' || raw === 'auto') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveGlassQualityPreference(pref: GlassQualityPreference): EffectiveGlassQuality {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GLASS_QUALITY_STORAGE_KEY, pref);
    } catch {
      // ignore storage errors
    }
  }
  return applyGlassQualityToDocument(pref);
}

export function detectHardwareGlassCapability(): EffectiveGlassQuality {
  if (typeof window === 'undefined') return 'full';

  // 1. CSS backdrop-filter support check
  const supportsBackdrop =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    (CSS.supports('backdrop-filter', 'blur(8px)') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(8px)'));
  if (!supportsBackdrop) return 'solid';

  // 2. Accessibility media preferences
  try {
    if (window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches) {
      return 'solid';
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return 'reduced';
    }
  } catch {
    // ignore matchMedia errors
  }

  // 3. Hardware capability heuristics (never UA-only)
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const memGb = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : 8;

  if (cores <= 2 || memGb <= 2) {
    return 'reduced';
  }

  return 'full';
}

export function resolveEffectiveGlassQuality(
  pref: GlassQualityPreference = readGlassQualityPreference()
): EffectiveGlassQuality {
  if (pref === 'solid') return 'solid';
  const cap = detectHardwareGlassCapability();
  if (cap === 'solid') return 'solid';
  if (pref === 'reduced') return 'reduced';
  if (pref === 'full') return 'full';
  return cap;
}

export function applyGlassQualityToDocument(
  pref: GlassQualityPreference = readGlassQualityPreference()
): EffectiveGlassQuality {
  const effective = resolveEffectiveGlassQuality(pref);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-glass-quality', effective);
  }
  return effective;
}

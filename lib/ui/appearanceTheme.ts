/**
 * XPEDITION Phase 5 Final — Centralized 5-Option Appearance Theme System
 *
 * Options:
 *   1. nature   — Existing approved default nature-inspired cream/forest theme
 *   2. midnight — Premium dark mode (deep twilight slate + luminous emerald accents)
 *   3. ocean    — Calm coastal blue theme (soft sky mist + deep ocean teal)
 *   4. amoled   — True black (#000000) OLED battery-saving dark mode
 *   5. system   — Follows OS/device prefers-color-scheme automatically
 */

export type AppearanceThemePreference = 'nature' | 'midnight' | 'ocean' | 'amoled' | 'system';
export type EffectiveAppearanceTheme = 'nature' | 'midnight' | 'ocean' | 'amoled';

export const APPEARANCE_THEME_STORAGE_KEY = 'xp_appearance_theme_v1';
export const APPEARANCE_THEME_SYNC_EVENT = 'xpedition:appearance-theme-sync';

export interface AppearanceThemeOption {
  id: AppearanceThemePreference;
  label: string;
  description: string;
  swatches: [string, string, string];
}

export const APPEARANCE_THEME_OPTIONS: AppearanceThemeOption[] = [
  {
    id: 'nature',
    label: 'Nature',
    description: 'Approved warm ivory & forest green default.',
    swatches: ['#F8F7F2', '#14543D', '#E3ECE5'],
  },
  {
    id: 'midnight',
    label: 'Midnight',
    description: 'Premium dark slate for low-light focus.',
    swatches: ['#0B1220', '#162238', '#34D399'],
  },
  {
    id: 'ocean',
    label: 'Ocean',
    description: 'Calm coastal blue & deep sea teal.',
    swatches: ['#EEF6FB', '#0F4C75', '#D6EAF8'],
  },
  {
    id: 'amoled',
    label: 'AMOLED',
    description: 'True #000000 black with crisp high contrast.',
    swatches: ['#000000', '#0D1117', '#2DD4BF'],
  },
  {
    id: 'system',
    label: 'System Default',
    description: 'Automatically matches your device appearance.',
    swatches: ['#F8F7F2', '#0B1220', '#14543D'],
  },
];

export function isValidAppearanceTheme(value: unknown): value is AppearanceThemePreference {
  return (
    value === 'nature' ||
    value === 'midnight' ||
    value === 'ocean' ||
    value === 'amoled' ||
    value === 'system'
  );
}

export function readAppearanceThemePreference(): AppearanceThemePreference {
  if (typeof window === 'undefined') return 'nature';
  try {
    const raw = window.localStorage.getItem(APPEARANCE_THEME_STORAGE_KEY);
    if (isValidAppearanceTheme(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'nature';
}

export function resolveEffectiveAppearanceTheme(
  pref: AppearanceThemePreference = readAppearanceThemePreference()
): EffectiveAppearanceTheme {
  if (pref === 'system') {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'midnight';
    }
    return 'nature';
  }
  return pref;
}

export function applyAppearanceThemeToDocument(
  pref: AppearanceThemePreference = readAppearanceThemePreference()
): EffectiveAppearanceTheme {
  const effective = resolveEffectiveAppearanceTheme(pref);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', effective);
    document.documentElement.setAttribute('data-theme-pref', pref);
  }
  return effective;
}

export function saveAppearanceThemePreference(
  pref: AppearanceThemePreference
): EffectiveAppearanceTheme {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(APPEARANCE_THEME_STORAGE_KEY, pref);
      window.dispatchEvent(new CustomEvent(APPEARANCE_THEME_SYNC_EVENT, { detail: { pref } }));
    } catch {
      // ignore storage errors
    }
  }
  return applyAppearanceThemeToDocument(pref);
}

/**
 * Tiny synchronous pre-paint inline script for RootLayout to prevent FOUC.
 */
export const APPEARANCE_THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem('${APPEARANCE_THEME_STORAGE_KEY}')||'nature';var ok=p==='nature'||p==='midnight'||p==='ocean'||p==='amoled'||p==='system';if(!ok)p='nature';var eff=p==='system'?(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'midnight':'nature'):p;document.documentElement.setAttribute('data-theme',eff);document.documentElement.setAttribute('data-theme-pref',p);}catch(e){document.documentElement.setAttribute('data-theme','nature');}})();`;

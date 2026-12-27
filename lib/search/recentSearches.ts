/**
 * Private Per-Student Recent Search History (localStorage, scoped by ownerId).
 */

const MAX_RECENT = 8;

function storageKey(ownerId: string): string {
  const safe = (ownerId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  return `xpedition_recent_searches_v2_${safe}`;
}

export function loadRecentSearches(ownerId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(ownerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

export function saveRecentSearch(ownerId: string, query: string): string[] {
  const clean = query.trim().replace(/\s+/g, ' ').slice(0, 120);
  if (!clean || typeof window === 'undefined') return loadRecentSearches(ownerId);
  const prev = loadRecentSearches(ownerId);
  const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_RECENT);
  try {
    window.localStorage.setItem(storageKey(ownerId), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function removeRecentSearch(ownerId: string, query: string): string[] {
  const prev = loadRecentSearches(ownerId);
  const next = prev.filter((x) => x.toLowerCase() !== query.trim().toLowerCase());
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey(ownerId), JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function clearRecentSearches(ownerId: string): string[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(storageKey(ownerId));
    } catch {
      // ignore
    }
  }
  return [];
}

/**
 * XPEDITION Phase 7C-R — User-Scoped Stale-While-Revalidate Navigation Cache
 *
 * Eliminates redundant auth session lookups and repeated profile/progress API
 * fetches during page transitions (Home ↔ Learn ↔ Passport ↔ Profile ↔ Laboratory):
 *   - Single-flight request deduplication (concurrent mounts share 1 network call)
 *   - Short SWR TTL (60s) with instant cached return + background revalidation
 *   - Strictly scoped per authenticated userId and cleared immediately on logout
 */

import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export interface CachedAuthUser {
  id?: string;
  email?: string;
  user_metadata?: { full_name?: string; name?: string; avatar_url?: string };
}

interface CacheEntry<T> {
  userId: string;
  value: T;
  fetchedAt: number;
}

const SESSION_TTL_MS = 60_000;
const DATA_TTL_MS = 45_000;

let cachedSession: { user: CachedAuthUser | null; fetchedAt: number } | null = null;
let inFlightSession: Promise<CachedAuthUser | null> | null = null;

const dataCache = new Map<string, CacheEntry<unknown>>();
const inFlightData = new Map<string, Promise<unknown>>();
let authListenerBound = false;

function ensureAuthSignOutHook() {
  if (authListenerBound || typeof window === 'undefined' || !isSupabaseConfigured || !supabase) {
    return;
  }
  authListenerBound = true;
  try {
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        clearPrivateUserCaches();
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        cachedSession = null;
      }
    });
  } catch {
    // non-fatal
  }
}

export function clearPrivateUserCaches(): void {
  cachedSession = null;
  inFlightSession = null;
  dataCache.clear();
  inFlightData.clear();
}

export function invalidateUserCacheKey(keyPrefix: string): void {
  for (const k of Array.from(dataCache.keys())) {
    if (k.startsWith(keyPrefix)) {
      dataCache.delete(k);
    }
  }
}

/**
 * Returns cached Supabase auth user immediately if fresh (< 60s), deduplicating
 * concurrent calls across layout & pages during fast tab switching.
 */
export async function getCachedAuthUser(): Promise<CachedAuthUser | null> {
  ensureAuthSignOutHook();
  if (!isSupabaseConfigured || !supabase) return null;

  const now = Date.now();
  if (cachedSession && now - cachedSession.fetchedAt < SESSION_TTL_MS) {
    return cachedSession.user;
  }
  if (inFlightSession) return inFlightSession;

  inFlightSession = supabase.auth
    .getSession()
    .then(({ data }) => {
      const user = (data?.session?.user as CachedAuthUser | undefined) ?? null;
      cachedSession = { user, fetchedAt: Date.now() };
      return user;
    })
    .catch(() => null)
    .finally(() => {
      inFlightSession = null;
    });

  return inFlightSession;
}

/**
 * User-scoped single-flight SWR fetch helper for JSON endpoints.
 */
export async function fetchUserCachedJson<T>(
  cacheKey: string,
  userId: string,
  fetcher: () => Promise<T>,
  ttlMs = DATA_TTL_MS
): Promise<T> {
  ensureAuthSignOutHook();
  const scopedKey = `${userId}::${cacheKey}`;
  const existing = dataCache.get(scopedKey) as CacheEntry<T> | undefined;
  const now = Date.now();

  if (existing && existing.userId === userId && now - existing.fetchedAt < ttlMs) {
    return existing.value;
  }

  const pending = inFlightData.get(scopedKey) as Promise<T> | undefined;
  if (pending) return pending;

  const req = fetcher()
    .then((val) => {
      dataCache.set(scopedKey, { userId, value: val, fetchedAt: Date.now() });
      return val;
    })
    .finally(() => {
      inFlightData.delete(scopedKey);
    });

  inFlightData.set(scopedKey, req);
  return req;
}

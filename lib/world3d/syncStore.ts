/**
 * XPEDITION World — Stage 4A.10 Offline Read-Only Cache & Safe Sync Queue
 *
 * Allows learners to explore their cached 3D kingdom offline and view progress,
 * queues eligible preference/sync requests safely, NEVER mints unverified
 * authoritative XP/coins/crystals offline, and reconciles conflicts deterministically.
 */

import type { BuildingTier } from './buildings';
import type { TimeOfDayMode, WeatherMode } from './environment';

export interface CachedKingdomSnapshot {
  version: 1;
  syncedAtUtc: string | null;
  totalXp: number;
  coins: number;
  knowledgeCrystals: number;
  currentStreak: number;
  longestStreak: number;
  buildingTiers: Record<string, BuildingTier>;
  claimedMissions: string[];
  claimedAchievements: string[];
  onboardingCompleted: boolean;
  timeOfDay: TimeOfDayMode;
  weather: WeatherMode;
}

export interface QueuedSyncOperation {
  opId: string;
  type: 'save_preferences' | 'request_reward_verification';
  payload: Record<string, unknown>;
  queuedAtUtc: string;
}

const CACHE_KEY = 'xpedition_world_kingdom_cache_v1';
const QUEUE_KEY = 'xpedition_world_sync_queue_v1';

export const DEFAULT_KINGDOM_SNAPSHOT: CachedKingdomSnapshot = {
  version: 1,
  syncedAtUtc: null,
  totalXp: 0,
  coins: 120,
  knowledgeCrystals: 1,
  currentStreak: 0,
  longestStreak: 0,
  buildingTiers: {
    'academy-hall': 1,
    'founders-camp': 1,
    'scholar-cottage': 1,
    'craftsman-workshop': 1,
    'stone-arch-bridge': 1,
  },
  claimedMissions: [],
  claimedAchievements: [],
  onboardingCompleted: false,
  timeOfDay: 'day',
  weather: 'clear',
};

export function loadCachedKingdomSnapshot(): CachedKingdomSnapshot {
  if (typeof window === 'undefined') return { ...DEFAULT_KINGDOM_SNAPSHOT };
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return { ...DEFAULT_KINGDOM_SNAPSHOT };
    const parsed = JSON.parse(raw) as Partial<CachedKingdomSnapshot>;
    return {
      ...DEFAULT_KINGDOM_SNAPSHOT,
      ...parsed,
      buildingTiers: {
        ...DEFAULT_KINGDOM_SNAPSHOT.buildingTiers,
        ...(parsed.buildingTiers ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_KINGDOM_SNAPSHOT };
  }
}

export function saveCachedKingdomSnapshot(snap: CachedKingdomSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineSyncOp(op: QueuedSyncOperation): QueuedSyncOperation[] {
  const existing = loadOfflineSyncQueue();
  if (existing.some((x) => x.opId === op.opId)) return existing;
  const next = [...existing, op].slice(-50);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}

export function loadOfflineSyncQueue(): QueuedSyncOperation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Conflict-safe server reconciliation:
 * Server is strictly authoritative for XP, coins, crystals, streaks & building tiers,
 * while preserving local UI preferences (timeOfDay, weather, onboardingCompleted).
 */
export function reconcileWithServerState(
  local: CachedKingdomSnapshot,
  server: Pick<
    CachedKingdomSnapshot,
    | 'totalXp'
    | 'coins'
    | 'knowledgeCrystals'
    | 'currentStreak'
    | 'longestStreak'
    | 'buildingTiers'
    | 'claimedMissions'
    | 'claimedAchievements'
  >,
  serverUtc: string
): CachedKingdomSnapshot {
  return {
    ...local,
    syncedAtUtc: serverUtc,
    totalXp: Math.max(0, server.totalXp),
    coins: Math.max(0, server.coins),
    knowledgeCrystals: Math.max(0, server.knowledgeCrystals),
    currentStreak: Math.max(0, server.currentStreak),
    longestStreak: Math.max(0, server.longestStreak),
    buildingTiers: { ...server.buildingTiers },
    claimedMissions: [...server.claimedMissions],
    claimedAchievements: [...server.claimedAchievements],
  };
}

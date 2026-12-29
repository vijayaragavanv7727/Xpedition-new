/**
 * XPEDITION Phase 7E.8 — User-Scoped Cloud Sync Queue & Logout Hygiene
 *
 * Guarantees:
 *   - Every queued item is strictly scoped to a single `userId`.
 *   - Logout clears all user-scoped local caches & pending queues so zero
 *     student data leaks across accounts on shared devices.
 *   - Honest sync state: never reports "synced" unless the server confirmed 2xx.
 */

export interface PendingSyncItem {
  id: string;
  userId: string;
  domain: 'classroom' | 'laboratory' | 'codelab' | 'notes' | 'flashcards' | 'world' | 'profile';
  endpoint: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  attempts: number;
  createdAt: string;
  lastError?: string;
}

const QUEUE_PREFIX = 'xp_sync_queue_v1__';
const USER_SCOPED_KEY_PREFIXES = [
  'xp_sync_queue_v1__',
  'xp_course_lesson_',
  'xp_issued_certificates_v1',
  'xp_cert_',
  'xp_ambassador_app_v1',
  'xp_codelab_saved_programs_v1',
];

export function getSyncQueueKey(userId: string): string {
  return `${QUEUE_PREFIX}${userId}`;
}

export function enqueueUserSyncItem(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  item: Omit<PendingSyncItem, 'attempts' | 'createdAt'>
): PendingSyncItem[] {
  const key = getSyncQueueKey(item.userId);
  let queue: PendingSyncItem[] = [];
  try {
    const raw = storage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) queue = parsed;
    }
  } catch {
    queue = [];
  }

  // Deduplicate by idempotencyKey so retries never create duplicate records
  const existsIdx = queue.findIndex((q) => q.idempotencyKey === item.idempotencyKey);
  const entry: PendingSyncItem = {
    ...item,
    attempts: existsIdx >= 0 ? queue[existsIdx].attempts : 0,
    createdAt: existsIdx >= 0 ? queue[existsIdx].createdAt : new Date().toISOString(),
  };

  if (existsIdx >= 0) queue[existsIdx] = entry;
  else queue.push(entry);

  // Bounded queue (max 100 items) to prevent localStorage bloat
  const bounded = queue.slice(-100);
  storage.setItem(key, JSON.stringify(bounded));
  return bounded;
}

export function purgeAllUserScopedLocalData(
  storage: Pick<Storage, 'length' | 'key' | 'removeItem'>
): number {
  const toRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (!k) continue;
    if (USER_SCOPED_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))) {
      toRemove.push(k);
    }
  }
  for (const k of toRemove) {
    storage.removeItem(k);
  }
  return toRemove.length;
}

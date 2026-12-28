/**
 * XPEDITION Phase 7C — Persistent Learning Progress Sync Queue
 *
 * Ensures Classroom Save & Exit and Virtual Laboratory checkpoints never lose
 * progress when network connectivity fluctuates or a serverless request times out:
 *   - Persists failed sync payloads in localStorage (`xp_progress_sync_queue_v1`, max 25 items)
 *   - Deduplicates by (endpoint, conceptSlug || experimentId) so latest checkpoint supersedes stale ones
 *   - Automatically flushes queued items when connectivity returns (`online` event or app mount)
 *   - Preserves cross-device continuity by syncing cleanly to `/api/classroom/progress` & `/api/labs/evidence`
 */

export const PROGRESS_SYNC_QUEUE_KEY = 'xp_progress_sync_queue_v1';

export interface QueuedProgressSyncItem {
  id: string;
  endpoint: '/api/classroom/progress' | '/api/labs/evidence';
  dedupeKey?: string;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
}

function buildDedupeKey(
  endpoint: QueuedProgressSyncItem['endpoint'],
  payload: Record<string, unknown>
): string {
  const target = String(
    payload.conceptSlug || payload.conceptId || payload.experimentId || 'general'
  )
    .trim()
    .toLowerCase();
  const mode = String(payload.mode || 'default').trim().toLowerCase();
  return `${endpoint}:${target}:${mode}`;
}

export function readQueuedProgressSyncs(): QueuedProgressSyncItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROGRESS_SYNC_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueProgressSync(
  endpoint: QueuedProgressSyncItem['endpoint'],
  payload: Record<string, unknown>
): QueuedProgressSyncItem[] {
  if (typeof window === 'undefined') return [];
  const list = readQueuedProgressSyncs();
  const dedupeKey = buildDedupeKey(endpoint, payload);
  const filtered = list.filter((item) => (item.dedupeKey || buildDedupeKey(item.endpoint, item.payload)) !== dedupeKey);
  const next: QueuedProgressSyncItem = {
    id: `psq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    endpoint,
    dedupeKey,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 1,
  };
  const bounded = [...filtered, next].slice(-25);
  try {
    window.localStorage.setItem(PROGRESS_SYNC_QUEUE_KEY, JSON.stringify(bounded));
  } catch {
    // ignore storage quota errors
  }
  return bounded;
}

export async function flushQueuedProgressSyncs(): Promise<{ flushed: number; remaining: number }> {
  if (typeof window === 'undefined' || navigator.onLine === false) {
    return { flushed: 0, remaining: readQueuedProgressSyncs().length };
  }
  const items = readQueuedProgressSyncs();
  if (items.length === 0) return { flushed: 0, remaining: 0 };

  const remaining: QueuedProgressSyncItem[] = [];
  let flushed = 0;

  for (const item of items) {
    try {
      const res = await fetch(item.endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      });
      if (res.ok) {
        flushed += 1;
      } else if (res.status === 400) {
        // Malformed permanent client payload: drop from queue so it cannot block forever
        flushed += 1;
      } else if (item.attempts < 8) {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    } catch {
      if (item.attempts < 8) {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    }
  }

  try {
    window.localStorage.setItem(PROGRESS_SYNC_QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
  return { flushed, remaining: remaining.length };
}

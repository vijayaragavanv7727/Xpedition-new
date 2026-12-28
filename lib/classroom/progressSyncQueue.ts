/**
 * XPEDITION Phase 7C Preliminary Correction — Persistent Learning Progress Sync Queue
 *
 * Ensures Classroom Save & Exit and Virtual Lab completion checkpoints never lose
 * progress when network connectivity fluctuates or a serverless request times out:
 *   - Persists failed sync payloads in localStorage (`xp_progress_sync_queue_v1`, max 25 items)
 *   - Automatically flushes queued items when connectivity returns (`online` event or app mount)
 *   - Preserves cross-device continuity by syncing cleanly to `/api/classroom/progress`
 */

export const PROGRESS_SYNC_QUEUE_KEY = 'xp_progress_sync_queue_v1';

export interface QueuedProgressSyncItem {
  id: string;
  endpoint: '/api/classroom/progress' | '/api/labs/evidence';
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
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
  const next: QueuedProgressSyncItem = {
    id: `psq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    endpoint,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 1,
  };
  const bounded = [...list, next].slice(-25);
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
      if (res.ok || res.status === 400) {
        flushed += 1;
      } else if (item.attempts < 5) {
        remaining.push({ ...item, attempts: item.attempts + 1 });
      }
    } catch {
      if (item.attempts < 5) {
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

/**
 * XPEDITION Phase 7AB Section 3 — Offline-First Shared Foundations (Prepared for Phase 7E)
 *
 * Provides a clean, storage-safe offline cache & pending-sync queue contract for:
 *   - Cached concept metadata & saved lesson explanations
 *   - Local deterministic mathematical/scientific verification (runs 100% offline!)
 *   - Cached mastery snapshots & local FSRS revision schedules
 *   - Pending progress sync queue (flushed when connectivity returns)
 *
 * Honest capability manifest explicitly distinguishes offline-capable features
 * from online-only cloud AI & video features.
 */

import { runNeuroSymbolicVerification, type NeuroSymbolicResult } from '@/lib/xira/reason/neuroSymbolicEngine';
import type { FsrsCard } from '@/lib/adaptive/fsrsScheduler';

export const OFFLINE_CACHE_NAMESPACE = 'xp_offline_v1';

export interface OfflineCachedLesson {
  conceptSlug: string;
  title: string;
  subject: string;
  summaryPoints: string[];
  savedAt: string;
}

export interface PendingSyncOperation {
  id: string;
  kind: 'lesson_checkpoint' | 'fsrs_review' | 'note_save' | 'goal_update';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface OfflineCapabilityManifest {
  availableOffline: string[];
  requiresInternet: string[];
  phase7eNote: string;
}

export const XPEDITION_OFFLINE_CAPABILITY_MANIFEST: Readonly<OfflineCapabilityManifest> = Object.freeze({
  availableOffline: [
    'Cached concept metadata & saved lesson explanations',
    'Local deterministic mathematical, physics, unit, and chemical balancing verification',
    'Cached mastery snapshot & local FSRS-4.5 revision queue',
    'Queued local progress checkpoints synced automatically when reconnected',
  ],
  requiresInternet: [
    'Dynamic AI lesson generation & XIRA Groq/Gemini chat',
    'Live online research (Wikipedia, OpenAlex, arXiv, Crossref)',
    'YouTube educational video playback & Wikimedia image proxy',
    'Google OAuth sign-in & live Passport QR cloud verification',
  ],
  phase7eNote:
    'Phase 7AB establishes shared offline-first contracts; full IndexedDB bundle sync and offline labs are scheduled for Phase 7E.',
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getSafeStorage(override?: StorageLike): StorageLike | null {
  if (override) return override;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function saveOfflineLessonCache(
  lesson: OfflineCachedLesson,
  storageOverride?: StorageLike
): boolean {
  const store = getSafeStorage(storageOverride);
  if (!store) return false;
  try {
    const key = `${OFFLINE_CACHE_NAMESPACE}:lessons`;
    const existing: Record<string, OfflineCachedLesson> = JSON.parse(store.getItem(key) || '{}');
    existing[lesson.conceptSlug] = lesson;
    // Cap at 30 cached lessons to protect mobile storage quota
    const entries = Object.entries(existing)
      .sort((a, b) => b[1].savedAt.localeCompare(a[1].savedAt))
      .slice(0, 30);
    store.setItem(key, JSON.stringify(Object.fromEntries(entries)));
    return true;
  } catch {
    return false;
  }
}

export function readOfflineLessonCache(
  conceptSlug: string,
  storageOverride?: StorageLike
): OfflineCachedLesson | null {
  const store = getSafeStorage(storageOverride);
  if (!store) return null;
  try {
    const existing: Record<string, OfflineCachedLesson> = JSON.parse(
      store.getItem(`${OFFLINE_CACHE_NAMESPACE}:lessons`) || '{}'
    );
    return existing[conceptSlug] || null;
  } catch {
    return null;
  }
}

export function enqueuePendingSyncOp(
  op: Omit<PendingSyncOperation, 'id' | 'createdAt'>,
  storageOverride?: StorageLike
): PendingSyncOperation[] {
  const store = getSafeStorage(storageOverride);
  const entry: PendingSyncOperation = {
    ...op,
    id: `sync_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  if (!store) return [entry];
  try {
    const key = `${OFFLINE_CACHE_NAMESPACE}:pending_sync`;
    const list: PendingSyncOperation[] = JSON.parse(store.getItem(key) || '[]');
    const bounded = [...list, entry].slice(-50);
    store.setItem(key, JSON.stringify(bounded));
    return bounded;
  } catch {
    return [entry];
  }
}

export function readPendingSyncOps(storageOverride?: StorageLike): PendingSyncOperation[] {
  const store = getSafeStorage(storageOverride);
  if (!store) return [];
  try {
    return JSON.parse(store.getItem(`${OFFLINE_CACHE_NAMESPACE}:pending_sync`) || '[]');
  } catch {
    return [];
  }
}

export function saveOfflineFsrsCards(cards: FsrsCard[], storageOverride?: StorageLike): boolean {
  const store = getSafeStorage(storageOverride);
  if (!store) return false;
  try {
    store.setItem(`${OFFLINE_CACHE_NAMESPACE}:fsrs_cards`, JSON.stringify(cards.slice(0, 200)));
    return true;
  } catch {
    return false;
  }
}

export function runOfflineDeterministicTool(query: string): NeuroSymbolicResult {
  return runNeuroSymbolicVerification(query);
}

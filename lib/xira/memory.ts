/**
 * XIRA Memory — Strict Lesson-Isolated Working Context
 *
 * Stores bounded, non-PII educational turn context keyed by (userId, conceptSlug)
 * so one lesson's conversation or visual context NEVER leaks into another lesson.
 */

import { scrubPii } from '../security/piiScrubber';

export interface XiraMemoryTurn {
  role: 'learner' | 'xira';
  stepId: string;
  content: string;
  at: number;
}

export class XiraMemoryStore {
  private buckets = new Map<string, XiraMemoryTurn[]>();
  private readonly maxTurnsPerLesson: number;
  private readonly maxBuckets: number;

  constructor(options?: { maxTurnsPerLesson?: number; maxBuckets?: number }) {
    this.maxTurnsPerLesson = options?.maxTurnsPerLesson ?? 8;
    this.maxBuckets = options?.maxBuckets ?? 250;
  }

  private key(userId: string, conceptSlug: string): string {
    return `${userId.trim()}::${conceptSlug.trim().toLowerCase()}`;
  }

  recordTurn(userId: string, conceptSlug: string, turn: Omit<XiraMemoryTurn, 'at'>): void {
    const k = this.key(userId, conceptSlug);
    const list = this.buckets.get(k) || [];
    list.push({
      role: turn.role,
      stepId: turn.stepId.slice(0, 64),
      content: scrubPii(turn.content, 500),
      at: Date.now(),
    });
    const trimmed = list.slice(-this.maxTurnsPerLesson);
    this.buckets.set(k, trimmed);

    if (this.buckets.size > this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey) this.buckets.delete(oldestKey);
    }
  }

  getContextTurns(userId: string, conceptSlug: string, maxTurns = 4): XiraMemoryTurn[] {
    const list = this.buckets.get(this.key(userId, conceptSlug)) || [];
    return list.slice(-Math.max(1, Math.min(maxTurns, this.maxTurnsPerLesson)));
  }

  clearLesson(userId: string, conceptSlug: string): void {
    this.buckets.delete(this.key(userId, conceptSlug));
  }
}

export const defaultXiraMemoryStore = new XiraMemoryStore();

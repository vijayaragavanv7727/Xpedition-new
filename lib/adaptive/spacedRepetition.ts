/**
 * XPEDITION Phase 3 — Milestone 3.6: Deterministic Spaced-Repetition Scheduler
 *
 * Implements a transparent, FSRS-inspired deterministic memory stability and
 * forgetting-risk model using UTC ISO-8601 timestamps internally.
 *
 * IMPORTANT DISCLOSURE:
 * Initial stability growth multipliers and difficulty bounds are deterministic
 * pedagogical heuristics. Empirical retention optimization requires real longitudinal
 * learner recall cohorts.
 *
 * Safeguards:
 *   - Prevents duplicate same-day revision reward farming (same UTC date check)
 *   - Enforces configurable daily revision caps (default 10) to avoid learner overload
 *   - Computes forgetting risk R(t) = 1 - exp(-t_days / stability_days) in [0, 1]
 */

import { normalizeConceptId } from '../concepts/conceptRegistry';
import type { RevisionScheduleRecord } from './types';

export const DEFAULT_DAILY_REVISION_CAP = 10;
export const MIN_STABILITY_DAYS = 0.5;
export const MAX_STABILITY_DAYS = 180;
export const MIN_DIFFICULTY_FACTOR = 1.0;
export const MAX_DIFFICULTY_FACTOR = 10.0;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Exponential forgetting risk in [0, 1]:
 *   Recall probability = exp(-elapsedDays / stabilityDays)
 *   Forgetting risk    = 1 - exp(-elapsedDays / stabilityDays)
 */
export function computeForgettingRisk(elapsedDays: number, stabilityDays: number): number {
  const t = Math.max(0, Number.isFinite(elapsedDays) ? elapsedDays : 0);
  const s = Math.max(MIN_STABILITY_DAYS, Number.isFinite(stabilityDays) ? stabilityDays : 1);
  const risk = 1 - Math.exp(-t / s);
  return Math.max(0, Math.min(1, Number(risk.toFixed(4))));
}

/**
 * Safe timezone formatter for displaying UTC schedule timestamps in a learner's locale
 * without mutating the underlying UTC ISO-8601 storage format.
 */
export function formatRevisionDateForTimeZone(utcIso: string, timeZone = 'UTC'): string {
  const date = new Date(utcIso);
  if (Number.isNaN(date.getTime())) return utcIso;
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export interface RevisionUpdateResult {
  schedule: RevisionScheduleRecord;
  sameDayDuplicateBlocked: boolean;
}

export class SpacedRepetitionScheduler {
  private schedulesByUser = new Map<string, Map<string, RevisionScheduleRecord>>();

  getSchedule(userId: string, conceptSlug: string, nowIso: string = new Date().toISOString()): RevisionScheduleRecord | null {
    const slug = normalizeConceptId(conceptSlug);
    const raw = this.schedulesByUser.get(userId)?.get(slug);
    if (!raw) return null;
    return this.refreshForgettingRisk(raw, nowIso);
  }

  private refreshForgettingRisk(rec: RevisionScheduleRecord, nowIso: string): RevisionScheduleRecord {
    const nowMs = Date.parse(nowIso);
    const refMs = rec.lastReviewedAt ? Date.parse(rec.lastReviewedAt) : Date.parse(rec.updatedAt);
    const elapsedDays = Number.isFinite(nowMs) && Number.isFinite(refMs) ? Math.max(0, (nowMs - refMs) / MS_PER_DAY) : 0;
    const forgettingRisk = computeForgettingRisk(elapsedDays, rec.stabilityDays);
    const nextMs = Date.parse(rec.nextReviewAt);
    const dueNow = Number.isFinite(nowMs) && Number.isFinite(nextMs) ? nowMs >= nextMs : false;
    return {
      ...rec,
      forgettingRisk,
      dueNow,
    };
  }

  /**
   * Updates (or initializes) a learner's revision schedule for a concept after a
   * verified recall event (`successful_recall` or `failed_recall`).
   */
  recordReview(params: {
    userId: string;
    conceptSlug: string;
    outcome: 'successful_recall' | 'failed_recall';
    nowIso?: string;
    hintsUsed?: number;
  }): RevisionUpdateResult {
    const slug = normalizeConceptId(params.conceptSlug);
    const nowIso = params.nowIso || new Date().toISOString();
    const nowMs = Date.parse(nowIso);
    const todayUtc = new Date(nowMs).toISOString().slice(0, 10);
    const hintsUsed = Math.max(0, Math.floor(params.hintsUsed ?? 0));

    const userMap = this.schedulesByUser.get(params.userId) ?? new Map<string, RevisionScheduleRecord>();
    const existing = userMap.get(slug);

    // Prevent duplicate same-day revision reward farming on successful recall
    if (
      existing &&
      params.outcome === 'successful_recall' &&
      existing.lastRewardedDateUtc === todayUtc &&
      existing.repetitions >= 1
    ) {
      const refreshed = this.refreshForgettingRisk(existing, nowIso);
      return { schedule: refreshed, sameDayDuplicateBlocked: true };
    }

    let stabilityDays: number;
    let difficultyFactor: number;
    let repetitions: number;
    let lapses: number;
    let lastRewardedDateUtc: string | null = existing?.lastRewardedDateUtc ?? null;

    if (!existing) {
      // New schedule initialization
      if (params.outcome === 'successful_recall') {
        stabilityDays = hintsUsed > 0 ? 1.5 : 3.0;
        difficultyFactor = hintsUsed > 0 ? 5.5 : 4.5;
        repetitions = 1;
        lapses = 0;
        lastRewardedDateUtc = todayUtc;
      } else {
        stabilityDays = 1.0;
        difficultyFactor = 6.5;
        repetitions = 0;
        lapses = 1;
      }
    } else if (params.outcome === 'successful_recall') {
      // FSRS-inspired stability growth: higher difficulty slows stability expansion
      const difficultyBrake = Math.max(1.25, 2.6 - (existing.difficultyFactor - 1) * 0.14);
      const hintPenalty = hintsUsed > 0 ? 0.72 : 1.0;
      const growth = Math.max(1.15, difficultyBrake * hintPenalty);
      stabilityDays = Math.min(MAX_STABILITY_DAYS, Number((existing.stabilityDays * growth).toFixed(2)));
      difficultyFactor = Math.max(MIN_DIFFICULTY_FACTOR, Number((existing.difficultyFactor - (hintsUsed > 0 ? 0.1 : 0.35)).toFixed(2)));
      repetitions = existing.repetitions + 1;
      lapses = existing.lapses;
      lastRewardedDateUtc = todayUtc;
    } else {
      // Failed recall (lapse): shorten stability sharply and raise difficulty
      stabilityDays = Math.max(MIN_STABILITY_DAYS, Number(Math.min(1.5, existing.stabilityDays * 0.35).toFixed(2)));
      difficultyFactor = Math.min(MAX_DIFFICULTY_FACTOR, Number((existing.difficultyFactor + 1.1).toFixed(2)));
      repetitions = 0;
      lapses = existing.lapses + 1;
    }

    // Schedule next review at ~70% target recall (t = stability * 0.36 -> ~30% risk) or full stability interval
    const nextIntervalDays = Math.max(0.5, Number((stabilityDays * 0.85).toFixed(2)));
    const nextReviewAt = new Date(nowMs + nextIntervalDays * MS_PER_DAY).toISOString();

    const updated: RevisionScheduleRecord = {
      userId: params.userId,
      conceptSlug: slug,
      stabilityDays,
      difficultyFactor,
      repetitions,
      lapses,
      lastReviewedAt: nowIso,
      nextReviewAt,
      forgettingRisk: 0,
      dueNow: false,
      lastRewardedDateUtc,
      updatedAt: nowIso,
    };

    userMap.set(slug, updated);
    this.schedulesByUser.set(params.userId, userMap);
    return { schedule: updated, sameDayDuplicateBlocked: false };
  }

  /**
   * Lists all schedules for a user refreshed at `nowIso`.
   */
  listSchedulesForUser(userId: string, nowIso: string = new Date().toISOString()): RevisionScheduleRecord[] {
    const userMap = this.schedulesByUser.get(userId);
    if (!userMap) return [];
    return Array.from(userMap.values()).map((r) => this.refreshForgettingRisk(r, nowIso));
  }

  /**
   * Returns today's prioritized due revision queue bounded by `dailyCap` to prevent overload.
   */
  getDailyRevisionQueue(
    userId: string,
    nowIso: string = new Date().toISOString(),
    options?: { dailyCap?: number }
  ): {
    dueItems: RevisionScheduleRecord[];
    totalDueCount: number;
    cappedCount: number;
    dailyCap: number;
  } {
    const dailyCap = Math.max(1, Math.min(50, Math.floor(options?.dailyCap ?? DEFAULT_DAILY_REVISION_CAP)));
    const allDue = this.listSchedulesForUser(userId, nowIso)
      .filter((r) => r.dueNow || r.forgettingRisk >= 0.45)
      .sort((a, b) => b.forgettingRisk - a.forgettingRisk || Date.parse(a.nextReviewAt) - Date.parse(b.nextReviewAt));

    const dueItems = allDue.slice(0, dailyCap);
    return {
      dueItems,
      totalDueCount: allDue.length,
      cappedCount: Math.max(0, allDue.length - dueItems.length),
      dailyCap,
    };
  }

  clearUser(userId: string): void {
    this.schedulesByUser.delete(userId);
  }
}

export const defaultSpacedRepetitionScheduler = new SpacedRepetitionScheduler();

/**
 * XPEDITION Phase 7B.3 — Deterministic FSRS-4.5 Spaced Repetition Scheduler
 *
 * Implements the standard open-source FSRS-4.5 (Free Spaced Repetition Scheduler)
 * power-law memory model in pure TypeScript:
 *   - Retrievability: R(t, S) = (1 + FACTOR * t / S) ^ DECAY, where DECAY = -0.5, FACTOR = 19/81
 *   - Desired retention default: 0.90 -> interval I(S, R_d) = (S / FACTOR) * (R_d^(1/DECAY) - 1)
 *   - 4-point rating scale: 1 = Again, 2 = Hard, 3 = Good, 4 = Easy
 *   - Difficulty D in [1, 10] with mean reversion toward D0(3)
 *   - Stability S in [0.1, 365] days
 *   - Overdue priority queue, daily workload cap, and exam-date-aware interval compression
 *
 * Disclosure: Default FSRS-4.5 weights are open-source benchmark defaults, not yet
 * re-optimized on longitudinal XPEDITION student cohorts.
 */

export type FsrsRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy
export type FsrsCardState = 'new' | 'learning' | 'review' | 'relearning';

export interface FsrsCard {
  id: string;
  conceptSlug: string;
  title?: string;
  state: FsrsCardState;
  stability: number; // days
  difficulty: number; // 1..10
  reps: number;
  lapses: number;
  lastReviewedAt: string | null; // UTC ISO
  nextReviewAt: string; // UTC ISO
  scheduledDays: number;
}

export interface FsrsReviewLog {
  cardId: string;
  conceptSlug: string;
  rating: FsrsRating;
  reviewedAt: string;
  elapsedDays: number;
  previousStability: number;
  newStability: number;
  previousDifficulty: number;
  newDifficulty: number;
  retrievabilityAtReview: number;
}

// Standard FSRS-4.5 17-parameter default vector (open-source FSRS benchmark defaults)
export const FSRS_45_DEFAULT_WEIGHTS: readonly number[] = Object.freeze([
  0.4072, 1.1829, 3.1262, 15.4722, // w0..w3: initial stability for Again, Hard, Good, Easy
  7.2102, 0.5316, 1.0651, 0.0234,  // w4..w7: difficulty init & mean reversion
  1.616, 0.1544, 1.0824,           // w8..w10: stability recall growth
  1.9813, 0.0953, 0.2975, 2.2042,  // w11..w14: post-lapse stability
  0.2407, 2.9466,                  // w15..w16: hard penalty & easy bonus
]);

const DECAY = -0.5;
const FACTOR = 19 / 81;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round(v: number, digits = 4): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

/**
 * FSRS-4.5 power-law forgetting curve R(t, S) in [0, 1].
 */
export function computeFsrsRetrievability(elapsedDays: number, stabilityDays: number): number {
  const t = Math.max(0, Number.isFinite(elapsedDays) ? elapsedDays : 0);
  const s = Math.max(0.1, Number.isFinite(stabilityDays) ? stabilityDays : 0.4);
  return round(Math.pow(1 + (FACTOR * t) / s, DECAY), 4);
}

/**
 * Computes optimal next interval in days for target retention `desiredRetention` (default 0.90).
 */
export function computeFsrsNextInterval(
  stabilityDays: number,
  desiredRetention = 0.9,
  maxIntervalDays = 365
): number {
  const r = clamp(desiredRetention, 0.7, 0.97);
  const s = Math.max(0.1, stabilityDays);
  const raw = (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  return clamp(Math.max(1, Math.round(raw)), 1, maxIntervalDays);
}

export function createNewFsrsCard(params: {
  id: string;
  conceptSlug: string;
  title?: string;
  nowIso?: string;
}): FsrsCard {
  const nowIso = params.nowIso || new Date().toISOString();
  return {
    id: params.id,
    conceptSlug: params.conceptSlug,
    title: params.title,
    state: 'new',
    stability: 0,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    lastReviewedAt: null,
    nextReviewAt: nowIso,
    scheduledDays: 0,
  };
}

/**
 * Applies a single FSRS-4.5 review update deterministically.
 */
export function reviewFsrsCard(params: {
  card: FsrsCard;
  rating: FsrsRating;
  nowIso?: string;
  desiredRetention?: number;
  examDateIso?: string | null;
  weights?: readonly number[];
}): { card: FsrsCard; log: FsrsReviewLog } {
  const w = params.weights || FSRS_45_DEFAULT_WEIGHTS;
  const nowIso = params.nowIso || new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const prev = params.card;
  const rating = params.rating;

  const elapsedDays =
    prev.lastReviewedAt && Number.isFinite(Date.parse(prev.lastReviewedAt))
      ? Math.max(0, (nowMs - Date.parse(prev.lastReviewedAt)) / MS_PER_DAY)
      : 0;

  const retrievability =
    prev.state === 'new' || prev.stability <= 0
      ? 1
      : computeFsrsRetrievability(elapsedDays, prev.stability);

  let newS: number;
  let newD: number;
  let newState: FsrsCardState;
  let newReps = prev.reps + 1;
  let newLapses = prev.lapses;

  const initD = (g: FsrsRating) => clamp(w[4] - (g - 3) * w[5], 1, 10);

  if (prev.state === 'new') {
    newS = Math.max(0.1, w[rating - 1]);
    newD = initD(rating);
    newState = rating === 1 ? 'learning' : 'review';
    if (rating === 1) newLapses += 1;
  } else {
    // Difficulty update with mean reversion toward D0(3)
    const d0Good = initD(3);
    const nextD = prev.difficulty - w[6] * (rating - 3);
    newD = clamp(w[7] * d0Good + (1 - w[7]) * nextD, 1, 10);

    if (rating === 1) {
      // Lapse (Again): post-lapse stability formula
      newLapses += 1;
      newState = 'relearning';
      newS = Math.max(
        0.1,
        Math.min(
          prev.stability,
          w[11] *
            Math.pow(newD, -w[12]) *
            (Math.pow(prev.stability + 1, w[13]) - 1) *
            Math.exp(w[14] * (1 - retrievability))
        )
      );
    } else {
      // Recall (Hard / Good / Easy): FSRS-4.5 recall stability growth
      const hardPenalty = rating === 2 ? w[15] : 1;
      const easyBonus = rating === 4 ? w[16] : 1;
      const factor =
        Math.exp(w[8]) *
        (11 - newD) *
        Math.pow(Math.max(0.1, prev.stability), -w[9]) *
        (Math.exp(w[10] * (1 - retrievability)) - 1) *
        hardPenalty *
        easyBonus;
      newS = clamp(prev.stability * (1 + factor), 0.1, 365);
      newState = 'review';
    }
  }

  let scheduledDays =
    rating === 1
      ? 1
      : computeFsrsNextInterval(newS, params.desiredRetention ?? 0.9, 365);

  // Exam-aware compression: if an exam is upcoming, schedule final review before exam date
  if (params.examDateIso) {
    const examMs = Date.parse(params.examDateIso);
    if (Number.isFinite(examMs) && examMs > nowMs) {
      const daysUntilExam = Math.max(1, Math.floor((examMs - nowMs) / MS_PER_DAY));
      if (daysUntilExam <= 30 && scheduledDays >= daysUntilExam) {
        scheduledDays = Math.max(1, Math.min(scheduledDays, Math.max(1, daysUntilExam - 1)));
      }
    }
  }

  const nextReviewAt = new Date(nowMs + scheduledDays * MS_PER_DAY).toISOString();

  const updated: FsrsCard = {
    ...prev,
    state: newState,
    stability: round(newS, 4),
    difficulty: round(newD, 4),
    reps: newReps,
    lapses: newLapses,
    lastReviewedAt: nowIso,
    nextReviewAt,
    scheduledDays,
  };

  return {
    card: updated,
    log: {
      cardId: prev.id,
      conceptSlug: prev.conceptSlug,
      rating,
      reviewedAt: nowIso,
      elapsedDays: round(elapsedDays, 3),
      previousStability: prev.stability,
      newStability: updated.stability,
      previousDifficulty: prev.difficulty,
      newDifficulty: updated.difficulty,
      retrievabilityAtReview: retrievability,
    },
  };
}

/**
 * Prioritizes overdue cards by lowest estimated retrievability (highest forgetting risk)
 * while enforcing a healthy daily workload cap.
 */
export function buildDailyFsrsReviewQueue(params: {
  cards: FsrsCard[];
  nowIso?: string;
  dailyCap?: number;
}): Array<FsrsCard & { retrievability: number; forgettingRisk: number; overdueDays: number }> {
  const nowMs = Date.parse(params.nowIso || new Date().toISOString());
  const cap = Math.max(1, Math.min(50, params.dailyCap ?? 15));

  const enriched = params.cards.map((card) => {
    const dueMs = Date.parse(card.nextReviewAt);
    const overdueDays = Number.isFinite(dueMs) ? (nowMs - dueMs) / MS_PER_DAY : 0;
    const elapsedDays =
      card.lastReviewedAt && Number.isFinite(Date.parse(card.lastReviewedAt))
        ? Math.max(0, (nowMs - Date.parse(card.lastReviewedAt)) / MS_PER_DAY)
        : 0;
    const retrievability =
      card.state === 'new' || card.stability <= 0
        ? 0.5
        : computeFsrsRetrievability(elapsedDays, card.stability);
    return {
      ...card,
      retrievability,
      forgettingRisk: round(1 - retrievability, 4),
      overdueDays: round(overdueDays, 2),
    };
  });

  return enriched
    .filter((c) => c.overdueDays >= 0 || c.forgettingRisk >= 0.25)
    .sort((a, b) => b.forgettingRisk - a.forgettingRisk || b.overdueDays - a.overdueDays)
    .slice(0, cap);
}

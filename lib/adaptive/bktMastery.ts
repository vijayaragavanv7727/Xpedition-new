/**
 * XPEDITION Phase 3 — Milestone 3.2: Bayesian Knowledge Tracing (BKT) & Mastery Estimation
 *
 * Implements an interpretable, mathematically bounded Bayesian Knowledge Tracing model
 * with explicit anti-inflation guards, weak-evidence caps, hint dampening, and
 * transparent heuristic parameter disclosure.
 *
 * IMPORTANT DISCLOSURE:
 * Initial BKT parameters (pL0, pT, pG, pS) are documented pedagogical heuristics,
 * NOT empirically calibrated from production student cohorts. All thresholds and
 * parameters are configurable for future offline calibration.
 */

import type {
  AdaptiveDifficulty,
  BktParameters,
  ConceptMasteryRecord,
  LearningEvidenceEvent,
  MasteryState,
  MasteryThresholds,
} from './types';

export const BKT_MIN_PROBABILITY = 0.01;
export const BKT_MAX_PROBABILITY = 0.99;

export const DEFAULT_BKT_PARAMETERS: Readonly<BktParameters> = Object.freeze({
  pL0: 0.15,
  pT: 0.18,
  pG: 0.22,
  pS: 0.10,
  calibrationStatus: 'initial_heuristic_uncalibrated',
});

export const BKT_PARAMS_BY_DIFFICULTY: Readonly<Record<AdaptiveDifficulty, BktParameters>> = Object.freeze({
  beginner: { pL0: 0.20, pT: 0.22, pG: 0.25, pS: 0.08, calibrationStatus: 'initial_heuristic_uncalibrated' },
  intermediate: { pL0: 0.15, pT: 0.18, pG: 0.22, pS: 0.10, calibrationStatus: 'initial_heuristic_uncalibrated' },
  advanced: { pL0: 0.10, pT: 0.15, pG: 0.18, pS: 0.12, calibrationStatus: 'initial_heuristic_uncalibrated' },
});

export const DEFAULT_MASTERY_THRESHOLDS: Readonly<MasteryThresholds> = Object.freeze({
  emergingMin: 0.01,
  developingMin: 0.40,
  proficientMin: 0.68,
  masteredMin: 0.85,
  masteredMinConfidence: 0.60,
  masteredMinUniqueCorrect: 3,
  revisionRiskTrigger: 0.45,
});

export function clampProbability(p: number): number {
  if (!Number.isFinite(p)) return DEFAULT_BKT_PARAMETERS.pL0;
  return Math.max(BKT_MIN_PROBABILITY, Math.min(BKT_MAX_PROBABILITY, Number(p.toFixed(6))));
}

/**
 * Pure Bayesian posterior update given a binary observation (correct / incorrect).
 */
export function computeBktPosterior(
  priorMastery: number,
  correct: boolean,
  params: BktParameters = DEFAULT_BKT_PARAMETERS
): number {
  const pL = clampProbability(priorMastery);
  const pG = Math.max(0.01, Math.min(0.49, params.pG));
  const pS = Math.max(0.01, Math.min(0.49, params.pS));

  if (correct) {
    const num = pL * (1 - pS);
    const den = num + (1 - pL) * pG;
    return den > 0 ? clampProbability(num / den) : pL;
  } else {
    const num = pL * pS;
    const den = num + (1 - pL) * (1 - pG);
    return den > 0 ? clampProbability(num / den) : pL;
  }
}

/**
 * Applies BKT learning transition P(L_{t+1}) = P(L_post) + (1 - P(L_post)) * pT_eff.
 * Hints reduce effective transition credit and attenuate optimistic correct updates.
 */
export function computeBktNextMastery(
  priorMastery: number,
  correct: boolean,
  params: BktParameters = DEFAULT_BKT_PARAMETERS,
  options?: { hintsUsed?: number; difficulty?: AdaptiveDifficulty }
): { posterior: number; nextMastery: number } {
  const hintsUsed = Math.max(0, Math.min(5, Math.floor(options?.hintsUsed ?? 0)));
  const effectiveParams = options?.difficulty ? BKT_PARAMS_BY_DIFFICULTY[options.difficulty] : params;

  const rawPosterior = computeBktPosterior(priorMastery, correct, effectiveParams);

  // If the learner answered correctly ONLY after requesting hints, dampen the upward jump
  // so hint-assisted answers do not masquerade as independent mastery.
  let adjustedPosterior = rawPosterior;
  if (correct && hintsUsed > 0) {
    const weight = 1 / (1 + hintsUsed * 0.75);
    adjustedPosterior = clampProbability(priorMastery + (rawPosterior - priorMastery) * weight);
  }

  // Learning transition is smaller on incorrect attempts or heavy hint reliance.
  const baseT = Math.max(0.01, Math.min(0.5, effectiveParams.pT));
  const transitionMultiplier = correct ? Math.max(0.25, 1 - hintsUsed * 0.25) : 0.20;
  const effectiveT = baseT * transitionMultiplier;

  const nextMastery = clampProbability(adjustedPosterior + (1 - adjustedPosterior) * effectiveT);
  return { posterior: adjustedPosterior, nextMastery };
}

/**
 * Computes evidence confidence in [0, 1].
 * Weak engagement alone never produces high confidence; unique verified assessment items
 * build confidence asymptotically.
 */
export function computeEvidenceConfidence(
  verifiedAttempts: number,
  uniqueCorrectCount: number,
  recentOutcomes: boolean[]
): number {
  if (verifiedAttempts <= 0) return 0;
  const volumeFactor = 1 - Math.exp(-verifiedAttempts / 4);
  const diversityFactor = Math.min(1, uniqueCorrectCount / 3);
  // Measure contradiction/volatility in recent outcomes (flipping right/wrong lowers confidence slightly)
  let flips = 0;
  for (let i = 1; i < recentOutcomes.length; i++) {
    if (recentOutcomes[i] !== recentOutcomes[i - 1]) flips += 1;
  }
  const stabilityPenalty = recentOutcomes.length >= 3 ? Math.min(0.22, (flips / (recentOutcomes.length - 1)) * 0.22) : 0;
  const raw = 0.65 * volumeFactor + 0.35 * diversityFactor - stabilityPenalty;
  return Math.max(0.05, Math.min(0.98, Number(raw.toFixed(4))));
}

/**
 * Classifies mastery state from probability, confidence, verified breadth, and optional forgetting risk.
 */
export function classifyMasteryState(
  record: Pick<
    ConceptMasteryRecord,
    'pMastery' | 'evidenceConfidence' | 'verifiedAttempts' | 'uniqueCorrectQuestionIds' | 'weakEngagementCount'
  >,
  forgettingRisk = 0,
  thresholds: MasteryThresholds = DEFAULT_MASTERY_THRESHOLDS
): MasteryState {
  if (record.verifiedAttempts === 0 && record.weakEngagementCount === 0) {
    return 'not_started';
  }
  if (
    record.verifiedAttempts >= 1 &&
    forgettingRisk >= thresholds.revisionRiskTrigger &&
    record.pMastery >= thresholds.developingMin
  ) {
    return 'revision_required';
  }
  if (
    record.pMastery >= thresholds.masteredMin &&
    record.evidenceConfidence >= thresholds.masteredMinConfidence &&
    record.uniqueCorrectQuestionIds.length >= thresholds.masteredMinUniqueCorrect
  ) {
    return 'mastered';
  }
  if (record.pMastery >= thresholds.proficientMin && record.verifiedAttempts >= 2) {
    return 'proficient';
  }
  if (record.pMastery >= thresholds.developingMin && record.verifiedAttempts >= 1) {
    return 'developing';
  }
  return 'emerging';
}

export function createColdStartMasteryRecord(
  userId: string,
  conceptSlug: string,
  nowIso: string = new Date().toISOString(),
  params: BktParameters = DEFAULT_BKT_PARAMETERS
): ConceptMasteryRecord {
  return {
    userId,
    conceptSlug,
    pMastery: clampProbability(params.pL0),
    state: 'not_started',
    evidenceConfidence: 0,
    verifiedAttempts: 0,
    verifiedCorrect: 0,
    verifiedIncorrect: 0,
    uniqueCorrectQuestionIds: [],
    recentOutcomes: [],
    weakEngagementCount: 0,
    hintCount: 0,
    consecutiveIncorrect: 0,
    lastVerifiedAt: null,
    lastActivityAt: nowIso,
    updatedAt: nowIso,
    bktParams: { ...params },
  };
}

export interface BktUpdateOutcome {
  record: ConceptMasteryRecord;
  inflationBlocked: boolean;
  deltaMastery: number;
}

/**
 * Pure, immutable transition from a validated LearningEvidenceEvent -> updated ConceptMasteryRecord.
 * Guarantees:
 *   1. Weak engagement (lesson_started, lesson_completed, question_attempted) NEVER certifies mastery.
 *   2. Repeating the exact same correctly answered questionId NEVER inflates mastery.
 *   3. Hints dampen upward probability updates and record hint reliance.
 *   4. Incorrect answers lower mastery and track consecutive struggle.
 */
export function applyEvidenceToMastery(
  current: ConceptMasteryRecord,
  event: LearningEvidenceEvent,
  options?: { forgettingRisk?: number; thresholds?: MasteryThresholds }
): BktUpdateOutcome {
  const prevP = current.pMastery;
  const thresholds = options?.thresholds ?? DEFAULT_MASTERY_THRESHOLDS;
  const forgettingRisk = options?.forgettingRisk ?? 0;

  let nextP = current.pMastery;
  let verifiedAttempts = current.verifiedAttempts;
  let verifiedCorrect = current.verifiedCorrect;
  let verifiedIncorrect = current.verifiedIncorrect;
  const uniqueCorrect = [...current.uniqueCorrectQuestionIds];
  const recentOutcomes = [...current.recentOutcomes];
  let weakEngagementCount = current.weakEngagementCount;
  let hintCount = current.hintCount + Math.max(0, event.hintsUsed || 0);
  let consecutiveIncorrect = current.consecutiveIncorrect;
  let lastVerifiedAt = current.lastVerifiedAt;
  let inflationBlocked = false;

  switch (event.eventType) {
    case 'lesson_started':
    case 'lesson_completed':
    case 'question_attempted': {
      // Weak engagement only: marks concept as touched/emerging, NEVER inflates mastery above cold-start cap (0.25).
      weakEngagementCount += 1;
      if (verifiedAttempts === 0 && event.eventType === 'lesson_completed') {
        nextP = clampProbability(Math.min(0.25, Math.max(current.pMastery, current.bktParams.pL0 + 0.05)));
      }
      break;
    }

    case 'hint_requested': {
      weakEngagementCount += 1;
      hintCount = Math.max(hintCount, current.hintCount + 1);
      // Requesting a hint without solving gently signals uncertainty; never increases mastery.
      nextP = clampProbability(current.pMastery * 0.96);
      break;
    }

    case 'question_correct':
    case 'concept_revised': {
      if (!event.serverGraded) {
        // Unverified client-claimed success is downgraded to weak engagement — prevents tampering!
        weakEngagementCount += 1;
        break;
      }

      const qid = event.questionId?.trim();
      const alreadyMasteredThisQuestion = Boolean(qid && uniqueCorrect.includes(qid));

      if (alreadyMasteredThisQuestion && event.eventType === 'question_correct') {
        // Anti-inflation guard: repeating the exact same easy question does NOT inflate mastery!
        inflationBlocked = true;
        weakEngagementCount += 1;
        break;
      }

      const { nextMastery } = computeBktNextMastery(current.pMastery, true, current.bktParams, {
        hintsUsed: event.hintsUsed,
        difficulty: event.difficulty,
      });

      // Cap hint-assisted mastery so a learner cannot reach 'mastered' purely with hints.
      nextP = event.hintsUsed > 0 ? clampProbability(Math.min(nextMastery, 0.78)) : nextMastery;
      verifiedAttempts += 1;
      verifiedCorrect += 1;
      consecutiveIncorrect = 0;
      lastVerifiedAt = event.occurredAt;
      recentOutcomes.push(true);
      if (recentOutcomes.length > 8) recentOutcomes.shift();
      if (qid && !uniqueCorrect.includes(qid)) {
        uniqueCorrect.push(qid);
      } else if (!qid && event.eventType === 'concept_revised') {
        const revTag = `rev_${event.occurredAt.slice(0, 10)}`;
        if (!uniqueCorrect.includes(revTag)) uniqueCorrect.push(revTag);
      }
      break;
    }

    case 'question_incorrect': {
      if (!event.serverGraded) {
        weakEngagementCount += 1;
        break;
      }
      const { nextMastery } = computeBktNextMastery(current.pMastery, false, current.bktParams, {
        hintsUsed: event.hintsUsed,
        difficulty: event.difficulty,
      });
      nextP = nextMastery;
      verifiedAttempts += 1;
      verifiedIncorrect += 1;
      consecutiveIncorrect += 1;
      lastVerifiedAt = event.occurredAt;
      recentOutcomes.push(false);
      if (recentOutcomes.length > 8) recentOutcomes.shift();
      break;
    }

    case 'assessment_completed': {
      if (!event.serverGraded || typeof event.assessmentAccuracy !== 'number') {
        weakEngagementCount += 1;
        break;
      }
      const acc = Math.max(0, Math.min(1, event.assessmentAccuracy));
      const passed = acc >= 0.7;
      const { nextMastery } = computeBktNextMastery(current.pMastery, passed, current.bktParams, {
        hintsUsed: event.hintsUsed,
        difficulty: event.difficulty,
      });
      // Blend conservatively with observed composite accuracy
      nextP = clampProbability(0.7 * nextMastery + 0.3 * Math.max(0.05, Math.min(0.95, acc)));
      verifiedAttempts += 1;
      if (passed) {
        verifiedCorrect += 1;
        consecutiveIncorrect = 0;
      } else {
        verifiedIncorrect += 1;
        consecutiveIncorrect += 1;
      }
      lastVerifiedAt = event.occurredAt;
      recentOutcomes.push(passed);
      if (recentOutcomes.length > 8) recentOutcomes.shift();
      break;
    }

    case 'misconception_identified': {
      // Confirmed misconception signals an active conceptual gap -> pull mastery below proficient ceiling
      nextP = clampProbability(Math.min(current.pMastery * 0.78, 0.58));
      consecutiveIncorrect += 1;
      break;
    }

    case 'mastery_reassessed': {
      // Server-side forgetting decay reassessment based on elapsed days without recall
      if (forgettingRisk >= thresholds.revisionRiskTrigger) {
        const decayFactor = Math.max(0.55, 1 - forgettingRisk * 0.35);
        nextP = clampProbability(current.pMastery * decayFactor);
      }
      break;
    }
  }

  const evidenceConfidence = computeEvidenceConfidence(verifiedAttempts, uniqueCorrect.length, recentOutcomes);
  const nextRecord: ConceptMasteryRecord = {
    ...current,
    pMastery: nextP,
    evidenceConfidence,
    verifiedAttempts,
    verifiedCorrect,
    verifiedIncorrect,
    uniqueCorrectQuestionIds: uniqueCorrect,
    recentOutcomes,
    weakEngagementCount,
    hintCount,
    consecutiveIncorrect,
    lastVerifiedAt,
    lastActivityAt: event.occurredAt,
    updatedAt: event.receivedAt,
    state: 'not_started',
  };

  nextRecord.state = classifyMasteryState(
    nextRecord,
    event.eventType === 'concept_revised' && event.serverGraded ? 0 : forgettingRisk,
    thresholds
  );

  return {
    record: nextRecord,
    inflationBlocked,
    deltaMastery: Number((nextRecord.pMastery - prevP).toFixed(6)),
  };
}


// ============================================================================
// XPEDITION Phase 7B.2 — Synthetic BKT Calibration Evaluator
// Explicitly labeled `synthetic_validation` (NOT real student cohort calibration).
// ============================================================================

export interface SyntheticBktTrajectory {
  label: string;
  outcomes: boolean[];
  hintsPerAttempt?: number[];
}

export interface SyntheticBktCalibrationReport {
  validationKind: 'synthetic_validation';
  disclosure: string;
  trajectoriesEvaluated: number;
  totalPredictions: number;
  brierScore: number;
  logLoss: number;
  nextStepAccuracy: number;
}

/**
 * Evaluates BKT next-step prediction calibration across synthetic student trajectories.
 */
export function evaluateSyntheticBktCalibration(
  trajectories: SyntheticBktTrajectory[],
  params: BktParameters = DEFAULT_BKT_PARAMETERS
): SyntheticBktCalibrationReport {
  let totalPredictions = 0;
  let brierSum = 0;
  let logLossSum = 0;
  let correctPreds = 0;

  for (const traj of trajectories) {
    let pL = clampProbability(params.pL0);
    for (let i = 0; i < traj.outcomes.length; i++) {
      const actual = traj.outcomes[i] ? 1 : 0;
      const pCorrect = clampProbability(pL * (1 - params.pS) + (1 - pL) * params.pG);
      brierSum += Math.pow(pCorrect - actual, 2);
      const eps = 1e-6;
      logLossSum += -(actual * Math.log(Math.max(eps, pCorrect)) + (1 - actual) * Math.log(Math.max(eps, 1 - pCorrect)));
      if ((pCorrect >= 0.5 ? 1 : 0) === actual) correctPreds += 1;
      totalPredictions += 1;

      const hintsUsed = traj.hintsPerAttempt?.[i] ?? 0;
      const updated = computeBktNextMastery(pL, traj.outcomes[i], params, { hintsUsed });
      pL = updated.nextMastery;
    }
  }

  return {
    validationKind: 'synthetic_validation',
    disclosure:
      'Metrics reflect synthetic learner trajectories for algorithmic verification only; real student cohort calibration requires longitudinal production data.',
    trajectoriesEvaluated: trajectories.length,
    totalPredictions,
    brierScore: totalPredictions > 0 ? Number((brierSum / totalPredictions).toFixed(4)) : 0,
    logLoss: totalPredictions > 0 ? Number((logLossSum / totalPredictions).toFixed(4)) : 0,
    nextStepAccuracy: totalPredictions > 0 ? Number((correctPreds / totalPredictions).toFixed(4)) : 0,
  };
}

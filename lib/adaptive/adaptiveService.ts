/**
 * XPEDITION Phase 3 — Milestone 3.8: Unified XIRA Adaptive Intelligence Service
 *
 * Orchestrates Milestones 3.1 through 3.7 cleanly behind a single privacy-preserving,
 * server-authoritative interface:
 *   - Evidence ingestion & BKT mastery estimation
 *   - Acyclic prerequisite gap inspection
 *   - Server-graded adaptive assessment (zero client answer leakage)
 *   - Corroborated misconception detection & recovery resolution
 *   - Deterministic spaced-repetition scheduling with daily cap & same-day guard
 *   - Transparent ranked recommendations respecting user choice
 *   - Strictly user-isolated personalization overlays (NEVER contaminates shared lesson caches
 *     and NEVER embeds learner IDs or PII into external AI prompts)
 */

import type { ClassroomLesson } from '@/components/classroom/types';
import { normalizeConceptId } from '../concepts/conceptRegistry';
import { classifyMasteryState } from './bktMastery';
import {
  gradeAssessmentAttempt,
  selectNextAdaptiveQuestion,
  getQuestionHint,
} from './adaptiveAssessment';
import { defaultConceptKnowledgeGraph, type ConceptKnowledgeGraph } from './knowledgeGraph';
import {
  defaultLearningEvidenceStore,
  type IngestEvidenceResult,
  type LearningEvidenceStore,
} from './learningEvidence';
import { defaultMisconceptionTracker, type MisconceptionTracker } from './misconceptionDetector';
import { generateAdaptiveRecommendations } from './recommendationEngine';
import {
  defaultSpacedRepetitionScheduler,
  type SpacedRepetitionScheduler,
} from './spacedRepetition';
import type {
  AdaptiveDifficulty,
  AdaptiveRecommendation,
  ClientAdaptiveQuestion,
  ConceptMasteryRecord,
  GradedAttemptResult,
  LearnerPersonalizationOverlay,
  LearningEvidenceEventInput,
  MisconceptionRecord,
  PrerequisiteCheckResult,
  RevisionScheduleRecord,
} from './types';

export interface AdaptiveServiceDeps {
  evidenceStore?: LearningEvidenceStore;
  knowledgeGraph?: ConceptKnowledgeGraph;
  misconceptionTracker?: MisconceptionTracker;
  scheduler?: SpacedRepetitionScheduler;
}

export class AdaptiveLearningService {
  readonly evidenceStore: LearningEvidenceStore;
  readonly knowledgeGraph: ConceptKnowledgeGraph;
  readonly misconceptionTracker: MisconceptionTracker;
  readonly scheduler: SpacedRepetitionScheduler;

  constructor(deps?: AdaptiveServiceDeps) {
    this.evidenceStore = deps?.evidenceStore ?? defaultLearningEvidenceStore;
    this.knowledgeGraph = deps?.knowledgeGraph ?? defaultConceptKnowledgeGraph;
    this.misconceptionTracker = deps?.misconceptionTracker ?? defaultMisconceptionTracker;
    this.scheduler = deps?.scheduler ?? defaultSpacedRepetitionScheduler;
  }

  /**
   * Ingests a client-originated learning engagement event (lesson_started, lesson_completed,
   * question_attempted, hint_requested). Server NEVER trusts client-supplied `serverGraded=true`
   * or direct mastery overrides here.
   */
  ingestClientEvidence(
    userId: string,
    input: LearningEvidenceEventInput & Record<string, unknown>,
    options?: { nowMs?: number }
  ): IngestEvidenceResult {
    return this.evidenceStore.ingest(userId, input, {
      nowMs: options?.nowMs,
      allowServerGradedFlag: false,
    });
  }

  /**
   * Returns next sanitized adaptive assessment question (ZERO answer leakage).
   */
  getNextQuestion(params: {
    userId: string;
    conceptSlug: string;
    excludeQuestionIds?: string[];
  }): ClientAdaptiveQuestion | null {
    const slug = normalizeConceptId(params.conceptSlug);
    const mastery = this.evidenceStore.getMastery(params.userId, slug);
    const activeMis = this.misconceptionTracker
      .listForUser(params.userId, { status: 'active', conceptSlug: slug })
      .map((m) => m.code);
    return selectNextAdaptiveQuestion({
      conceptSlug: slug,
      mastery,
      activeMisconceptionCodes: activeMis,
      excludeQuestionIds: params.excludeQuestionIds,
    });
  }

  /**
   * Returns a question hint and logs a `hint_requested` evidence signal.
   */
  requestHint(params: {
    userId: string;
    conceptSlug: string;
    questionId: string;
    idempotencyKey: string;
    nowMs?: number;
  }): { ok: boolean; hint?: string; errorMessage?: string } {
    const hint = getQuestionHint(params.questionId);
    if (!hint) return { ok: false, errorMessage: 'Hint unavailable for unknown questionId.' };
    this.evidenceStore.ingest(
      params.userId,
      {
        conceptSlug: params.conceptSlug,
        eventType: 'hint_requested',
        idempotencyKey: params.idempotencyKey,
        questionId: params.questionId,
        hintsUsed: 1,
        provenance: 'adaptive_assessment',
      },
      { nowMs: params.nowMs, allowServerGradedFlag: false }
    );
    return { ok: true, hint };
  }

  /**
   * Authoritatively grades an assessment answer on the server, updates BKT mastery,
   * tracks/resolves misconceptions, and updates the spaced-repetition schedule.
   */
  submitAssessmentAnswer(params: {
    userId: string;
    questionId: string;
    submittedAnswer: string | number;
    idempotencyKey: string;
    hintsUsed?: number;
    responseTimeMs?: number;
    occurredAt?: string;
    nowMs?: number;
  }): {
    ok: boolean;
    errorCode?: string;
    errorMessage?: string;
    result?: GradedAttemptResult;
    misconceptionRecord?: MisconceptionRecord | null;
    resolvedMisconceptions?: MisconceptionRecord[];
    sameDayRevisionBlocked?: boolean;
  } {
    const graded = gradeAssessmentAttempt({
      ...params,
      store: this.evidenceStore,
    });
    if (!graded.ok || !graded.result) {
      return { ok: false, errorCode: graded.errorCode, errorMessage: graded.errorMessage };
    }

    const res = graded.result;
    const nowIso = params.occurredAt || new Date(params.nowMs ?? Date.now()).toISOString();
    let misconceptionRecord: MisconceptionRecord | null = null;
    let resolvedMisconceptions: MisconceptionRecord[] = [];

    if (!res.correct && res.detectedMisconceptionCode) {
      misconceptionRecord = this.misconceptionTracker.recordSignal({
        userId: params.userId,
        conceptSlug: res.conceptSlug,
        code: res.detectedMisconceptionCode,
        evidenceId: params.idempotencyKey,
        occurredAt: nowIso,
      });

      // If misconception just became corroborated ('active'), record diagnostic signal in evidence store
      if (misconceptionRecord && misconceptionRecord.status === 'active') {
        const diag = this.evidenceStore.ingest(
          params.userId,
          {
            conceptSlug: res.conceptSlug,
            eventType: 'misconception_identified',
            idempotencyKey: `mis_active_${res.conceptSlug}_${misconceptionRecord.code}_${misconceptionRecord.corroboratingCount}`,
            occurredAt: nowIso,
            provenance: 'server_reassessment',
            misconceptionCode: misconceptionRecord.code,
          },
          { allowServerGradedFlag: true, nowMs: params.nowMs }
        );
        if (diag.mastery) res.updatedMastery = diag.mastery;
      }
    } else if (res.correct) {
      resolvedMisconceptions = this.misconceptionTracker.evaluateResolution({
        userId: params.userId,
        conceptSlug: res.conceptSlug,
        recentOutcomes: res.updatedMastery.recentOutcomes,
        pMastery: res.updatedMastery.pMastery,
        occurredAt: nowIso,
      });
    }

    // Update spaced-repetition schedule (only when not blocked by duplicate easy-question inflation)
    let sameDayRevisionBlocked = false;
    if (!res.inflationBlocked) {
      const srs = this.scheduler.recordReview({
        userId: params.userId,
        conceptSlug: res.conceptSlug,
        outcome: res.correct ? 'successful_recall' : 'failed_recall',
        nowIso,
        hintsUsed: params.hintsUsed,
      });
      res.updatedRevision = srs.schedule;
      sameDayRevisionBlocked = srs.sameDayDuplicateBlocked;
    }

    return {
      ok: true,
      result: res,
      misconceptionRecord,
      resolvedMisconceptions,
      sameDayRevisionBlocked,
    };
  }

  /**
   * Returns a learner's mastery record refreshed with current forgetting risk at `nowIso`.
   */
  getConceptMastery(
    userId: string,
    conceptSlug: string,
    nowIso: string = new Date().toISOString()
  ): ConceptMasteryRecord {
    const slug = normalizeConceptId(conceptSlug);
    const rec = this.evidenceStore.getMastery(userId, slug);
    const sched = this.scheduler.getSchedule(userId, slug, nowIso);
    const risk = sched?.forgettingRisk ?? 0;
    return {
      ...rec,
      state: classifyMasteryState(rec, risk),
    };
  }

  listLearnerMastery(userId: string, nowIso: string = new Date().toISOString()): ConceptMasteryRecord[] {
    return this.evidenceStore.listMasteryForUser(userId).map((rec) => {
      const sched = this.scheduler.getSchedule(userId, rec.conceptSlug, nowIso);
      const risk = sched?.forgettingRisk ?? 0;
      return { ...rec, state: classifyMasteryState(rec, risk) };
    });
  }

  checkPrerequisites(
    userId: string,
    targetConceptSlug: string,
    nowIso: string = new Date().toISOString()
  ): PrerequisiteCheckResult {
    const records = this.listLearnerMastery(userId, nowIso);
    const map = new Map(records.map((r) => [r.conceptSlug, r]));
    return this.knowledgeGraph.checkPrerequisites(targetConceptSlug, map);
  }

  getRevisionQueue(userId: string, nowIso: string = new Date().toISOString(), dailyCap?: number) {
    return this.scheduler.getDailyRevisionQueue(userId, nowIso, { dailyCap });
  }

  getRecommendations(params: {
    userId: string;
    targetGoalConceptSlug?: string;
    preferredSubjects?: string[];
    recentShownConceptSlugs?: string[];
    dailyRevisionCap?: number;
    limit?: number;
    nowIso?: string;
  }): AdaptiveRecommendation[] {
    const nowIso = params.nowIso || new Date().toISOString();
    const masteryRecords = this.listLearnerMastery(params.userId, nowIso);
    const activeMisconceptions = this.misconceptionTracker.listForUser(params.userId, { status: 'active' });
    const revQueue = this.scheduler.getDailyRevisionQueue(params.userId, nowIso, {
      dailyCap: params.dailyRevisionCap,
    });

    return generateAdaptiveRecommendations({
      userId: params.userId,
      masteryRecords,
      activeMisconceptions,
      dueRevisions: revQueue.dueItems,
      targetGoalConceptSlug: params.targetGoalConceptSlug,
      preferredSubjects: params.preferredSubjects,
      recentShownConceptSlugs: params.recentShownConceptSlugs,
      limit: params.limit,
      graph: this.knowledgeGraph,
    });
  }

  /**
   * Builds a strictly per-user personalization overlay for XIRA tutoring and lesson framing.
   * Contains ZERO learner IDs, emails, or PII so it is safe for prompt directives, and is
   * explicitly flagged `isolatedFromSharedCache: true` so it NEVER contaminates shared caches.
   */
  buildPersonalizationOverlay(params: {
    userId: string;
    conceptSlug: string;
    requestedDifficulty?: AdaptiveDifficulty;
    nowIso?: string;
  }): LearnerPersonalizationOverlay {
    const nowIso = params.nowIso || new Date().toISOString();
    const slug = normalizeConceptId(params.conceptSlug);
    const mastery = this.getConceptMastery(params.userId, slug, nowIso);
    const prereqCheck = this.checkPrerequisites(params.userId, slug, nowIso);
    const activeMis = this.misconceptionTracker.listForUser(params.userId, {
      status: 'active',
      conceptSlug: slug,
    });
    const sched = this.scheduler.getSchedule(params.userId, slug, nowIso);
    const dueRevisionReminder = Boolean(sched && (sched.dueNow || sched.forgettingRisk >= 0.45));

    let effectiveDifficulty: AdaptiveDifficulty = params.requestedDifficulty || 'intermediate';
    if (!params.requestedDifficulty) {
      if (mastery.verifiedAttempts === 0 || mastery.pMastery < 0.42 || prereqCheck.missingPrerequisites.length > 0) {
        effectiveDifficulty = 'beginner';
      } else if (mastery.pMastery >= 0.78 && activeMis.length === 0) {
        effectiveDifficulty = 'advanced';
      } else {
        effectiveDifficulty = 'intermediate';
      }
    }

    const explanationDepth: 'concise' | 'balanced' | 'deep' =
      effectiveDifficulty === 'advanced' ? 'deep' : effectiveDifficulty === 'beginner' ? 'balanced' : 'balanced';
    const includeExtraAnalogy = effectiveDifficulty === 'beginner' || activeMis.length > 0;
    const emphasizePrerequisites = prereqCheck.missingPrerequisites.length > 0;
    const missingPrerequisiteSlugs = prereqCheck.missingPrerequisites.map((g) => g.conceptSlug).slice(0, 3);
    const activeMisconceptionRemediation = activeMis.map((m) => m.remediationStrategy).slice(0, 2);

    const directives: string[] = [
      `Target difficulty: ${effectiveDifficulty}.`,
      `Explanation depth: ${explanationDepth}.`,
    ];
    if (includeExtraAnalogy) {
      directives.push('Use a concrete everyday analogy before formal notation.');
    }
    if (emphasizePrerequisites) {
      directives.push(`Briefly refresh foundational intuition for: ${missingPrerequisiteSlugs.map((s) => s.replace(/_/g, ' ')).join(', ')}.`);
    }
    if (activeMisconceptionRemediation.length > 0) {
      directives.push(`Address recurring conceptual trap gently: ${activeMisconceptionRemediation[0]}`);
    }
    if (dueRevisionReminder) {
      directives.push('Include a quick recall check to reinforce memory retention.');
    }

    return {
      effectiveDifficulty,
      explanationDepth,
      includeExtraAnalogy,
      emphasizePrerequisites,
      missingPrerequisiteSlugs,
      activeMisconceptionRemediation,
      dueRevisionReminder,
      promptDirective: directives.join(' '),
      isolatedFromSharedCache: true,
    };
  }

  /**
   * Applies a user-scoped personalization overlay onto a shallow copy of a classroom lesson
   * without mutating the shared public cached lesson object!
   */
  applyOverlayToLessonCopy<T extends ClassroomLesson>(
    sharedLesson: T,
    overlay: LearnerPersonalizationOverlay
  ): T & { adaptiveOverlay: LearnerPersonalizationOverlay } {
    return {
      ...sharedLesson,
      adaptiveOverlay: { ...overlay },
    };
  }

  clearUser(userId: string): void {
    this.evidenceStore.clearUser(userId);
    this.misconceptionTracker.clearUser(userId);
    this.scheduler.clearUser(userId);
  }
}

export const defaultAdaptiveLearningService = new AdaptiveLearningService();

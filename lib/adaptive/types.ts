/**
 * XPEDITION Phase 3 — Adaptive Mastery & Personalized Learning Intelligence Types
 *
 * Canonical, strongly typed data contracts for:
 *   3.1 Learning evidence & student knowledge state
 *   3.2 Bayesian Knowledge Tracing (BKT) mastery estimation
 *   3.3 Concept knowledge graph & prerequisite dependencies
 *   3.4 Adaptive assessment & deterministic server-side grading
 *   3.5 Misconception detection & resolution tracking
 *   3.6 Deterministic spaced-repetition scheduling
 *   3.7 Transparent personalized recommendation ranking
 *   3.8 Privacy-preserving XIRA Adaptive integration
 */

export type LearningEvidenceEventType =
  | 'lesson_started'
  | 'lesson_completed'
  | 'question_attempted'
  | 'question_correct'
  | 'question_incorrect'
  | 'hint_requested'
  | 'concept_revised'
  | 'assessment_completed'
  | 'misconception_identified'
  | 'mastery_reassessed';

export type EvidenceStrength = 'weak_engagement' | 'verified_assessment' | 'diagnostic_signal';

export type EvidenceProvenance =
  | 'classroom'
  | 'adaptive_assessment'
  | 'spaced_revision'
  | 'xira_tutor'
  | 'server_reassessment';

export type AdaptiveDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type MasteryState =
  | 'not_started'
  | 'emerging'
  | 'developing'
  | 'proficient'
  | 'mastered'
  | 'revision_required';

export interface LearningEvidenceEventInput {
  conceptSlug: string;
  eventType: LearningEvidenceEventType;
  idempotencyKey: string;
  occurredAt?: string;
  provenance?: EvidenceProvenance;
  questionId?: string;
  difficulty?: AdaptiveDifficulty;
  responseTimeMs?: number;
  hintsUsed?: number;
  selectedOption?: string;
  misconceptionCode?: string;
  serverGraded?: boolean;
  /** Optional score in [0, 1] strictly for server-graded composite assessments. */
  assessmentAccuracy?: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface LearningEvidenceEvent {
  id: string;
  userId: string;
  conceptSlug: string;
  eventType: LearningEvidenceEventType;
  evidenceStrength: EvidenceStrength;
  idempotencyKey: string;
  occurredAt: string; // UTC ISO-8601
  receivedAt: string; // UTC ISO-8601
  provenance: EvidenceProvenance;
  questionId?: string;
  difficulty?: AdaptiveDifficulty;
  responseTimeMs?: number;
  hintsUsed: number;
  selectedOption?: string;
  misconceptionCode?: string;
  serverGraded: boolean;
  assessmentAccuracy?: number;
  metadata: Record<string, string | number | boolean>;
}

export interface BktParameters {
  /** Prior probability learner already knows concept before evidence. */
  pL0: number;
  /** Probability of transitioning from unlearned to learned after an opportunity. */
  pT: number;
  /** Probability of guessing correctly while unlearned. */
  pG: number;
  /** Probability of slipping (incorrect) while learned. */
  pS: number;
  /** Honest disclosure: heuristic defaults until empirically calibrated with learner data. */
  calibrationStatus: 'initial_heuristic_uncalibrated';
}

export interface MasteryThresholds {
  emergingMin: number;
  developingMin: number;
  proficientMin: number;
  masteredMin: number;
  masteredMinConfidence: number;
  masteredMinUniqueCorrect: number;
  revisionRiskTrigger: number;
}

export interface ConceptMasteryRecord {
  userId: string;
  conceptSlug: string;
  pMastery: number; // Strictly clamped in [0.01, 0.99]
  state: MasteryState;
  evidenceConfidence: number; // [0, 1]
  verifiedAttempts: number;
  verifiedCorrect: number;
  verifiedIncorrect: number;
  uniqueCorrectQuestionIds: string[];
  recentOutcomes: boolean[]; // Last 8 verified outcomes for stability/streak inspection
  weakEngagementCount: number;
  hintCount: number;
  consecutiveIncorrect: number;
  lastVerifiedAt: string | null;
  lastActivityAt: string;
  updatedAt: string;
  bktParams: BktParameters;
}

export interface KnowledgeGraphNode {
  conceptSlug: string;
  title: string;
  subject: string;
  domain: string;
  difficulty: AdaptiveDifficulty;
  prerequisites: string[];
  relatedConcepts: string[];
  learningObjectives: string[];
  estimatedMinutes: number;
  isCurated: boolean;
}

export interface PrerequisiteGap {
  conceptSlug: string;
  title: string;
  currentMastery: number;
  currentState: MasteryState;
  requiredMastery: number;
  depth: number; // 1 = direct prerequisite, 2+ = transitive prerequisite
}

export interface PrerequisiteCheckResult {
  targetConceptSlug: string;
  knownInGraph: boolean;
  ready: boolean;
  missingPrerequisites: PrerequisiteGap[];
  satisfiedPrerequisites: string[];
  recommendedOrder: string[];
  note: string;
}

export type AdaptiveQuestionFormat =
  | 'multiple_choice'
  | 'conceptual'
  | 'numerical'
  | 'worked_example'
  | 'python_static';

export interface AdaptiveQuestion {
  id: string;
  conceptSlug: string;
  subject: string;
  difficulty: AdaptiveDifficulty;
  format: AdaptiveQuestionFormat;
  prompt: string;
  options?: Array<{ id: string; text: string; misconceptionCode?: string }>;
  /** Server-only grading fields — MUST be stripped before sending to clients. */
  correctOptionId?: string;
  expectedNumeric?: number;
  numericTolerance?: number;
  /** Optional deterministic math expression verified through XIRA Reason mathEngine. */
  mathVerificationExpression?: string;
  expectedKeywords?: string[];
  codeSnippet?: string;
  hint: string;
  explanation: string;
  misconceptionByOption?: Record<string, string>;
}

/** Sanitized question payload safe to send to browsers (ZERO answer leakage). */
export interface ClientAdaptiveQuestion {
  id: string;
  conceptSlug: string;
  subject: string;
  difficulty: AdaptiveDifficulty;
  format: AdaptiveQuestionFormat;
  prompt: string;
  options?: Array<{ id: string; text: string }>;
  codeSnippet?: string;
  hintAvailable: boolean;
  selectionReason: string;
}

export interface GradedAttemptResult {
  questionId: string;
  conceptSlug: string;
  correct: boolean;
  verifiedBy: 'deterministic_option' | 'deterministic_math_engine' | 'deterministic_static_check';
  explanation: string;
  detectedMisconceptionCode?: string;
  inflationBlocked: boolean;
  updatedMastery: ConceptMasteryRecord;
  updatedRevision?: RevisionScheduleRecord;
}

export type MisconceptionStatus = 'suspected' | 'active' | 'resolved';

export interface MisconceptionRecord {
  id: string;
  userId: string;
  conceptSlug: string;
  category: string;
  code: string;
  description: string;
  supportingEvidenceIds: string[];
  corroboratingCount: number;
  confidence: number; // [0, 1]
  remediationStrategy: string;
  status: MisconceptionStatus;
  firstObservedAt: string;
  lastObservedAt: string;
  resolvedAt: string | null;
}

export interface RevisionScheduleRecord {
  userId: string;
  conceptSlug: string;
  stabilityDays: number;
  difficultyFactor: number; // [1.0, 10.0] FSRS-inspired bounded difficulty
  repetitions: number;
  lapses: number;
  lastReviewedAt: string | null;
  nextReviewAt: string; // UTC ISO-8601
  forgettingRisk: number; // [0, 1] computed at evaluation time
  dueNow: boolean;
  lastRewardedDateUtc: string | null; // YYYY-MM-DD to block duplicate same-day reward farming
  updatedAt: string;
}

export type RecommendationReasonCode =
  | 'missing_prerequisite'
  | 'active_misconception'
  | 'spaced_revision_due'
  | 'weak_concept_reinforcement'
  | 'cold_start_onboarding'
  | 'goal_aligned_next'
  | 'subject_preference_progression';

export interface AdaptiveRecommendation {
  rank: number;
  conceptSlug: string;
  title: string;
  subject: string;
  actionType: 'learn_prerequisite' | 'remediate_misconception' | 'spaced_revision' | 'practice_assessment' | 'advance_next';
  recommendedDifficulty: AdaptiveDifficulty;
  priorityScore: number;
  reasonCode: RecommendationReasonCode;
  explanation: string;
  respectsUserChoice: true;
}

export interface LearnerPersonalizationOverlay {
  effectiveDifficulty: AdaptiveDifficulty;
  explanationDepth: 'concise' | 'balanced' | 'deep';
  includeExtraAnalogy: boolean;
  emphasizePrerequisites: boolean;
  missingPrerequisiteSlugs: string[];
  activeMisconceptionRemediation: string[];
  dueRevisionReminder: boolean;
  promptDirective: string;
  /** Always true: personalization is strictly applied per-user and never written to shared lesson cache. */
  isolatedFromSharedCache: true;
}

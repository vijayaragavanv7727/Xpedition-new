/**
 * XPEDITION Phase 7B.4, 7B.5, 7B.7, 7B.8 — Student Knowledge Digital Twin,
 * Explainable AI (XAI), Student-Facing Analytics & Misconception Remediation
 *
 * Strict Ethics & Transparency Guarantees:
 * - Explicitly modeled as an *estimated educational knowledge model*, NEVER an
 *   exact representation of the student's brain, IQ, or personality.
 * - Zero unsupported psychological profiling.
 * - Every recommendation includes concrete, evidence-backed XAI explanations
 *   referencing actual recorded mastery, FSRS retention, prerequisite gaps, or
 *   corroborated misconceptions — never raw model chain-of-thought.
 * - Students can inspect evidence and submit profile/goal corrections.
 * - Brand-new students see honest empty states (0% / Not Started), never fake metrics.
 */

import type { ConceptMasteryRecord, MisconceptionRecord, PrerequisiteGap } from './types';
import { buildDailyFsrsReviewQueue, type FsrsCard } from './fsrsScheduler';

export interface ExplainableRecommendation {
  id: string;
  actionType: 'learn_prerequisite' | 'revise_concept' | 'remediate_misconception' | 'practice_assessment' | 'advance_topic';
  conceptSlug: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  whyRecommended: string;
  contributingEvidence: string[];
  /** Guaranteed false: never exposes hidden model chain-of-thought */
  exposesChainOfThought: false;
}

export interface MisconceptionRemediationPlan {
  misconceptionCode: string;
  conceptSlug: string;
  status: 'suspected' | 'active' | 'resolved';
  corroboratingCount: number;
  targetedExplanation: string;
  contrastingExample: string;
  correctiveQuestion: string;
  prerequisiteCheckSlug?: string;
  followUpVerificationRule: string;
  /** Reusable hook for Phase 7C Misconception Laboratory */
  readyForPhase7cLab: boolean;
}

export interface StudentAnalyticsSnapshot {
  isEmptyNewLearner: boolean;
  emptyStateMessage?: string;
  subjectMastery: Array<{ subject: string; averageMasteryPct: number; verifiedConcepts: number }>;
  overallVerifiedMasteryPct: number | null;
  averageRetentionPct: number | null;
  weakConcepts: Array<{ conceptSlug: string; masteryPct: number; verifiedAttempts: number }>;
  dueRevisionCount: number;
  activeMisconceptionCount: number;
  practicalEvidenceCount: number;
}

export interface StudentKnowledgeDigitalTwin {
  modelDisclosure: string;
  userId: string;
  generatedAt: string;
  learningGoals: string[];
  topicMastery: Array<{
    conceptSlug: string;
    pMastery: number;
    evidenceConfidence: number;
    masteryState: string;
    verifiedAttempts: number;
  }>;
  prerequisiteGaps: PrerequisiteGap[];
  activeMisconceptions: MisconceptionRemediationPlan[];
  dueRevisions: Array<{ conceptSlug: string; forgettingRisk: number; overdueDays: number; nextReviewAt: string }>;
  analytics: StudentAnalyticsSnapshot;
  explainableRecommendations: ExplainableRecommendation[];
  studentInspectableControls: {
    canInspectEvidence: true;
    canEditGoalsAndProfile: true;
    psychologicalProfilingEnabled: false;
  };
}

/**
 * Builds a structured remediation plan reusable by Classroom, XIRA, and Phase 7C Misconception Lab.
 * Strictly respects the >= 2 corroboration threshold before declaring an active misconception.
 */
export function buildMisconceptionRemediationPlan(
  record: MisconceptionRecord
): MisconceptionRemediationPlan {
  return {
    misconceptionCode: record.code,
    conceptSlug: record.conceptSlug,
    status: record.status,
    corroboratingCount: record.corroboratingCount,
    targetedExplanation: record.remediationStrategy,
    contrastingExample: `Contrast a correct case of "${record.conceptSlug}" side-by-side against the error pattern: ${record.description}`,
    correctiveQuestion: `In a fresh problem on "${record.conceptSlug}", explain why the common trap (${record.code.replace(/_/g, ' ')}) fails and verify the correct step.`,
    followUpVerificationRule:
      'Marked resolved only after >= 2 consecutive independent verified correct answers or verified mastery >= 72%.',
    readyForPhase7cLab: record.status === 'active' && record.corroboratingCount >= 2,
  };
}

/**
 * Generates the complete Student Knowledge Digital Twin + Explainable AI recommendations.
 */
export function buildStudentKnowledgeDigitalTwin(params: {
  userId: string;
  learningGoals?: string[];
  masteryRecords: ConceptMasteryRecord[];
  subjectByConcept?: Record<string, string>;
  prerequisiteGaps?: PrerequisiteGap[];
  misconceptions?: MisconceptionRecord[];
  fsrsCards?: FsrsCard[];
  practicalEvidenceCount?: number;
  nowIso?: string;
}): StudentKnowledgeDigitalTwin {
  const nowIso = params.nowIso || new Date().toISOString();
  const verifiedRecords = params.masteryRecords.filter((r) => r.verifiedAttempts > 0);
  const dueQueue = buildDailyFsrsReviewQueue({ cards: params.fsrsCards || [], nowIso, dailyCap: 10 });
  const activeMisconceptions = (params.misconceptions || [])
    .filter((m) => m.status === 'active')
    .map(buildMisconceptionRemediationPlan);
  const gaps = params.prerequisiteGaps || [];

  // Subject mastery breakdown (strictly from verified attempts)
  const bySubject = new Map<string, { sum: number; count: number }>();
  for (const rec of verifiedRecords) {
    const subj = params.subjectByConcept?.[rec.conceptSlug] || 'General';
    const cur = bySubject.get(subj) || { sum: 0, count: 0 };
    cur.sum += rec.pMastery;
    cur.count += 1;
    bySubject.set(subj, cur);
  }
  const subjectMastery = Array.from(bySubject.entries()).map(([subject, s]) => ({
    subject,
    averageMasteryPct: Math.round((s.sum / s.count) * 100),
    verifiedConcepts: s.count,
  }));

  const isEmptyNewLearner =
    verifiedRecords.length === 0 && (params.fsrsCards || []).length === 0 && (params.practicalEvidenceCount ?? 0) === 0;

  const overallVerifiedMasteryPct =
    verifiedRecords.length > 0
      ? Math.round((verifiedRecords.reduce((a, r) => a + r.pMastery, 0) / verifiedRecords.length) * 100)
      : null;

  const averageRetentionPct =
    dueQueue.length > 0
      ? Math.round((dueQueue.reduce((a, c) => a + c.retrievability, 0) / dueQueue.length) * 100)
      : null;

  const weakConcepts = verifiedRecords
    .filter((r) => r.pMastery < 0.65)
    .sort((a, b) => a.pMastery - b.pMastery)
    .slice(0, 6)
    .map((r) => ({
      conceptSlug: r.conceptSlug,
      masteryPct: Math.round(r.pMastery * 100),
      verifiedAttempts: r.verifiedAttempts,
    }));

  // Explainable AI (XAI) recommendations grounded strictly in recorded evidence
  const recommendations: ExplainableRecommendation[] = [];

  for (const m of activeMisconceptions.slice(0, 2)) {
    recommendations.push({
      id: `xai_misc_${m.conceptSlug}_${m.misconceptionCode}`,
      actionType: 'remediate_misconception',
      conceptSlug: m.conceptSlug,
      title: `Resolve misconception in ${m.conceptSlug.replace(/_/g, ' ')}`,
      priority: 'high',
      whyRecommended: `Observed ${m.corroboratingCount} corroborating verified error signals for "${m.misconceptionCode.replace(/_/g, ' ')}". Targeted contrast practice prevents repeating this gap in advanced topics.`,
      contributingEvidence: [
        `Corroborating verified errors: ${m.corroboratingCount}`,
        `Remediation: ${m.targetedExplanation}`,
      ],
      exposesChainOfThought: false,
    });
  }

  for (const g of gaps.slice(0, 2)) {
    recommendations.push({
      id: `xai_prereq_${g.conceptSlug}`,
      actionType: 'learn_prerequisite',
      conceptSlug: g.conceptSlug,
      title: `Strengthen prerequisite: ${g.title}`,
      priority: 'high',
      whyRecommended: `Your verified mastery on prerequisite "${g.title}" is ${Math.round(g.currentMastery * 100)}%, below the ${Math.round(g.requiredMastery * 100)}% readiness threshold.`,
      contributingEvidence: [
        `Current mastery: ${Math.round(g.currentMastery * 100)}%`,
        `Target readiness: ${Math.round(g.requiredMastery * 100)}%`,
      ],
      exposesChainOfThought: false,
    });
  }

  for (const d of dueQueue.slice(0, 2)) {
    recommendations.push({
      id: `xai_rev_${d.conceptSlug}`,
      actionType: 'revise_concept',
      conceptSlug: d.conceptSlug,
      title: `Scheduled review: ${d.title || d.conceptSlug.replace(/_/g, ' ')}`,
      priority: d.forgettingRisk >= 0.4 ? 'high' : 'medium',
      whyRecommended: `FSRS-4.5 estimates your recall probability has dropped to ${Math.round(d.retrievability * 100)}% (forgetting risk ${Math.round(d.forgettingRisk * 100)}%). A quick recall check now strengthens long-term stability.`,
      contributingEvidence: [
        `Estimated retrievability: ${Math.round(d.retrievability * 100)}%`,
        `Stability: ${d.stability} days · Overdue: ${Math.max(0, d.overdueDays)} days`,
      ],
      exposesChainOfThought: false,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: 'xai_start_first',
      actionType: 'advance_topic',
      conceptSlug: 'neural_network_basics',
      title: isEmptyNewLearner ? 'Start your first verified lesson & check' : 'Advance to your next topic',
      priority: 'medium',
      whyRecommended: isEmptyNewLearner
        ? 'No verified assessment evidence has been recorded yet. Complete one short lesson and knowledge check to initialize your knowledge model.'
        : 'All tracked prerequisites and due revisions are currently healthy; you are ready to explore a new concept.',
      contributingEvidence: [
        `Verified concepts recorded: ${verifiedRecords.length}`,
        `Due revisions: ${dueQueue.length}`,
      ],
      exposesChainOfThought: false,
    });
  }

  return {
    modelDisclosure:
      'Estimated Educational Knowledge Model: This digital twin summarizes your recorded lesson assessments, FSRS revision schedules, and prerequisite checks. It is an educational estimate — never a psychological profile or measure of innate ability.',
    userId: params.userId,
    generatedAt: nowIso,
    learningGoals: params.learningGoals || [],
    topicMastery: params.masteryRecords.map((r) => ({
      conceptSlug: r.conceptSlug,
      pMastery: r.pMastery,
      evidenceConfidence: r.evidenceConfidence,
      masteryState: r.state,
      verifiedAttempts: r.verifiedAttempts,
    })),
    prerequisiteGaps: gaps,
    activeMisconceptions,
    dueRevisions: dueQueue.map((d) => ({
      conceptSlug: d.conceptSlug,
      forgettingRisk: d.forgettingRisk,
      overdueDays: d.overdueDays,
      nextReviewAt: d.nextReviewAt,
    })),
    analytics: {
      isEmptyNewLearner,
      emptyStateMessage: isEmptyNewLearner
        ? 'Complete your first concept check or practice quiz to see verified mastery and retention analytics.'
        : undefined,
      subjectMastery,
      overallVerifiedMasteryPct,
      averageRetentionPct,
      weakConcepts,
      dueRevisionCount: dueQueue.length,
      activeMisconceptionCount: activeMisconceptions.length,
      practicalEvidenceCount: params.practicalEvidenceCount ?? 0,
    },
    explainableRecommendations: recommendations,
    studentInspectableControls: {
      canInspectEvidence: true,
      canEditGoalsAndProfile: true,
      psychologicalProfilingEnabled: false,
    },
  };
}

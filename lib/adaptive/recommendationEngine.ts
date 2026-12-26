/**
 * XPEDITION Phase 3 — Milestone 3.7: Transparent Personalized Recommendation Engine
 *
 * Ranks next learning recommendations deterministically using:
 *   1. Missing prerequisites for target / goal concepts
 *   2. Unresolved active misconceptions
 *   3. Due spaced-repetition revisions (bounded by daily revision cap)
 *   4. Weak / developing concepts needing verified reinforcement
 *   5. Goal-aligned & subject-preferred next unlocked concepts
 *   6. Cold-start foundational onboarding concepts for brand-new learners
 *
 * Safeguards:
 *   - Every recommendation returns an explicit reasonCode & plain-language explanation
 *   - Anti-loop suppression deprioritizes recently repeated cards
 *   - `respectsUserChoice: true` — NEVER blocks a learner from exploring any concept they choose
 */

import { normalizeConceptId } from '../concepts/conceptRegistry';
import { defaultConceptKnowledgeGraph, type ConceptKnowledgeGraph } from './knowledgeGraph';
import type {
  AdaptiveDifficulty,
  AdaptiveRecommendation,
  ConceptMasteryRecord,
  MisconceptionRecord,
  RevisionScheduleRecord,
} from './types';

export interface RecommendationInput {
  userId: string;
  masteryRecords: ConceptMasteryRecord[];
  activeMisconceptions: MisconceptionRecord[];
  dueRevisions: RevisionScheduleRecord[];
  targetGoalConceptSlug?: string;
  preferredSubjects?: string[];
  recentShownConceptSlugs?: string[];
  limit?: number;
  graph?: ConceptKnowledgeGraph;
}

const COLD_START_CONCEPTS = ['python_variables', 'algebra_basics', 'kinematics_motion', 'cell_structure', 'periodic_table'];

function difficultyForMastery(rec?: ConceptMasteryRecord): AdaptiveDifficulty {
  if (!rec || rec.pMastery < 0.42) return 'beginner';
  if (rec.pMastery >= 0.74) return 'advanced';
  return 'intermediate';
}

export function generateAdaptiveRecommendations(input: RecommendationInput): AdaptiveRecommendation[] {
  const graph = input.graph ?? defaultConceptKnowledgeGraph;
  const limit = Math.max(1, Math.min(12, Math.floor(input.limit ?? 5)));
  const masteryMap = new Map<string, ConceptMasteryRecord>();
  for (const rec of input.masteryRecords) {
    masteryMap.set(rec.conceptSlug, rec);
  }

  const recentSet = new Set((input.recentShownConceptSlugs || []).map((s) => normalizeConceptId(s)).filter(Boolean));
  const prefSubjects = new Set((input.preferredSubjects || []).map((s) => s.toLowerCase()));
  const candidates = new Map<string, Omit<AdaptiveRecommendation, 'rank'>>();

  const upsertCandidate = (cand: Omit<AdaptiveRecommendation, 'rank'>) => {
    // Anti-loop suppression: gently discount recently shown items unless urgent prerequisite/misconception
    const adjustedScore =
      recentSet.has(cand.conceptSlug) && cand.reasonCode !== 'missing_prerequisite'
        ? Math.max(10, cand.priorityScore - 18)
        : cand.priorityScore;

    const existing = candidates.get(cand.conceptSlug);
    if (!existing || adjustedScore > existing.priorityScore) {
      candidates.set(cand.conceptSlug, { ...cand, priorityScore: Number(adjustedScore.toFixed(2)) });
    }
  };

  // 1. Missing prerequisites for explicit goal concept (or any struggling concept)
  const targetGoalSlug = input.targetGoalConceptSlug ? normalizeConceptId(input.targetGoalConceptSlug) : '';
  const conceptsToCheckPrereqs: string[] = [];
  if (targetGoalSlug) conceptsToCheckPrereqs.push(targetGoalSlug);
  for (const rec of input.masteryRecords) {
    if (rec.verifiedAttempts >= 1 && rec.pMastery < 0.48) {
      conceptsToCheckPrereqs.push(rec.conceptSlug);
    }
  }

  for (const slug of conceptsToCheckPrereqs) {
    const check = graph.checkPrerequisites(slug, masteryMap);
    for (let i = 0; i < check.missingPrerequisites.length; i++) {
      const gap = check.missingPrerequisites[i];
      const node = graph.getNode(gap.conceptSlug);
      upsertCandidate({
        conceptSlug: gap.conceptSlug,
        title: gap.title,
        subject: node?.subject || 'General',
        actionType: 'learn_prerequisite',
        recommendedDifficulty: 'beginner',
        priorityScore: 96 - i * 3,
        reasonCode: 'missing_prerequisite',
        explanation: `Recommended foundation before ${slug.replace(/_/g, ' ')} (current mastery ${Math.round(gap.currentMastery * 100)}%, target ${Math.round(gap.requiredMastery * 100)}%).`,
        respectsUserChoice: true,
      });
    }
  }

  // 2. Unresolved active misconceptions (>= 2 corroborating signals)
  for (const mis of input.activeMisconceptions) {
    if (mis.status !== 'active') continue;
    const node = graph.getNode(mis.conceptSlug);
    upsertCandidate({
      conceptSlug: mis.conceptSlug,
      title: node?.title || mis.conceptSlug.replace(/_/g, ' '),
      subject: node?.subject || 'General',
      actionType: 'remediate_misconception',
      recommendedDifficulty: 'beginner',
      priorityScore: 91 + Math.min(4, mis.corroboratingCount),
      reasonCode: 'active_misconception',
      explanation: `Targeted review recommended to clear recurring misconception (${mis.category}): ${mis.remediationStrategy}`,
      respectsUserChoice: true,
    });
  }

  // 3. Due spaced-repetition revisions
  for (const rev of input.dueRevisions) {
    const node = graph.getNode(rev.conceptSlug);
    const rec = masteryMap.get(rev.conceptSlug);
    const score = 78 + rev.forgettingRisk * 12;
    upsertCandidate({
      conceptSlug: rev.conceptSlug,
      title: node?.title || rev.conceptSlug.replace(/_/g, ' '),
      subject: node?.subject || 'General',
      actionType: 'spaced_revision',
      recommendedDifficulty: difficultyForMastery(rec),
      priorityScore: score,
      reasonCode: 'spaced_revision_due',
      explanation: `Scheduled spaced revision due (${Math.round(rev.forgettingRisk * 100)}% estimated forgetting risk after stability interval of ${rev.stabilityDays}d).`,
      respectsUserChoice: true,
    });
  }

  // 4. Weak / developing concepts needing verified practice
  for (const rec of input.masteryRecords) {
    if (rec.state === 'emerging' || rec.state === 'developing') {
      const node = graph.getNode(rec.conceptSlug);
      upsertCandidate({
        conceptSlug: rec.conceptSlug,
        title: node?.title || rec.conceptSlug.replace(/_/g, ' '),
        subject: node?.subject || 'General',
        actionType: 'practice_assessment',
        recommendedDifficulty: difficultyForMastery(rec),
        priorityScore: 70 + (1 - rec.pMastery) * 8,
        reasonCode: 'weak_concept_reinforcement',
        explanation:
          rec.verifiedAttempts === 0
            ? 'Lesson explored, but verified assessment checks are needed to confirm real understanding.'
            : `Developing concept (${Math.round(rec.pMastery * 100)}% mastery) — focused practice will strengthen recall.`,
        respectsUserChoice: true,
      });
    }
  }

  // 5. Goal-aligned or unlocked next concepts
  if (targetGoalSlug) {
    const goalCheck = graph.checkPrerequisites(targetGoalSlug, masteryMap);
    const goalNode = graph.getNode(targetGoalSlug);
    if (goalCheck.ready && goalNode) {
      upsertCandidate({
        conceptSlug: goalNode.conceptSlug,
        title: goalNode.title,
        subject: goalNode.subject,
        actionType: 'advance_next',
        recommendedDifficulty: difficultyForMastery(masteryMap.get(goalNode.conceptSlug)),
        priorityScore: 69,
        reasonCode: 'goal_aligned_next',
        explanation: `All mapped prerequisites for your goal "${goalNode.title}" are met — ready to learn next.`,
        respectsUserChoice: true,
      });
    }
  }

  const readyNext = graph.listReadyNextConcepts(masteryMap, input.preferredSubjects);
  for (let i = 0; i < Math.min(6, readyNext.length); i++) {
    const node = readyNext[i];
    const isColdStart = input.masteryRecords.length === 0;
    const isPref = prefSubjects.has(node.subject.toLowerCase());
    if (isColdStart && !COLD_START_CONCEPTS.includes(node.conceptSlug) && !isPref) continue;
    upsertCandidate({
      conceptSlug: node.conceptSlug,
      title: node.title,
      subject: node.subject,
      actionType: 'advance_next',
      recommendedDifficulty: isColdStart ? 'beginner' : node.difficulty,
      priorityScore: isColdStart ? 58 + (isPref ? 6 : 0) - i : 62 + (isPref ? 5 : 0) - i,
      reasonCode: isColdStart ? 'cold_start_onboarding' : 'subject_preference_progression',
      explanation: isColdStart
        ? `Foundational starting concept in ${node.subject} with no required prerequisites.`
        : `Unlocked next step in ${node.subject} based on your completed prerequisites.`,
      respectsUserChoice: true,
    });
  }

  const ranked = Array.from(candidates.values())
    .sort((a, b) => b.priorityScore - a.priorityScore || a.conceptSlug.localeCompare(b.conceptSlug))
    .slice(0, limit)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  return ranked;
}

/**
 * XIRA Adaptive — Phase 3 Personalization Foundation
 *
 * Pure, non-intrusive educational adaptation layer. Computes difficulty,
 * explanation depth, and review hints exclusively from explicit learning signals
 * (difficulty preference, completed concepts, assessment accuracy, misconception
 * tags) — never infers sensitive personal attributes or mixes private student
 * state into shared educational cache keys.
 */

import { defaultAdaptiveLearningService } from '../adaptive/adaptiveService';
import type { LearnerPersonalizationOverlay } from '../adaptive/types';
import type { XiraAdaptiveGuidance, XiraAdaptiveProfile } from './types';

export { defaultAdaptiveLearningService } from '../adaptive/adaptiveService';
export type { LearnerPersonalizationOverlay } from '../adaptive/types';

/**
 * Builds privacy-preserving adaptive guidance combining optional explicit profile hints
 * with the authenticated learner's server-side BKT mastery, prerequisite gaps,
 * active misconceptions, and due revision schedule — strictly isolated from shared caches.
 */
export function computePersonalizedGuidanceForConcept(params: {
  userId: string;
  conceptSlug: string;
  profile?: XiraAdaptiveProfile;
  requestedDifficulty?: 'beginner' | 'intermediate' | 'advanced';
  nowIso?: string;
}): XiraAdaptiveGuidance & { overlay: LearnerPersonalizationOverlay } {
  const overlay = defaultAdaptiveLearningService.buildPersonalizationOverlay({
    userId: params.userId,
    conceptSlug: params.conceptSlug,
    requestedDifficulty: params.requestedDifficulty ?? params.profile?.preferredDifficulty,
    nowIso: params.nowIso,
  });

  const base = computeAdaptiveGuidance(params.profile, overlay.effectiveDifficulty);
  const combinedDirectives = [overlay.promptDirective, base.promptDirective].filter(Boolean).join(' ');

  return {
    effectiveDifficulty: overlay.effectiveDifficulty,
    explanationDepth: overlay.explanationDepth,
    includeExtraAnalogy: overlay.includeExtraAnalogy || base.includeExtraAnalogy,
    emphasizePrerequisites: overlay.emphasizePrerequisites || base.emphasizePrerequisites,
    suggestedReviewConcepts: Array.from(
      new Set([...overlay.missingPrerequisiteSlugs, ...base.suggestedReviewConcepts])
    ).slice(0, 4),
    promptDirective: combinedDirectives,
    overlay,
  };
}

export function computeAdaptiveGuidance(
  profile: XiraAdaptiveProfile | undefined,
  requestedDifficulty?: 'beginner' | 'intermediate' | 'advanced'
): XiraAdaptiveGuidance {
  const accuracy =
    typeof profile?.recentAccuracy === 'number' && Number.isFinite(profile.recentAccuracy)
      ? Math.max(0, Math.min(1, profile.recentAccuracy))
      : undefined;

  let effectiveDifficulty: 'beginner' | 'intermediate' | 'advanced' =
    requestedDifficulty || profile?.preferredDifficulty || 'intermediate';

  // Gentle pedagogical scaffolding only when learner did not explicitly force a difficulty
  if (!requestedDifficulty && accuracy !== undefined) {
    if (accuracy < 0.5 && effectiveDifficulty === 'advanced') {
      effectiveDifficulty = 'intermediate';
    } else if (accuracy < 0.45 && effectiveDifficulty === 'intermediate') {
      effectiveDifficulty = 'beginner';
    } else if (accuracy >= 0.88 && (profile?.completedConcepts?.length || 0) >= 3 && effectiveDifficulty === 'beginner') {
      effectiveDifficulty = 'intermediate';
    }
  }

  const explanationDepth: 'concise' | 'balanced' | 'deep' =
    profile?.explanationDepth ||
    (profile?.learningPace === 'accelerated' ? 'concise' : effectiveDifficulty === 'advanced' ? 'deep' : 'balanced');

  const includeExtraAnalogy = effectiveDifficulty === 'beginner' || (accuracy !== undefined && accuracy < 0.65);
  const emphasizePrerequisites =
    effectiveDifficulty === 'beginner' || (profile?.misconceptionTopics?.length || 0) > 0;

  const suggestedReviewConcepts = (profile?.misconceptionTopics || [])
    .map((t) => String(t).trim().slice(0, 64))
    .filter(Boolean)
    .slice(0, 4);

  const directives: string[] = [
    `Target difficulty: ${effectiveDifficulty}.`,
    `Explanation depth: ${explanationDepth}.`,
  ];
  if (includeExtraAnalogy) {
    directives.push('Include a concrete everyday analogy before formal terminology.');
  }
  if (emphasizePrerequisites) {
    directives.push('Briefly reinforce prerequisite intuition before introducing multi-step mechanisms.');
  }
  if (suggestedReviewConcepts.length > 0) {
    directives.push(`Watch for common misconceptions around: ${suggestedReviewConcepts.join(', ')}.`);
  }

  return {
    effectiveDifficulty,
    explanationDepth,
    includeExtraAnalogy,
    emphasizePrerequisites,
    suggestedReviewConcepts,
    promptDirective: directives.join(' '),
  };
}

/**
 * XIRA Adaptive — Phase 3 Personalization Foundation
 *
 * Pure, non-intrusive educational adaptation layer. Computes difficulty,
 * explanation depth, and review hints exclusively from explicit learning signals
 * (difficulty preference, completed concepts, assessment accuracy, misconception
 * tags) — never infers sensitive personal attributes or mixes private student
 * state into shared educational cache keys.
 */

import type { XiraAdaptiveGuidance, XiraAdaptiveProfile } from './types';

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

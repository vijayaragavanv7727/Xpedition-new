/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.5: Transparent Multimedia Relevance & Quality Ranker
 *
 * Ranks candidate multimedia resources across 12 transparent educational signals
 * without relying exclusively on popularity/views and explicitly distinguishing
 * metadata relevance from peer-reviewed scientific verification.
 */

import { isSafeHttpsUrl } from './securityUrlGuard';
import type {
  MultimediaIntentDecision,
  MultimediaResourceV1,
} from './multimediaTypes';

const REJECTED_CLICKBAIT_OR_UNSAFE_RE =
  /\b(prank|reaction video|tiktok compilation|meme compilation|clickbait|gone wrong|unboxing|gameplay|clash of clans|minecraft mod|fortnite|music video|official lyric|shutterstock|getty images|dreamstime|istockphoto|alamy|watermark|nsfw|gambling|casino|crypto pump)\b/i;

const WRONG_SUBJECT_CONFLICTS: Array<{ subjectRe: RegExp; mismatchRe: RegExp }> = [
  { subjectRe: /\bphysics\b/i, mismatchRe: /\b(astrology|horoscope|tarot|cooking recipe)\b/i },
  { subjectRe: /\bbiology\b/i, mismatchRe: /\b(video game boss|fantasy dragon|horror movie)\b/i },
  { subjectRe: /\bchemistry\b/i, mismatchRe: /\b(romantic chemistry|dating advice|perfume ad)\b/i },
  { subjectRe: /\bcomputer science|programming|ai|data|software\b/i, mismatchRe: /\b(abstract art|abstract painting|oil on canvas|watercolor|acrylic painting|sculpture|museum exhibition|portrait of|self-portrait|landscape painting|fine art|modern art|brain surgery|medical mri scan|fashion model|street photography)\b/i },
];

export interface RankingBreakdown {
  conceptRelevance: number;
  stepRelevance: number;
  educationalUsefulness: number;
  sourceCredibility: number;
  difficultySuitability: number;
  languageCompatibility: number;
  mediaQuality: number;
  durationSuitability: number;
  embeddingAvailability: number;
  licenseCompatibility: number;
  accessibilityScore: number;
  adaptiveFit: number;
  totalScore: number;
  rejected: boolean;
  rejectionReason?: string;
  reasonCodes: string[];
}

export interface RankedMultimediaCandidate {
  resource: MultimediaResourceV1;
  breakdown: RankingBreakdown;
}

export function evaluateAndScoreCandidate(params: {
  candidate: MultimediaResourceV1;
  queryTokens: string[];
  stepTitleTokens: string[];
  intent: MultimediaIntentDecision;
}): RankingBreakdown {
  const c = params.candidate;
  const reasonCodes: string[] = [];
  const haystack = `${c.title} ${c.description} ${c.creatorOrOrg}`.toLowerCase();

  // Hard rejection rules
  if (c.verificationStatus === 'rejected') {
    return zeroRejection('Marked rejected by provider validator.');
  }
  if (c.provider !== 'xpedition_deterministic') {
    if (!isSafeHttpsUrl(c.originalSourceUrl)) {
      return zeroRejection('Invalid or unsafe originalSourceUrl.');
    }
    if (!c.attributionText || c.attributionText.trim().length < 6) {
      return zeroRejection('Missing mandatory attribution metadata.');
    }
    if (c.embeddingPermission === 'allowed' && (!c.authorizedEmbedUrl || !isSafeHttpsUrl(c.authorizedEmbedUrl))) {
      return zeroRejection('Missing or invalid authorizedEmbedUrl for embeddable asset.');
    }
  }
  if (REJECTED_CLICKBAIT_OR_UNSAFE_RE.test(haystack)) {
    return zeroRejection('Rejected clickbait, watermarked stock, entertainment, or unsafe metadata.');
  }
  for (const rule of WRONG_SUBJECT_CONFLICTS) {
    if (rule.subjectRe.test(params.intent.subject) && rule.mismatchRe.test(haystack)) {
      return zeroRejection('Rejected wrong-subject semantic mismatch.');
    }
  }

  // 1. Concept relevance (lexical overlap across sanitized scientific tokens)
  const matchedConcept = params.queryTokens.filter((t) => haystack.includes(t));
  const conceptRelevance =
    c.provider === 'xpedition_deterministic'
      ? Math.max(0.75, c.educationalRelevanceScore)
      : params.queryTokens.length > 0
      ? Math.min(1, matchedConcept.length / Math.max(1, Math.min(params.queryTokens.length, 4)))
      : 0.4;
  if (c.provider !== 'xpedition_deterministic') {
    if (matchedConcept.length === 0 && c.educationalRelevanceScore < 0.35) {
      return zeroRejection('Zero topical token overlap with requested concept.');
    }
    if (
      String(c.mediaType).includes('image') &&
      params.queryTokens.length >= 2 &&
      matchedConcept.length < 2 &&
      c.educationalRelevanceScore < 0.55
    ) {
      return zeroRejection('Insufficient multi-token topical relevance for external educational image (prevents ambiguous single-word matches such as Data Abstraction -> Abstract Art).');
    }
  }
  if (conceptRelevance >= 0.6) reasonCodes.push('strong_concept_match');

  // 2. Lesson-step relevance
  const matchedStep = params.stepTitleTokens.filter((t) => haystack.includes(t));
  const stepRelevance =
    params.stepTitleTokens.length > 0
      ? Math.min(1, matchedStep.length / Math.max(1, Math.min(params.stepTitleTokens.length, 3)))
      : conceptRelevance;
  if (stepRelevance >= 0.5) reasonCodes.push('step_objective_aligned');

  // 3. Educational usefulness (modality match against multimedia router intent)
  const typeIdx = params.intent.preferredMediaTypes.indexOf(c.mediaType);
  const educationalUsefulness =
    typeIdx === 0 ? 1.0 : typeIdx === 1 ? 0.88 : typeIdx === 2 ? 0.76 : typeIdx >= 0 ? 0.62 : 0.35;
  if (typeIdx === 0) reasonCodes.push('primary_modality_match');

  // 4. Source credibility
  const sourceCredibility = Math.max(0, Math.min(1, c.sourceTrustScore));
  if (sourceCredibility >= 0.85) reasonCodes.push('high_trust_educational_source');

  // 5. Difficulty suitability
  const difficultySuitability = c.difficultyLevel === params.intent.difficulty ? 1.0 : 0.72;

  // 6. Language compatibility
  const languageCompatibility =
    c.language === params.intent.language
      ? 1.0
      : c.language === 'english' && (params.intent.language === 'tanglish' || params.intent.language === 'tamil')
      ? 0.75
      : 0.5;

  // 7. Media quality (visual/technical completeness)
  const mediaQuality =
    c.provider === 'xpedition_deterministic'
      ? 0.92
      : c.thumbnailUrl || c.authorizedEmbedUrl
      ? 0.85
      : 0.6;

  // 8. Duration suitability (for videos: prefer focused 30s–12min instructional clips)
  let durationSuitability = 0.85;
  if (c.mediaType === 'educational_video' || c.mediaType === 'experiment_video') {
    if (c.durationSeconds === null) {
      durationSuitability = 0.65;
    } else if (c.durationSeconds >= 20 && c.durationSeconds <= 720) {
      durationSuitability = 1.0;
      reasonCodes.push('ideal_instructional_duration');
    } else if (c.durationSeconds > 1800) {
      durationSuitability = 0.45;
    } else {
      durationSuitability = 0.75;
    }
  }

  // 9. Embedding availability
  const embeddingAvailability =
    c.embeddingPermission === 'allowed' ? 1.0 : c.embeddingPermission === 'external_link_only' ? 0.55 : 0.35;
  if (c.embeddingPermission === 'allowed') reasonCodes.push('verified_embed_permitted');

  // 10. License compatibility
  const licenseCompatibility =
    c.commercialUsePermission === 'allowed'
      ? 1.0
      : c.commercialUsePermission === 'non_commercial'
      ? 0.68
      : 0.55;
  if (c.commercialUsePermission === 'allowed') reasonCodes.push('open_license_verified');

  // 11. Accessibility
  const accessibilityScore =
    (c.accessibility.altText.length >= 10 ? 0.45 : 0.15) +
    (c.accessibility.keyboardAccessible ? 0.25 : 0) +
    (c.accessibility.reducedMotionSafe ? 0.15 : 0.05) +
    (c.accessibility.captionsAvailable === 'yes' ? 0.15 : 0.05);

  // 12. Adaptive mastery & misconception fit
  let adaptiveFit = 0.8;
  if (params.intent.skipIntroductoryVideo && (c.mediaType === 'educational_video' || c.mediaType === 'experiment_video')) {
    adaptiveFit = 0.35;
    reasonCodes.push('deprioritized_intro_video_for_mastered_learner');
  } else if (
    params.intent.reasonCodes.includes('adaptive_misconception_alternative_visual') &&
    (c.mediaType === 'interactive_simulation' || c.mediaType === 'scientific_diagram' || c.mediaType === 'gif_animation')
  ) {
    adaptiveFit = 1.0;
    reasonCodes.push('adaptive_misconception_fit');
  }

  const totalScore = Number(
    (
      conceptRelevance * 0.20 +
      stepRelevance * 0.10 +
      educationalUsefulness * 0.16 +
      sourceCredibility * 0.13 +
      difficultySuitability * 0.05 +
      languageCompatibility * 0.06 +
      mediaQuality * 0.06 +
      durationSuitability * 0.05 +
      embeddingAvailability * 0.07 +
      licenseCompatibility * 0.05 +
      accessibilityScore * 0.03 +
      adaptiveFit * 0.04
    ).toFixed(4)
  );

  return {
    conceptRelevance,
    stepRelevance,
    educationalUsefulness,
    sourceCredibility,
    difficultySuitability,
    languageCompatibility,
    mediaQuality,
    durationSuitability,
    embeddingAvailability,
    licenseCompatibility,
    accessibilityScore,
    adaptiveFit,
    totalScore,
    rejected: false,
    reasonCodes,
  };
}

function zeroRejection(reason: string): RankingBreakdown {
  return {
    conceptRelevance: 0,
    stepRelevance: 0,
    educationalUsefulness: 0,
    sourceCredibility: 0,
    difficultySuitability: 0,
    languageCompatibility: 0,
    mediaQuality: 0,
    durationSuitability: 0,
    embeddingAvailability: 0,
    licenseCompatibility: 0,
    accessibilityScore: 0,
    adaptiveFit: 0,
    totalScore: 0,
    rejected: true,
    rejectionReason: reason,
    reasonCodes: ['rejected_quality_gate'],
  };
}

export function rankMultimediaCandidates(params: {
  candidates: MultimediaResourceV1[];
  queryTokens: string[];
  stepTitle: string;
  intent: MultimediaIntentDecision;
  excludeUrls?: Set<string>;
}): RankedMultimediaCandidate[] {
  const stepTitleTokens = params.stepTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const seenUrls = new Set<string>(params.excludeUrls || []);
  const scored: RankedMultimediaCandidate[] = [];

  for (const cand of params.candidates) {
    if (cand.originalSourceUrl && seenUrls.has(cand.originalSourceUrl)) continue;
    const breakdown = evaluateAndScoreCandidate({
      candidate: cand,
      queryTokens: params.queryTokens,
      stepTitleTokens,
      intent: params.intent,
    });
    if (breakdown.rejected) continue;
    if (cand.originalSourceUrl) seenUrls.add(cand.originalSourceUrl);
    scored.push({
      resource: {
        ...cand,
        educationalRelevanceScore: breakdown.totalScore,
        selectionReasonCodes: Array.from(new Set([...cand.selectionReasonCodes, ...breakdown.reasonCodes])),
      },
      breakdown,
    });
  }

  scored.sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);
  return scored;
}

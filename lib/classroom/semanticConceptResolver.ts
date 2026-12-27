/**
 * XPEDITION Phase 4B.2-R5 — Universal Semantic Topic & Concept Resolution
 *
 * Ensures generic lesson headings ("Overview", "Introduction", "Fundamentals",
 * "Core Mechanism", "Example", "Summary", "Part 1", etc.) are NEVER treated as
 * standalone educational concepts by the Smart Board, teaching enricher,
 * block diagram engine, visual synthesizer, image/video retrieval, Buddy, or XIRA.
 *
 * Backward-compatible with all curated, newly generated, and previously cached lessons.
 */

import type { ClassroomLesson, ClassroomLessonStep } from '@/components/classroom/types';

export interface ResolvedSemanticContext {
  subject: string;
  originalQuery: string;
  canonicalTopic: string;
  subtopic: string | null;
  lessonTitle: string;
  resolvedConcept: string;
  displayHeading: string;
  learningObjective: string;
  teachingStage: string;
  scientificTerminology: string[];
  visualSearchKeywords: string[];
  wasGenericHeading: boolean;
}

const GENERIC_HEADING_EXACT = new Set([
  'overview',
  'introduction',
  'intro',
  'fundamentals',
  'core fundamentals',
  'core foundations',
  'foundations',
  'basics',
  'basic concepts',
  'core concept',
  'core concepts',
  'core idea',
  'core ideas',
  'core mechanism',
  'mechanism',
  'step-by-step mechanism',
  'step by step mechanism',
  'how it works',
  'key concept',
  'key concepts',
  'key idea',
  'key ideas',
  'key principle',
  'key principles',
  'theory',
  'concept',
  'definition',
  'motivation',
  'real-world motivation',
  'real world motivation',
  'example',
  'examples',
  'worked example',
  'worked examples',
  'practice',
  'exercise',
  'application',
  'applications',
  'real-world application',
  'real-world applications',
  'applications & misconceptions',
  'applications and misconceptions',
  'misconceptions',
  'common mistakes',
  'summary',
  'summary & revision',
  'summary and revision',
  'recap',
  'review',
  'revision',
  'conclusion',
  'wrap-up',
  'wrap up',
  'checkpoint',
  'synthesis',
  'synthesis & checkpoint',
  'synthesis and checkpoint',
  'quiz',
  'assessment',
  'test',
  'introduction & overview',
  'introduction and overview',
]);

const GENERIC_HEADING_PATTERN =
  /^(part|step|module|lesson|section|unit|stage|chapter|topic|m)\s*[-:.#]?\s*\d+(\s*[:\-–—.]\s*(overview|introduction|fundamentals|basics|core mechanism|example|application|summary|recap|checkpoint))?$/i;

const GENERIC_PREFIX_PATTERN =
  /^(overview|introduction|intro|fundamentals|basics|core mechanism|worked example|example|application|applications|summary|recap|conclusion|checkpoint)\s*$/i;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'onto', 'over', 'under',
  'about', 'their', 'there', 'where', 'when', 'which', 'while', 'what', 'how', 'why',
  'does', 'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being', 'will', 'would',
  'could', 'should', 'can', 'may', 'might', 'must', 'such', 'than', 'then', 'also',
  'only', 'just', 'more', 'most', 'very', 'each', 'every', 'both', 'some', 'many',
  'much', 'other', 'between', 'through', 'during', 'before', 'after', 'above', 'below',
  'overview', 'introduction', 'fundamentals', 'basics', 'lesson', 'step', 'module',
  'understanding', 'learn', 'explain', 'explore', 'study', 'concept', 'topic', 'subject',
  'process', 'system', 'example', 'summary', 'principle', 'foundation', 'outcome',
]);

export function isGenericLessonHeading(rawHeading: string | null | undefined): boolean {
  const clean = String(rawHeading || '')
    .replace(/^m\d+\s*[·:.\-–—]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  if (!clean || clean.length < 2) return true;
  if (GENERIC_HEADING_EXACT.has(clean)) return true;
  if (GENERIC_HEADING_PATTERN.test(clean)) return true;
  if (GENERIC_PREFIX_PATTERN.test(clean)) return true;
  return false;
}

function cleanTitle(raw: string | null | undefined): string {
  return String(raw || '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function deriveCanonicalTopic(
  rawConceptId: string,
  lesson: Pick<ClassroomLesson, 'topicTitle' | 'subject' | 'learningObjective' | 'definition'>
): string {
  const candidateTopic = cleanTitle(lesson.topicTitle);
  if (candidateTopic && !isGenericLessonHeading(candidateTopic)) {
    return candidateTopic;
  }

  const fromId = cleanTitle(rawConceptId).replace(/^(gen|lesson|concept|topic)\s+/i, '');
  if (fromId && !isGenericLessonHeading(fromId)) {
    return fromId
      .split(' ')
      .map((w) => (w.length > 2 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
      .join(' ');
  }

  // Last-resort extraction from learning objective (e.g., "Explain the core intuition of Chemical Reactions.")
  const obj = cleanTitle(lesson.learningObjective || lesson.definition);
  const ofMatch = obj.match(/\b(?:of|about|in|on)\s+([A-Za-z][A-Za-z0-9\s-]{2,48})(?:[.!?,;]|$)/i);
  if (ofMatch && ofMatch[1] && !isGenericLessonHeading(ofMatch[1])) {
    return ofMatch[1].trim();
  }

  return candidateTopic || fromId || cleanTitle(lesson.subject) || 'Educational Concept';
}

export function extractScientificTerminology(sources: Array<string | undefined | null>, maxTerms = 10): string[] {
  const joined = sources.filter(Boolean).join(' ');
  const out: string[] = [];
  const seen = new Set<string>();

  const pushTerm = (term: string) => {
    const clean = term.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9₂₃₄₆₀₁⁺⁻°]+$/g, '').trim();
    if (clean.length < 3 || clean.length > 40) return;
    const low = clean.toLowerCase();
    if (STOP_WORDS.has(low) || seen.has(low)) return;
    seen.add(low);
    out.push(clean);
  };

  // 1. Multi-word capitalized technical phrases & chemical/math notations
  const phraseMatches = joined.match(/\b[A-Z][a-z]+(?:\s+[A-Z]?[a-z]+){1,2}\b/g) || [];
  for (const p of phraseMatches) {
    if (!isGenericLessonHeading(p)) pushTerm(p);
  }

  // 2. Single informative domain words (>= 5 chars)
  const wordMatches = joined.match(/\b[A-Za-z][A-Za-z0-9-]{4,24}\b/g) || [];
  for (const w of wordMatches) {
    if (!STOP_WORDS.has(w.toLowerCase()) && !isGenericLessonHeading(w)) {
      pushTerm(w);
    }
  }

  return out.slice(0, maxTerms);
}

function buildResolvedConceptFromGeneric(genericHeading: string, canonicalTopic: string): string {
  const low = genericHeading.toLowerCase();
  if (/overview|intro|foundation|basic/.test(low)) {
    return `Introduction to ${canonicalTopic}`;
  }
  if (/mechanism|how it works/.test(low)) {
    return `${canonicalTopic}: Core Mechanism`;
  }
  if (/example|practice|exercise/.test(low)) {
    return `Worked Example of ${canonicalTopic}`;
  }
  if (/application|motivation/.test(low)) {
    return `Real-World Applications of ${canonicalTopic}`;
  }
  if (/summary|recap|review|revision|conclusion|checkpoint|synthesis/.test(low)) {
    return `Summary of ${canonicalTopic}`;
  }
  if (/misconception|mistake/.test(low)) {
    return `Common Misconceptions in ${canonicalTopic}`;
  }
  return canonicalTopic;
}

/**
 * Resolves a single canonical semantic context for any curated, dynamic, or cached lesson step.
 */
export function resolveSemanticConceptContext(params: {
  conceptId: string;
  lesson: Pick<ClassroomLesson, 'topicTitle' | 'subject' | 'learningObjective' | 'definition' | 'category'>;
  step: Pick<ClassroomLessonStep, 'id' | 'title' | 'subtitle' | 'boardSummary' | 'keyPrinciple' | 'formulaSnippet'>;
  teachingStage?: string;
}): ResolvedSemanticContext {
  const subject = cleanTitle(params.lesson.subject) || 'General Science';
  const canonicalTopic = deriveCanonicalTopic(params.conceptId, params.lesson);
  const rawHeading = cleanTitle(params.step.title);
  const wasGenericHeading = isGenericLessonHeading(rawHeading);

  const subtopic = wasGenericHeading ? null : rawHeading;
  const resolvedConcept = wasGenericHeading
    ? buildResolvedConceptFromGeneric(rawHeading || 'Overview', canonicalTopic)
    : rawHeading.toLowerCase().includes(canonicalTopic.toLowerCase())
      ? rawHeading
      : `${rawHeading} (${canonicalTopic})`;

  const displayHeading = wasGenericHeading
    ? rawHeading
      ? `${canonicalTopic} — ${rawHeading}`
      : canonicalTopic
    : rawHeading;

  const scientificTerminology = extractScientificTerminology(
    [
      canonicalTopic,
      subtopic,
      params.step.subtitle,
      params.step.boardSummary,
      params.step.keyPrinciple,
      params.lesson.definition,
      params.lesson.learningObjective,
    ],
    10
  );

  // Progressive visual search keywords (NEVER generic headings like "Overview"!)
  const visualSearchKeywords: string[] = [];
  const pushKw = (q: string) => {
    const clean = q.replace(/\s+/g, ' ').trim().slice(0, 56);
    if (clean.length < 3) return;
    if (!visualSearchKeywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      visualSearchKeywords.push(clean);
    }
  };

  // 1. Exact non-generic subtopic + canonical topic
  if (subtopic && !subtopic.toLowerCase().includes(canonicalTopic.toLowerCase())) {
    const shortSub = subtopic.split(/\s+/).slice(0, 3).join(' ');
    pushKw(`${canonicalTopic} ${shortSub}`);
  }
  // 2. Canonical topic + diagram
  pushKw(`${canonicalTopic} diagram`);
  // 3. Canonical topic + top scientific term
  const extraTerm = scientificTerminology.find(
    (t) => !canonicalTopic.toLowerCase().includes(t.toLowerCase()) && t.length >= 4
  );
  if (extraTerm) {
    pushKw(`${canonicalTopic} ${extraTerm}`);
  }
  // 4. Bare canonical topic + subject
  pushKw(`${canonicalTopic} ${subject}`);
  pushKw(canonicalTopic);

  return {
    subject,
    originalQuery: cleanTitle(params.conceptId) || canonicalTopic,
    canonicalTopic,
    subtopic,
    lessonTitle: rawHeading || canonicalTopic,
    resolvedConcept,
    displayHeading,
    learningObjective: cleanTitle(params.lesson.learningObjective) || `Master ${canonicalTopic} in ${subject}.`,
    teachingStage: params.teachingStage || 'concept',
    scientificTerminology,
    visualSearchKeywords: visualSearchKeywords.slice(0, 4),
    wasGenericHeading,
  };
}

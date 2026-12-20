/**
 * XPEDITION Phase 1 — Universal Lesson Schema, Runtime Validator & Classroom Adapter
 *
 * Defines the canonical UniversalLessonV1 structure, validates every AI-generated
 * payload at runtime (rejecting malformed, unsafe, duplicate, or citation-fabricated
 * responses), and converts valid lessons into the existing ClassroomLesson contract.
 */

import type {
  ClassroomLesson,
  ClassroomLessonStep,
  ClassroomSourceItem,
  FlashcardItem,
  FormulaItem,
  QuestionDefinition,
} from '@/components/classroom/types';
import type { BuddyState } from '@/components/buddy/BuddyState';
import type { ProgrammaticVisualSpec } from '@/lib/visualEngine/types';
import { buildSafeFallbackVisualSpec, validateVisualSpec } from '@/lib/visualEngine/visualSpecValidator';

export const UNIVERSAL_LESSON_SCHEMA_VERSION = '1.0.0';

export interface UniversalCheckOption {
  id: string;
  text: string;
  isCorrect: boolean;
  feedback: string;
}

export interface UniversalStepCheck {
  id: string;
  prompt: string;
  options: UniversalCheckOption[];
  explanation: string;
  hints: string[];
}

export interface UniversalLessonStep {
  id: string;
  stepNumber: number;
  title: string;
  learningObjective: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  stage: 'introduce' | 'explain' | 'show' | 'interact' | 'question' | 'practice' | 'challenge' | 'assess' | 'reward';
  conciseTheory: string;
  detailedExplanation: string;
  beginnerExplanation: string;
  realWorldAnalogy: string;
  workedExample: {
    title: string;
    walkthrough: string;
    takeaway: string;
  };
  keyIdea: string;
  terminology: Array<{ term: string; definition: string }>;
  commonMistake: string;
  buddyScript: {
    dialogue: string;
    analogyCue?: string;
    transition?: string;
    mood: BuddyState;
  };
  visualSpec: ProgrammaticVisualSpec;
  checkQuestion?: UniversalStepCheck;
  xiraContext: {
    keyFacts: string[];
    visualExplanation: string;
    workedExampleSummary: string;
  };
  formulaSnippet?: string;
}

export interface UniversalShortAnswer {
  id: string;
  prompt: string;
  sampleAnswer: string;
  workedSolution: string;
}

export interface UniversalVerifiedSource {
  id: string;
  title: string;
  authorOrPublisher: string;
  url?: string;
  type: 'curriculum' | 'textbook' | 'paper' | 'oer';
  note?: string;
  verified: boolean;
}

export interface UniversalLessonV1 {
  schemaVersion: string;
  origin: 'curated' | 'generated';
  conceptSlug: string;
  conceptName: string;
  subject: string;
  academicDomain: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  definition: string;
  prerequisites: string[];
  learningObjectives: string[];
  relatedConcepts: string[];
  recommendedNextConcepts: string[];
  curriculumOverview: string;
  steps: UniversalLessonStep[];
  resources: {
    revisionNotes: string;
    definitions: Array<{ term: string; definition: string }>;
    formulas: FormulaItem[];
    flashcards: FlashcardItem[];
    practiceQuestions: QuestionDefinition[];
    shortAnswerQuestions: UniversalShortAnswer[];
    finalSummary: string;
  };
  sources: UniversalVerifiedSource[];
  buddyScript: {
    introduction: string;
    correct: string;
    incorrect: string;
    hint: string;
    transition: string;
    completion: string;
  };
  xiraPrompts: {
    why: string;
    simpler: string;
    example: string;
    hint: string;
    deeper: string;
  };
  generationMeta: {
    provider: string;
    modelUsed?: string;
    generatedAt: string;
    cached?: boolean;
    lessonVersionId?: string;
  };
}

export interface LessonValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  lesson?: UniversalLessonV1;
}

const UNSAFE_EXEC_RE =
  /<\s*script\b|javascript:|on[a-z]+\s*=|<\s*iframe\b|drop\s+table\b|;\s*rm\s+-rf\b|\bchild_process\b/i;

function scanUnsafe(val: unknown, depth = 0): boolean {
  if (depth > 9 || val == null) return false;
  if (typeof val === 'string') return UNSAFE_EXEC_RE.test(val);
  if (Array.isArray(val)) return val.some((x) => scanUnsafe(x, depth + 1));
  if (typeof val === 'object') {
    return Object.values(val as Record<string, unknown>).some((v) => scanUnsafe(v, depth + 1));
  }
  return false;
}

function safeText(v: unknown, maxLen: number, fallback = ''): string {
  const s = String(v ?? '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (s || fallback).slice(0, maxLen);
}

const VALID_STAGES = new Set([
  'introduce',
  'explain',
  'show',
  'interact',
  'question',
  'practice',
  'challenge',
  'assess',
  'reward',
]);

const VALID_MOODS = new Set<BuddyState>([
  'IDLE',
  'INTRODUCING',
  'EXPLAINING',
  'THINKING',
  'ENCOURAGING',
  'CELEBRATING',
  'CORRECT',
  'INCORRECT',
  'HINTING',
  'WAITING',
  'TRANSITIONING',
  'COMPLETE',
]);

export function validateUniversalLesson(
  raw: unknown,
  options?: { allowedSourceUrls?: ReadonlySet<string>; minSteps?: number; maxSteps?: number }
): LessonValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const minSteps = options?.minSteps ?? 4;
  const maxSteps = options?.maxSteps ?? 16;

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Lesson payload must be a JSON object.'], warnings };
  }
  if (scanUnsafe(raw)) {
    return { valid: false, errors: ['Lesson payload rejected: contains unsafe HTML, JavaScript, SQL, or shell patterns.'], warnings };
  }

  const obj = raw as Record<string, any>;
  const conceptSlug = safeText(obj.conceptSlug, 80).toLowerCase().replace(/[^a-z0-9_]/g, '_');
  const conceptName = safeText(obj.conceptName, 120);
  const subject = safeText(obj.subject, 80, 'General');
  const academicDomain = safeText(obj.academicDomain, 80, subject);
  const difficulty = (['beginner', 'intermediate', 'advanced'].includes(obj.difficulty)
    ? obj.difficulty
    : 'intermediate') as 'beginner' | 'intermediate' | 'advanced';

  if (!conceptSlug) errors.push('conceptSlug is required.');
  if (!conceptName) errors.push('conceptName is required.');

  const definition = safeText(obj.definition, 400);
  if (definition.length < 15) errors.push('definition must be at least 15 characters.');

  const rawSteps = Array.isArray(obj.steps) ? obj.steps : [];
  if (rawSteps.length < minSteps || rawSteps.length > maxSteps) {
    errors.push(`Lesson must contain between ${minSteps} and ${maxSteps} steps (received ${rawSteps.length}).`);
  }

  const seenStepIds = new Set<string>();
  const seenCheckPrompts = new Set<string>();
  const normalizedSteps: UniversalLessonStep[] = [];
  let totalChecks = 0;

  rawSteps.forEach((s: any, idx: number) => {
    const stepNum = idx + 1;
    const id = safeText(s?.id, 64, `step_${stepNum}_${conceptSlug.slice(0, 16)}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    if (seenStepIds.has(id)) {
      errors.push(`Duplicate step id "${id}".`);
    }
    seenStepIds.add(id);

    const title = safeText(s?.title, 100);
    const conciseTheory = safeText(s?.conciseTheory, 450);
    const keyIdea = safeText(s?.keyIdea, 260);
    const rawBuddyDialogue =
      typeof s?.buddyScript === 'string'
        ? s.buddyScript
        : s?.buddyScript?.dialogue ?? s?.buddyScript?.text ?? s?.buddyDialogue;
    let buddyDialogue = safeText(rawBuddyDialogue, 420);
    if (buddyDialogue.length < 15 && conciseTheory.length >= 20 && keyIdea.length >= 10) {
      buddyDialogue = safeText(`${safeText(s?.beginnerExplanation, 220, conciseTheory)} Remember: ${keyIdea}`, 420);
      warnings.push(`Step ${stepNum} buddyScript.dialogue synthesized from validated step explanation.`);
    }

    if (!title) errors.push(`Step ${stepNum} is missing title.`);
    if (conciseTheory.length < 20) errors.push(`Step ${stepNum} conciseTheory is too short.`);
    if (keyIdea.length < 10) errors.push(`Step ${stepNum} keyIdea is too short.`);
    if (buddyDialogue.length < 15) errors.push(`Step ${stepNum} buddyScript.dialogue is too short.`);

    const workedTitle = safeText(s?.workedExample?.title, 90, `Worked Example: ${title || conceptName}`);
    const workedWalkthrough = safeText(s?.workedExample?.walkthrough, 500, conciseTheory);
    const workedTakeaway = safeText(s?.workedExample?.takeaway, 220, keyIdea);

    // Visual spec validation with safe programmatic fallback (never raw code or broken visual)
    let visualSpec: ProgrammaticVisualSpec;
    const visCheck = validateVisualSpec(s?.visualSpec);
    if (visCheck.valid && visCheck.sanitized) {
      visualSpec = visCheck.sanitized;
    } else {
      warnings.push(`Step ${stepNum} visualSpec fell back to safe programmatic process diagram (${visCheck.errors.join('; ')})`);
      visualSpec = buildSafeFallbackVisualSpec({
        title: title || `Step ${stepNum}`,
        conceptName,
        keyIdea: keyIdea || title,
        summary: conciseTheory,
        workedExample: workedWalkthrough,
      });
    }

    // Check question validation (if present)
    let checkQuestion: UniversalStepCheck | undefined;
    if (s?.checkQuestion && typeof s.checkQuestion === 'object') {
      const cq = s.checkQuestion;
      const prompt = safeText(cq.prompt, 280);
      const rawOptions = Array.isArray(cq.options) ? cq.options : [];
      if (!prompt) {
        errors.push(`Step ${stepNum} checkQuestion missing prompt.`);
      } else {
        const promptKey = prompt.toLowerCase();
        if (seenCheckPrompts.has(promptKey)) {
          errors.push(`Duplicate checkQuestion prompt detected at step ${stepNum}.`);
        }
        seenCheckPrompts.add(promptKey);
      }

      if (rawOptions.length < 3 || rawOptions.length > 4) {
        errors.push(`Step ${stepNum} checkQuestion must have 3-4 options (received ${rawOptions.length}).`);
      } else {
        const hasExplicitIsCorrect = rawOptions.some((o: any) => typeof o?.isCorrect === 'boolean');
        const correctOptionId = typeof cq.correctOptionId === 'string' ? cq.correctOptionId.trim() : '';
        const opts: UniversalCheckOption[] = rawOptions.map((o: any, oIdx: number) => {
          const optId = safeText(o?.id, 32, `opt_${oIdx + 1}`);
          const isCorrect = hasExplicitIsCorrect
            ? Boolean(o?.isCorrect)
            : typeof o?.correct === 'boolean'
            ? Boolean(o.correct)
            : Boolean(correctOptionId && optId === correctOptionId);
          return {
            id: optId,
            text: safeText(o?.text, 200),
            isCorrect,
            feedback: safeText(
              o?.feedback,
              220,
              isCorrect ? 'Correct! Well reasoned.' : 'Review the key idea on the Smart Board and try again.'
            ),
          };
        });
        const correctCount = opts.filter((o) => o.isCorrect).length;
        const uniqueTexts = new Set(opts.map((o) => o.text.toLowerCase()));
        if (correctCount !== 1) {
          errors.push(`Step ${stepNum} checkQuestion must have exactly 1 correct option (found ${correctCount}).`);
        }
        if (uniqueTexts.size !== opts.length || opts.some((o) => o.text.length < 2)) {
          errors.push(`Step ${stepNum} checkQuestion options must be distinct and non-empty.`);
        }
        checkQuestion = {
          id: safeText(cq.id, 64, `${id}_check`),
          prompt,
          options: opts,
          explanation: safeText(cq.explanation, 320, opts.find((o) => o.isCorrect)?.feedback || keyIdea),
          hints: Array.isArray(cq.hints) && cq.hints.length > 0
            ? cq.hints.slice(0, 3).map((h: any) => safeText(h, 200)).filter(Boolean)
            : [`Focus on the key idea: ${keyIdea}`],
        };
        totalChecks += 1;
      }
    }

    const stage = VALID_STAGES.has(s?.stage)
      ? s.stage
      : stepNum === 1
      ? 'introduce'
      : stepNum === rawSteps.length
      ? 'assess'
      : 'explain';

    const rawMood = String(s?.buddyScript?.mood || s?.buddyState || 'EXPLAINING') as BuddyState;
    const mood: BuddyState = VALID_MOODS.has(rawMood) ? rawMood : 'EXPLAINING';

    const terminology = Array.isArray(s?.terminology)
      ? s.terminology
          .slice(0, 5)
          .map((t: any) => ({ term: safeText(t?.term, 60), definition: safeText(t?.definition, 200) }))
          .filter((t: { term: string; definition: string }) => t.term && t.definition)
      : [];

    normalizedSteps.push({
      id,
      stepNumber: stepNum,
      title,
      learningObjective: safeText(s?.learningObjective, 220, `Understand ${title}`),
      difficulty: (['beginner', 'intermediate', 'advanced'].includes(s?.difficulty) ? s.difficulty : difficulty) as
        | 'beginner'
        | 'intermediate'
        | 'advanced',
      stage,
      conciseTheory,
      detailedExplanation: safeText(s?.detailedExplanation, 900, conciseTheory),
      beginnerExplanation: safeText(s?.beginnerExplanation, 450, conciseTheory),
      realWorldAnalogy: safeText(s?.realWorldAnalogy, 360, `Think of ${title} like a structured real-world system working step by step.`),
      workedExample: {
        title: workedTitle,
        walkthrough: workedWalkthrough,
        takeaway: workedTakeaway,
      },
      keyIdea,
      terminology,
      commonMistake: safeText(s?.commonMistake, 280, `Confusing the surface definition of ${title} with its underlying mechanism.`),
      buddyScript: {
        dialogue: buddyDialogue,
        analogyCue: s?.buddyScript?.analogyCue ? safeText(s.buddyScript.analogyCue, 240) : undefined,
        transition: s?.buddyScript?.transition ? safeText(s.buddyScript.transition, 180) : undefined,
        mood,
      },
      visualSpec,
      checkQuestion,
      xiraContext: {
        keyFacts: Array.isArray(s?.xiraContext?.keyFacts) && s.xiraContext.keyFacts.length > 0
          ? s.xiraContext.keyFacts.slice(0, 5).map((f: any) => safeText(f, 180)).filter(Boolean)
          : [conciseTheory, keyIdea],
        visualExplanation: safeText(s?.xiraContext?.visualExplanation, 300, visualSpec.explanation),
        workedExampleSummary: safeText(s?.xiraContext?.workedExampleSummary, 240, workedWalkthrough),
      },
      formulaSnippet: s?.formulaSnippet ? safeText(s.formulaSnippet, 120) : undefined,
    });
  });

  if (totalChecks < 1) {
    errors.push('Lesson must contain at least 1 validated knowledge-check question.');
  }

  // Strict citation verification: strip any URL not present in server-retrieved allowlist
  const allowedUrls = options?.allowedSourceUrls;
  const rawSources = Array.isArray(obj.sources) ? obj.sources : [];
  const verifiedSources: UniversalVerifiedSource[] = [];
  rawSources.slice(0, 8).forEach((src: any, idx: number) => {
    const title = safeText(src?.title, 120);
    const publisher = safeText(src?.authorOrPublisher, 100);
    if (!title || !publisher) return;
    let url = typeof src?.url === 'string' ? src.url.trim() : undefined;
    if (url) {
      const isHttp = /^https:\/\/[a-z0-9.-]+/i.test(url);
      if (!isHttp || (allowedUrls && allowedUrls.size > 0 && !allowedUrls.has(url))) {
        warnings.push(`Stripped unverified URL "${url}" from source "${title}".`);
        url = undefined;
      }
    }
    if (!url && allowedUrls && allowedUrls.size > 0 && !src?.verified) {
      return; // Do not present fabricated unverified citations as genuine references
    }
    verifiedSources.push({
      id: safeText(src?.id, 48, `src_${idx + 1}`),
      title,
      authorOrPublisher: publisher,
      url,
      type: ['curriculum', 'textbook', 'paper', 'oer'].includes(src?.type) ? src.type : 'oer',
      note: src?.note ? safeText(src.note, 200) : undefined,
      verified: Boolean(url && (!allowedUrls || allowedUrls.has(url))) || Boolean(src?.verified),
    });
  });

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  // Derive guaranteed complete learning resources from validated steps if any resource array was sparse
  const rawRes = (obj.resources && typeof obj.resources === 'object' ? obj.resources : {}) as Record<string, any>;

  const allDefinitions: Array<{ term: string; definition: string }> = [];
  const seenTerms = new Set<string>();
  const addDef = (term: string, def: string) => {
    const k = term.toLowerCase();
    if (!term || !def || seenTerms.has(k)) return;
    seenTerms.add(k);
    allDefinitions.push({ term, definition: def });
  };
  if (Array.isArray(rawRes.definitions)) {
    rawRes.definitions.forEach((d: any) => addDef(safeText(d?.term, 60), safeText(d?.definition, 220)));
  }
  normalizedSteps.forEach((st) => st.terminology.forEach((t) => addDef(t.term, t.definition)));

  const flashcards: FlashcardItem[] = [];
  if (Array.isArray(rawRes.flashcards) && rawRes.flashcards.length >= 3) {
    rawRes.flashcards.slice(0, 12).forEach((fc: any, i: number) => {
      const front = safeText(fc?.front, 160);
      const back = safeText(fc?.back, 320);
      if (front && back) {
        flashcards.push({
          id: safeText(fc?.id, 48, `${conceptSlug}_fc_${i + 1}`),
          conceptId: conceptSlug,
          front,
          back,
          category: safeText(fc?.category, 48, subject),
        });
      }
    });
  }
  if (flashcards.length < 3) {
    normalizedSteps.forEach((st, i) => {
      if (flashcards.length < 8) {
        flashcards.push({
          id: `${conceptSlug}_fc_auto_${i + 1}`,
          conceptId: conceptSlug,
          front: `What is the core idea of ${st.title}?`,
          back: st.keyIdea,
          category: subject,
        });
      }
    });
  }

  const formulas: FormulaItem[] = Array.isArray(rawRes.formulas)
    ? rawRes.formulas
        .slice(0, 8)
        .filter((f: any) => f?.name && f?.formula)
        .map((f: any, i: number) => ({
          id: safeText(f.id, 48, `${conceptSlug}_form_${i + 1}`),
          name: safeText(f.name, 80),
          formula: safeText(f.formula, 160),
          description: safeText(f.description, 220, f.name),
          variables: Array.isArray(f.variables)
            ? f.variables.slice(0, 6).map((v: any) => ({
                symbol: safeText(v?.symbol, 24, 'x'),
                description: safeText(v?.description, 100, ''),
                unit: v?.unit ? safeText(v.unit, 24) : undefined,
              }))
            : [],
          example: f.example ? safeText(f.example, 160) : undefined,
        }))
    : [];

  // Derive practice questions from explicit bank + step checks (deduplicated)
  const practiceQuestions: QuestionDefinition[] = [];
  const seenPracticePrompts = new Set<string>();
  const addPracticeQ = (q: QuestionDefinition) => {
    const key = q.prompt.toLowerCase();
    if (seenPracticePrompts.has(key)) return;
    seenPracticePrompts.add(key);
    practiceQuestions.push(q);
  };

  if (Array.isArray(rawRes.practiceQuestions)) {
    rawRes.practiceQuestions.slice(0, 10).forEach((q: any, i: number) => {
      const prompt = safeText(q?.prompt, 280);
      const opts = Array.isArray(q?.options) ? q.options : [];
      const correctCount = opts.filter((o: any) => Boolean(o?.isCorrect)).length;
      if (prompt && opts.length >= 3 && correctCount === 1) {
        addPracticeQ({
          id: safeText(q.id, 64, `${conceptSlug}_pq_${i + 1}`),
          lessonId: `gen_${conceptSlug}`,
          conceptId: conceptSlug,
          prompt,
          type: 'multiple_choice',
          difficulty: ['EASY', 'MEDIUM', 'HARD'].includes(q.difficulty) ? q.difficulty : 'MEDIUM',
          options: opts.slice(0, 4).map((o: any, oi: number) => ({
            id: safeText(o?.id, 32, `o_${oi + 1}`),
            text: safeText(o?.text, 200),
            isCorrect: Boolean(o?.isCorrect),
            feedback: safeText(o?.feedback, 200, o?.isCorrect ? 'Correct!' : 'Not quite — revisit the key principle.'),
          })),
          explanation: safeText(q.explanation, 320, 'Verified against the lesson principles.'),
        });
      }
    });
  }
  normalizedSteps.forEach((st) => {
    if (st.checkQuestion) {
      addPracticeQ({
        id: st.checkQuestion.id,
        lessonId: `gen_${conceptSlug}`,
        conceptId: conceptSlug,
        prompt: st.checkQuestion.prompt,
        type: 'conceptual',
        difficulty: st.difficulty === 'advanced' ? 'HARD' : st.difficulty === 'beginner' ? 'EASY' : 'MEDIUM',
        options: st.checkQuestion.options,
        explanation: st.checkQuestion.explanation,
      });
    }
  });

  const shortAnswerQuestions: UniversalShortAnswer[] =
    Array.isArray(rawRes.shortAnswerQuestions) && rawRes.shortAnswerQuestions.length > 0
      ? rawRes.shortAnswerQuestions
          .slice(0, 5)
          .filter((sa: any) => sa?.prompt && sa?.sampleAnswer)
          .map((sa: any, i: number) => ({
            id: safeText(sa.id, 48, `${conceptSlug}_sa_${i + 1}`),
            prompt: safeText(sa.prompt, 240),
            sampleAnswer: safeText(sa.sampleAnswer, 360),
            workedSolution: safeText(sa.workedSolution, 420, sa.sampleAnswer),
          }))
      : [
          {
            id: `${conceptSlug}_sa_1`,
            prompt: `In your own words, explain how ${conceptName} works and why its core mechanism matters.`,
            sampleAnswer: definition,
            workedSolution: normalizedSteps.map((s) => `${s.stepNumber}. ${s.title}: ${s.keyIdea}`).join(' '),
          },
        ];

  const revisionNotes = safeText(
    rawRes.revisionNotes,
    3000,
    [
      `# ${conceptName} — Revision Notes`,
      definition,
      ...normalizedSteps.map((s) => `- **${s.title}:** ${s.keyIdea}`),
      ...(allDefinitions.length > 0
        ? ['', 'Key Terms:', ...allDefinitions.slice(0, 8).map((d) => `- ${d.term}: ${d.definition}`)]
        : []),
    ].join('\n')
  );

  const finalSummary = safeText(
    rawRes.finalSummary,
    600,
    `You completed ${conceptName} across ${normalizedSteps.length} progressive modules — from foundational intuition through worked examples and misconceptions.`
  );

  const lesson: UniversalLessonV1 = {
    schemaVersion: UNIVERSAL_LESSON_SCHEMA_VERSION,
    origin: obj.origin === 'curated' ? 'curated' : 'generated',
    conceptSlug,
    conceptName,
    subject,
    academicDomain,
    difficulty,
    estimatedMinutes: Math.max(8, Math.min(90, Number(obj.estimatedMinutes) || normalizedSteps.length * 3 + 3)),
    definition,
    prerequisites: Array.isArray(obj.prerequisites)
      ? obj.prerequisites.slice(0, 6).map((p: any) => safeText(p, 100)).filter(Boolean)
      : [],
    learningObjectives: Array.isArray(obj.learningObjectives) && obj.learningObjectives.length > 0
      ? obj.learningObjectives.slice(0, 6).map((o: any) => safeText(o, 180)).filter(Boolean)
      : [`Master the fundamentals and practical applications of ${conceptName}.`],
    relatedConcepts: Array.isArray(obj.relatedConcepts)
      ? obj.relatedConcepts.slice(0, 6).map((c: any) => safeText(c, 80)).filter(Boolean)
      : [],
    recommendedNextConcepts: Array.isArray(obj.recommendedNextConcepts)
      ? obj.recommendedNextConcepts.slice(0, 5).map((c: any) => safeText(c, 80)).filter(Boolean)
      : [],
    curriculumOverview: safeText(obj.curriculumOverview, 400, definition),
    steps: normalizedSteps,
    resources: {
      revisionNotes,
      definitions: allDefinitions.slice(0, 14),
      formulas,
      flashcards,
      practiceQuestions,
      shortAnswerQuestions,
      finalSummary,
    },
    sources: verifiedSources,
    buddyScript: {
      introduction: safeText(
        obj.buddyScript?.introduction,
        280,
        `Welcome to ${conceptName}. We will build clear intuition step by step on the Smart Board.`
      ),
      correct: safeText(obj.buddyScript?.correct, 180, 'Spot on! You connected the core mechanism accurately.'),
      incorrect: safeText(obj.buddyScript?.incorrect, 180, 'Not quite yet — check the Smart Board diagram and try again.'),
      hint: safeText(obj.buddyScript?.hint, 180, 'Focus on the highlighted cause-and-effect relationship.'),
      transition: safeText(obj.buddyScript?.transition, 180, 'Great progress. Let us build on this in the next step.'),
      completion: safeText(obj.buddyScript?.completion, 240, finalSummary),
    },
    xiraPrompts: {
      why: safeText(obj.xiraPrompts?.why, 120, `Explain why this step in ${conceptName} works.`),
      simpler: safeText(obj.xiraPrompts?.simpler, 120, `Explain this step of ${conceptName} in simpler beginner terms.`),
      example: safeText(obj.xiraPrompts?.example, 120, `Give me another concrete example of this ${conceptName} step.`),
      hint: safeText(obj.xiraPrompts?.hint, 120, `Give me one small hint without revealing the final answer.`),
      deeper: safeText(obj.xiraPrompts?.deeper, 120, `Go deeper into how ${conceptName} applies in advanced real-world systems.`),
    },
    generationMeta: {
      provider: safeText(obj.generationMeta?.provider, 48, 'groq'),
      modelUsed: obj.generationMeta?.modelUsed ? safeText(obj.generationMeta.modelUsed, 80) : undefined,
      generatedAt: safeText(obj.generationMeta?.generatedAt, 40, new Date().toISOString()),
      cached: Boolean(obj.generationMeta?.cached),
      lessonVersionId: obj.generationMeta?.lessonVersionId ? safeText(obj.generationMeta.lessonVersionId, 80) : undefined,
    },
  };

  return { valid: true, errors: [], warnings, lesson };
}

/**
 * Losslessly adapts a validated UniversalLessonV1 into the existing ClassroomLesson
 * runtime contract consumed by ClassroomLayout, SmartBoard, Buddy, XIRA & ToolsModal.
 */
export function toClassroomLesson(u: UniversalLessonV1): ClassroomLesson {
  const steps: ClassroomLessonStep[] = u.steps.map((s) => ({
    id: s.id,
    stepNumber: s.stepNumber,
    title: s.title,
    subtitle: s.learningObjective,
    buddyDialogue: s.buddyScript.dialogue,
    buddyState: s.buddyScript.mood,
    boardTitle: s.title,
    boardSummary: s.conciseTheory,
    keyPrinciple: s.keyIdea,
    formulaSnippet: s.formulaSnippet,
    visualType: 'interactive_diagram',
    visualData: {
      programmaticVisual: s.visualSpec,
      conceptSlug: u.conceptSlug,
      stepId: s.id,
    },
    example: {
      title: s.workedExample.title,
      description: `${s.workedExample.walkthrough}${s.workedExample.takeaway ? ` Takeaway: ${s.workedExample.takeaway}` : ''}`,
    },
    checkQuestion: s.checkQuestion
      ? {
          id: s.checkQuestion.id,
          prompt: s.checkQuestion.prompt,
          options: s.checkQuestion.options,
        }
      : undefined,
    hintText: s.checkQuestion?.hints?.[0],
    progressiveHint: s.checkQuestion
      ? {
          id: `hint_${s.id}`,
          stepId: s.id,
          conceptId: u.conceptSlug,
          hints: s.checkQuestion.hints,
        }
      : undefined,
    tryThis: `Inspect the "${s.visualSpec.title}" visual on the Smart Board and trace how ${s.keyIdea.toLowerCase()}`,
    commonMistake: s.commonMistake,
    stage: s.stage,
    teach: {
      why: s.realWorldAnalogy,
      points: [s.conciseTheory, s.beginnerExplanation, ...(s.terminology.slice(0, 2).map((t) => `${t.term}: ${t.definition}`))],
      how: [
        { text: s.detailedExplanation.slice(0, 220), buddy: s.buddyScript.dialogue },
        { text: `${s.workedExample.title}: ${s.workedExample.walkthrough.slice(0, 200)}`, buddy: s.buddyScript.analogyCue || s.realWorldAnalogy },
      ],
      observe: s.visualSpec.caption,
      takeaway: s.keyIdea,
    },
    learningObjective: s.learningObjective,
    difficulty: s.difficulty,
    detailedExplanation: s.detailedExplanation,
    beginnerExplanation: s.beginnerExplanation,
    realWorldAnalogy: s.realWorldAnalogy,
    terminology: s.terminology,
    visualSpec: s.visualSpec,
    xiraStepContext: s.xiraContext,
  }));

  const sources: ClassroomSourceItem[] = u.sources.map((src) => ({
    id: src.id,
    title: src.title,
    authorOrPublisher: src.authorOrPublisher,
    url: src.url,
    type: src.type,
    note: src.note,
  }));

  return {
    id: `universal_${u.conceptSlug}_${u.difficulty}`,
    conceptId: u.conceptSlug,
    topicTitle: u.conceptName,
    subject: u.subject,
    category: u.academicDomain,
    gradeLevel: u.difficulty === 'beginner' ? 'Beginner' : u.difficulty === 'advanced' ? 'Advanced / University' : 'Intermediate',
    estimatedMinutes: u.estimatedMinutes,
    hasFormulas: u.resources.formulas.length > 0 || u.steps.some((s) => Boolean(s.formulaSnippet)),
    learningObjective: u.learningObjectives[0] || u.definition,
    definition: u.definition,
    steps,
    questions: u.resources.practiceQuestions,
    formulas: u.resources.formulas,
    flashcards: u.resources.flashcards,
    sources,
    initialNotes: u.resources.revisionNotes,
    buddyScript: u.buddyScript,
    xiraPrompts: u.xiraPrompts,
    contentOrigin: u.origin,
    academicDomain: u.academicDomain,
    difficulty: u.difficulty,
    prerequisites: u.prerequisites,
    learningObjectives: u.learningObjectives,
    relatedConcepts: u.relatedConcepts,
    recommendedNextConcepts: u.recommendedNextConcepts,
    finalSummary: u.resources.finalSummary,
    shortAnswerQuestions: u.resources.shortAnswerQuestions,
    generationMetadata: {
      schemaVersion: u.schemaVersion,
      provider: u.generationMeta.provider,
      modelUsed: u.generationMeta.modelUsed,
      generatedAt: u.generationMeta.generatedAt,
      cached: u.generationMeta.cached,
      lessonVersionId: u.generationMeta.lessonVersionId,
    },
  };
}

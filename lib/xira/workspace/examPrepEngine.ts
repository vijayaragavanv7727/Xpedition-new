/**
 * XPEDITION Phase 4B.1 — Previous-Year Question Paper (PYQ) Intelligence Engine
 *
 * Strict academic integrity rules:
 * - NEVER invents previous-year questions.
 * - Clearly separates:
 *     1. Actual extracted previous-year questions (from student-uploaded papers)
 *     2. Frequently recurring topics computed from actual available papers
 *     3. AI-generated practice questions & model papers
 * - Explicitly discloses coverage limits and never guarantees exam appearance.
 */

import type {
  XiraCitation,
  XiraDocumentRecord,
  XiraExamPrepResult,
  XiraExamQuestionEntry,
  XiraExamTopicFrequency,
} from './types';

export interface ExamPrepInput {
  institution?: string;
  subjectName: string;
  subjectCode?: string;
  regulation?: string;
  yearRange?: string;
  uploadedDocuments: XiraDocumentRecord[];
  publicRefs?: XiraCitation[];
}

const EXAM_DISCLAIMER =
  'Academic Integrity Notice: Recurring topics and AI-generated practice questions are derived strictly from the available uploaded papers and syllabus concepts. Practice predictions do not guarantee that any specific question will appear in an upcoming examination.';

/**
 * Extracts real numbered exam questions, marks, and unit labels from uploaded paper text.
 */
export function extractActualQuestionsFromPaper(
  doc: XiraDocumentRecord
): XiraExamQuestionEntry[] {
  const fullText = (doc.chunks || []).map((c) => c.content).join('\n');
  if (!fullText.trim()) return [];

  const yearMatch = doc.fileName.match(/(20\d{2})/) || fullText.match(/\b(20\d{2})\b/);
  const detectedYear = yearMatch?.[1];

  const lines = fullText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const questions: XiraExamQuestionEntry[] = [];
  let currentUnit = 'General / Unspecified Unit';

  const questionStartRe = /^(?:Q\.?\s*\d+|(?:\d{1,2})\s*[.)]|[a-d]\s*[.)]|Part\s*[A-C]\s*[-:])\s*(.+)/i;
  const unitRe = /\b(Unit\s*[-–:]?\s*(?:I{1,3}V?|V|[1-5]))\b/i;
  const marksRe = /\(?\s*(\d{1,2})\s*(?:marks?|m)\s*\)?/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const uMatch = line.match(unitRe);
    if (uMatch) {
      currentUnit = uMatch[1].replace(/\s+/g, ' ').toUpperCase();
    }

    const qMatch = line.match(questionStartRe);
    if (qMatch && qMatch[1] && qMatch[1].trim().length >= 14) {
      let text = qMatch[1].trim();
      // Join one continuation line if it looks like the rest of the question
      if (i + 1 < lines.length && !questionStartRe.test(lines[i + 1]) && !unitRe.test(lines[i + 1]) && lines[i + 1].length > 8 && text.length < 180) {
        text = `${text} ${lines[i + 1]}`;
      }
      const mMatch = line.match(marksRe) || text.match(marksRe);
      const marks = mMatch ? parseInt(mMatch[1], 10) : null;

      questions.push({
        id: `pyq_${doc.id}_${questions.length + 1}`,
        text: text.slice(0, 320),
        sourceLabel: doc.fileName,
        year: detectedYear,
        marks: marks && marks <= 30 ? marks : null,
        unit: currentUnit,
        topic: inferTopicPhrase(text),
        category: 'actual_pyq',
      });
    }
  }

  return questions.slice(0, 60);
}

function inferTopicPhrase(questionText: string): string {
  const cleaned = questionText
    .replace(/^(explain|define|describe|derive|discuss|compare|contrast|write|short notes on|what is|state|prove|list|differentiate between|illustrate|draw|calculate|solve)\s+/i, '')
    .replace(/\(\s*\d+\s*marks?\s*\)/gi, '')
    .replace(/[?.:,;]+$/, '')
    .trim();
  const words = cleaned.split(/\s+/).slice(0, 5).join(' ');
  return words.length >= 3 ? words : 'Core Concept';
}

/**
 * Computes actual recurrence frequencies across extracted PYQ questions.
 */
export function computeTopicFrequencies(
  questions: XiraExamQuestionEntry[]
): XiraExamTopicFrequency[] {
  const map = new Map<string, XiraExamTopicFrequency>();

  for (const q of questions) {
    const topic = q.topic || 'Core Concept';
    const key = topic.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
    if (!key) continue;

    const existing = map.get(key);
    if (existing) {
      existing.occurrences += 1;
      if (q.year && !existing.years.includes(q.year)) existing.years.push(q.year);
      if (q.marks && !existing.sampleMarks.includes(q.marks)) existing.sampleMarks.push(q.marks);
    } else {
      map.set(key, {
        topic,
        unit: q.unit || 'General',
        occurrences: 1,
        years: q.year ? [q.year] : [],
        sampleMarks: q.marks ? [q.marks] : [],
      });
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.occurrences - a.occurrences)
    .slice(0, 12);
}

/**
 * Builds deterministic structured PYQ analysis (enhanced by AI when available).
 */
export function buildExamPrepAnalysis(input: ExamPrepInput): XiraExamPrepResult {
  const {
    institution,
    subjectName,
    subjectCode,
    regulation,
    yearRange,
    uploadedDocuments,
    publicRefs = [],
  } = input;

  const actualQuestions = uploadedDocuments.flatMap((doc) => extractActualQuestionsFromPaper(doc));
  const recurringTopics = computeTopicFrequencies(actualQuestions);

  const coverageNotice =
    uploadedDocuments.length === 0
      ? `No previous-year question papers have been uploaded yet for ${subjectName}${subjectCode ? ` (${subjectCode})` : ''}. Upload 1–5 past paper PDFs/DOCX/TXT files to compute verified question frequency and extract actual exam questions.`
      : actualQuestions.length === 0
        ? `${uploadedDocuments.length} file(s) uploaded, but no standard numbered exam questions could be automatically parsed. Ensure the uploaded PDF has selectable text (not a scanned image).`
        : `Analyzed ${uploadedDocuments.length} uploaded paper(s) and extracted ${actualQuestions.length} actual question(s) across ${recurringTopics.length} distinct topic cluster(s).`;

  const topTopics = recurringTopics.slice(0, 5);
  const aiPracticeQuestions: XiraExamQuestionEntry[] = (
    topTopics.length > 0
      ? topTopics.map((t, i) => ({
          id: `prac_${i + 1}`,
          text: `Explain ${t.topic} with a neat diagram, governing equations/principles, and one real-world application.`,
          sourceLabel: 'AI-Generated Practice Question (Not an Actual PYQ)',
          marks: t.sampleMarks[0] || (i < 2 ? 2 : 10),
          unit: t.unit,
          topic: t.topic,
          category: 'ai_practice' as const,
        }))
      : [
          {
            id: 'prac_1',
            text: `Define the fundamental principles of ${subjectName} and state two key laws or theorems.`,
            sourceLabel: 'AI-Generated Practice Question (Not an Actual PYQ)',
            marks: 2,
            unit: 'UNIT I',
            topic: `${subjectName} Fundamentals`,
            category: 'ai_practice',
          },
          {
            id: 'prac_2',
            text: `Compare two core methods or architectures in ${subjectName} with advantages, limitations, and an illustrated example.`,
            sourceLabel: 'AI-Generated Practice Question (Not an Actual PYQ)',
            marks: 10,
            unit: 'UNIT II',
            topic: `Comparative Analysis in ${subjectName}`,
            category: 'ai_practice',
          },
          {
            id: 'prac_3',
            text: `Solve a step-by-step numerical or design problem applying ${subjectName} to a practical engineering scenario.`,
            sourceLabel: 'AI-Generated Practice Question (Not an Actual PYQ)',
            marks: 13,
            unit: 'UNIT III',
            topic: `Applied Problem Solving in ${subjectName}`,
            category: 'ai_practice',
          },
        ]
  );

  const headerMeta = [
    institution ? `Institution: ${institution}` : null,
    `Subject: ${subjectName}${subjectCode ? ` (${subjectCode})` : ''}`,
    regulation ? `Regulation: ${regulation}` : null,
    yearRange ? `Year Range: ${yearRange}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const revisionNotesMarkdown = [
    `## Unit-Wise Revision Notes — ${subjectName}`,
    headerMeta ? `*${headerMeta}*` : '',
    '',
    ...(topTopics.length > 0
      ? topTopics.map(
          (t) =>
            `### ${t.unit}: ${t.topic}\n- **Observed frequency:** Appeared ${t.occurrences} time(s) in uploaded papers${
              t.years.length ? ` (${t.years.join(', ')})` : ''
            }.\n- **Revision checklist:** Review core definitions, key derivations/diagrams, and at least one worked problem.`
        )
      : [
          `### Core Syllabus Review (${subjectName})`,
          `- Review foundational definitions, key formulas, and standard diagrams.`,
          `- Upload past question papers (PDF/DOCX/TXT) to generate verified unit-wise frequency charts.`,
        ]),
    '',
    `> ${EXAM_DISCLAIMER}`,
  ].join('\n');

  const modelPaperMarkdown = [
    `# AI-Generated Model Practice Paper — ${subjectName}`,
    headerMeta ? `*${headerMeta}*` : '',
    '',
    '### Part A — Short Answer Practice (2 Marks Each)',
    ...aiPracticeQuestions.slice(0, 2).map((q, i) => `${i + 1}. ${q.text} *(${q.marks ?? 2} Marks)*`),
    '',
    '### Part B — Long Answer Practice (10–13 Marks Each)',
    ...aiPracticeQuestions.slice(2).map((q, i) => `${i + 1}. ${q.text} *(${q.marks ?? 10} Marks)*`),
    '',
    `> ${EXAM_DISCLAIMER}`,
  ].join('\n');

  return {
    institution,
    subjectName,
    subjectCode,
    regulation,
    yearRange,
    uploadedPaperCount: uploadedDocuments.length,
    verifiedPublicRefs: publicRefs,
    actualQuestions,
    recurringTopics,
    aiPracticeQuestions,
    revisionNotesMarkdown,
    modelPaperMarkdown,
    coverageNotice,
    disclaimer: EXAM_DISCLAIMER,
  };
}


// ============================================================================
// XPEDITION Phase 7A.8 — Marks Distribution, Bloom Difficulty & Weak-Topic PYQ Analytics
// ============================================================================

export type QuestionDifficultyEstimate = 'easy' | 'medium' | 'hard';

export interface PyqAnalyticsSummary {
  totalActualQuestions: number;
  marksDistribution: Array<{ unit: string; totalMarks: number; questionCount: number }>;
  difficultyBreakdown: Record<QuestionDifficultyEstimate, number>;
  syllabusCoverageRatio: number | null;
  weakTopicsNeedingPriority: Array<{ topic: string; occurrences: number; masteryEstimate: number }>;
  integrityNotice: string;
}

export function estimateQuestionDifficultyBloom(questionText: string, marks?: number | null): QuestionDifficultyEstimate {
  const lower = (questionText || '').toLowerCase();
  if (
    (marks && marks >= 10) ||
    /\b(derive|prove|design|evaluate|critique|synthesize|optimize|compare and contrast)\b/.test(lower)
  ) {
    return 'hard';
  }
  if (
    (marks && marks >= 5) ||
    /\b(explain|calculate|solve|apply|illustrate|differentiate|implement|analyze)\b/.test(lower)
  ) {
    return 'medium';
  }
  return 'easy';
}

export function computePyqAnalytics(params: {
  actualQuestions: XiraExamQuestionEntry[];
  recurringTopics: XiraExamTopicFrequency[];
  syllabusTopics?: string[];
  masteryByTopic?: Record<string, number>;
}): PyqAnalyticsSummary {
  const unitMap = new Map<string, { totalMarks: number; questionCount: number }>();
  const difficultyBreakdown: Record<QuestionDifficultyEstimate, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
  };

  for (const q of params.actualQuestions) {
    const unit = q.unit || 'General / Unspecified Unit';
    const cur = unitMap.get(unit) || { totalMarks: 0, questionCount: 0 };
    cur.questionCount += 1;
    cur.totalMarks += typeof q.marks === 'number' && q.marks > 0 ? q.marks : 0;
    unitMap.set(unit, cur);

    const diff = estimateQuestionDifficultyBloom(q.text, q.marks);
    difficultyBreakdown[diff] += 1;
  }

  let syllabusCoverageRatio: number | null = null;
  if (params.syllabusTopics && params.syllabusTopics.length > 0) {
    const corpus = params.actualQuestions.map((q) => q.text.toLowerCase()).join(' ');
    const covered = params.syllabusTopics.filter((t) => corpus.includes(t.toLowerCase())).length;
    syllabusCoverageRatio = Number((covered / params.syllabusTopics.length).toFixed(3));
  }

  const weakTopicsNeedingPriority: Array<{ topic: string; occurrences: number; masteryEstimate: number }> = [];
  if (params.masteryByTopic) {
    for (const rt of params.recurringTopics) {
      const key = rt.topic.toLowerCase();
      const matchedEntry = Object.entries(params.masteryByTopic).find(
        ([k]) => key.includes(k.toLowerCase()) || k.toLowerCase().includes(key)
      );
      if (matchedEntry && matchedEntry[1] < 0.65) {
        weakTopicsNeedingPriority.push({
          topic: rt.topic,
          occurrences: rt.occurrences,
          masteryEstimate: matchedEntry[1],
        });
      }
    }
  }

  return {
    totalActualQuestions: params.actualQuestions.length,
    marksDistribution: Array.from(unitMap.entries()).map(([unit, stats]) => ({
      unit,
      ...stats,
    })),
    difficultyBreakdown,
    syllabusCoverageRatio,
    weakTopicsNeedingPriority,
    integrityNotice:
      'Analytics are computed strictly from uploaded previous-year papers. Practice questions are never guaranteed to appear on future exams.',
  };
}

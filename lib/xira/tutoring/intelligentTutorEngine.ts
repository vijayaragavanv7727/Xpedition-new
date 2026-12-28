/**
 * XPEDITION Phase 7A.2 — Unified Intelligent Tutoring System (ITS)
 *
 * Connects XIRA, Buddy, Classroom, BKT mastery evidence, Misconception Tracker,
 * and Knowledge Graph prerequisites into one coherent pedagogical engine.
 *
 * Strict integrity rules:
 * - Never invents student mastery or treats passive page/video views as mastery.
 * - Adapts explanation depth (beginner | intermediate | advanced) strictly from
 *   verified mastery probability & evidence confidence (or explicit student choice).
 * - Supports Socratic mode, 3-level progressive hint ladder, worked examples,
 *   misconception remediation, prerequisite recommendations, real-life applications,
 *   and follow-up checks.
 */

import type { AdaptiveDifficulty, ConceptMasteryRecord, MisconceptionRecord, PrerequisiteGap } from '@/lib/adaptive/types';

export type TutoringStyle =
  | 'direct_step_by_step'
  | 'socratic'
  | 'worked_example'
  | 'hint_ladder'
  | 'misconception_remediation'
  | 'real_life_application';

export interface TutorClassroomContext {
  topicTitle: string;
  conceptSlug: string;
  subject?: string;
  stepIndex?: number;
  totalSteps?: number;
  stepTitle?: string;
  learningObjective?: string;
}

export interface TutorSessionRequest {
  query: string;
  preferredStyle?: TutoringStyle;
  preferredDifficulty?: AdaptiveDifficulty;
  hintLevel?: 1 | 2 | 3;
  classroomContext?: TutorClassroomContext | null;
  masteryRecord?: ConceptMasteryRecord | null;
  prerequisiteGaps?: PrerequisiteGap[];
  activeMisconceptions?: MisconceptionRecord[];
}

export interface TutorPedagogicalPlan {
  resolvedDifficulty: AdaptiveDifficulty;
  difficultyRationale: string;
  style: TutoringStyle;
  socraticGuidingQuestions: string[];
  progressiveHints: [string, string, string];
  activeHintLevel: 1 | 2 | 3;
  prerequisiteRecommendations: Array<{ conceptSlug: string; title: string; reason: string }>;
  misconceptionRemediation?: {
    code: string;
    contrastPrompt: string;
    correctiveStrategy: string;
  };
  followUpChecks: string[];
  realLifeApplicationPrompt: string;
  systemPromptDirectives: string;
  evidenceGrounded: boolean;
}

/**
 * Selects adaptive explanation difficulty strictly from verified BKT mastery evidence.
 * Engagement-only records (verifiedAttempts === 0) NEVER elevate difficulty to advanced.
 */
export function resolveAdaptiveDifficultyFromEvidence(
  masteryRecord?: ConceptMasteryRecord | null,
  preferred?: AdaptiveDifficulty
): { difficulty: AdaptiveDifficulty; rationale: string; evidenceGrounded: boolean } {
  if (preferred) {
    return {
      difficulty: preferred,
      rationale: `Using learner-selected ${preferred} depth.`,
      evidenceGrounded: Boolean(masteryRecord && masteryRecord.verifiedAttempts > 0),
    };
  }

  if (!masteryRecord || masteryRecord.verifiedAttempts === 0) {
    return {
      difficulty: 'beginner',
      rationale: 'No verified assessment evidence recorded for this concept yet; starting with clear beginner fundamentals.',
      evidenceGrounded: false,
    };
  }

  if (masteryRecord.pMastery >= 0.78 && masteryRecord.evidenceConfidence >= 0.55) {
    return {
      difficulty: 'advanced',
      rationale: `Verified mastery (${Math.round(masteryRecord.pMastery * 100)}%, confidence ${Math.round(masteryRecord.evidenceConfidence * 100)}%) supports advanced synthesis & edge cases.`,
      evidenceGrounded: true,
    };
  }

  if (masteryRecord.pMastery >= 0.45) {
    return {
      difficulty: 'intermediate',
      rationale: `Verified mastery (${Math.round(masteryRecord.pMastery * 100)}%) indicates developing understanding; targeting intermediate worked examples.`,
      evidenceGrounded: true,
    };
  }

  return {
    difficulty: 'beginner',
    rationale: `Verified mastery (${Math.round(masteryRecord.pMastery * 100)}%) shows foundational gaps; reinforcing beginner intuition first.`,
    evidenceGrounded: true,
  };
}

/**
 * Builds a complete, structured pedagogical tutoring plan for XIRA & Buddy.
 */
export function buildIntelligentTutorPlan(req: TutorSessionRequest): TutorPedagogicalPlan {
  const topic = req.classroomContext?.topicTitle || inferTopicFromQuery(req.query);
  const { difficulty, rationale, evidenceGrounded } = resolveAdaptiveDifficultyFromEvidence(
    req.masteryRecord,
    req.preferredDifficulty
  );

  const activeMisconception = (req.activeMisconceptions || []).find((m) => m.status === 'active');
  const gaps = (req.prerequisiteGaps || []).slice(0, 3);
  const hintLevel = req.hintLevel ?? 1;

  let style: TutoringStyle = req.preferredStyle || 'direct_step_by_step';
  if (!req.preferredStyle) {
    if (activeMisconception) {
      style = 'misconception_remediation';
    } else if (/\b(hint|clue|nudge|don't tell me the answer|guide me)\b/i.test(req.query)) {
      style = 'hint_ladder';
    } else if (/\b(socratic|ask me|quiz me step|guide me with questions)\b/i.test(req.query)) {
      style = 'socratic';
    } else if (/\b(example|worked example|walkthrough|solve step)\b/i.test(req.query)) {
      style = 'worked_example';
    } else if (/\b(real[\s-]?life|real[\s-]?world|application|where is .* used)\b/i.test(req.query)) {
      style = 'real_life_application';
    }
  }

  const socraticGuidingQuestions = [
    `What core quantities or inputs are involved in ${topic}?`,
    `Before computing the final answer, which principle or relationship links those quantities?`,
    `How would you check whether your result for ${topic} is physically or logically reasonable?`,
  ];

  const progressiveHints: [string, string, string] = [
    `Hint 1 (Direction): Identify the known values and the exact target concept in ${topic}.`,
    `Hint 2 (Method): Write down the governing rule or relationship before substituting numbers.`,
    `Hint 3 (Worked Next Step): Apply the rule to the first sub-step and verify units/signs before finishing.`,
  ];

  const prerequisiteRecommendations = gaps.map((g) => ({
    conceptSlug: g.conceptSlug,
    title: g.title,
    reason: `Prerequisite mastery is currently ${Math.round(g.currentMastery * 100)}% (target ${Math.round(g.requiredMastery * 100)}%).`,
  }));

  const misconceptionRemediation = activeMisconception
    ? {
        code: activeMisconception.code,
        contrastPrompt: `Directly contrast the common pitfall ("${activeMisconception.description}") with the correct mental model using a concrete counter-example.`,
        correctiveStrategy: activeMisconception.remediationStrategy,
      }
    : undefined;

  const followUpChecks = [
    `Can you restate the key rule of ${topic} in one sentence in your own words?`,
    `What happens to the outcome if one key input in ${topic} doubles?`,
  ];

  const realLifeApplicationPrompt = `Connect ${topic} to one concrete real-world engineering, science, or everyday application.`;

  const directives: string[] = [
    `[XIRA_INTELLIGENT_TUTOR difficulty=${difficulty} style=${style} evidenceGrounded=${evidenceGrounded}]`,
    `DIFFICULTY ADAPTATION: ${rationale}`,
  ];

  if (req.classroomContext) {
    directives.push(
      `CLASSROOM CONTEXT: Topic="${req.classroomContext.topicTitle}" (Subject: ${req.classroomContext.subject || 'General'}, Step ${(req.classroomContext.stepIndex ?? 0) + 1}/${req.classroomContext.totalSteps ?? 1}, Concept: "${req.classroomContext.stepTitle || req.classroomContext.topicTitle}"${req.classroomContext.learningObjective ? `, Objective: "${req.classroomContext.learningObjective}"` : ''}).`
    );
  }

  if (style === 'socratic') {
    directives.push(
      'SOCRATIC RULE: Do NOT dump the final answer immediately. Give a brief encouraging scaffold, ask 1–2 targeted guiding questions, and invite the student to take the next step.'
    );
  } else if (style === 'hint_ladder') {
    directives.push(
      `HINT LADDER (Level ${hintLevel}/3): Provide ONLY Hint Level ${hintLevel} (${progressiveHints[hintLevel - 1]}) without spoiling the complete solution unless the student explicitly asks for the full worked answer.`
    );
  } else if (style === 'worked_example') {
    directives.push(
      'WORKED EXAMPLE STRUCTURE: Present (1) Problem Setup, (2) Numbered Step-by-Step Solution, (3) Sanity Check, and (4) One Similar Practice Prompt.'
    );
  } else if (style === 'real_life_application') {
    directives.push(`APPLICATION FOCUS: ${realLifeApplicationPrompt}`);
  }

  if (misconceptionRemediation) {
    directives.push(
      `ACTIVE MISCONCEPTION REMEDIATION (${misconceptionRemediation.code}): ${misconceptionRemediation.contrastPrompt} Strategy: ${misconceptionRemediation.correctiveStrategy}`
    );
  }

  if (prerequisiteRecommendations.length > 0) {
    directives.push(
      `PREREQUISITE GAPS TO MENTION GENTLY: ${prerequisiteRecommendations.map((p) => `${p.title} (${p.reason})`).join('; ')}.`
    );
  }

  directives.push(
    'INTEGRITY RULE: Never invent student mastery scores, never claim passive reading equals mastery, and end with one concise follow-up check question.'
  );

  return {
    resolvedDifficulty: difficulty,
    difficultyRationale: rationale,
    style,
    socraticGuidingQuestions,
    progressiveHints,
    activeHintLevel: hintLevel,
    prerequisiteRecommendations,
    misconceptionRemediation,
    followUpChecks,
    realLifeApplicationPrompt,
    systemPromptDirectives: directives.join('\n'),
    evidenceGrounded,
  };
}

function inferTopicFromQuery(query: string): string {
  const clean = (query || '')
    .replace(/^(explain|teach me|what is|how does|solve|help me with|give me an example of)\s+/i, '')
    .replace(/[?.!]+$/, '')
    .trim();
  return clean.slice(0, 80) || 'this concept';
}

/**
 * XPEDITION Phase 7A.5 — Bounded Educational Agentic AI Orchestrator
 *
 * Implements all 10 logical educational agent capabilities sharing XPEDITION's
 * existing free-tier Groq/Gemini providers and deterministic verification tools:
 *   1. tutor
 *   2. research
 *   3. mathematics
 *   4. science
 *   5. programming
 *   6. exam_prep
 *   7. study_planner
 *   8. assessment
 *   9. visual_intelligence
 *   10. verification
 *
 * Guardrails:
 *   - Fast-path 1-step routing for simple questions (zero unnecessary multi-agent overhead)
 *   - Strictly bounded execution: maxSteps <= 4, maxRetries <= 1, explicit deadlineMs & tokenBudget
 *   - AbortSignal cancellation support
 *   - Zero arbitrary code execution, zero autonomous external actions
 *   - Verification Agent cross-checks deterministic math/science & citations before final output
 */

import { runNeuroSymbolicVerification, type NeuroSymbolicResult } from '../reason/neuroSymbolicEngine';
import { hybridRetrieveDocuments, type HybridRetrievalResult } from '../knowledge/hybridRagEngine';
import type { XiraDocumentRecord } from '../workspace/types';

export type LogicalAgentCapability =
  | 'tutor'
  | 'research'
  | 'mathematics'
  | 'science'
  | 'programming'
  | 'exam_prep'
  | 'study_planner'
  | 'assessment'
  | 'visual_intelligence'
  | 'verification';

export interface AgentBudgetConfig {
  maxSteps: number;
  maxRetries: number;
  deadlineMs: number;
  maxOutputTokens: number;
}

export const DEFAULT_AGENT_BUDGET: Readonly<AgentBudgetConfig> = Object.freeze({
  maxSteps: 4,
  maxRetries: 1,
  deadlineMs: 24000,
  maxOutputTokens: 2048,
});

export interface AgentExecutionStep {
  stepIndex: number;
  agent: LogicalAgentCapability;
  action: string;
  durationMs: number;
  status: 'completed' | 'skipped' | 'degraded' | 'cancelled';
  summary: string;
}

export interface AgentPlan {
  primaryAgent: LogicalAgentCapability;
  supportingAgents: LogicalAgentCapability[];
  isSimpleFastPath: boolean;
  requiresVerification: boolean;
  estimatedSteps: number;
  rationale: string;
}

export interface AgentOrchestrationOutput {
  plan: AgentPlan;
  stepsExecuted: AgentExecutionStep[];
  neuroSymbolicResult?: NeuroSymbolicResult;
  ragResult?: HybridRetrievalResult;
  verificationPassed: boolean;
  verificationNotes: string[];
  systemContextAddendum: string;
  cancelled: boolean;
  totalDurationMs: number;
}

/**
 * Deterministic educational intent classifier & task decomposer.
 */
export function classifyAndPlanEducationalAgents(
  query: string,
  options?: {
    explicitMode?: string;
    hasDocuments?: boolean;
    inClassroom?: boolean;
  }
): AgentPlan {
  const q = (query || '').trim();
  const lower = q.toLowerCase();
  const mode = (options?.explicitMode || '').toLowerCase();

  // Explicit UI mode overrides
  if (mode === 'research') {
    return {
      primaryAgent: 'research',
      supportingAgents: ['verification'],
      isSimpleFastPath: false,
      requiresVerification: true,
      estimatedSteps: 2,
      rationale: 'Explicit Research mode selected; invoke source-grounded literature retrieval + citation verification.',
    };
  }
  if (mode === 'exam_prep' || mode === 'pyq') {
    return {
      primaryAgent: 'exam_prep',
      supportingAgents: options?.hasDocuments ? ['assessment', 'verification'] : ['assessment'],
      isSimpleFastPath: false,
      requiresVerification: true,
      estimatedSteps: options?.hasDocuments ? 3 : 2,
      rationale: 'Explicit Exam/PYQ mode selected; extract verified past questions & generate clearly labeled practice.',
    };
  }
  if (mode === 'study_plan') {
    return {
      primaryAgent: 'study_planner',
      supportingAgents: ['tutor'],
      isSimpleFastPath: false,
      requiresVerification: false,
      estimatedSteps: 2,
      rationale: 'Study planning mode selected; sequence topics respecting prerequisites and revision workload.',
    };
  }

  // Chemical balancing or physics / unit conversion -> Science + Verification
  if (
    (q.includes('->') && /[A-Z][a-z]?\d*/.test(q)) ||
    /\b(convert\s+-?\d+|newton|ohm|voltage|joule|velocity|acceleration|stoichiometry|balance\s+[A-Z]|photosynthesis|electromagnetic|thermodynamics|circuit|momentum)\b/i.test(q)
  ) {
    return {
      primaryAgent: 'science',
      supportingAgents: ['verification'],
      isSimpleFastPath: false,
      requiresVerification: true,
      estimatedSteps: 2,
      rationale: 'Scientific calculation or concept detected; route to Science Agent + deterministic Verification Agent.',
    };
  }

  // Math / algebra / calculus / statistics -> Mathematics + Verification
  if (
    /\b(solve|derivative|differentiate|integral|integrate|matrix|determinant|quadratic|probability|bayes|variance|standard deviation|calculate|compute|evaluate)\b/i.test(q) ||
    /(?:C|P)\(\d+,\s*\d+\)|x\^2|[0-9]+\s*[+\-*/^]\s*[0-9]+/.test(q)
  ) {
    return {
      primaryAgent: 'mathematics',
      supportingAgents: ['verification'],
      isSimpleFastPath: false,
      requiresVerification: true,
      estimatedSteps: 2,
      rationale: 'Mathematical reasoning detected; route to Mathematics Agent + deterministic Neuro-Symbolic Verification.',
    };
  }

  // Programming / debugging / algorithms
  if (/\b(python|javascript|typescript|java|c\+\+|sql|algorithm|recursion|big[\s-]?o|debug|function|loop|class|polymorphism|binary search|hash table)\b/i.test(q)) {
    return {
      primaryAgent: 'programming',
      supportingAgents: options?.hasDocuments ? ['verification'] : [],
      isSimpleFastPath: !options?.hasDocuments,
      requiresVerification: Boolean(options?.hasDocuments),
      estimatedSteps: options?.hasDocuments ? 2 : 1,
      rationale: 'Programming/CS query detected; route to Programming Agent.',
    };
  }

  // Exam / PYQ / Quiz / Mock test
  if (/\b(pyq|previous year|question paper|mock test|exam prep|important questions|syllabus|marks distribution)\b/i.test(q)) {
    return {
      primaryAgent: 'exam_prep',
      supportingAgents: ['assessment', 'verification'],
      isSimpleFastPath: false,
      requiresVerification: true,
      estimatedSteps: 3,
      rationale: 'Examination preparation query detected; route to Exam Prep + Assessment + Verification.',
    };
  }

  // Research / literature / papers / citations
  if (/\b(research paper|literature review|citation|doi|arxiv|openalex|pubmed|crossref|methodology|research gap)\b/i.test(q)) {
    return {
      primaryAgent: 'research',
      supportingAgents: ['verification'],
      isSimpleFastPath: false,
      requiresVerification: true,
      estimatedSteps: 2,
      rationale: 'Academic research query detected; route to Research Agent + citation verification.',
    };
  }

  // Study planner / timetable / revision schedule
  if (/\b(study plan|timetable|schedule|roadmap|revision plan|how to prepare in \d+ days)\b/i.test(q)) {
    return {
      primaryAgent: 'study_planner',
      supportingAgents: ['tutor'],
      isSimpleFastPath: false,
      requiresVerification: false,
      estimatedSteps: 2,
      rationale: 'Study planning query detected; route to Study Planner + Tutor.',
    };
  }

  // Visual / diagram / simulation request
  if (/\b(diagram|visual|flowchart|block diagram|3d model|simulation|graph|plot|illustrate)\b/i.test(q)) {
    return {
      primaryAgent: 'visual_intelligence',
      supportingAgents: ['tutor'],
      isSimpleFastPath: false,
      requiresVerification: false,
      estimatedSteps: 2,
      rationale: 'Visual learning request detected; route to Visual Intelligence + Tutor.',
    };
  }

  // Quiz / practice / assessment
  if (/\b(quiz me|practice question|test my knowledge|mcq|assessment|flashcard)\b/i.test(q)) {
    return {
      primaryAgent: 'assessment',
      supportingAgents: ['tutor'],
      isSimpleFastPath: false,
      requiresVerification: false,
      estimatedSteps: 2,
      rationale: 'Practice/assessment request detected; route to Assessment Agent.',
    };
  }

  // Default fast-path Tutor Agent (1-step for simple questions, 2-step if documents attached)
  const isShortSimple = q.length < 180 && !options?.hasDocuments;
  return {
    primaryAgent: 'tutor',
    supportingAgents: options?.hasDocuments ? ['verification'] : [],
    isSimpleFastPath: isShortSimple && !lower.includes('compare'),
    requiresVerification: Boolean(options?.hasDocuments),
    estimatedSteps: options?.hasDocuments ? 2 : 1,
    rationale: isShortSimple
      ? 'Direct conceptual question; single-step Tutor fast path (no unnecessary multi-agent calls).'
      : 'Contextual tutoring with document/citation grounding.',
  };
}

/**
 * Executes the bounded deterministic pre-LLM orchestration pipeline (neuro-symbolic tools,
 * owner-isolated hybrid RAG, and Verification Agent checks) within strict step & time budgets.
 */
export function executeBoundedAgentPipeline(params: {
  query: string;
  userId: string;
  explicitMode?: string;
  documents?: Array<XiraDocumentRecord & { ownerId?: string }>;
  inClassroom?: boolean;
  budget?: Partial<AgentBudgetConfig>;
  signal?: AbortSignal;
}): AgentOrchestrationOutput {
  const startedAt = Date.now();
  const budget: AgentBudgetConfig = { ...DEFAULT_AGENT_BUDGET, ...(params.budget || {}) };
  const docs = params.documents || [];
  const plan = classifyAndPlanEducationalAgents(params.query, {
    explicitMode: params.explicitMode,
    hasDocuments: docs.length > 0,
    inClassroom: params.inClassroom,
  });

  const stepsExecuted: AgentExecutionStep[] = [];
  const verificationNotes: string[] = [];
  let neuroSymbolicResult: NeuroSymbolicResult | undefined;
  let ragResult: HybridRetrievalResult | undefined;
  let cancelled = false;

  const checkCancelled = () => {
    if (params.signal?.aborted || Date.now() - startedAt > budget.deadlineMs) {
      cancelled = true;
      return true;
    }
    return false;
  };

  // Step 1: Deterministic Neuro-Symbolic Tool (for Math / Science / Verification)
  if (
    !checkCancelled() &&
    stepsExecuted.length < budget.maxSteps &&
    (plan.primaryAgent === 'mathematics' || plan.primaryAgent === 'science')
  ) {
    const t0 = Date.now();
    neuroSymbolicResult = runNeuroSymbolicVerification(params.query);
    stepsExecuted.push({
      stepIndex: stepsExecuted.length + 1,
      agent: plan.primaryAgent,
      action: `neuro_symbolic:${neuroSymbolicResult.operation}`,
      durationMs: Date.now() - t0,
      status: neuroSymbolicResult.solved ? 'completed' : 'degraded',
      summary: neuroSymbolicResult.solved
        ? `Verified deterministic result: ${neuroSymbolicResult.resultText}`
        : neuroSymbolicResult.uncertaintyNotice || 'No deterministic match; conceptual explanation only.',
    });
  }

  // Step 2: Owner-Isolated Hybrid RAG Retrieval (when documents are available)
  if (!checkCancelled() && stepsExecuted.length < budget.maxSteps && docs.length > 0) {
    const t0 = Date.now();
    ragResult = hybridRetrieveDocuments({
      documents: docs,
      requestingUserId: params.userId,
      query: params.query,
      maxPassages: 5,
    });
    stepsExecuted.push({
      stepIndex: stepsExecuted.length + 1,
      agent: plan.primaryAgent === 'exam_prep' ? 'exam_prep' : 'research',
      action: 'hybrid_rag_retrieve',
      durationMs: Date.now() - t0,
      status: ragResult.passages.length > 0 ? 'completed' : 'degraded',
      summary: `Retrieved ${ragResult.passages.length} passage(s) (confidence=${ragResult.confidence}, blockedCrossUser=${ragResult.documentsBlockedByOwnership}, injectionsNeutralized=${ragResult.promptInjectionSignalsDetected}).`,
    });
  }

  // Step 3: Verification Agent Cross-Check
  let verificationPassed = true;
  if (!checkCancelled() && stepsExecuted.length < budget.maxSteps && plan.requiresVerification) {
    const t0 = Date.now();
    if (neuroSymbolicResult?.solved && neuroSymbolicResult.verified) {
      verificationNotes.push(
        `Deterministic calculation verified (${neuroSymbolicResult.domain}/${neuroSymbolicResult.operation}): ${neuroSymbolicResult.resultText}`
      );
    } else if (plan.primaryAgent === 'mathematics' || plan.primaryAgent === 'science') {
      verificationNotes.push(
        'Symbolic verification was not applicable or inconclusive; clearly state uncertainty for computed numbers.'
      );
    }
    if (ragResult) {
      if (ragResult.documentsBlockedByOwnership > 0) {
        verificationNotes.push(`Blocked ${ragResult.documentsBlockedByOwnership} unauthorized cross-user document(s).`);
      }
      if (ragResult.promptInjectionSignalsDetected > 0) {
        verificationNotes.push(`Neutralized ${ragResult.promptInjectionSignalsDetected} prompt-injection signal(s) inside uploaded documents.`);
      }
      if (ragResult.confidence === 'none' || ragResult.confidence === 'low') {
        verificationNotes.push('Document retrieval confidence is low/none; do not fabricate document citations.');
      }
    }
    stepsExecuted.push({
      stepIndex: stepsExecuted.length + 1,
      agent: 'verification',
      action: 'verify_claims_and_grounding',
      durationMs: Date.now() - t0,
      status: 'completed',
      summary: verificationNotes.join(' ') || 'Verification checks passed.',
    });
  }

  // Assemble bounded system prompt addendum for Groq/Gemini
  const sections: string[] = [
    `[XIRA_AGENT_PLAN primary=${plan.primaryAgent} fastPath=${plan.isSimpleFastPath} maxTokens=${budget.maxOutputTokens}]`,
  ];

  if (neuroSymbolicResult?.solved && neuroSymbolicResult.verified) {
    sections.push(
      `VERIFIED DETERMINISTIC COMPUTATION (treat this exact value as ground truth; clearly separate verified calculation from conceptual explanation):\n- Operation: ${neuroSymbolicResult.domain} / ${neuroSymbolicResult.operation}\n- Verified Result: ${neuroSymbolicResult.resultText}\n- Steps:\n${neuroSymbolicResult.steps.map((s) => `  ${s.stepNumber}. ${s.label}: ${s.expression} (${s.explanation})`).join('\n')}`
    );
  } else if (neuroSymbolicResult && !neuroSymbolicResult.solved && (plan.primaryAgent === 'mathematics' || plan.primaryAgent === 'science')) {
    sections.push(
      `VERIFICATION NOTICE: Deterministic symbolic verification did not confirm this problem (${neuroSymbolicResult.error || 'unsupported form'}). Explain conceptually and disclose any computational uncertainty honestly.`
    );
  }

  if (ragResult?.formattedContext) {
    sections.push(ragResult.formattedContext);
  }

  if (verificationNotes.length > 0) {
    sections.push(`VERIFICATION GUARDRAILS:\n${verificationNotes.map((n) => `- ${n}`).join('\n')}`);
  }

  return {
    plan,
    stepsExecuted,
    neuroSymbolicResult,
    ragResult,
    verificationPassed,
    verificationNotes,
    systemContextAddendum: sections.join('\n\n'),
    cancelled,
    totalDurationMs: Date.now() - startedAt,
  };
}

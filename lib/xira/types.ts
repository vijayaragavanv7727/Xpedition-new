/**
 * XIRA AI — Core Product Identity, Versioning & Shared Contracts
 *
 * Product: XIRA AI (Multimodal Educational Intelligence)
 * Release: v0.1.0-preview (Developer Preview)
 *
 * Clearly distinguishes proprietary orchestration/reasoning/vision code from
 * open-weight base models (e.g., Qwen2.5-1.5B-Instruct Apache 2.0) and
 * third-party free-tier inference providers (Groq, Gemini Free Tier).
 */

export const XIRA_PRODUCT_INFO = {
  productName: 'XIRA AI',
  category: 'Multimodal Educational Intelligence',
  version: '0.1.0-preview',
  apiVersion: 'v1',
  releaseClassification: 'developer_preview' as const,
  poweredByLabel: 'Powered by XIRA AI',
  attributionNotice:
    'XIRA AI v0.1 Developer Preview combines XPEDITION orchestration, deterministic reasoning, programmatic vision, and educational RAG with configurable free-tier inference providers (Groq, Gemini Free Tier) and an optional experimental open-weight SLM adapter (Qwen2.5-1.5B-Instruct, Apache 2.0).',
} as const;

export type XiraCapability =
  | 'chat'
  | 'explain'
  | 'curriculum'
  | 'lesson'
  | 'visual-plan'
  | 'multimedia'
  | 'vision-gen'
  | 'knowledge'
  | 'assessment'
  | 'narration'
  | 'reason'
  | 'adaptive'
  | 'status'
  | 'models';

export type XiraModelOrigin =
  | 'third_party_free_tier'
  | 'deterministic_engine'
  | 'open_weight_slm_adapter'
  | 'local_compatible_endpoint';

export type XiraModelEvaluationStatus =
  | 'verified_deterministic'
  | 'live_smoke_verified'
  | 'pipeline_ready_untrained'
  | 'experimental_evaluated'
  | 'rejected_regression';

export interface XiraMeasuredBenchmark {
  benchmarkName: string;
  basePct: number;
  candidatePct: number;
  deltaPct: number;
  sampleSize: number;
}

export type XiraArchitectureRole =
  | 'production_default'
  | 'frozen_base_optional'
  | 'deterministic_core'
  | 'archived_rejected';

export interface XiraModelRecord {
  id: string;
  displayName: string;
  provider: 'groq' | 'gemini' | 'xira_slm' | 'deterministic';
  modelIdentifier: string;
  baseModel?: string;
  modelRevision?: string;
  adapterVersion?: string;
  architectureRole?: XiraArchitectureRole;
  origin: XiraModelOrigin;
  license: string;
  parameterCount?: string;
  quantization?: string;
  capabilities: XiraCapability[];
  maxContextTokens: number;
  isPaid: boolean;
  evaluationStatus: XiraModelEvaluationStatus;
  releaseGatePassed?: boolean;
  measuredBenchmark?: XiraMeasuredBenchmark;
  notes: string;
}

export type XiraComplexityTier = 'lightweight' | 'standard' | 'deep' | 'deterministic';

export interface XiraRoutingDecision {
  capability: XiraCapability;
  complexityTier: XiraComplexityTier;
  preferredModelId: string;
  fallbackChain: string[];
  useCacheFirst: boolean;
  requiresDeterministicVerification: boolean;
  reason: string;
}

export interface XiraAdaptiveProfile {
  preferredDifficulty?: 'beginner' | 'intermediate' | 'advanced';
  completedConcepts?: string[];
  recentAccuracy?: number; // 0..1
  misconceptionTopics?: string[];
  explanationDepth?: 'concise' | 'balanced' | 'deep';
  learningPace?: 'relaxed' | 'steady' | 'accelerated';
}

export interface XiraAdaptiveGuidance {
  effectiveDifficulty: 'beginner' | 'intermediate' | 'advanced';
  explanationDepth: 'concise' | 'balanced' | 'deep';
  includeExtraAnalogy: boolean;
  emphasizePrerequisites: boolean;
  suggestedReviewConcepts: string[];
  promptDirective: string;
}

export interface XiraStepVisualContext {
  conceptSlug: string;
  conceptName: string;
  stepId: string;
  stepNumber: number;
  stepTitle: string;
  learningObjective?: string;
  theorySummary?: string;
  keyIdea?: string;
  visualKind?: string;
  visualTitle?: string;
  visualLabels?: string[];
  visualExplanation?: string;
  workedExampleSummary?: string;
  simulationState?: Record<string, string | number | boolean>;
  groundedExcerpts?: Array<{ title: string; snippet: string; url?: string }>;
  previousSteps?: Array<{ stepNumber: number; title: string; keyIdea: string }>;
}

export interface XiraNarrationCue {
  id: string;
  phase: 'visual_intro' | 'component_focus' | 'stage_walkthrough' | 'graph_reading' | 'worked_example' | 'step_summary';
  text: string;
  highlightTarget?: string;
  estimatedSeconds: number;
}

export interface XiraVoiceNarrationPlan {
  conceptSlug: string;
  stepId: string;
  language: 'english' | 'tanglish' | 'tamil';
  engine: 'browser_web_speech';
  sarvamEnabled: false;
  fullScript: string;
  cues: XiraNarrationCue[];
}

export interface XiraResponseMeta {
  product: string;
  version: string;
  apiVersion: string;
  capability: XiraCapability;
  provider: string;
  modelUsed?: string;
  cached: boolean;
  latencyMs: number;
  deterministicVerified?: boolean;
  warnings?: string[];
}

export interface XiraResponseEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
  meta: XiraResponseMeta;
}

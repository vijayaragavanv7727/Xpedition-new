/**
 * XIRA AI — Model Registry & Capability Catalog (Frozen-Model Architecture)
 *
 * Tracks all interchangeable free-tier cloud models (operational defaults),
 * deterministic reasoning/vision engines, the pinned unmodified frozen base
 * Qwen2.5-1.5B-Instruct model (optional local dev capability), and archived
 * rejected LoRA experiments (permanently blocked from production routing).
 */

import type { XiraCapability, XiraModelRecord } from './types';

export const XIRA_FROZEN_BASE_MODEL_ID = 'Qwen/Qwen2.5-1.5B-Instruct';
export const XIRA_FROZEN_BASE_MODEL_REVISION = '989aa7980e4cf806f80c7fef2b1adb7bc71aa306';

export const XIRA_MODEL_CATALOG: readonly XiraModelRecord[] = [
  {
    id: 'groq-primary-120b',
    displayName: 'Groq Free-Tier Reasoning (GPT-OSS-120B)',
    provider: 'groq',
    modelIdentifier: 'openai/gpt-oss-120b',
    architectureRole: 'production_default',
    origin: 'third_party_free_tier',
    license: 'Apache 2.0 (via Groq Free Tier API)',
    parameterCount: '120B MoE',
    capabilities: ['curriculum', 'lesson', 'explain', 'chat', 'assessment', 'visual-plan'],
    maxContextTokens: 128000,
    isPaid: false,
    evaluationStatus: 'live_smoke_verified',
    notes: 'Operational default free-tier model for multi-step curriculum and structured lesson generation.',
  },
  {
    id: 'groq-fast-20b',
    displayName: 'Groq Free-Tier Fast (GPT-OSS-20B)',
    provider: 'groq',
    modelIdentifier: 'openai/gpt-oss-20b',
    architectureRole: 'production_default',
    origin: 'third_party_free_tier',
    license: 'Apache 2.0 (via Groq Free Tier API)',
    parameterCount: '20B MoE',
    capabilities: ['chat', 'explain', 'assessment', 'visual-plan', 'lesson'],
    maxContextTokens: 128000,
    isPaid: false,
    evaluationStatus: 'live_smoke_verified',
    notes: 'Operational default fast free-tier model verified in live Photosynthesis E2E generation (16.7s).',
  },
  {
    id: 'gemini-free-25-flash',
    displayName: 'Gemini 2.5 Flash (Free Tier Fallback)',
    provider: 'gemini',
    modelIdentifier: 'gemini-2.5-flash',
    architectureRole: 'production_default',
    origin: 'third_party_free_tier',
    license: 'Google Gemini API Free Tier Terms',
    capabilities: ['curriculum', 'lesson', 'explain', 'chat', 'assessment', 'visual-plan'],
    maxContextTokens: 1000000,
    isPaid: false,
    evaluationStatus: 'live_smoke_verified',
    notes: 'Operational secondary fallback with thinkingBudget: 0 for fast JSON generation and non-PII content.',
  },
  {
    id: 'xira-frozen-qwen25-1.5b-base',
    displayName: 'Frozen Base Qwen2.5-1.5B-Instruct (Pinned Unmodified Optional Dev SLM)',
    provider: 'xira_slm',
    modelIdentifier: XIRA_FROZEN_BASE_MODEL_ID,
    baseModel: XIRA_FROZEN_BASE_MODEL_ID,
    modelRevision: XIRA_FROZEN_BASE_MODEL_REVISION,
    adapterVersion: 'frozen-base-no-lora',
    architectureRole: 'frozen_base_optional',
    origin: 'local_compatible_endpoint',
    license: 'Apache 2.0',
    parameterCount: '1.54B',
    quantization: 'Unmodified base weights (4-bit NF4 evaluated; Q4_K_M GGUF for optional local dev)',
    capabilities: ['chat', 'explain', 'visual-plan', 'assessment'],
    maxContextTokens: 32768,
    isPaid: false,
    evaluationStatus: 'experimental_evaluated',
    releaseGatePassed: false,
    measuredBenchmark: {
      benchmarkName: 'test_independent_v03',
      basePct: 85.7,
      candidatePct: 85.7,
      deltaPct: 0.0,
      sampleSize: 70,
    },
    notes:
      'Adopted Frozen-Model Architecture base (pinned revision 989aa7980e4cf806f80c7fef2b1adb7bc71aa306). Scored 60/70 (85.7%) on test_independent_v03 and 24/30 (80.0%) on historical_30 under 512-token NF4 evaluation. Optional local developer capability only — NOT a mandatory production dependency; Groq/Gemini remain operational defaults.',
  },
  {
    id: 'xira-slm-qwen25-1.5b-v0.2',
    displayName: 'XIRA Experimental SLM v0.2 (Archived Regression — Permanently Blocked)',
    provider: 'xira_slm',
    modelIdentifier: 'xira-edu-qwen2.5-1.5b-lora-v0.2',
    baseModel: XIRA_FROZEN_BASE_MODEL_ID,
    modelRevision: XIRA_FROZEN_BASE_MODEL_REVISION,
    adapterVersion: '0.2.0-exp2-lr5e5-r16-rejected',
    architectureRole: 'archived_rejected',
    origin: 'open_weight_slm_adapter',
    license: 'Apache 2.0 (base weights + archived adapter)',
    parameterCount: '1.54B',
    quantization: '4-bit NF4 QLoRA (exp2: r=16, alpha=32, lr=5e-5, dropout=0.10)',
    capabilities: ['chat', 'explain', 'visual-plan', 'assessment'],
    maxContextTokens: 32768,
    isPaid: false,
    evaluationStatus: 'rejected_regression',
    releaseGatePassed: false,
    measuredBenchmark: {
      benchmarkName: 'test_independent_v03',
      basePct: 85.7,
      candidatePct: 64.3,
      deltaPct: -21.4,
      sampleSize: 70,
    },
    notes:
      'Completed Colab T4 training on XIRA EDU v0.3 (944 train rows), failed all 5 release gates (45/70 = 64.3% vs Base 60/70 = 85.7%, delta -21.4pp; 20/30 = 66.7% vs Base 24/30 = 80.0% historical). Permanently blocked from production routing; archive preserved outside Git/Vercel.',
  },
  {
    id: 'xira-slm-qwen25-1.5b-v0.1',
    displayName: 'XIRA Experimental SLM v0.1 (Archived Regression — Permanently Blocked)',
    provider: 'xira_slm',
    modelIdentifier: 'xira-edu-qwen2.5-1.5b-lora-v0.1',
    baseModel: XIRA_FROZEN_BASE_MODEL_ID,
    adapterVersion: '0.1.0-colab-t4-rejected',
    architectureRole: 'archived_rejected',
    origin: 'open_weight_slm_adapter',
    license: 'Apache 2.0 (base weights + archived adapter)',
    parameterCount: '1.54B',
    quantization: '4-bit NF4 QLoRA (r=16, alpha=32, lr=1.5e-4, 3 epochs)',
    capabilities: ['chat', 'explain', 'visual-plan', 'assessment'],
    maxContextTokens: 32768,
    isPaid: false,
    evaluationStatus: 'rejected_regression',
    releaseGatePassed: false,
    measuredBenchmark: {
      benchmarkName: 'historical_regression_30',
      basePct: 70.0,
      candidatePct: 63.3,
      deltaPct: -6.7,
      sampleSize: 30,
    },
    notes:
      'Completed Colab T4 training on XIRA EDU v0.2 (192 train rows), regressed -6.7pp vs Base under 320-token eval (19/30 = 63.3% vs 21/30 = 70.0%). Permanently blocked from production routing; immutable archive preserved locally outside Git/Vercel.',
  },
  {
    id: 'xira-reason-deterministic-v0.1',
    displayName: 'XIRA Reason & Deterministic Math/Tools Engine',
    provider: 'deterministic',
    modelIdentifier: 'xira-reason-math-v0.1',
    architectureRole: 'deterministic_core',
    origin: 'deterministic_engine',
    license: 'Proprietary XPEDITION / XIRA Core',
    capabilities: ['reason'],
    maxContextTokens: 8192,
    isPaid: false,
    evaluationStatus: 'verified_deterministic',
    notes: 'Safe recursive-descent arithmetic, algebra, derivative, matrix, and physics formula verifier (zero eval/code exec).',
  },
  {
    id: 'xira-vision-programmatic-v0.1',
    displayName: 'XIRA Vision Programmatic & OER Engine',
    provider: 'deterministic',
    modelIdentifier: 'xira-vision-svg-oer-v0.1',
    architectureRole: 'deterministic_core',
    origin: 'deterministic_engine',
    license: 'Proprietary XPEDITION / XIRA Vision + CC/PD OER Attribution',
    capabilities: ['visual-plan'],
    maxContextTokens: 16384,
    isPaid: false,
    evaluationStatus: 'verified_deterministic',
    notes: '12 validated React/SVG/KaTeX educational visual renderers + SSRF-safe licensed Wikimedia Commons retrieval.',
  },
] as const;

export interface XiraModelStatusView extends XiraModelRecord {
  configured: boolean;
  runtimeAvailable: boolean;
}

export function listXiraModels(): XiraModelStatusView[] {
  const hasGroq = Boolean(process.env.GROQ_API_KEY?.trim()) && process.env.GROQ_ENABLED !== 'false';
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim()) && process.env.GEMINI_ENABLED !== 'false';
  const hasSlmEndpoint = Boolean(process.env.XIRA_SLM_ENDPOINT?.trim()) && process.env.XIRA_SLM_ENABLED === 'true';
  const slmGatePassed = process.env.XIRA_SLM_RELEASE_GATE_PASSED === 'true';

  return XIRA_MODEL_CATALOG.map((m) => {
    let configured = false;
    let runtimeAvailable = false;
    if (m.provider === 'deterministic') {
      configured = true;
      runtimeAvailable = true;
    } else if (m.provider === 'groq') {
      configured = hasGroq;
      runtimeAvailable = hasGroq;
    } else if (m.provider === 'gemini') {
      configured = hasGemini;
      runtimeAvailable = hasGemini;
    } else if (m.provider === 'xira_slm') {
      const isRejected = m.evaluationStatus === 'rejected_regression' || m.architectureRole === 'archived_rejected';
      configured = hasSlmEndpoint && !isRejected;
      runtimeAvailable = configured && slmGatePassed;
    }
    return { ...m, configured, runtimeAvailable };
  });
}

export function getModelsForCapability(capability: XiraCapability): XiraModelStatusView[] {
  return listXiraModels().filter((m) => m.capabilities.includes(capability));
}

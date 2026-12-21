/**
 * XIRA AI — Model Registry & Capability Catalog
 *
 * Tracks all third-party free-tier models, deterministic engines, and the
 * experimental XIRA SLM adapter metadata (base model, license, quantization,
 * evaluation status, and runtime health).
 */

import type { XiraCapability, XiraModelRecord } from './types';

export const XIRA_MODEL_CATALOG: readonly XiraModelRecord[] = [
  {
    id: 'groq-primary-120b',
    displayName: 'Groq Free-Tier Reasoning (GPT-OSS-120B)',
    provider: 'groq',
    modelIdentifier: 'openai/gpt-oss-120b',
    origin: 'third_party_free_tier',
    license: 'Apache 2.0 (via Groq Free Tier API)',
    parameterCount: '120B MoE',
    capabilities: ['curriculum', 'lesson', 'explain', 'chat', 'assessment', 'visual-plan'],
    maxContextTokens: 128000,
    isPaid: false,
    evaluationStatus: 'live_smoke_verified',
    notes: 'Primary free-tier model for multi-step curriculum and structured lesson generation.',
  },
  {
    id: 'groq-fast-20b',
    displayName: 'Groq Free-Tier Fast (GPT-OSS-20B)',
    provider: 'groq',
    modelIdentifier: 'openai/gpt-oss-20b',
    origin: 'third_party_free_tier',
    license: 'Apache 2.0 (via Groq Free Tier API)',
    parameterCount: '20B MoE',
    capabilities: ['chat', 'explain', 'assessment', 'visual-plan', 'lesson'],
    maxContextTokens: 128000,
    isPaid: false,
    evaluationStatus: 'live_smoke_verified',
    notes: 'Fast low-latency free-tier model verified in live Photosynthesis E2E generation (16.7s).',
  },
  {
    id: 'gemini-free-25-flash',
    displayName: 'Gemini 2.5 Flash (Free Tier Fallback)',
    provider: 'gemini',
    modelIdentifier: 'gemini-2.5-flash',
    origin: 'third_party_free_tier',
    license: 'Google Gemini API Free Tier Terms',
    capabilities: ['curriculum', 'lesson', 'explain', 'chat', 'assessment', 'visual-plan'],
    maxContextTokens: 1000000,
    isPaid: false,
    evaluationStatus: 'live_smoke_verified',
    notes: 'Secondary fallback with thinkingBudget: 0 for fast JSON generation and non-PII content.',
  },
  {
    id: 'xira-slm-qwen25-1.5b-v0.2-candidate',
    displayName: 'XIRA Experimental SLM v0.2 Candidate (Qwen2.5-1.5B-Instruct LoRA)',
    provider: 'xira_slm',
    modelIdentifier: 'xira-edu-qwen2.5-1.5b-lora-v0.2',
    baseModel: 'Qwen/Qwen2.5-1.5B-Instruct',
    adapterVersion: '0.2.0-candidate-untrained',
    origin: 'open_weight_slm_adapter',
    license: 'Apache 2.0 (base weights + XIRA adapter scripts)',
    parameterCount: '1.54B',
    quantization: 'Q4_K_M GGUF / 4-bit NF4 QLoRA (training)',
    capabilities: ['chat', 'explain', 'visual-plan', 'assessment'],
    maxContextTokens: 32768,
    isPaid: false,
    evaluationStatus: 'pipeline_ready_untrained',
    releaseGatePassed: false,
    notes:
      'Phase 2C optimized candidate trained with assistant-only loss masking, lr=2e-5/5e-5, r=8/16, early stopping, and XIRA EDU v0.3 (1,164 validated records). Awaiting Colab T4 GPU execution and independent 70-item release gate verification. Blocked from routing until XIRA_SLM_RELEASE_GATE_PASSED=true.',
  },
  {
    id: 'xira-slm-qwen25-1.5b-v0.1',
    displayName: 'XIRA Experimental SLM v0.1 (Archived Regression — Blocked)',
    provider: 'xira_slm',
    modelIdentifier: 'xira-edu-qwen2.5-1.5b-lora-v0.1',
    baseModel: 'Qwen/Qwen2.5-1.5B-Instruct',
    adapterVersion: '0.1.0-colab-t4-evaluated',
    origin: 'open_weight_slm_adapter',
    license: 'Apache 2.0 (base weights + XIRA adapter weights)',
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
      'Completed Colab T4 training on XIRA EDU v0.2 (192 train rows), but regressed -6.7pp vs unmodified Qwen2.5-1.5B-Instruct (19/30 = 63.3% vs 21/30 = 70.0%). Permanently blocked from production routing; immutable archive preserved locally outside Git/Vercel.',
  },
  {
    id: 'xira-reason-deterministic-v0.1',
    displayName: 'XIRA Reason Deterministic Engine',
    provider: 'deterministic',
    modelIdentifier: 'xira-reason-math-v0.1',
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
      const isRejected = m.evaluationStatus === 'rejected_regression';
      configured = hasSlmEndpoint && !isRejected;
      runtimeAvailable = configured && slmGatePassed;
    }
    return { ...m, configured, runtimeAvailable };
  });
}

export function getModelsForCapability(capability: XiraCapability): XiraModelStatusView[] {
  return listXiraModels().filter((m) => m.capabilities.includes(capability));
}

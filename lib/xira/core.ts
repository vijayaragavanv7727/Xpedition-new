/**
 * XIRA Core — Unified Reusable Multimodal Educational Intelligence Engine
 *
 * Product: XIRA AI v0.1 Developer Preview
 * Reuses Phase 1 AiOrchestrator & UniversalLessonPipeline and unifies:
 *   - Capability-based provider routing (Groq, Gemini Free, Optional XIRA SLM, Deterministic)
 *   - XIRA Vision (intelligent visual planning, Wikimedia OER, 12 programmatic visuals)
 *   - XIRA Knowledge (BM25 / pluggable-embedding educational RAG)
 *   - XIRA Reason (deterministic safe math/algebra/calculus/matrix/formula verifier)
 *   - XIRA Voice (visual-synchronized Buddy narration planner)
 *   - XIRA Memory (strict lesson-isolated working context)
 *   - XIRA Adaptive (Phase 3 personalization foundation)
 */

import { AiOrchestrator, defaultAiOrchestrator } from '../ai/orchestrator';
import { understandConceptQuery, type AcademicDifficulty, type ConceptUnderstandingResult } from '../lessonEngine/conceptUnderstanding';
import { UniversalLessonPipeline, type GenerateLessonOutput } from '../lessonEngine/generationPipeline';
import { defaultLessonRepository, type UniversalLessonRepository } from '../lessonEngine/lessonRepository';
import { scrubPii, UNTRUSTED_INPUT_SECURITY_RULE, wrapUntrustedInput } from '../security/piiScrubber';
import {
  computeAdaptiveGuidance,
  computePersonalizedGuidanceForConcept,
  defaultAdaptiveLearningService,
} from './adaptive';
import type { AdaptiveLearningService } from '../adaptive/adaptiveService';
import { defaultXiraKnowledgeEngine, type KnowledgeRetrievalResult, type XiraKnowledgeEngine } from './knowledge/ragEngine';
import { defaultXiraMemoryStore, type XiraMemoryStore } from './memory';
import {
  listXiraModels,
  XIRA_FROZEN_BASE_MODEL_ID,
  XIRA_FROZEN_BASE_MODEL_REVISION,
  type XiraModelStatusView,
} from './modelRegistry';
import { reasonAboutQuery, type DeterministicReasonResult } from './reason/mathEngine';
import { XiraSlmInferenceAdapter } from './slmAdapter';
import {
  XIRA_PRODUCT_INFO,
  type XiraAdaptiveProfile,
  type XiraCapability,
  type XiraResponseEnvelope,
  type XiraRoutingDecision,
  type XiraStepVisualContext,
  type XiraVoiceNarrationPlan,
} from './types';
import { buildVisualNarrationPlan } from './voice';
import { defaultXiraVisualOrchestrator, type OrchestratedVisualResult, type XiraVisualOrchestrator } from './vision/visualOrchestrator';
import {
  defaultXiraMultimediaOrchestrator,
  type ResolveStepMultimediaOptions,
  type XiraMultimediaOrchestrator,
} from './vision/multimedia/multimediaOrchestrator';
import type { MultimediaIntentInput, StepMultimediaBundle } from './vision/multimedia/multimediaTypes';
import type { PlanStepVisualInput } from './vision/visualPlanner';

export class XiraCoreEngine {
  readonly orchestrator: AiOrchestrator;
  readonly pipeline: UniversalLessonPipeline;
  readonly vision: XiraVisualOrchestrator;
  readonly knowledge: XiraKnowledgeEngine;
  readonly memory: XiraMemoryStore;
  readonly slmAdapter: XiraSlmInferenceAdapter;
  readonly adaptive: AdaptiveLearningService;
  readonly multimedia: XiraMultimediaOrchestrator;
  private readonly inFlightExplain = new Map<string, Promise<any>>();
  private readonly explainCache = new Map<
    string,
    {
      reply: string;
      deterministicMath?: DeterministicReasonResult;
      groundedSources: Array<{ title: string; publisher: string; url?: string; license: string }>;
      routing: XiraRoutingDecision;
      provider: string;
      modelUsed?: string;
      expiresAt: number;
    }
  >();

  constructor(deps?: {
    orchestrator?: AiOrchestrator;
    repository?: UniversalLessonRepository;
    vision?: XiraVisualOrchestrator;
    knowledge?: XiraKnowledgeEngine;
    memory?: XiraMemoryStore;
    slmAdapter?: XiraSlmInferenceAdapter;
    adaptive?: AdaptiveLearningService;
    multimedia?: XiraMultimediaOrchestrator;
  }) {
    this.orchestrator = deps?.orchestrator ?? defaultAiOrchestrator;
    this.slmAdapter = deps?.slmAdapter ?? new XiraSlmInferenceAdapter();
    this.pipeline = new UniversalLessonPipeline(this.orchestrator, deps?.repository ?? defaultLessonRepository);
    this.vision = deps?.vision ?? defaultXiraVisualOrchestrator;
    this.knowledge = deps?.knowledge ?? defaultXiraKnowledgeEngine;
    this.memory = deps?.memory ?? defaultXiraMemoryStore;
    this.adaptive = deps?.adaptive ?? defaultAdaptiveLearningService;
    this.multimedia = deps?.multimedia ?? defaultXiraMultimediaOrchestrator;
  }

  selectRouteForCapability(
    capability: XiraCapability,
    options?: { query?: string; complexity?: 'simple' | 'standard' | 'complex' }
  ): XiraRoutingDecision {
    const slmReady = this.slmAdapter.isAvailable();

    if (capability === 'reason') {
      return {
        capability,
        complexityTier: 'deterministic',
        preferredModelId: 'xira-reason-deterministic-v0.1',
        fallbackChain: ['groq-fast-20b', 'gemini-free-25-flash'],
        useCacheFirst: false,
        requiresDeterministicVerification: true,
        reason: 'Mathematical and formula calculations route to XIRA Reason deterministic engine first.',
      };
    }

    if (capability === 'visual-plan' || capability === 'multimedia' || capability === 'knowledge' || capability === 'narration' || capability === 'adaptive' || capability === 'status' || capability === 'models') {
      return {
        capability,
        complexityTier: 'deterministic',
        preferredModelId: capability === 'visual-plan' ? 'xira-vision-programmatic-v0.1' : 'deterministic',
        fallbackChain: ['groq-fast-20b'],
        useCacheFirst: true,
        requiresDeterministicVerification: capability === 'visual-plan',
        reason: `Deterministic/cached execution preferred for ${capability} to minimize free-tier API consumption.`,
      };
    }

    if (capability === 'curriculum' || capability === 'lesson' || options?.complexity === 'complex') {
      return {
        capability,
        complexityTier: 'deep',
        preferredModelId: 'groq-primary-120b',
        fallbackChain: ['groq-fast-20b', 'gemini-free-25-flash'],
        useCacheFirst: true,
        requiresDeterministicVerification: false,
        reason: 'Multi-step curriculum and structured lesson generation route to stronger free-tier reasoning model with cache-first lookup.',
      };
    }

    // Simple definitions / contextual chat / explanations
    return {
      capability,
      complexityTier: 'lightweight',
      preferredModelId: slmReady ? 'xira-frozen-qwen25-1.5b-base' : 'groq-fast-20b',
      fallbackChain: slmReady ? ['groq-fast-20b', 'gemini-free-25-flash'] : ['groq-primary-120b', 'gemini-free-25-flash'],
      useCacheFirst: true,
      requiresDeterministicVerification: Boolean(options?.query && /[0-9].*[+\-*/^=]|derivative|solve/i.test(options.query)),
      reason: slmReady
        ? 'Lightweight educational explanation routed to pinned frozen base Qwen2.5-1.5B-Instruct (optional dev endpoint) with Groq/Gemini fallback.'
        : 'Lightweight educational explanation routed to fast free-tier Groq model with Gemini fallback.',
    };
  }

  understand(query: string, difficulty?: AcademicDifficulty): ConceptUnderstandingResult {
    return understandConceptQuery(query, { explicitDifficulty: difficulty });
  }

  async generateLesson(params: {
    query: string;
    userId: string;
    difficulty?: AcademicDifficulty;
    language?: 'english' | 'tanglish' | 'tamil';
    adaptiveProfile?: XiraAdaptiveProfile;
    skipClarification?: boolean;
    allowNetworkGrounding?: boolean;
    bypassCache?: boolean;
  }): Promise<XiraResponseEnvelope<GenerateLessonOutput>> {
    const t0 = Date.now();
    const initialUnderstanding = this.understand(params.query, params.difficulty);
    const personalized = computePersonalizedGuidanceForConcept({
      userId: params.userId,
      conceptSlug: initialUnderstanding.normalizedSlug || params.query,
      profile: params.adaptiveProfile,
      requestedDifficulty: params.difficulty,
    });
    const out = await this.pipeline.run({
      query: params.query,
      userId: params.userId,
      difficulty: personalized.effectiveDifficulty,
      language: params.language,
      skipClarification: params.skipClarification,
      allowNetworkGrounding: params.allowNetworkGrounding,
      bypassCache: params.bypassCache,
    });

    // Apply user-scoped personalization overlay on a shallow copy AFTER shared cache lookup
    // so personalized state NEVER contaminates shared public lesson caches.
    const personalizedOut: GenerateLessonOutput = out.classroomLesson
      ? {
          ...out,
          classroomLesson: this.adaptive.applyOverlayToLessonCopy(out.classroomLesson, personalized.overlay),
        }
      : out;

    return {
      ok: personalizedOut.status === 'ready' || personalizedOut.status === 'curated' || personalizedOut.status === 'needs_clarification',
      data: personalizedOut,
      ...(personalizedOut.status === 'rejected' || personalizedOut.status === 'unavailable'
        ? {
            error: {
              code: personalizedOut.errorCode || 'GENERATION_FAILED',
              message: personalizedOut.errorMessage || 'Lesson generation unavailable.',
              retryable: personalizedOut.status === 'unavailable',
            },
          }
        : {}),
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'lesson',
        provider: personalizedOut.lesson?.generationMeta.provider || (personalizedOut.status === 'curated' ? 'curated' : 'orchestrator'),
        modelUsed: personalizedOut.lesson?.generationMeta.modelUsed,
        cached: Boolean(personalizedOut.cached),
        latencyMs: Date.now() - t0,
      },
    };
  }

  async planAndResolveVisual(
    input: PlanStepVisualInput & { allowWikimediaRetrieval?: boolean; bypassCache?: boolean }
  ): Promise<XiraResponseEnvelope<OrchestratedVisualResult>> {
    const t0 = Date.now();
    const res = await this.vision.resolveStepVisual(input);
    return {
      ok: true,
      data: res,
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'visual-plan',
        provider: res.plan.selectedProvider,
        modelUsed: 'xira-vision-programmatic-v0.1',
        cached: res.cached,
        latencyMs: Date.now() - t0,
        deterministicVerified: res.quality.passed,
      },
    };
  }

  async resolveStepMultimedia(
    params: MultimediaIntentInput & { userId?: string },
    options?: ResolveStepMultimediaOptions
  ): Promise<XiraResponseEnvelope<StepMultimediaBundle>> {
    const t0 = Date.now();
    // Enrich with Phase 3 adaptive mastery & misconceptions strictly server-side (zero PII sent to providers)
    let masteryState = params.masteryState;
    let activeMisconceptions = params.activeMisconceptions;
    if (params.userId) {
      const m = this.adaptive.getConceptMastery(params.userId, params.conceptSlug);
      if (!masteryState && m.verifiedAttempts > 0) masteryState = m.state;
      if (!activeMisconceptions) {
        activeMisconceptions = this.adaptive.misconceptionTracker
          .listForUser(params.userId, { status: 'active', conceptSlug: params.conceptSlug })
          .map((x) => x.code);
      }
    }

    const bundle = await this.multimedia.resolveStepMultimedia(
      { ...params, masteryState, activeMisconceptions },
      options
    );
    return {
      ok: true,
      data: bundle,
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'multimedia',
        provider: bundle.primaryResource?.provider || 'xpedition_deterministic',
        modelUsed: 'xira-vision-multimedia-v0.1',
        cached: bundle.cached,
        latencyMs: Date.now() - t0,
        deterministicVerified: bundle.primaryResource?.verificationStatus === 'verified_deterministic',
      },
    };
  }

  async retrieveKnowledge(
    query: string,
    options?: { subject?: string; topK?: number; allowNetwork?: boolean }
  ): Promise<XiraResponseEnvelope<KnowledgeRetrievalResult>> {
    const t0 = Date.now();
    const data = await this.knowledge.retrieve(query, options);
    return {
      ok: true,
      data,
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'knowledge',
        provider: data.retrievalMode,
        cached: data.cached,
        latencyMs: Date.now() - t0,
        deterministicVerified: true,
      },
    };
  }

  reason(query: string): XiraResponseEnvelope<DeterministicReasonResult> {
    const t0 = Date.now();
    const data = reasonAboutQuery(query);
    return {
      ok: data.solved,
      data,
      ...(data.solved
        ? {}
        : {
            error: {
              code: 'REASON_UNSUPPORTED',
              message: data.error || 'Unable to compute deterministic result.',
              retryable: false,
            },
          }),
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'reason',
        provider: 'deterministic',
        modelUsed: 'xira-reason-math-v0.1',
        cached: false,
        latencyMs: Date.now() - t0,
        deterministicVerified: data.verified,
      },
    };
  }

  planNarration(params: Parameters<typeof buildVisualNarrationPlan>[0]): XiraResponseEnvelope<XiraVoiceNarrationPlan> {
    const t0 = Date.now();
    const plan = buildVisualNarrationPlan(params);
    return {
      ok: true,
      data: plan,
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'narration',
        provider: 'browser_web_speech',
        cached: false,
        latencyMs: Date.now() - t0,
        deterministicVerified: true,
      },
    };
  }

  async explainOrChat(params: {
    capability: 'chat' | 'explain' | 'assessment';
    userId: string;
    message: string;
    stepContext?: XiraStepVisualContext;
    adaptiveProfile?: XiraAdaptiveProfile;
    allowNetworkGrounding?: boolean;
  }): Promise<
    XiraResponseEnvelope<{
      reply: string;
      deterministicMath?: DeterministicReasonResult;
      groundedSources: Array<{ title: string; publisher: string; url?: string; license: string }>;
      routing: XiraRoutingDecision;
    }>
  > {
    const t0 = Date.now();
    const cleanMessage = scrubPii(params.message, 800);
    const conceptSlug = params.stepContext?.conceptSlug || 'general_inquiry';
    const conceptName = params.stepContext?.conceptName || cleanMessage.slice(0, 60);
    const routing = this.selectRouteForCapability(params.capability, { query: cleanMessage });
    const guidance =
      params.stepContext?.conceptSlug
        ? computePersonalizedGuidanceForConcept({
            userId: params.userId,
            conceptSlug: params.stepContext.conceptSlug,
            profile: params.adaptiveProfile,
          })
        : computeAdaptiveGuidance(params.adaptiveProfile);

    // 1. Check deterministic Reason engine first for math/equations/derivatives
    const mathAttempt = reasonAboutQuery(cleanMessage);
    const deterministicMath = mathAttempt.solved ? mathAttempt : undefined;

    // 2. Ground with XIRA Knowledge (strictly untrusted-boundary wrapped)
    const rag = await this.knowledge.retrieve(`${conceptName} ${cleanMessage}`, {
      topK: 3,
      allowNetwork: params.allowNetworkGrounding ?? false,
    });

    // 3. Lesson-isolated memory turns (never leaks across concepts!)
    const priorTurns = this.memory.getContextTurns(params.userId, conceptSlug, 3);
    const normMsg = cleanMessage.toLowerCase().replace(/\s+/g, ' ').trim();
    const stepKey = params.stepContext?.stepId || 'general';
    const isPersonal = priorTurns.length > 0 || Boolean(params.adaptiveProfile);
    // Strict private vs. public cache separation: personalized/history turns are ALWAYS user-scoped.
    const cacheKey = isPersonal
      ? `priv::${params.userId}::${params.capability}::${conceptSlug}::${stepKey}::${normMsg}`
      : `pub::${params.capability}::${conceptSlug}::${stepKey}::${guidance.effectiveDifficulty}::${normMsg}`;
    const inFlightKey = `${params.userId}::${cacheKey}`;

    const cachedHit = this.explainCache.get(cacheKey);
    if (cachedHit && cachedHit.expiresAt > Date.now()) {
      this.memory.recordTurn(params.userId, conceptSlug, { role: 'learner', stepId: stepKey, content: cleanMessage });
      this.memory.recordTurn(params.userId, conceptSlug, { role: 'xira', stepId: stepKey, content: cachedHit.reply });
      return {
        ok: true,
        data: {
          reply: cachedHit.reply,
          deterministicMath: cachedHit.deterministicMath,
          groundedSources: cachedHit.groundedSources,
          routing: cachedHit.routing,
        },
        meta: {
          product: XIRA_PRODUCT_INFO.productName,
          version: XIRA_PRODUCT_INFO.version,
          apiVersion: XIRA_PRODUCT_INFO.apiVersion,
          capability: params.capability,
          provider: cachedHit.provider,
          modelUsed: cachedHit.modelUsed,
          cached: true,
          latencyMs: Date.now() - t0,
          deterministicVerified: Boolean(cachedHit.deterministicMath),
        },
      };
    } else if (cachedHit) {
      this.explainCache.delete(cacheKey);
    }

    const existingInFlight = this.inFlightExplain.get(inFlightKey);
    if (existingInFlight) {
      return existingInFlight;
    }

    const runWork = async () => {
    const historyBlock = priorTurns.map((t) => `${t.role === 'learner' ? 'Learner' : 'XIRA'}: ${t.content}`).join('\n');

    const visualBlock = params.stepContext
      ? [
          `Active Concept: ${params.stepContext.conceptName} (Step ${params.stepContext.stepNumber}: ${params.stepContext.stepTitle})`,
          params.stepContext.learningObjective ? `Objective: ${params.stepContext.learningObjective}` : '',
          params.stepContext.theorySummary ? `Theory: ${params.stepContext.theorySummary}` : '',
          params.stepContext.keyIdea ? `Key Idea: ${params.stepContext.keyIdea}` : '',
          params.stepContext.visualKind
            ? `Smart Board Visual (${params.stepContext.visualKind}): ${params.stepContext.visualTitle || ''}`
            : '',
          params.stepContext.visualLabels?.length
            ? `Visible Diagram Labels: ${params.stepContext.visualLabels.join(', ')}`
            : '',
          params.stepContext.visualExplanation ? `How to Read Visual: ${params.stepContext.visualExplanation}` : '',
          params.stepContext.workedExampleSummary ? `Worked Example: ${params.stepContext.workedExampleSummary}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : '';

    const systemPrompt = `You are XIRA AI (${XIRA_PRODUCT_INFO.version}), an accurate, encouraging multimodal educational tutor inside XPEDITION.
${UNTRUSTED_INPUT_SECURITY_RULE}
${guidance.promptDirective}
Rules:
1. Stay strictly anchored to the active concept and Smart Board visual metadata provided. Never claim to visually inspect raw pixels if only structured visual metadata is provided.
2. If a deterministic calculation is provided below, quote its verified numeric answer faithfully and explain the reasoning clearly.
3. Never invent URLs or citations. If uncertain, state what is uncertain clearly.
4. Keep responses concise (under 150 words), clear, and directly helpful to the learner.`;

    const userPrompt = [
      visualBlock ? wrapUntrustedInput('active_classroom_context', visualBlock, 1400) : '',
      deterministicMath
        ? `VERIFIED DETERMINISTIC CALCULATION (${deterministicMath.kind}):\nResult: ${deterministicMath.resultText}\nSteps:\n${deterministicMath.steps.map((s) => `${s.stepNumber}. ${s.expression} (${s.explanation})`).join('\n')}`
        : '',
      rag.assembledContext,
      historyBlock ? wrapUntrustedInput('lesson_isolated_history', historyBlock, 600) : '',
      wrapUntrustedInput('learner_question', cleanMessage, 600),
    ]
      .filter(Boolean)
      .join('\n\n');

    // Attempt optional experimental XIRA SLM first ONLY when explicitly enabled, then fall back to orchestrator
    let replyText = '';
    let providerUsed = 'groq';
    let modelUsed: string | undefined;

    if (this.slmAdapter.isAvailable() && routing.preferredModelId === 'xira-frozen-qwen25-1.5b-base') {
      const slmRes = await this.slmAdapter.invoke({
        model: this.slmAdapter.getModels()[0],
        systemPrompt,
        userPrompt,
        json: false,
        temperature: 0.3,
        maxTokens: 450,
        timeoutMs: 12000,
      });
      if (slmRes.ok && slmRes.text) {
        replyText = slmRes.text.trim();
        providerUsed = 'xira_slm';
        modelUsed = this.slmAdapter.getModels()[0];
      }
    }

    if (!replyText) {
      const aiRes = await this.orchestrator.generate<string>({
        systemPrompt,
        userPrompt,
        json: false,
        temperature: 0.3,
        maxTokens: 450,
        route: `/api/xira/v1/${params.capability}`,
      });
      if (aiRes.ok && aiRes.text) {
        replyText = aiRes.text.trim();
        providerUsed = aiRes.provider;
        modelUsed = aiRes.modelUsed;
      } else if (deterministicMath) {
        // Honest graceful degradation: return verified deterministic math even if LLM providers are unavailable!
        replyText = `Deterministic result: ${deterministicMath.resultText}.\n${deterministicMath.steps.map((s) => `${s.stepNumber}. ${s.expression} — ${s.explanation}`).join('\n')}`;
        providerUsed = 'deterministic';
        modelUsed = 'xira-reason-math-v0.1';
      } else {
        return {
          ok: false,
          error: {
            code: aiRes.errorCode || 'ALL_PROVIDERS_UNAVAILABLE',
            message: aiRes.errorMessage || 'XIRA inference providers are temporarily unavailable. Please retry shortly.',
            retryable: true,
          },
          meta: {
            product: XIRA_PRODUCT_INFO.productName,
            version: XIRA_PRODUCT_INFO.version,
            apiVersion: XIRA_PRODUCT_INFO.apiVersion,
            capability: params.capability,
            provider: 'none',
            cached: false,
            latencyMs: Date.now() - t0,
          },
        };
      }
    }

    const groundedSources = rag.chunks.map((c) => ({
      title: c.title,
      publisher: c.publisher,
      url: c.url,
      license: c.license,
    }));

    // Bounded LRU insert (max 200 entries, 5-minute TTL)
    if (this.explainCache.size >= 200) {
      const oldestKey = this.explainCache.keys().next().value;
      if (oldestKey) this.explainCache.delete(oldestKey);
    }
    this.explainCache.set(cacheKey, {
      reply: replyText,
      deterministicMath,
      groundedSources,
      routing,
      provider: providerUsed,
      modelUsed,
      expiresAt: Date.now() + 5 * 60_000,
    });

    this.memory.recordTurn(params.userId, conceptSlug, {
      role: 'learner',
      stepId: params.stepContext?.stepId || 'general',
      content: cleanMessage,
    });
    this.memory.recordTurn(params.userId, conceptSlug, {
      role: 'xira',
      stepId: params.stepContext?.stepId || 'general',
      content: replyText,
    });

    return {
      ok: true,
      data: {
        reply: replyText,
        deterministicMath,
        groundedSources,
        routing,
      },
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: params.capability,
        provider: providerUsed,
        modelUsed,
        cached: false,
        latencyMs: Date.now() - t0,
        deterministicVerified: Boolean(deterministicMath),
      },
    };
    };

    const workPromise = runWork();
    this.inFlightExplain.set(inFlightKey, workPromise);
    try {
      return await workPromise;
    } finally {
      this.inFlightExplain.delete(inFlightKey);
    }
  }

  clearExplainCache(): void {
    this.explainCache.clear();
  }

  getStatus(): XiraResponseEnvelope<{
    product: typeof XIRA_PRODUCT_INFO;
    paidAiEnabled: boolean;
    sarvamTtsEnabled: boolean;
    health: ReturnType<AiOrchestrator['getHealth']>;
    slmAvailable: boolean;
    slmReleaseGatePassed: boolean;
    slmTelemetry: ReturnType<XiraSlmInferenceAdapter['getTelemetrySnapshot']>;
    frozenModelPolicy: {
      strategy: 'frozen_foundation_models_with_rag_and_tools';
      defaultProductionProviders: string[];
      pinnedBaseModel: string;
      pinnedBaseRevision: string;
      rejectedAdaptersBlocked: string[];
    };
    knowledgeIndex: ReturnType<XiraKnowledgeEngine['getIndexStats']>;
  }> {
    const t0 = Date.now();
    return {
      ok: true,
      data: {
        product: XIRA_PRODUCT_INFO,
        paidAiEnabled: process.env.PAID_AI_ENABLED === 'true',
        sarvamTtsEnabled: process.env.SARVAM_TTS_ENABLED === 'true',
        health: this.orchestrator.getHealth(),
        slmAvailable: this.slmAdapter.isAvailable(),
        slmReleaseGatePassed: this.slmAdapter.isReleaseGatePassed(),
        slmTelemetry: this.slmAdapter.getTelemetrySnapshot(),
        frozenModelPolicy: {
          strategy: 'frozen_foundation_models_with_rag_and_tools',
          defaultProductionProviders: ['groq', 'gemini'],
          pinnedBaseModel: XIRA_FROZEN_BASE_MODEL_ID,
          pinnedBaseRevision: XIRA_FROZEN_BASE_MODEL_REVISION,
          rejectedAdaptersBlocked: ['xira-slm-0.1', 'xira-slm-0.2'],
        },
        knowledgeIndex: this.knowledge.getIndexStats(),
      },
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'status',
        provider: 'deterministic',
        cached: false,
        latencyMs: Date.now() - t0,
        deterministicVerified: true,
      },
    };
  }

  getModels(): XiraResponseEnvelope<{ product: typeof XIRA_PRODUCT_INFO; models: XiraModelStatusView[] }> {
    const t0 = Date.now();
    return {
      ok: true,
      data: {
        product: XIRA_PRODUCT_INFO,
        models: listXiraModels(),
      },
      meta: {
        product: XIRA_PRODUCT_INFO.productName,
        version: XIRA_PRODUCT_INFO.version,
        apiVersion: XIRA_PRODUCT_INFO.apiVersion,
        capability: 'models',
        provider: 'deterministic',
        cached: false,
        latencyMs: Date.now() - t0,
        deterministicVerified: true,
      },
    };
  }
}

export const defaultXiraCore = new XiraCoreEngine();

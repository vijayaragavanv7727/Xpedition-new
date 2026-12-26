/**
 * XIRA AI — Versioned Reusable Educational Intelligence API (v1)
 *
 * Route: /api/xira/v1/[capability]
 * Supported capabilities:
 *   GET  /api/xira/v1/status      -> provider health, quota usage, product version
 *   GET  /api/xira/v1/models      -> registered models, licenses, evaluation status
 *   POST /api/xira/v1/chat        -> step-grounded multimodal contextual chat
 *   POST /api/xira/v1/explain     -> concept / diagram explanation with adaptive guidance
 *   POST /api/xira/v1/curriculum  -> concept understanding & adaptive curriculum planning
 *   POST /api/xira/v1/lesson      -> full universal lesson generation (curated/cache/staged)
 *   POST /api/xira/v1/visual-plan -> XIRA Vision visual planning + validation + optional OER
 *   POST /api/xira/v1/knowledge   -> XIRA Knowledge BM25 educational RAG retrieval
 *   POST /api/xira/v1/assessment  -> conceptual assessment explanation/check
 *   POST /api/xira/v1/narration   -> XIRA Voice visual-synchronized Buddy narration plan
 *   POST /api/xira/v1/reason      -> XIRA Reason deterministic math/algebra/calculus/matrix verifier
 *
 * Security: Fail-closed Supabase auth, per-learner rate limiting, 24 KB body limit,
 * PII scrubbing, strict capability allowlist, and versioned headers.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { defaultXiraCore } from '@/lib/xira/core';
import {
  defaultGenerativeImageJobManager,
} from '@/lib/xira/vision/generative/imageJobManager';
import { defaultGenerativeProviderRegistry } from '@/lib/xira/vision/generative/inferenceProviderRegistry';
import { buildStructuredPrompt } from '@/lib/xira/vision/generative/promptIntelligence';
import { routeXiraVisionRequest } from '@/lib/xira/vision/generative/visionRouter';
import { XIRA_PRODUCT_INFO, type XiraCapability } from '@/lib/xira/types';
import { computeScientificFormula, multiplyMatrices } from '@/lib/xira/reason/mathEngine';

export const runtime = 'nodejs';

const XIRA_HEADERS = {
  'X-XIRA-Product': XIRA_PRODUCT_INFO.productName,
  'X-XIRA-Version': XIRA_PRODUCT_INFO.version,
  'X-XIRA-API-Version': XIRA_PRODUCT_INFO.apiVersion,
  'Cache-Control': 'no-store',
};

const VALID_POST_CAPABILITIES = new Set<XiraCapability>([
  'chat',
  'explain',
  'curriculum',
  'lesson',
  'visual-plan',
  'multimedia',
  'vision-gen',
  'knowledge',
  'assessment',
  'narration',
  'reason',
  'adaptive',
]);

function jsonWithHeaders(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: XIRA_HEADERS });
}

export async function GET(
  request: Request,
  context: { params: { capability: string } }
) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse) return errorResponse;
  if (!user) return jsonWithHeaders({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Valid session required', retryable: false } }, 401);

  const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiChat);
  if (rateLimitResponse) return rateLimitResponse;

  const capability = String(context?.params?.capability || '').toLowerCase();
  if (capability === 'status') {
    return jsonWithHeaders(defaultXiraCore.getStatus(), 200);
  }
  if (capability === 'models') {
    return jsonWithHeaders(defaultXiraCore.getModels(), 200);
  }
  return jsonWithHeaders(
    {
      ok: false,
      error: {
        code: 'INVALID_CAPABILITY',
        message: `GET /api/xira/v1/${capability} is not supported. Use GET /status or /models, or POST a valid capability.`,
        retryable: false,
      },
    },
    400
  );
}

export async function POST(
  request: Request,
  context: { params: { capability: string } }
) {
  const { user, errorResponse } = await requireServerAuth(request);
  if (errorResponse) return errorResponse;
  if (!user) return jsonWithHeaders({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Valid session required', retryable: false } }, 401);

  const capability = String(context?.params?.capability || '').toLowerCase() as XiraCapability;
  if (!VALID_POST_CAPABILITIES.has(capability)) {
    return jsonWithHeaders(
      {
        ok: false,
        error: {
          code: 'INVALID_CAPABILITY',
          message: `Unsupported XIRA v1 capability "${capability}".`,
          retryable: false,
        },
      },
      400
    );
  }

  const limitBucket =
    capability === 'lesson' || capability === 'curriculum'
      ? API_RATE_LIMITS.aiLesson
      : API_RATE_LIMITS.aiChat;
  const rateLimitResponse = await enforceRateLimits(user.id, limitBucket);
  if (rateLimitResponse) return rateLimitResponse;

  const parsed = await readJsonBodyWithLimit(request, 24 * 1024);
  if (!parsed.ok) {
    return jsonWithHeaders({ ok: false, error: { code: 'INVALID_BODY', message: parsed.error, retryable: false } }, parsed.status);
  }
  const body = (parsed.value && typeof parsed.value === 'object' ? parsed.value : {}) as Record<string, any>;

  try {
    switch (capability) {
      case 'reason': {
        if (body.matrixA && body.matrixB && Array.isArray(body.matrixA) && Array.isArray(body.matrixB)) {
          const t0 = Date.now();
          const res = multiplyMatrices(body.matrixA, body.matrixB);
          return jsonWithHeaders(
            {
              ok: res.solved,
              data: res,
              meta: {
                product: XIRA_PRODUCT_INFO.productName,
                version: XIRA_PRODUCT_INFO.version,
                apiVersion: XIRA_PRODUCT_INFO.apiVersion,
                capability: 'reason',
                provider: 'deterministic',
                modelUsed: 'xira-reason-math-v0.1',
                cached: false,
                latencyMs: Date.now() - t0,
                deterministicVerified: res.verified,
              },
            },
            res.solved ? 200 : 422
          );
        }
        if (body.formulaId && body.variables && typeof body.variables === 'object') {
          const allowedFormulas = new Set([
            'newtons_second_law',
            'kinetic_energy',
            'ohms_law',
            'gradient_descent_step',
            'binary_search_steps',
          ]);
          if (!allowedFormulas.has(String(body.formulaId))) {
            return jsonWithHeaders({ ok: false, error: { code: 'INVALID_FORMULA', message: 'Unsupported formulaId', retryable: false } }, 400);
          }
          const t0 = Date.now();
          const res = computeScientificFormula(body.formulaId, body.variables);
          return jsonWithHeaders(
            {
              ok: res.solved,
              data: res,
              meta: {
                product: XIRA_PRODUCT_INFO.productName,
                version: XIRA_PRODUCT_INFO.version,
                apiVersion: XIRA_PRODUCT_INFO.apiVersion,
                capability: 'reason',
                provider: 'deterministic',
                modelUsed: 'xira-reason-math-v0.1',
                cached: false,
                latencyMs: Date.now() - t0,
                deterministicVerified: res.verified,
              },
            },
            res.solved ? 200 : 422
          );
        }
        const expr = String(body.query || body.expression || '').trim();
        if (!expr) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_QUERY', message: 'Provide query or expression.', retryable: false } }, 400);
        }
        const env = defaultXiraCore.reason(expr);
        return jsonWithHeaders(env, env.ok ? 200 : 422);
      }

      case 'knowledge': {
        const q = String(body.query || '').trim();
        if (!q) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_QUERY', message: 'Provide query.', retryable: false } }, 400);
        }
        const env = await defaultXiraCore.retrieveKnowledge(q, {
          subject: typeof body.subject === 'string' ? body.subject : undefined,
          topK: typeof body.topK === 'number' ? body.topK : 4,
          allowNetwork: body.allowNetwork !== false,
        });
        return jsonWithHeaders(env, 200);
      }

      case 'visual-plan': {
        const conceptName = String(body.conceptName || body.query || '').trim();
        const stepTitle = String(body.stepTitle || conceptName).trim();
        if (!conceptName) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_CONCEPT', message: 'Provide conceptName.', retryable: false } }, 400);
        }
        const env = await defaultXiraCore.planAndResolveVisual({
          conceptSlug: String(body.conceptSlug || conceptName).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
          conceptName,
          subject: String(body.subject || 'General'),
          stepId: String(body.stepId || 'step_1'),
          stepNumber: Number(body.stepNumber) || 1,
          stepTitle,
          learningObjective: typeof body.learningObjective === 'string' ? body.learningObjective : undefined,
          conciseTheory: typeof body.conciseTheory === 'string' ? body.conciseTheory : undefined,
          keyIdea: typeof body.keyIdea === 'string' ? body.keyIdea : undefined,
          difficulty: ['beginner', 'intermediate', 'advanced'].includes(body.difficulty) ? body.difficulty : 'intermediate',
          isCurated: Boolean(body.isCurated),
          existingVisualSpec: body.visualSpec,
          formulaSnippet: typeof body.formulaSnippet === 'string' ? body.formulaSnippet : undefined,
          allowWikimediaRetrieval: body.allowWikimediaRetrieval === true && process.env.XIRA_WIKIMEDIA_ENABLED !== 'false',
        });
        return jsonWithHeaders(env, 200);
      }

      case 'multimedia': {
        const conceptName = String(body.conceptName || body.query || '').trim();
        const stepTitle = String(body.stepTitle || conceptName).trim();
        if (!conceptName) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_CONCEPT', message: 'Provide conceptName.', retryable: false } }, 400);
        }
        const env = await defaultXiraCore.resolveStepMultimedia(
          {
            userId: user.id,
            conceptSlug: String(body.conceptSlug || conceptName).toLowerCase().replace(/[^a-z0-9_]/g, '_'),
            conceptName,
            subject: String(body.subject || 'General'),
            stepId: String(body.stepId || 'step_1'),
            stepNumber: Number(body.stepNumber) || 1,
            stepTitle,
            stepStage: typeof body.stepStage === 'string' ? body.stepStage : undefined,
            learningObjective: typeof body.learningObjective === 'string' ? body.learningObjective : undefined,
            conciseTheory: typeof body.conciseTheory === 'string' ? body.conciseTheory : undefined,
            difficulty: ['beginner', 'intermediate', 'advanced'].includes(body.difficulty) ? body.difficulty : undefined,
            language: ['english', 'tanglish', 'tamil'].includes(body.language) ? body.language : undefined,
          },
          {
            allowNetwork: body.allowNetwork !== false,
            bypassCache: Boolean(body.bypassCache),
          }
        );
        return jsonWithHeaders(env, 200);
      }

      case 'vision-gen': {
        const t0 = Date.now();
        const action = String(body.action || 'status').trim().toLowerCase();
        const wrapGen = (ok: boolean, data: unknown, error?: { code: string; message: string }, status = 200) =>
          jsonWithHeaders(
            {
              ok,
              ...(ok ? { data } : { error: { code: error?.code || 'VISION_GEN_ERROR', message: error?.message || 'Generative image request failed', retryable: false } }),
              meta: {
                product: XIRA_PRODUCT_INFO.productName,
                version: XIRA_PRODUCT_INFO.version,
                apiVersion: XIRA_PRODUCT_INFO.apiVersion,
                capability: 'vision-gen',
                provider: defaultGenerativeProviderRegistry.getActiveProvider().providerId,
                modelUsed: 'xira-vision-generative-v0.1',
                cached: false,
                latencyMs: Date.now() - t0,
                deterministicVerified: true,
              },
            },
            status
          );

        switch (action) {
          case 'status':
          case 'models':
            return wrapGen(true, defaultGenerativeProviderRegistry.getStatusSnapshot(), undefined, 200);
          case 'route': {
            const q = String(body.query || body.prompt || '').trim();
            if (!q) return wrapGen(false, undefined, { code: 'MISSING_QUERY', message: 'Provide query or prompt.' }, 400);
            const decision = routeXiraVisionRequest({
              query: q,
              conceptSlug: typeof body.conceptSlug === 'string' ? body.conceptSlug : undefined,
              subject: typeof body.subject === 'string' ? body.subject : undefined,
              stepTitle: typeof body.stepTitle === 'string' ? body.stepTitle : undefined,
              hasUploadedImage: Boolean(body.hasUploadedImage),
              hasEditInstruction: Boolean(body.hasEditInstruction),
              hasReferenceImage: Boolean(body.hasReferenceImage),
              hasMask: Boolean(body.hasMask),
              wantsEnhancement: Boolean(body.wantsEnhancement),
              wantsOriginalGeneration: Boolean(body.wantsOriginalGeneration),
              generativeProviderState: defaultGenerativeProviderRegistry.getActiveProvider().getState(),
            });
            return wrapGen(true, decision, undefined, 200);
          }
          case 'prompt_plan': {
            const prompt = String(body.prompt || '').trim();
            if (!prompt) return wrapGen(false, undefined, { code: 'MISSING_PROMPT', message: 'Provide prompt.' }, 400);
            const plan = buildStructuredPrompt({
              prompt,
              negativePrompt: typeof body.negativePrompt === 'string' ? body.negativePrompt : undefined,
              stylePreference: typeof body.stylePreference === 'string' ? body.stylePreference : undefined,
              qualityPreference: ['draft', 'balanced', 'high'].includes(body.qualityPreference) ? body.qualityPreference : 'balanced',
              intent: body.intent === 'educational' ? 'educational' : 'general',
              verifiedLessonFacts: Array.isArray(body.verifiedLessonFacts) ? body.verifiedLessonFacts.slice(0, 6).map(String) : undefined,
            });
            return wrapGen(true, plan, undefined, 200);
          }
          case 'imagine': {
            const prompt = String(body.prompt || '').trim();
            const ik = String(body.idempotencyKey || `img_${Date.now()}`).trim();
            const out = await defaultGenerativeImageJobManager.submitImagineJob({
              userId: user.id,
              idempotencyKey: ik,
              request: {
                prompt,
                negativePrompt: typeof body.negativePrompt === 'string' ? body.negativePrompt : undefined,
                resolutionPreset: body.resolutionPreset,
                seed: typeof body.seed === 'number' ? body.seed : undefined,
                stylePreference: typeof body.stylePreference === 'string' ? body.stylePreference : undefined,
                qualityPreference: ['draft', 'balanced', 'high'].includes(body.qualityPreference) ? body.qualityPreference : 'balanced',
                intent: body.intent === 'educational' ? 'educational' : 'general',
                modelId: typeof body.modelId === 'string' ? body.modelId : undefined,
                conceptSlug: typeof body.conceptSlug === 'string' ? body.conceptSlug : undefined,
                lessonStepId: typeof body.lessonStepId === 'string' ? body.lessonStepId : undefined,
              },
            });
            if (!out.ok) return wrapGen(false, undefined, { code: out.errorCode || 'INVALID_REQUEST', message: out.errorMessage || 'Rejected' }, 400);
            const httpStatus = out.job?.status === 'completed' ? 200 : 503;
            return wrapGen(out.job?.status === 'completed', out, out.job?.status === 'completed' ? undefined : { code: out.job?.errorCode || 'PROVIDER_UNAVAILABLE', message: out.job?.errorMessage || 'Generative provider unavailable' }, httpStatus);
          }
          case 'edit': {
            const ik = String(body.idempotencyKey || `edit_${Date.now()}`).trim();
            const out = await defaultGenerativeImageJobManager.submitEditJob({
              userId: user.id,
              idempotencyKey: ik,
              request: {
                instruction: String(body.instruction || ''),
                operation: body.operation || 'natural_language_edit',
                sourceImageRef: String(body.sourceImageRef || ''),
                maskImageRef: typeof body.maskImageRef === 'string' ? body.maskImageRef : undefined,
                preserveUneditedRegions: body.preserveUneditedRegions !== false,
                strength: typeof body.strength === 'number' ? body.strength : 0.65,
              },
            });
            if (!out.ok) return wrapGen(false, undefined, { code: out.errorCode || 'INVALID_EDIT', message: out.errorMessage || 'Rejected' }, 400);
            return wrapGen(false, out, { code: out.job?.errorCode || 'PROVIDER_UNAVAILABLE', message: out.job?.errorMessage || 'Edit provider disabled/unavailable' }, 503);
          }
          case 'job_status': {
            const jobId = String(body.jobId || '').trim();
            const job = defaultGenerativeImageJobManager.getJobForUser(user.id, jobId);
            if (!job) return wrapGen(false, undefined, { code: 'JOB_NOT_FOUND', message: 'Job not found for authenticated user.' }, 404);
            return wrapGen(true, job, undefined, 200);
          }
          case 'cancel_job': {
            const jobId = String(body.jobId || '').trim();
            const res = defaultGenerativeImageJobManager.cancelJob(user.id, jobId);
            if (!res.ok) return wrapGen(false, undefined, { code: 'CANCEL_FAILED', message: res.error || 'Unable to cancel' }, 400);
            return wrapGen(true, res, undefined, 200);
          }
          default:
            return wrapGen(false, undefined, { code: 'INVALID_ACTION', message: 'Supported actions: status, models, route, prompt_plan, imagine, edit, job_status, cancel_job.' }, 400);
        }
      }

      case 'narration': {
        const stepTitle = String(body.stepTitle || '').trim();
        if (!stepTitle) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_STEP', message: 'Provide stepTitle.', retryable: false } }, 400);
        }
        const env = defaultXiraCore.planNarration({
          conceptSlug: String(body.conceptSlug || 'concept'),
          stepId: String(body.stepId || 'step_1'),
          stepTitle,
          buddyDialogue: String(body.buddyDialogue || ''),
          keyIdea: typeof body.keyIdea === 'string' ? body.keyIdea : undefined,
          workedExample: body.workedExample,
          visualSpec: body.visualSpec,
          language: ['english', 'tanglish', 'tamil'].includes(body.language) ? body.language : 'english',
        });
        return jsonWithHeaders(env, 200);
      }

      case 'curriculum': {
        const q = String(body.query || '').trim();
        if (!q) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_QUERY', message: 'Provide query.', retryable: false } }, 400);
        }
        const t0 = Date.now();
        const understanding = defaultXiraCore.understand(
          q,
          ['beginner', 'intermediate', 'advanced'].includes(body.difficulty) ? body.difficulty : undefined
        );
        return jsonWithHeaders(
          {
            ok: understanding.status !== 'rejected',
            data: understanding,
            meta: {
              product: XIRA_PRODUCT_INFO.productName,
              version: XIRA_PRODUCT_INFO.version,
              apiVersion: XIRA_PRODUCT_INFO.apiVersion,
              capability: 'curriculum',
              provider: 'deterministic',
              cached: false,
              latencyMs: Date.now() - t0,
              deterministicVerified: true,
            },
          },
          understanding.status === 'rejected' ? 400 : 200
        );
      }

      case 'lesson': {
        const q = String(body.query || '').trim();
        if (!q) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_QUERY', message: 'Provide query.', retryable: false } }, 400);
        }
        const env = await defaultXiraCore.generateLesson({
          query: q,
          userId: user.id,
          difficulty: ['beginner', 'intermediate', 'advanced'].includes(body.difficulty) ? body.difficulty : undefined,
          language: ['english', 'tanglish', 'tamil'].includes(body.language) ? body.language : 'english',
          adaptiveProfile: body.adaptiveProfile,
          skipClarification: Boolean(body.skipClarification),
          allowNetworkGrounding: body.allowNetworkGrounding !== false,
          bypassCache: Boolean(body.bypassCache),
        });
        const status = env.ok ? 200 : env.error?.code === 'REJECTED_QUERY' ? 400 : 503;
        return jsonWithHeaders(env, status);
      }

      case 'adaptive': {
        const t0 = Date.now();
        const action = String(body.action || '').trim().toLowerCase();
        const wrapAdaptive = (ok: boolean, data: unknown, error?: { code: string; message: string }, status = 200) =>
          jsonWithHeaders(
            {
              ok,
              ...(ok ? { data } : { error: { code: error?.code || 'ADAPTIVE_ERROR', message: error?.message || 'Adaptive request failed', retryable: false } }),
              meta: {
                product: XIRA_PRODUCT_INFO.productName,
                version: XIRA_PRODUCT_INFO.version,
                apiVersion: XIRA_PRODUCT_INFO.apiVersion,
                capability: 'adaptive',
                provider: 'deterministic',
                modelUsed: 'xira-adaptive-bkt-v0.1',
                cached: false,
                latencyMs: Date.now() - t0,
                deterministicVerified: true,
              },
            },
            status
          );

        switch (action) {
          case 'ingest_evidence': {
            const res = defaultXiraCore.adaptive.ingestClientEvidence(user.id, body as any);
            if (!res.ok) {
              return wrapAdaptive(false, undefined, { code: res.errorCode || 'INVALID_EVIDENCE', message: res.errorMessage || 'Invalid learning evidence' }, 400);
            }
            return wrapAdaptive(true, res, undefined, 200);
          }
          case 'get_mastery': {
            const slug = String(body.conceptSlug || '').trim();
            if (!slug) return wrapAdaptive(false, undefined, { code: 'MISSING_CONCEPT', message: 'conceptSlug is required' }, 400);
            return wrapAdaptive(true, defaultXiraCore.adaptive.getConceptMastery(user.id, slug), undefined, 200);
          }
          case 'list_mastery': {
            return wrapAdaptive(true, defaultXiraCore.adaptive.listLearnerMastery(user.id), undefined, 200);
          }
          case 'check_prerequisites': {
            const slug = String(body.conceptSlug || '').trim();
            if (!slug) return wrapAdaptive(false, undefined, { code: 'MISSING_CONCEPT', message: 'conceptSlug is required' }, 400);
            return wrapAdaptive(true, defaultXiraCore.adaptive.checkPrerequisites(user.id, slug), undefined, 200);
          }
          case 'next_question': {
            const slug = String(body.conceptSlug || '').trim();
            if (!slug) return wrapAdaptive(false, undefined, { code: 'MISSING_CONCEPT', message: 'conceptSlug is required' }, 400);
            const q = defaultXiraCore.adaptive.getNextQuestion({
              userId: user.id,
              conceptSlug: slug,
              excludeQuestionIds: Array.isArray(body.excludeQuestionIds) ? body.excludeQuestionIds.slice(0, 50).map(String) : undefined,
            });
            if (!q) return wrapAdaptive(false, undefined, { code: 'NO_VERIFIED_QUESTIONS', message: `No verified adaptive assessment items available yet for "${slug}".` }, 404);
            return wrapAdaptive(true, q, undefined, 200);
          }
          case 'request_hint': {
            const slug = String(body.conceptSlug || '').trim();
            const qid = String(body.questionId || '').trim();
            const ik = String(body.idempotencyKey || `hint_${qid}_${Date.now()}`).trim();
            const out = defaultXiraCore.adaptive.requestHint({ userId: user.id, conceptSlug: slug, questionId: qid, idempotencyKey: ik });
            if (!out.ok) return wrapAdaptive(false, undefined, { code: 'HINT_UNAVAILABLE', message: out.errorMessage || 'Hint unavailable' }, 404);
            return wrapAdaptive(true, out, undefined, 200);
          }
          case 'submit_answer': {
            const qid = String(body.questionId || '').trim();
            const ik = String(body.idempotencyKey || '').trim();
            if (!qid || !ik) {
              return wrapAdaptive(false, undefined, { code: 'MISSING_FIELDS', message: 'questionId and idempotencyKey are required' }, 400);
            }
            const graded = defaultXiraCore.adaptive.submitAssessmentAnswer({
              userId: user.id,
              questionId: qid,
              submittedAnswer: body.submittedAnswer,
              idempotencyKey: ik,
              hintsUsed: typeof body.hintsUsed === 'number' ? body.hintsUsed : 0,
              responseTimeMs: typeof body.responseTimeMs === 'number' ? body.responseTimeMs : undefined,
            });
            if (!graded.ok) {
              return wrapAdaptive(false, undefined, { code: graded.errorCode || 'GRADING_FAILED', message: graded.errorMessage || 'Grading failed' }, 400);
            }
            return wrapAdaptive(true, graded, undefined, 200);
          }
          case 'revision_queue': {
            const cap = typeof body.dailyCap === 'number' ? body.dailyCap : undefined;
            return wrapAdaptive(true, defaultXiraCore.adaptive.getRevisionQueue(user.id, undefined, cap), undefined, 200);
          }
          case 'get_recommendations': {
            const recs = defaultXiraCore.adaptive.getRecommendations({
              userId: user.id,
              targetGoalConceptSlug: typeof body.targetGoalConceptSlug === 'string' ? body.targetGoalConceptSlug : undefined,
              preferredSubjects: Array.isArray(body.preferredSubjects) ? body.preferredSubjects.slice(0, 8).map(String) : undefined,
              recentShownConceptSlugs: Array.isArray(body.recentShownConceptSlugs) ? body.recentShownConceptSlugs.slice(0, 12).map(String) : undefined,
              limit: typeof body.limit === 'number' ? body.limit : 5,
            });
            return wrapAdaptive(true, { recommendations: recs }, undefined, 200);
          }
          case 'personalization_overlay': {
            const slug = String(body.conceptSlug || '').trim();
            if (!slug) return wrapAdaptive(false, undefined, { code: 'MISSING_CONCEPT', message: 'conceptSlug is required' }, 400);
            const overlay = defaultXiraCore.adaptive.buildPersonalizationOverlay({
              userId: user.id,
              conceptSlug: slug,
              requestedDifficulty: ['beginner', 'intermediate', 'advanced'].includes(body.difficulty) ? body.difficulty : undefined,
            });
            return wrapAdaptive(true, overlay, undefined, 200);
          }
          default:
            return wrapAdaptive(
              false,
              undefined,
              {
                code: 'INVALID_ADAPTIVE_ACTION',
                message: 'Supported actions: ingest_evidence, get_mastery, list_mastery, check_prerequisites, next_question, request_hint, submit_answer, revision_queue, get_recommendations, personalization_overlay.',
              },
              400
            );
        }
      }

      case 'chat':
      case 'explain':
      case 'assessment': {
        const msg = String(body.message || body.query || '').trim();
        if (!msg) {
          return jsonWithHeaders({ ok: false, error: { code: 'MISSING_MESSAGE', message: 'Provide message or query.', retryable: false } }, 400);
        }
        const env = await defaultXiraCore.explainOrChat({
          capability,
          userId: user.id,
          message: msg,
          stepContext: body.stepContext,
          adaptiveProfile: body.adaptiveProfile,
          allowNetworkGrounding: body.allowNetworkGrounding === true,
        });
        return jsonWithHeaders(env, env.ok ? 200 : 503);
      }
    }
  } catch (err: any) {
    return jsonWithHeaders(
      {
        ok: false,
        error: {
          code: 'XIRA_INTERNAL_ERROR',
          message: String(err?.message || 'Unexpected XIRA API failure'),
          retryable: true,
        },
      },
      500
    );
  }
}

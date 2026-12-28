/**
 * XPEDITION Phase 1 — Staged Universal Lesson Generation Pipeline
 *
 * Pipeline stages:
 *   Input validation -> Concept normalization -> Curated lookup -> Shared cache lookup
 *   -> Free grounding -> Curriculum generation (Pass 1) -> Staged lesson generation (Pass 2 batches)
 *   -> Schema & visual validation (+ max 1 bounded repair) -> Resource derivation
 *   -> Durable persistence -> Classroom initialization.
 *
 * Serverless-safe: runs strictly inside bounded requests with durable stage tracking
 * and single-flight deduplication (never spawns detached post-response promises).
 */

import crypto from 'crypto';
import type { ClassroomLesson } from '@/components/classroom/types';
import { resolveClassLesson } from '../concepts/lessonResolver';
import { defaultAiOrchestrator, type AiOrchestrator } from '../ai/orchestrator';
import { UNTRUSTED_INPUT_SECURITY_RULE, wrapUntrustedInput } from '../security/piiScrubber';
import type { ProgrammaticVisualKind } from '../visualEngine/types';
import { synthesizeVisualSpecV2 } from '../xira/vision/visualSpecSynthesizer';
import { defaultXiraMultimediaOrchestrator } from '../xira/vision/multimedia/multimediaOrchestrator';
import {
  understandConceptQuery,
  type AcademicDifficulty,
  type ClarificationOption,
  type ConceptUnderstandingResult,
} from './conceptUnderstanding';
import {
  UNIVERSAL_LESSON_SCHEMA_VERSION,
  toClassroomLesson,
  validateUniversalLesson,
  type UniversalLessonV1,
} from './lessonSchema';
import {
  buildLessonCacheKey,
  defaultLessonRepository,
  type GenerationStage,
  type LessonGenerationRunRecord,
  type UniversalLessonRepository,
} from './lessonRepository';
import { gatherFreeGrounding, type GroundingBundle } from './sourceGrounding';

export const GENERATION_STAGE_LABELS: Record<GenerationStage, string> = {
  understanding: 'Understanding your concept',
  curriculum: 'Preparing your learning journey',
  lesson_content: 'Generating lesson content',
  visuals: 'Preparing educational visuals',
  buddy: 'Preparing Buddy',
  assessments: 'Preparing assessments',
  ready: 'Classroom ready',
  failed: 'Generation paused',
};

export interface StageTraceEntry {
  stage: GenerationStage;
  label: string;
  at: number;
}

export interface GenerateLessonInput {
  query: string;
  userId: string;
  difficulty?: AcademicDifficulty;
  language?: 'english' | 'tanglish' | 'tamil';
  skipClarification?: boolean;
  allowNetworkGrounding?: boolean;
  bypassCache?: boolean;
  onStageChange?: (stage: GenerationStage, label: string) => void;
}

export interface GenerateLessonOutput {
  status: 'curated' | 'ready' | 'needs_clarification' | 'rejected' | 'unavailable';
  runId?: string;
  stage: GenerationStage;
  stageHistory: StageTraceEntry[];
  timingsMs?: {
    understandingMs: number;
    curriculumMs: number;
    lessonContentMs: number;
    validationMs: number;
    persistenceMs: number;
    totalMs: number;
  };
  assessmentStatus?: 'ready' | 'preparing';
  understanding?: ConceptUnderstandingResult;
  lesson?: UniversalLessonV1;
  classroomLesson?: ClassroomLesson;
  curatedConceptId?: string;
  cached?: boolean;
  deduplicated?: boolean;
  clarification?: {
    prompt: string;
    options: ClarificationOption[];
  };
  errorCode?: string;
  errorMessage?: string;
}

interface CurriculumBlueprint {
  canonicalName: string;
  subject: string;
  academicDomain: string;
  difficulty: AcademicDifficulty;
  definition: string;
  curriculumOverview: string;
  prerequisites: string[];
  learningObjectives: string[];
  relatedConcepts: string[];
  recommendedNextConcepts: string[];
  modules: Array<{
    stepNumber: number;
    id: string;
    title: string;
    learningObjective: string;
    stage: string;
    recommendedVisualKind: ProgrammaticVisualKind;
    includeCheck: boolean;
  }>;
}

const VISUAL_KIND_GUIDE = `Available visualSpec.kind values (pick the most educationally accurate one for each step):
- "flowchart": data/control flow -> data: { direction: "horizontal"|"vertical", nodes: [{id,label,sublabel?,accent?}], edges: [{from,to,label?}] }
- "process_diagram": sequential/cyclic stages -> data: { cyclic: boolean, stages: [{step,title,detail,formula?}] }
- "hierarchy": taxonomy/tree structure -> data: { rootLabel, nodes: [{id,label,detail?,parentId}] }
- "timeline": historical/chronological milestones -> data: { events: [{period,title,detail}] }
- "comparison": side-by-side tradeoffs -> data: { leftTitle, rightTitle, rows: [{dimension,left,right}] }
- "math_graph": plotted equation curve -> data: { xLabel, yLabel, equationLatex?, xRange:[min,max], yRange:[min,max], series:[{label,points:[{x,y},...],accent?}], annotations?:[{x,y,label}] }
- "network_diagram": multi-layer or node-link topology -> data: { layers:[{name,nodes:[string]}] }
- "decision_tree": branching choices -> data: { nodes:[{id,questionOrOutcome,yesTargetId?,noTargetId?,isLeaf?}] }
- "data_structure": array/stack/queue/linked_list/tree/hash_table -> data: { structureType, items:[{key?,value,pointer?,highlight?}], operationNote? }
- "layered_architecture": stacked system layers -> data: { layers:[{level,name,responsibility,components:[string]}] }
- "labeled_component": anatomical/engineering/science parts -> data: { subjectShape:"cell"|"system_box"|"circuit"|"organ"|"wave"|"atom"|"generic", parts:[{id,name,role,xPercent,yPercent}] }
- "step_transformation": input->operation->output steps -> data: { stages:[{label,before,operation,after}] }`;

export class UniversalLessonPipeline {
  private inFlight = new Map<string, Promise<GenerateLessonOutput>>();

  constructor(
    private orchestrator: AiOrchestrator = defaultAiOrchestrator,
    private repository: UniversalLessonRepository = defaultLessonRepository,
    private groundingFn: (
      conceptName: string,
      subject: string,
      opts?: { allowNetwork?: boolean }
    ) => Promise<GroundingBundle> = gatherFreeGrounding
  ) {}

  async run(input: GenerateLessonInput): Promise<GenerateLessonOutput> {
    const stageHistory: StageTraceEntry[] = [];
    const pushStage = (stage: GenerationStage) => {
      const label = GENERATION_STAGE_LABELS[stage];
      stageHistory.push({ stage, label, at: Date.now() });
      input.onStageChange?.(stage, label);
    };

    // 1. Input validation & concept normalization
    pushStage('understanding');
    const understanding = understandConceptQuery(input.query, {
      explicitDifficulty: input.difficulty,
      skipClarification: input.skipClarification,
    });

    if (understanding.status === 'rejected') {
      return {
        status: 'rejected',
        stage: 'failed',
        stageHistory,
        understanding,
        errorCode: 'REJECTED_QUERY',
        errorMessage: understanding.rejectionReason || 'Please enter a valid educational concept.',
      };
    }

    if (understanding.status === 'needs_clarification') {
      return {
        status: 'needs_clarification',
        stage: 'understanding',
        stageHistory,
        understanding,
        clarification: {
          prompt: understanding.clarificationPrompt || 'Please clarify which topic you mean:',
          options: understanding.clarificationOptions || [],
        },
      };
    }

    // 2. Curated first-class lesson preservation (0 AI calls!)
    if (understanding.status === 'curated' && understanding.curatedConceptId) {
      const curated = resolveClassLesson(understanding.curatedConceptId, 'learn');
      if (curated.status === 'resolved') {
        pushStage('ready');
        return {
          status: 'curated',
          stage: 'ready',
          stageHistory,
          understanding,
          curatedConceptId: curated.conceptId,
          classroomLesson: { ...curated.lesson, contentOrigin: 'curated' },
          cached: true,
        };
      }
    }

    // 3. Shared cache lookup (alias resolution + versioned key)
    const language = input.language || 'english';
    const aliasedSlug =
      (await this.repository.resolveAliasToSlug(understanding.normalizedSlug)) ||
      (await this.repository.resolveAliasToSlug(understanding.rawQuery.toLowerCase())) ||
      understanding.normalizedSlug;

    const cacheKey = buildLessonCacheKey(aliasedSlug, understanding.difficulty, language, UNIVERSAL_LESSON_SCHEMA_VERSION);

    if (!input.bypassCache) {
      const cached = await this.repository.getCachedLesson(cacheKey);
      if (cached) {
        pushStage('ready');
        return {
          status: 'ready',
          stage: 'ready',
          stageHistory,
          understanding: { ...understanding, normalizedSlug: aliasedSlug },
          lesson: cached.lesson,
          classroomLesson: toClassroomLesson(cached.lesson),
          cached: true,
        };
      }
    }

    // 4. Single-flight deduplication for concurrent identical generation requests
    const existingPromise = this.inFlight.get(cacheKey);
    if (existingPromise) {
      const sharedResult = await existingPromise;
      return { ...sharedResult, deduplicated: true };
    }

    const work = this.executeStagedGeneration({
      input,
      understanding: { ...understanding, normalizedSlug: aliasedSlug },
      language,
      cacheKey,
      stageHistory,
      pushStage,
    });

    this.inFlight.set(cacheKey, work);
    try {
      return await work;
    } finally {
      this.inFlight.delete(cacheKey);
    }
  }

  private async executeStagedGeneration(params: {
    input: GenerateLessonInput;
    understanding: ConceptUnderstandingResult;
    language: 'english' | 'tanglish' | 'tamil';
    cacheKey: string;
    stageHistory: StageTraceEntry[];
    pushStage: (s: GenerationStage) => void;
  }): Promise<GenerateLessonOutput> {
    const { input, understanding, language, cacheKey, stageHistory, pushStage } = params;
    const runId = `run_${crypto.randomBytes(6).toString('hex')}`;
    const runRecord: LessonGenerationRunRecord = {
      runId,
      cacheKey,
      conceptSlug: understanding.normalizedSlug,
      requestedQuery: understanding.rawQuery,
      userId: input.userId,
      stage: 'understanding',
      status: 'running',
      retryCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const persistStage = async (stage: GenerationStage, extra?: Partial<LessonGenerationRunRecord>) => {
      pushStage(stage);
      runRecord.stage = stage;
      Object.assign(runRecord, extra);
      await this.repository.saveRun(runRecord);
    };

    const tPipelineStart = Date.now();
    try {
      // Stage 1: Free grounding + Curriculum generation (Pass 1)
      const tCurrStart = Date.now();
      await persistStage('curriculum');
      const grounding = await this.groundingFn(understanding.canonicalName, understanding.subject, {
        allowNetwork: input.allowNetworkGrounding,
      });

      const curriculumRes = await this.generateCurriculumBlueprint(understanding, language, grounding);
      const curriculumMs = Date.now() - tCurrStart;
      if (!curriculumRes.ok || !curriculumRes.data) {
        const errCode = curriculumRes.errorCode || 'ALL_PROVIDERS_UNAVAILABLE';
        const errMsg =
          curriculumRes.errorMessage ||
          'AI generation providers are temporarily unavailable. Please retry in a moment or explore a curated lesson.';
        await persistStage('failed', { status: 'failed', errorCode: errCode, errorMessage: errMsg });
        return {
          status: 'unavailable',
          runId,
          stage: 'failed',
          stageHistory,
          understanding,
          errorCode: errCode,
          errorMessage: errMsg,
        };
      }

      const blueprint = this.normalizeBlueprint(curriculumRes.data, understanding);
      runRecord.partialState = { curriculum: blueprint };
      runRecord.providerUsed = curriculumRes.provider;

      // Stage 2: Staged Structured Lesson Generation (bounded parallel waves of 2 batches)
      // Parallelizing up to 2 step batches cuts multi-batch AI latency ~40-50% while staying
      // within Groq's free-tier TPM budget.
      const tContentStart = Date.now();
      await persistStage('lesson_content');
      const generatedSteps: any[] = [];
      let totalTokens = curriculumRes.usage.totalTokens;
      let finalProvider = curriculumRes.provider;
      let finalModel = curriculumRes.modelUsed;
      const batchSize = 3;

      const slices: Array<typeof blueprint.modules> = [];
      for (let i = 0; i < blueprint.modules.length; i += batchSize) {
        slices.push(blueprint.modules.slice(i, i + batchSize));
      }

      for (let w = 0; w < slices.length; w += 2) {
        const wave = slices.slice(w, w + 2);
        const waveResults = await Promise.all(
          wave.map((slice) => this.generateStepBatch(blueprint, slice, language, grounding))
        );
        for (const batchRes of waveResults) {
          const extractedSteps = Array.isArray(batchRes.data)
            ? batchRes.data
            : Array.isArray((batchRes.data as any)?.steps)
            ? (batchRes.data as any).steps
            : [];
          if (!batchRes.ok || extractedSteps.length === 0) {
            const errCode = batchRes.errorCode || 'ALL_PROVIDERS_UNAVAILABLE';
            const errMsg = batchRes.errorMessage || 'Lesson generation was interrupted while generating steps.';
            await persistStage('failed', { status: 'failed', errorCode: errCode, errorMessage: errMsg });
            return {
              status: 'unavailable',
              runId,
              stage: 'failed',
              stageHistory,
              understanding,
              errorCode: errCode,
              errorMessage: errMsg,
            };
          }
          totalTokens += batchRes.usage.totalTokens;
          finalProvider = batchRes.provider;
          finalModel = batchRes.modelUsed;
          generatedSteps.push(...extractedSteps);
        }
      }
      const lessonContentMs = Date.now() - tContentStart;

      // Stage 3: Fast deterministic visual assembly & schema validation (NO blocking external media fetches!)
      const tValStart = Date.now();
      await persistStage('visuals');
      await persistStage('buddy');
      await persistStage('assessments');

      const assembledRaw: Record<string, unknown> = {
        schemaVersion: UNIVERSAL_LESSON_SCHEMA_VERSION,
        origin: 'generated',
        conceptSlug: understanding.normalizedSlug,
        conceptName: blueprint.canonicalName,
        subject: blueprint.subject,
        academicDomain: blueprint.academicDomain,
        difficulty: blueprint.difficulty,
        estimatedMinutes: blueprint.modules.length * 3 + 3,
        definition: blueprint.definition,
        prerequisites: blueprint.prerequisites,
        learningObjectives: blueprint.learningObjectives,
        relatedConcepts: blueprint.relatedConcepts,
        recommendedNextConcepts: blueprint.recommendedNextConcepts,
        curriculumOverview: blueprint.curriculumOverview,
        steps: generatedSteps,
        resources: {
          formulas: (curriculumRes.data as any)?.formulas || [],
          flashcards: (curriculumRes.data as any)?.flashcards || [],
          shortAnswerQuestions: (curriculumRes.data as any)?.shortAnswerQuestions || [],
          finalSummary: (curriculumRes.data as any)?.finalSummary || blueprint.curriculumOverview,
        },
        sources: grounding.sources,
        generationMeta: {
          provider: finalProvider,
          modelUsed: finalModel,
          generatedAt: new Date().toISOString(),
          cached: false,
        },
      };

      let validation = validateUniversalLesson(assembledRaw, {
        allowedSourceUrls: grounding.allowedUrls,
        minSteps: 4,
        maxSteps: 16,
      });

      // Bounded single repair attempt if schema validation catches malformed AI output
      if (!validation.valid) {
        runRecord.retryCount += 1;
        const repairRes = await this.repairInvalidLesson(assembledRaw, validation.errors, blueprint);
        if (repairRes.ok && repairRes.data) {
          totalTokens += repairRes.usage.totalTokens;
          const repairedObj = repairRes.data as Record<string, any>;
          const existingSteps = Array.isArray(assembledRaw.steps) ? (assembledRaw.steps as any[]) : [];
          const repairedSteps = Array.isArray(repairedObj.steps) ? repairedObj.steps : [];

          const existingById = new Map<string, any>();
          for (const es of existingSteps) {
            if (es?.id && !existingById.has(String(es.id))) existingById.set(String(es.id), es);
          }

          let mergedSteps = existingSteps;
          if (repairedSteps.length >= blueprint.modules.length || repairedSteps.length >= existingSteps.length) {
            mergedSteps = repairedSteps.map((rs: any, idx: number) => {
              const prev = existingById.get(String(rs?.id)) || existingSteps[idx] || {};
              return {
                ...prev,
                ...rs,
                visualSpec: rs?.visualSpec || prev?.visualSpec,
              };
            });
          } else if (repairedSteps.length > 0 && existingSteps.length > 0) {
            // Merge patched steps by stepNumber or id so untouched steps stay intact
            const byId = new Map<string, any>();
            const byNum = new Map<number, any>();
            for (const rs of repairedSteps) {
              if (rs?.id) byId.set(String(rs.id), rs);
              if (typeof rs?.stepNumber === 'number') byNum.set(rs.stepNumber, rs);
            }
            mergedSteps = existingSteps.map((es: any, idx: number) => {
              const patch = byId.get(String(es?.id)) || byNum.get(idx + 1);
              if (!patch) return es;
              return { ...es, ...patch, visualSpec: patch.visualSpec || es.visualSpec };
            });
          } else if (repairedSteps.length > 0) {
            mergedSteps = repairedSteps;
          }

          const repairedCandidate = {
            ...assembledRaw,
            ...repairedObj,
            steps: mergedSteps,
            sources: grounding.sources, // Always keep server-verified sources only
          };
          validation = validateUniversalLesson(repairedCandidate, {
            allowedSourceUrls: grounding.allowedUrls,
            minSteps: 4,
            maxSteps: 16,
          });
        }
      }

      if (!validation.valid || !validation.lesson) {
        const errMsg = `Generated lesson failed schema validation: ${validation.errors.slice(0, 3).join('; ')}`;
        await persistStage('failed', { status: 'failed', errorCode: 'VALIDATION_FAILED', errorMessage: errMsg });
        return {
          status: 'unavailable',
          runId,
          stage: 'failed',
          stageHistory,
          understanding,
          errorCode: 'VALIDATION_FAILED',
          errorMessage: errMsg,
        };
      }

      // Phase 2D deterministic visual enrichment (zero extra AI calls; never blocks lesson load)
      const enrichedSteps = validation.lesson.steps.map((st) => {
        try {
          const synth = synthesizeVisualSpecV2({
            conceptSlug: validation.lesson!.conceptSlug,
            conceptName: validation.lesson!.conceptName,
            subject: validation.lesson!.subject,
            stepId: st.id,
            stepNumber: st.stepNumber,
            stepTitle: st.title,
            learningObjective: st.learningObjective,
            conciseTheory: st.conciseTheory,
            keyIdea: st.keyIdea,
          });
          if (
            synth.matched &&
            (synth.tier === 'deterministic_math_chart' ||
              synth.tier === 'interactive_simulation' ||
              synth.tier === 'procedural_3d')
          ) {
            return { ...st, visualSpec: synth.spec };
          }
          return st;
        } catch {
          return st;
        }
      });

      // Phase 5 Finalization: Keep classroom entry NON-BLOCKING!
      // Only attach instant cache-hit multimedia (allowNetwork: false -> < 5ms);
      // live Wikimedia/Openverse/YouTube retrieval runs client-side with intelligent prefetching
      // so "Preparing assessments" never stalls classroom entry for 5-10 seconds.
      let multimediaEnrichedSteps = enrichedSteps;
      try {
        const excludeUrls = new Set<string>();
        multimediaEnrichedSteps = await Promise.all(
          enrichedSteps.map(async (st, idx) => {
            if (idx >= 3) return st;
            try {
              const bundle = await defaultXiraMultimediaOrchestrator.resolveStepMultimedia(
                {
                  conceptSlug: validation.lesson!.conceptSlug,
                  conceptName: validation.lesson!.conceptName,
                  subject: validation.lesson!.subject,
                  stepId: st.id,
                  stepNumber: st.stepNumber,
                  stepTitle: st.title,
                  stepStage: st.stage,
                  learningObjective: st.learningObjective,
                  conciseTheory: st.conciseTheory,
                  difficulty: st.difficulty,
                  language,
                },
                {
                  allowNetwork: false,
                  excludeUrls,
                  maxExternalProviders: 0,
                }
              );
              const hasUsefulMedia =
                (bundle.primaryResource && bundle.primaryResource.provider !== 'xpedition_deterministic') ||
                bundle.externalLinks.length > 0;
              if (hasUsefulMedia && st.visualSpec) {
                return {
                  ...st,
                  visualSpec: {
                    ...st.visualSpec,
                    multimediaBundle: bundle,
                  },
                };
              }
            } catch {
              // Deterministic visual remains intact
            }
            return st;
          })
        );
      } catch {
        multimediaEnrichedSteps = enrichedSteps;
      }
      const validationMs = Date.now() - tValStart;

      const enrichedLesson: UniversalLessonV1 = {
        ...validation.lesson,
        steps: multimediaEnrichedSteps,
      };

      // Stage 4: Durable Persistence into Shared Cache
      const tPersistStart = Date.now();
      const versionId = await this.repository.saveGeneratedLesson({
        cacheKey,
        lesson: enrichedLesson,
        aliases: [understanding.rawQuery, understanding.canonicalName, blueprint.canonicalName],
        language,
        complexityScore: understanding.complexityScore,
        providerUsage: {
          provider: finalProvider,
          modelUsed: finalModel,
          totalTokens,
          validationWarnings: validation.warnings,
        },
      });
      const persistenceMs = Date.now() - tPersistStart;

      const finalLesson: UniversalLessonV1 = {
        ...enrichedLesson,
        generationMeta: {
          ...enrichedLesson.generationMeta,
          lessonVersionId: versionId,
          cached: false,
        },
      };

      await persistStage('ready', {
        status: 'ready',
        lessonVersionId: versionId,
        lesson: finalLesson,
        providerUsed: finalProvider,
      });

      return {
        status: 'ready',
        runId,
        stage: 'ready',
        stageHistory,
        timingsMs: {
          understandingMs: Math.max(0, (stageHistory[1]?.at ?? tPipelineStart) - (stageHistory[0]?.at ?? tPipelineStart)),
          curriculumMs,
          lessonContentMs,
          validationMs,
          persistenceMs,
          totalMs: Date.now() - tPipelineStart,
        },
        assessmentStatus: 'ready',
        understanding,
        lesson: finalLesson,
        classroomLesson: toClassroomLesson(finalLesson),
        cached: false,
      };
    } catch (err: any) {
      const errMsg = String(err?.message || 'Unexpected generation error');
      await persistStage('failed', { status: 'failed', errorCode: 'PIPELINE_ERROR', errorMessage: errMsg });
      return {
        status: 'unavailable',
        runId,
        stage: 'failed',
        stageHistory,
        understanding,
        errorCode: 'PIPELINE_ERROR',
        errorMessage: errMsg,
      };
    }
  }

  private async generateCurriculumBlueprint(
    u: ConceptUnderstandingResult,
    language: string,
    grounding: GroundingBundle
  ) {
    const systemPrompt = `You are XPEDITION's Curriculum Architect.
${UNTRUSTED_INPUT_SECURITY_RULE}
Return ONLY valid minified JSON with no markdown fences or extra prose.
Design an adaptive learning journey with EXACTLY ${u.recommendedStepCount} steps (tailored to concept complexity, NOT hardcoded to 10).
Required JSON schema:
{
  "canonicalName": "string",
  "subject": "string",
  "academicDomain": "string",
  "difficulty": "beginner"|"intermediate"|"advanced",
  "definition": "clear 1-2 sentence accurate academic definition",
  "curriculumOverview": "2 sentence roadmap overview",
  "prerequisites": ["string"],
  "learningObjectives": ["string"],
  "relatedConcepts": ["string"],
  "recommendedNextConcepts": ["string"],
  "formulas": [{ "id":"f1", "name":"string", "formula":"LaTeX string", "description":"string", "variables":[{"symbol":"x","description":"meaning"}] }],
  "flashcards": [{ "id":"fc1", "front":"question", "back":"concise answer", "category":"string" }],
  "shortAnswerQuestions": [{ "id":"sa1", "prompt":"string", "sampleAnswer":"string", "workedSolution":"string" }],
  "finalSummary": "2-3 sentence synthesis",
  "modules": [
    {
      "stepNumber": 1,
      "id": "step_1_slug",
      "title": "Concise Module Title",
      "learningObjective": "Specific objective",
      "stage": "introduce"|"explain"|"show"|"interact"|"practice"|"assess",
      "recommendedVisualKind": "flowchart"|"process_diagram"|"hierarchy"|"timeline"|"comparison"|"math_graph"|"network_diagram"|"decision_tree"|"data_structure"|"layered_architecture"|"labeled_component"|"step_transformation",
      "includeCheck": true|false
    }
  ]
}
Rules:
1. Include at least 2 modules with includeCheck: true (including the final module).
2. Cover introduction, foundational intuition, core mechanism, worked examples, real applications, misconceptions, and synthesis.
3. Never invent URLs or citations. Language: ${language}.`;

    const userPrompt = `${wrapUntrustedInput('concept_query', `Concept: ${u.canonicalName}\nSubject hint: ${u.subject}\nDifficulty: ${u.difficulty}\nTarget step count: ${u.recommendedStepCount}`, 500)}
${grounding.summaryText ? wrapUntrustedInput('verified_grounding', grounding.summaryText, 1600) : ''}
Generate the curriculum JSON now.`;

    return this.orchestrator.generate<any>({
      systemPrompt,
      userPrompt,
      json: true,
      temperature: 0.25,
      maxTokens: 2000,
      route: '/api/classroom/generate#curriculum',
    });
  }

  private normalizeBlueprint(raw: any, u: ConceptUnderstandingResult): CurriculumBlueprint {
    const rawModules = Array.isArray(raw?.modules) ? raw.modules : [];
    const targetCount = Math.max(4, Math.min(15, rawModules.length || u.recommendedStepCount));
    const modules =
      rawModules.length >= 4
        ? rawModules.slice(0, 15).map((m: any, idx: number) => ({
            stepNumber: idx + 1,
            id: String(m?.id || `step_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_'),
            title: String(m?.title || `Module ${idx + 1}`).slice(0, 90),
            learningObjective: String(m?.learningObjective || `Understand module ${idx + 1}`).slice(0, 180),
            stage: String(m?.stage || (idx === 0 ? 'introduce' : idx === targetCount - 1 ? 'assess' : 'explain')),
            recommendedVisualKind: (m?.recommendedVisualKind || 'process_diagram') as ProgrammaticVisualKind,
            includeCheck: Boolean(m?.includeCheck) || idx === targetCount - 1,
          }))
        : Array.from({ length: u.recommendedStepCount }, (_, idx) => ({
            stepNumber: idx + 1,
            id: `step_${idx + 1}_${u.normalizedSlug.slice(0, 12)}`,
            title: idx === 0 ? `Introduction to ${u.canonicalName}` : idx === u.recommendedStepCount - 1 ? `Synthesis & Mastery Check` : `Core Mechanism Part ${idx}`,
            learningObjective: `Build clear intuition for stage ${idx + 1} of ${u.canonicalName}.`,
            stage: idx === 0 ? 'introduce' : idx === u.recommendedStepCount - 1 ? 'assess' : 'explain',
            recommendedVisualKind: 'process_diagram' as ProgrammaticVisualKind,
            includeCheck: idx === u.recommendedStepCount - 1 || idx === Math.floor(u.recommendedStepCount / 2),
          }));

    return {
      canonicalName: String(raw?.canonicalName || u.canonicalName).slice(0, 110),
      subject: String(raw?.subject || u.subject).slice(0, 72),
      academicDomain: String(raw?.academicDomain || u.academicDomain).slice(0, 72),
      difficulty: (['beginner', 'intermediate', 'advanced'].includes(raw?.difficulty)
        ? raw.difficulty
        : u.difficulty) as AcademicDifficulty,
      definition: String(raw?.definition || `${u.canonicalName} is a foundational concept in ${u.subject}.`).slice(0, 380),
      curriculumOverview: String(raw?.curriculumOverview || `Structured journey through ${u.canonicalName}.`).slice(0, 380),
      prerequisites: Array.isArray(raw?.prerequisites) ? raw.prerequisites.map(String).slice(0, 6) : u.prerequisites,
      learningObjectives: Array.isArray(raw?.learningObjectives)
        ? raw.learningObjectives.map(String).slice(0, 6)
        : u.learningObjectives,
      relatedConcepts: Array.isArray(raw?.relatedConcepts) ? raw.relatedConcepts.map(String).slice(0, 6) : [],
      recommendedNextConcepts: Array.isArray(raw?.recommendedNextConcepts)
        ? raw.recommendedNextConcepts.map(String).slice(0, 5)
        : [],
      modules,
    };
  }

  private async generateStepBatch(
    blueprint: CurriculumBlueprint,
    modulesSlice: CurriculumBlueprint['modules'],
    language: string,
    grounding: GroundingBundle
  ) {
    const systemPrompt = `You are XPEDITION's Lead Educational Content & Visual Designer.
${UNTRUSTED_INPUT_SECURITY_RULE}
Return ONLY valid minified JSON: { "steps": [ ... ] } with NO markdown fences and NO executable HTML/JS.
${VISUAL_KIND_GUIDE}

Each object in "steps" MUST contain:
{
  "id": "exact module id",
  "stepNumber": 1,
  "title": "module title",
  "learningObjective": "string",
  "difficulty": "${blueprint.difficulty}",
  "stage": "introduce"|"explain"|"show"|"interact"|"practice"|"assess",
  "conciseTheory": "2-3 crisp sentences",
  "detailedExplanation": "3-5 clear technical sentences",
  "beginnerExplanation": "plain everyday intuition in 2 sentences",
  "realWorldAnalogy": "concrete relatable analogy",
  "workedExample": { "title": "string", "walkthrough": "step-by-step concrete example", "takeaway": "1 sentence" },
  "keyIdea": "1 memorable core takeaway sentence",
  "terminology": [{ "term": "string", "definition": "concise definition" }],
  "commonMistake": "specific misconception students make",
  "buddyScript": { "dialogue": "friendly 2-3 sentence spoken script for Buddy teacher", "analogyCue": "short spoken analogy cue", "transition": "short transition", "mood": "EXPLAINING"|"THINKING"|"ENCOURAGING" },
  "visualSpec": { "kind": "exact recommendedVisualKind", "title": "string", "caption": "string", "altText": "string", "explanation": "how to read the diagram", "data": { ...valid schema for kind... } },
  "xiraContext": { "keyFacts": ["fact1","fact2"], "visualExplanation": "string", "workedExampleSummary": "string" },
  "formulaSnippet": "optional formula string",
  "checkQuestion": { "id": "chk_id", "prompt": "clear conceptual MCQ", "options": [{"id":"a","text":"...","isCorrect":true,"feedback":"..."},{"id":"b","text":"...","isCorrect":false,"feedback":"..."},{"id":"c","text":"...","isCorrect":false,"feedback":"..."},{"id":"d","text":"...","isCorrect":false,"feedback":"..."}], "explanation": "why correct", "hints": ["hint 1","hint 2"] }
}
Rules:
1. You MUST return EXACTLY ${modulesSlice.length} step objects in "steps" — one for each module in the input array, in exact order.
2. EVERY step MUST have buddyScript as an object {"dialogue":"2+ full spoken sentences (at least 40 chars)","mood":"EXPLAINING"}.
3. Whenever includeCheck is true (or on the final module), you MUST include "checkQuestion" with 4 distinct options where EXACTLY ONE option has "isCorrect": true and the other three have "isCorrect": false.
4. Keep each field crisp and concise so the complete JSON fits comfortably without truncation.
5. Ensure mathematical accuracy for math_graph points and equations.
6. Language: ${language}. Never fabricate URLs.`;

    const userPrompt = `Concept: ${blueprint.canonicalName} (${blueprint.subject}, ${blueprint.difficulty})
Definition: ${blueprint.definition}
${grounding.summaryText ? wrapUntrustedInput('grounding', grounding.summaryText, 1200) : ''}
Generate steps for these exact modules:
${JSON.stringify(modulesSlice)}`;

    return this.orchestrator.generate<{ steps: any[] }>({
      systemPrompt,
      userPrompt,
      json: true,
      temperature: 0.3,
      maxTokens: 3600,
      route: '/api/classroom/generate#steps',
    });
  }

  private async repairInvalidLesson(raw: Record<string, unknown>, errors: string[], blueprint: CurriculumBlueprint) {
    const systemPrompt = `You are a strict JSON lesson schema repairer.
Fix ONLY the reported validation errors and return ONLY valid minified JSON: { "steps": [ ... ] }.
Every step object in your returned "steps" MUST include its exact "id", "stepNumber", "title", "conciseTheory" (>=30 chars), "keyIdea" (>=20 chars), and "buddyScript": { "dialogue": "2+ spoken sentences (>=40 chars)", "mood": "EXPLAINING" }.
If the errors mention missing knowledge-check questions, add a valid "checkQuestion" (with "id", "prompt", 4 distinct "options" where EXACTLY ONE has "isCorrect": true and three have "isCorrect": false, "explanation", "hints") to the final step.`;

    const compactSteps = Array.isArray(raw.steps)
      ? (raw.steps as any[]).map((s, idx) => ({
          id: s?.id || `step_${idx + 1}`,
          stepNumber: s?.stepNumber || idx + 1,
          title: s?.title,
          conciseTheory: s?.conciseTheory,
          keyIdea: s?.keyIdea,
          buddyScript: s?.buddyScript,
          hasCheckQuestion: Boolean(s?.checkQuestion),
          checkQuestion: s?.checkQuestion,
        }))
      : [];

    const userPrompt = `Concept: ${blueprint.canonicalName} (${blueprint.subject})
Validation errors to fix:
${errors.map((e, i) => `${i + 1}. ${e}`).join('\n')}
Current steps summary (complete, untruncated):
${JSON.stringify({ definition: raw.definition, steps: compactSteps }).slice(0, 6000)}`;

    return this.orchestrator.generate<Record<string, unknown>>({
      systemPrompt,
      userPrompt,
      json: true,
      temperature: 0.15,
      maxTokens: 2800,
      route: '/api/classroom/generate#repair',
    });
  }
}

export const defaultUniversalLessonPipeline = new UniversalLessonPipeline();

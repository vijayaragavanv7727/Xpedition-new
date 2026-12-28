/**
 * XPEDITION Phase 1 — Universal Lesson Persistence & Shared Caching Repository
 *
 * Bridges Supabase (`concepts`, `concept_aliases`, `generated_lesson_versions`,
 * `lesson_generation_runs`, `learner_lesson_progress`, `xira_explanation_cache`)
 * with a clean bounded in-memory fallback when local Supabase credentials are
 * absent or in automated test environments.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { getLearnerDb } from '../supabase/dbContext';
import type { UniversalLessonV1 } from './lessonSchema';
import { UNIVERSAL_LESSON_SCHEMA_VERSION, validateUniversalLesson } from './lessonSchema';

export type GenerationStage =
  | 'understanding'
  | 'curriculum'
  | 'lesson_content'
  | 'visuals'
  | 'buddy'
  | 'assessments'
  | 'ready'
  | 'failed';

export interface LessonGenerationRunRecord {
  runId: string;
  cacheKey: string;
  conceptSlug: string;
  requestedQuery: string;
  userId: string;
  stage: GenerationStage;
  status: 'queued' | 'running' | 'ready' | 'failed';
  partialState?: Record<string, unknown>;
  lessonVersionId?: string;
  lesson?: UniversalLessonV1;
  providerUsed?: string;
  errorCode?: string;
  errorMessage?: string;
  retryCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface LearnerLessonProgressRecord {
  conceptSlug: string;
  lessonVersionId?: string;
  currentStepIndex: number;
  completedStepIds: string[];
  masteryScore: number;
  notesText: string;
  flashcardState: Record<string, 'UNSEEN' | 'KNOWN' | 'REVIEW'>;
  assessmentResults: Array<{ questionId: string; correct: boolean; timestamp: number }>;
  completed: boolean;
  updatedAt: number;
}

export function buildLessonCacheKey(
  conceptSlug: string,
  difficulty: string,
  language = 'english',
  schemaVersion = UNIVERSAL_LESSON_SCHEMA_VERSION
): string {
  return `${conceptSlug.toLowerCase().trim()}:${difficulty.toLowerCase().trim()}:${language.toLowerCase().trim()}:${schemaVersion}`;
}

const MAX_LOCAL_LESSONS = 120;
const MAX_LOCAL_RUNS = 200;
const MAX_LOCAL_XIRA_CACHE = 400;

export class UniversalLessonRepository {
  private localLessons = new Map<string, { lesson: UniversalLessonV1; versionId: string; expiresAt: number }>();
  private localAliases = new Map<string, string>(); // alias -> conceptSlug
  private localRuns = new Map<string, LessonGenerationRunRecord>();
  private localProgress = new Map<string, LearnerLessonProgressRecord>(); // `${userId}:${slug}`
  private localXiraCache = new Map<string, { reply: string; provider: string; expiresAt: number }>();

  constructor(private dbProvider: () => SupabaseClient | null = getLearnerDb) {}

  private getDb(): SupabaseClient | null {
    try {
      return this.dbProvider();
    } catch {
      return null;
    }
  }

  async resolveAliasToSlug(aliasNormalized: string): Promise<string | null> {
    const key = aliasNormalized.toLowerCase().trim();
    if (!key) return null;
    const localHit = this.localAliases.get(key);
    if (localHit) return localHit;

    const db = this.getDb();
    if (!db) return null;
    try {
      const { data, error } = await db
        .from('concept_aliases')
        .select('concepts(slug)')
        .eq('alias_normalized', key)
        .maybeSingle();
      const slug = (data as any)?.concepts?.slug;
      if (!error && typeof slug === 'string' && slug) {
        this.localAliases.set(key, slug);
        return slug;
      }
    } catch {
      // ignore fallback
    }
    return null;
  }

  async getCachedLesson(cacheKey: string): Promise<{ lesson: UniversalLessonV1; versionId: string } | null> {
    const mem = this.localLessons.get(cacheKey);
    if (mem && mem.expiresAt > Date.now()) {
      return {
        lesson: {
          ...mem.lesson,
          generationMeta: { ...mem.lesson.generationMeta, cached: true, lessonVersionId: mem.versionId },
        },
        versionId: mem.versionId,
      };
    } else if (mem) {
      this.localLessons.delete(cacheKey);
    }

    const db = this.getDb();
    if (!db) return null;
    try {
      const { data, error } = await db
        .from('generated_lesson_versions')
        .select('id, lesson_json, cache_expires_at, status')
        .eq('cache_key', cacheKey)
        .eq('status', 'ready')
        .maybeSingle();

      if (error || !data || !data.lesson_json) return null;
      if (data.cache_expires_at && Date.parse(data.cache_expires_at) <= Date.now()) return null;

      const validated = validateUniversalLesson(data.lesson_json);
      if (!validated.valid || !validated.lesson) return null;

      const lesson: UniversalLessonV1 = {
        ...validated.lesson,
        generationMeta: {
          ...validated.lesson.generationMeta,
          cached: true,
          lessonVersionId: String(data.id),
        },
      };
      this.setLocalLesson(cacheKey, lesson, String(data.id));
      return { lesson, versionId: String(data.id) };
    } catch {
      return null;
    }
  }

  private setLocalLesson(cacheKey: string, lesson: UniversalLessonV1, versionId: string) {
    if (this.localLessons.has(cacheKey)) this.localLessons.delete(cacheKey);
    this.localLessons.set(cacheKey, {
      lesson,
      versionId,
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });
    while (this.localLessons.size > MAX_LOCAL_LESSONS) {
      const oldest = this.localLessons.keys().next().value;
      if (oldest !== undefined) this.localLessons.delete(oldest);
      else break;
    }
  }

  async saveGeneratedLesson(params: {
    cacheKey: string;
    lesson: UniversalLessonV1;
    aliases: string[];
    language: string;
    complexityScore: number;
    providerUsage: Record<string, unknown>;
  }): Promise<string> {
    const fallbackVersionId = `local_ver_${params.lesson.conceptSlug}_${Date.now()}`;
    const cleanAliases = Array.from(
      new Set(
        [params.lesson.conceptSlug, params.lesson.conceptName, ...params.aliases]
          .map((a) => a.toLowerCase().trim())
          .filter((a) => a.length >= 2 && a.length <= 120)
      )
    );
    cleanAliases.forEach((a) => this.localAliases.set(a, params.lesson.conceptSlug));

    let persistedId = fallbackVersionId;
    const db = this.getDb();
    if (db) {
      try {
        const { data, error } = await db.rpc('xp_upsert_generated_lesson', {
          p_slug: params.lesson.conceptSlug,
          p_canonical_name: params.lesson.conceptName,
          p_subject: params.lesson.subject,
          p_academic_domain: params.lesson.academicDomain,
          p_difficulty: params.lesson.difficulty,
          p_language: params.language,
          p_schema_version: params.lesson.schemaVersion,
          p_cache_key: params.cacheKey,
          p_complexity_score: params.complexityScore,
          p_curriculum_json: {
            overview: params.lesson.curriculumOverview,
            prerequisites: params.lesson.prerequisites,
            learningObjectives: params.lesson.learningObjectives,
            stepCount: params.lesson.steps.length,
          },
          p_lesson_json: params.lesson,
          p_visual_specs_json: params.lesson.steps.map((s) => ({ stepId: s.id, visualSpec: s.visualSpec })),
          p_sources_json: params.lesson.sources,
          p_provider_usage_json: params.providerUsage,
          p_aliases: cleanAliases,
        });
        if (!error && typeof data === 'string' && data) {
          persistedId = data;
        }
      } catch {
        // Keep local cache operational if remote DB unavailable
      }
    }

    const withVersion: UniversalLessonV1 = {
      ...params.lesson,
      generationMeta: {
        ...params.lesson.generationMeta,
        lessonVersionId: persistedId,
      },
    };
    this.setLocalLesson(params.cacheKey, withVersion, persistedId);
    return persistedId;
  }

  invalidateCacheKey(cacheKey: string) {
    this.localLessons.delete(cacheKey);
  }

  async saveRun(run: LessonGenerationRunRecord): Promise<void> {
    if (this.localRuns.has(run.runId)) this.localRuns.delete(run.runId);
    this.localRuns.set(run.runId, { ...run, updatedAt: Date.now() });
    while (this.localRuns.size > MAX_LOCAL_RUNS) {
      const oldest = this.localRuns.keys().next().value;
      if (oldest !== undefined) this.localRuns.delete(oldest);
      else break;
    }

    const db = this.getDb();
    if (!db) return;
    try {
      await db.from('lesson_generation_runs').upsert(
        {
          run_id: run.runId,
          cache_key: run.cacheKey,
          concept_slug: run.conceptSlug,
          requested_query: run.requestedQuery.slice(0, 220),
          user_id: run.userId,
          stage: run.stage,
          status: run.status,
          partial_state_json: run.partialState ?? {},
          lesson_version_id: run.lessonVersionId && !run.lessonVersionId.startsWith('local_ver_') ? run.lessonVersionId : null,
          provider_used: run.providerUsed ?? null,
          error_code: run.errorCode ?? null,
          error_message: run.errorMessage ? run.errorMessage.slice(0, 400) : null,
          retry_count: run.retryCount,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'run_id' }
      );
    } catch {
      // Non-fatal in local/fallback mode
    }
  }

  async getRunForUser(runId: string, userId: string): Promise<LessonGenerationRunRecord | null> {
    const local = this.localRuns.get(runId);
    if (local) {
      return local.userId === userId ? local : null;
    }

    const db = this.getDb();
    if (!db) return null;
    try {
      const { data, error } = await db
        .from('lesson_generation_runs')
        .select('*')
        .eq('run_id', runId)
        .eq('user_id', userId)
        .maybeSingle();
      if (error || !data) return null;

      let lesson: UniversalLessonV1 | undefined;
      if (data.status === 'ready' && data.cache_key) {
        const cached = await this.getCachedLesson(data.cache_key);
        lesson = cached?.lesson;
      }

      return {
        runId: data.run_id,
        cacheKey: data.cache_key,
        conceptSlug: data.concept_slug,
        requestedQuery: data.requested_query,
        userId: data.user_id,
        stage: data.stage,
        status: data.status,
        partialState: data.partial_state_json || {},
        lessonVersionId: data.lesson_version_id || undefined,
        lesson,
        providerUsed: data.provider_used || undefined,
        errorCode: data.error_code || undefined,
        errorMessage: data.error_message || undefined,
        retryCount: Number(data.retry_count) || 0,
        createdAt: Date.parse(data.created_at) || Date.now(),
        updatedAt: Date.parse(data.updated_at) || Date.now(),
      };
    } catch {
      return null;
    }
  }

  async saveLearnerProgressDetailed(
    userId: string,
    progress: LearnerLessonProgressRecord
  ): Promise<{ saved: boolean; persistedToCloud: boolean; error?: string }> {
    const key = `${userId}:${progress.conceptSlug}`;
    const stamped = { ...progress, updatedAt: Date.now() };
    this.localProgress.set(key, stamped);

    const db = this.getDb();
    if (!db) {
      return { saved: true, persistedToCloud: false };
    }
    try {
      const { error } = await db.from('learner_lesson_progress').upsert(
        {
          user_id: userId,
          concept_slug: progress.conceptSlug,
          lesson_version_id:
            progress.lessonVersionId && !progress.lessonVersionId.startsWith('local_ver_')
              ? progress.lessonVersionId
              : null,
          current_step_index: Math.max(0, Math.floor(progress.currentStepIndex)),
          completed_step_ids: progress.completedStepIds,
          mastery_score: Math.max(0, Math.min(100, Math.round(progress.masteryScore))),
          notes_text: (progress.notesText || '').slice(0, 20000),
          flashcard_state_json: progress.flashcardState || {},
          assessment_results_json: progress.assessmentResults || [],
          completed: Boolean(progress.completed),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,concept_slug' }
      );
      if (error) {
        return { saved: false, persistedToCloud: false, error: error.message || 'Cloud upsert failed' };
      }
      return { saved: true, persistedToCloud: true };
    } catch (err: any) {
      return {
        saved: false,
        persistedToCloud: false,
        error: err?.message || 'Cloud persistence exception',
      };
    }
  }

  async saveLearnerProgress(userId: string, progress: LearnerLessonProgressRecord): Promise<boolean> {
    const res = await this.saveLearnerProgressDetailed(userId, progress);
    return res.saved;
  }

  async getLearnerProgress(userId: string, conceptSlug: string): Promise<LearnerLessonProgressRecord | null> {
    const db = this.getDb();
    if (db) {
      try {
        const { data, error } = await db
          .from('learner_lesson_progress')
          .select('*')
          .eq('user_id', userId)
          .eq('concept_slug', conceptSlug)
          .maybeSingle();
        if (!error && data) {
          const rec: LearnerLessonProgressRecord = {
            conceptSlug: data.concept_slug,
            lessonVersionId: data.lesson_version_id || undefined,
            currentStepIndex: Number(data.current_step_index) || 0,
            completedStepIds: Array.isArray(data.completed_step_ids) ? data.completed_step_ids : [],
            masteryScore: Number(data.mastery_score) || 0,
            notesText: data.notes_text || '',
            flashcardState: data.flashcard_state_json || {},
            assessmentResults: Array.isArray(data.assessment_results_json) ? data.assessment_results_json : [],
            completed: Boolean(data.completed),
            updatedAt: Date.parse(data.updated_at) || Date.now(),
          };
          this.localProgress.set(`${userId}:${conceptSlug}`, rec);
          return rec;
        }
      } catch {
        // fallback to local
      }
    }
    return this.localProgress.get(`${userId}:${conceptSlug}`) ?? null;
  }

  async listLearnerProgressByPrefix(
    userId: string,
    slugPrefix: string
  ): Promise<{ records: LearnerLessonProgressRecord[]; fromCloud: boolean }> {
    const db = this.getDb();
    if (db) {
      try {
        const { data, error } = await db
          .from('learner_lesson_progress')
          .select('*')
          .eq('user_id', userId)
          .like('concept_slug', `${slugPrefix}%`)
          .order('updated_at', { ascending: false })
          .limit(120);
        if (!error && Array.isArray(data)) {
          const records: LearnerLessonProgressRecord[] = data.map((row: any) => ({
            conceptSlug: row.concept_slug,
            lessonVersionId: row.lesson_version_id || undefined,
            currentStepIndex: Number(row.current_step_index) || 0,
            completedStepIds: Array.isArray(row.completed_step_ids) ? row.completed_step_ids : [],
            masteryScore: Number(row.mastery_score) || 0,
            notesText: row.notes_text || '',
            flashcardState: row.flashcard_state_json || {},
            assessmentResults: Array.isArray(row.assessment_results_json) ? row.assessment_results_json : [],
            completed: Boolean(row.completed),
            updatedAt: Date.parse(row.updated_at) || Date.now(),
          }));
          return { records, fromCloud: true };
        }
      } catch {
        // fall through to local
      }
    }
    const local: LearnerLessonProgressRecord[] = [];
    for (const [k, v] of this.localProgress.entries()) {
      if (k.startsWith(`${userId}:${slugPrefix}`)) {
        local.push(v);
      }
    }
    local.sort((a, b) => b.updatedAt - a.updatedAt);
    return { records: local, fromCloud: false };
  }

  async getCachedXiraExplanation(cacheKey: string): Promise<{ reply: string; provider: string } | null> {
    const mem = this.localXiraCache.get(cacheKey);
    if (mem && mem.expiresAt > Date.now()) {
      return { reply: mem.reply, provider: mem.provider };
    }
    const db = this.getDb();
    if (!db) return null;
    try {
      const { data, error } = await db
        .from('xira_explanation_cache')
        .select('reply_text, provider_used')
        .eq('cache_key', cacheKey)
        .maybeSingle();
      if (!error && data?.reply_text) {
        const entry = { reply: data.reply_text, provider: data.provider_used || 'cache' };
        this.setLocalXiraCache(cacheKey, entry.reply, entry.provider);
        return entry;
      }
    } catch {
      // ignore
    }
    return null;
  }

  private setLocalXiraCache(cacheKey: string, reply: string, provider: string) {
    if (this.localXiraCache.has(cacheKey)) this.localXiraCache.delete(cacheKey);
    this.localXiraCache.set(cacheKey, {
      reply,
      provider,
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });
    while (this.localXiraCache.size > MAX_LOCAL_XIRA_CACHE) {
      const oldest = this.localXiraCache.keys().next().value;
      if (oldest !== undefined) this.localXiraCache.delete(oldest);
      else break;
    }
  }

  async saveCachedXiraExplanation(params: {
    cacheKey: string;
    conceptSlug: string;
    stepId: string;
    actionType: string;
    language: string;
    replyText: string;
    providerUsed: string;
  }): Promise<void> {
    this.setLocalXiraCache(params.cacheKey, params.replyText, params.providerUsed);
    const db = this.getDb();
    if (!db) return;
    try {
      await db.rpc('xp_cache_xira_explanation', {
        p_cache_key: params.cacheKey,
        p_concept_slug: params.conceptSlug,
        p_step_id: params.stepId,
        p_action_type: params.actionType,
        p_language: params.language,
        p_reply_text: params.replyText.slice(0, 3000),
        p_provider_used: params.providerUsed,
      });
    } catch {
      // non-fatal
    }
  }

  invalidateCachedLesson(cacheKey: string): boolean {
    return this.localLessons.delete(cacheKey);
  }

  pruneExpiredLocalCache(nowMs = Date.now()): { lessonsRemoved: number; explanationsRemoved: number } {
    let lessonsRemoved = 0;
    for (const [k, v] of this.localLessons.entries()) {
      if (v.expiresAt <= nowMs) {
        this.localLessons.delete(k);
        lessonsRemoved += 1;
      }
    }
    let explanationsRemoved = 0;
    for (const [k, v] of this.localXiraCache.entries()) {
      if (v.expiresAt <= nowMs) {
        this.localXiraCache.delete(k);
        explanationsRemoved += 1;
      }
    }
    return { lessonsRemoved, explanationsRemoved };
  }

  clearLocalCaches() {
    this.localLessons.clear();
    this.localAliases.clear();
    this.localRuns.clear();
    this.localProgress.clear();
    this.localXiraCache.clear();
  }
}

export const defaultLessonRepository = new UniversalLessonRepository();

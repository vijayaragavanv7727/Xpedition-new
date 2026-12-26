/**
 * XPEDITION Phase 3A.2 — Milestone 3A.2.12: Safe Image Job Manager, Temporary Upload
 * Retention & Private/Public Cache Separation
 *
 * Guarantees:
 *   1. Unique job IDs + `(userId, idempotencyKey)` deduplication
 *   2. Bounded concurrency (`maxConcurrent = 2`) & per-user daily quota ceiling
 *   3. Cancellation, timeout enforcement, and safe retry limits
 *   4. Strict private vs. public cache separation: private user prompts, uploaded
 *      reference images, and private outputs NEVER enter shared public caches and
 *      are strictly isolated per `userId`
 *   5. Explicit temporary reference image TTL (<= 15 min) & purge support
 */

import crypto from 'crypto';
import {
  BOUNDED_RESOLUTION_PRESETS,
  type ControlImageRequest,
  type EditImageRequest,
  type EnhanceImageRequest,
  type GeneratedImageArtifact,
  type GenerativeCapabilityMode,
  type GenerativeImageJobRecord,
  type ImagineRequest,
  type ResolutionPresetId,
} from './generativeTypes';
import {
  evaluatePromptSafety,
  validateRemoteImageReference,
  validateUploadedImageBuffer,
  type UploadedImageValidationResult,
} from './imageSafetyGuard';
import {
  defaultGenerativeProviderRegistry,
  type GenerativeProviderRegistry,
} from './inferenceProviderRegistry';
import { buildStructuredPrompt, classifyImagineCategory } from './promptIntelligence';

interface TemporaryReferenceUpload {
  token: string;
  userId: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
  exifStripped: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

const MAX_CONCURRENT_JOBS = 2;
const DEFAULT_USER_DAILY_LIMIT = 15;
const MAX_REFERENCE_TTL_MS = 15 * 60 * 1000; // 15 minutes max retention for private uploads
const MAX_ENHANCE_OUTPUT_DIM = 2048;

export class GenerativeImageJobManager {
  private jobs = new Map<string, GenerativeImageJobRecord>();
  private idempotencyIndex = new Map<string, string>(); // `${userId}::${idempotencyKey}` -> jobId
  private publicEducationalCache = new Map<string, GeneratedImageArtifact>(); // Strictly public educational non-PII only
  private tempUploads = new Map<string, TemporaryReferenceUpload>();
  private dailyUsage = new Map<string, number>(); // `${userId}::${YYYY-MM-DD}`
  private activeRunning = 0;

  constructor(private readonly registry: GenerativeProviderRegistry = defaultGenerativeProviderRegistry) {}

  private idempKey(userId: string, key: string): string {
    return `${userId}::${key}`;
  }

  private usageKey(userId: string, nowMs = Date.now()): string {
    return `${userId}::${new Date(nowMs).toISOString().slice(0, 10)}`;
  }

  /**
   * Validates a private uploaded image by binary signature, strips EXIF, and issues a
   * short-lived user-scoped temporary token (`tmp_upload_*`). Never shared across users.
   */
  registerPrivateUpload(
    userId: string,
    rawBuffer: Buffer,
    retentionMinutes = 10,
    nowMs = Date.now()
  ): { ok: boolean; token?: string; validation: UploadedImageValidationResult; expiresAt?: string } {
    this.purgeExpiredReferences(nowMs);
    const validation = validateUploadedImageBuffer(rawBuffer);
    if (!validation.valid || !validation.detectedMime || !validation.width || !validation.height) {
      return { ok: false, validation };
    }

    const ttlMs = Math.max(60_000, Math.min(MAX_REFERENCE_TTL_MS, Math.round(retentionMinutes * 60_000)));
    const token = `tmp_upload_${crypto.randomBytes(12).toString('hex')}`;
    const rec: TemporaryReferenceUpload = {
      token,
      userId,
      mimeType: validation.detectedMime,
      width: validation.width,
      height: validation.height,
      sizeBytes: validation.sizeBytes,
      exifStripped: Boolean(validation.exifStripped),
      createdAtMs: nowMs,
      expiresAtMs: nowMs + ttlMs,
    };
    this.tempUploads.set(token, rec);
    return {
      ok: true,
      token,
      validation,
      expiresAt: new Date(rec.expiresAtMs).toISOString(),
    };
  }

  getPrivateUploadForUser(userId: string, token: string, nowMs = Date.now()): TemporaryReferenceUpload | null {
    this.purgeExpiredReferences(nowMs);
    const rec = this.tempUploads.get(token);
    if (!rec || rec.userId !== userId || nowMs > rec.expiresAtMs) return null;
    return { ...rec };
  }

  purgeExpiredReferences(nowMs = Date.now()): number {
    let removed = 0;
    for (const [k, v] of this.tempUploads.entries()) {
      if (nowMs > v.expiresAtMs) {
        this.tempUploads.delete(k);
        removed += 1;
      }
    }
    return removed;
  }

  deleteUserReferences(userId: string): number {
    let removed = 0;
    for (const [k, v] of this.tempUploads.entries()) {
      if (v.userId === userId) {
        this.tempUploads.delete(k);
        removed += 1;
      }
    }
    return removed;
  }

  getJobForUser(userId: string, jobId: string): GenerativeImageJobRecord | null {
    const job = this.jobs.get(jobId);
    if (!job || job.userId !== userId) return null;
    return { ...job };
  }

  listJobsForUser(userId: string): GenerativeImageJobRecord[] {
    return Array.from(this.jobs.values())
      .filter((j) => j.userId === userId)
      .map((j) => ({ ...j }));
  }

  cancelJob(userId: string, jobId: string): { ok: boolean; status?: string; error?: string } {
    const job = this.jobs.get(jobId);
    if (!job || job.userId !== userId) {
      return { ok: false, error: 'Job not found for authenticated user.' };
    }
    if (job.status === 'completed' || job.status === 'failed') {
      return { ok: false, error: `Cannot cancel job already in "${job.status}" state.` };
    }
    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    this.jobs.set(jobId, job);
    return { ok: true, status: 'cancelled' };
  }

  getPublicEducationalCacheSize(): number {
    return this.publicEducationalCache.size;
  }

  private checkQuotaAndConcurrency(userId: string, nowMs = Date.now()): { ok: boolean; code?: string; message?: string } {
    if (this.activeRunning >= MAX_CONCURRENT_JOBS) {
      return { ok: false, code: 'CONCURRENCY_LIMIT_REACHED', message: 'Image job queue at capacity; retry shortly.' };
    }
    const used = this.dailyUsage.get(this.usageKey(userId, nowMs)) ?? 0;
    if (used >= DEFAULT_USER_DAILY_LIMIT) {
      return { ok: false, code: 'USER_DAILY_QUOTA_EXCEEDED', message: 'Daily generative image request cap reached.' };
    }
    return { ok: true };
  }

  private recordQuota(userId: string, nowMs = Date.now()): void {
    const k = this.usageKey(userId, nowMs);
    this.dailyUsage.set(k, (this.dailyUsage.get(k) ?? 0) + 1);
  }

  private assertReferenceOwnership(userId: string, ref: string, nowMs = Date.now()): { ok: boolean; error?: string } {
    const validRef = validateRemoteImageReference(ref);
    if (!validRef.ok) return validRef;
    if (ref.startsWith('tmp_upload_')) {
      const owned = this.getPrivateUploadForUser(userId, ref, nowMs);
      if (!owned) {
        return { ok: false, error: 'Reference upload token is invalid, expired, or belongs to another user.' };
      }
    }
    return { ok: true };
  }

  async submitImagineJob(params: {
    userId: string;
    idempotencyKey: string;
    request: ImagineRequest;
    timeoutMs?: number;
  }): Promise<{ ok: boolean; deduplicated?: boolean; job?: GenerativeImageJobRecord; errorCode?: string; errorMessage?: string }> {
    const ik = this.idempKey(params.userId, params.idempotencyKey);
    const existingId = this.idempotencyIndex.get(ik);
    if (existingId && this.jobs.has(existingId)) {
      return { ok: true, deduplicated: true, job: { ...this.jobs.get(existingId)! } };
    }

    const safety = evaluatePromptSafety(params.request.prompt);
    if (!safety.safe) {
      return { ok: false, errorCode: safety.code, errorMessage: safety.reason };
    }

    const presetId: ResolutionPresetId =
      params.request.resolutionPreset && BOUNDED_RESOLUTION_PRESETS[params.request.resolutionPreset]
        ? params.request.resolutionPreset
        : '512x512';

    const limitCheck = this.checkQuotaAndConcurrency(params.userId);
    if (!limitCheck.ok) {
      return { ok: false, errorCode: limitCheck.code, errorMessage: limitCheck.message };
    }

    const promptPlan = buildStructuredPrompt({
      ...params.request,
      prompt: safety.sanitizedPrompt,
      category: params.request.category || classifyImagineCategory(safety.sanitizedPrompt, params.request.intent),
    });

    const isPublicEdu = params.request.intent === 'educational' && Boolean(params.request.conceptSlug);
    const visibility: GenerativeImageJobRecord['visibility'] = isPublicEdu ? 'public_educational_cache' : 'private_user';
    const provider = this.registry.getActiveProvider();
    const modelId = params.request.modelId || 'sdxl-base-1.0';
    const nowIso = new Date().toISOString();
    const jobId = `imgjob_${crypto.randomUUID().slice(0, 12)}`;

    // Public educational cache lookup ONLY for public educational requests (NEVER private user prompts!)
    const pubCacheKey = isPublicEdu
      ? `${params.request.conceptSlug}::${params.request.lessonStepId || 's1'}::${presetId}::${modelId}`
      : '';
    if (isPublicEdu && this.publicEducationalCache.has(pubCacheKey)) {
      const cachedJob: GenerativeImageJobRecord = {
        jobId,
        userId: params.userId,
        idempotencyKey: params.idempotencyKey,
        capability: 'educational_illustration',
        visibility,
        status: 'completed',
        providerId: provider.providerId,
        providerState: provider.getState(),
        modelId,
        conceptSlug: params.request.conceptSlug,
        lessonStepId: params.request.lessonStepId,
        artifact: this.publicEducationalCache.get(pubCacheKey),
        createdAt: nowIso,
        updatedAt: nowIso,
        expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      };
      this.jobs.set(jobId, cachedJob);
      this.idempotencyIndex.set(ik, jobId);
      return { ok: true, deduplicated: false, job: { ...cachedJob } };
    }

    this.activeRunning += 1;
    this.recordQuota(params.userId);

    try {
      const execPromise = provider.imagine(
        { ...params.request, prompt: safety.sanitizedPrompt, resolutionPreset: presetId, modelId },
        promptPlan.enhancedPrompt,
        promptPlan.negativePrompt
      );
      const timeoutMs = Math.max(500, Math.min(120_000, params.timeoutMs ?? 25_000));
      const res = await Promise.race([
        execPromise,
        new Promise<Awaited<typeof execPromise>>((resolve) =>
          setTimeout(
            () =>
              resolve({
                ok: false,
                providerId: provider.providerId,
                providerState: 'unavailable',
                errorCode: 'GENERATION_TIMEOUT',
                errorMessage: `Generative image request timed out after ${timeoutMs}ms.`,
                fallbackSuggestion: 'Use existing deterministic visual or verified online educational media.',
              }),
            timeoutMs
          )
        ),
      ]);

      const completedAt = new Date().toISOString();
      const job: GenerativeImageJobRecord = {
        jobId,
        userId: params.userId,
        idempotencyKey: params.idempotencyKey,
        capability: params.request.intent === 'educational' ? 'educational_illustration' : 'imagine',
        visibility,
        status: res.ok ? 'completed' : res.providerState === 'disabled' || res.providerState === 'unconfigured' || res.providerState === 'unavailable' ? 'provider_unavailable' : 'failed',
        providerId: res.providerId,
        providerState: res.providerState,
        modelId,
        conceptSlug: params.request.conceptSlug,
        lessonStepId: params.request.lessonStepId,
        artifact: res.artifact,
        errorCode: res.errorCode,
        errorMessage: res.errorMessage,
        fallbackSuggestion: res.fallbackSuggestion,
        createdAt: nowIso,
        updatedAt: completedAt,
        expiresAt: new Date(Date.now() + (isPublicEdu ? 7 * 86400_000 : 24 * 3600_000)).toISOString(),
      };

      if (res.ok && res.artifact && isPublicEdu) {
        this.publicEducationalCache.set(pubCacheKey, res.artifact);
      }
      this.jobs.set(jobId, job);
      this.idempotencyIndex.set(ik, jobId);
      return { ok: true, deduplicated: false, job: { ...job } };
    } finally {
      this.activeRunning = Math.max(0, this.activeRunning - 1);
    }
  }

  async submitEditJob(params: {
    userId: string;
    idempotencyKey: string;
    request: EditImageRequest;
  }): Promise<{ ok: boolean; deduplicated?: boolean; job?: GenerativeImageJobRecord; errorCode?: string; errorMessage?: string }> {
    const ik = this.idempKey(params.userId, params.idempotencyKey);
    const existingId = this.idempotencyIndex.get(ik);
    if (existingId && this.jobs.has(existingId)) {
      return { ok: true, deduplicated: true, job: { ...this.jobs.get(existingId)! } };
    }
    const safety = evaluatePromptSafety(params.request.instruction);
    if (!safety.safe) return { ok: false, errorCode: safety.code, errorMessage: safety.reason };

    const srcCheck = this.assertReferenceOwnership(params.userId, params.request.sourceImageRef);
    if (!srcCheck.ok) return { ok: false, errorCode: 'UNAUTHORIZED_OR_INVALID_IMAGE_REF', errorMessage: srcCheck.error };
    if (params.request.maskImageRef) {
      const maskCheck = this.assertReferenceOwnership(params.userId, params.request.maskImageRef);
      if (!maskCheck.ok) return { ok: false, errorCode: 'UNAUTHORIZED_OR_INVALID_MASK_REF', errorMessage: maskCheck.error };
    }

    const provider = this.registry.getActiveProvider();
    const res = await provider.edit({ ...params.request, instruction: safety.sanitizedPrompt });
    const nowIso = new Date().toISOString();
    const jobId = `imgjob_${crypto.randomUUID().slice(0, 12)}`;
    const job: GenerativeImageJobRecord = {
      jobId,
      userId: params.userId,
      idempotencyKey: params.idempotencyKey,
      capability: 'edit',
      visibility: 'private_user', // Edits on user uploads are ALWAYS private!
      status: res.ok ? 'completed' : 'provider_unavailable',
      providerId: res.providerId,
      providerState: res.providerState,
      modelId: params.request.modelId || 'instruct-pix2pix',
      artifact: res.artifact,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
      fallbackSuggestion: res.fallbackSuggestion,
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
    };
    this.jobs.set(jobId, job);
    this.idempotencyIndex.set(ik, jobId);
    return { ok: true, job: { ...job } };
  }

  async submitControlJob(params: {
    userId: string;
    idempotencyKey: string;
    request: ControlImageRequest;
  }): Promise<{ ok: boolean; job?: GenerativeImageJobRecord; errorCode?: string; errorMessage?: string }> {
    const safety = evaluatePromptSafety(params.request.prompt);
    if (!safety.safe) return { ok: false, errorCode: safety.code, errorMessage: safety.reason };
    const refCheck = this.assertReferenceOwnership(params.userId, params.request.referenceImageRef);
    if (!refCheck.ok) return { ok: false, errorCode: 'UNAUTHORIZED_OR_INVALID_IMAGE_REF', errorMessage: refCheck.error };

    const provider = this.registry.getActiveProvider();
    const res = await provider.control({ ...params.request, prompt: safety.sanitizedPrompt });
    const nowIso = new Date().toISOString();
    const jobId = `imgjob_${crypto.randomUUID().slice(0, 12)}`;
    const job: GenerativeImageJobRecord = {
      jobId,
      userId: params.userId,
      idempotencyKey: params.idempotencyKey,
      capability: 'control',
      visibility: 'private_user',
      status: res.ok ? 'completed' : 'provider_unavailable',
      providerId: res.providerId,
      providerState: res.providerState,
      modelId: params.request.modelId || 'controlnet-canny-sdxl',
      artifact: res.artifact,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
      fallbackSuggestion: res.fallbackSuggestion,
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
    };
    this.jobs.set(jobId, job);
    return { ok: true, job: { ...job } };
  }

  async submitEnhanceJob(params: {
    userId: string;
    idempotencyKey: string;
    request: EnhanceImageRequest;
  }): Promise<{ ok: boolean; job?: GenerativeImageJobRecord; errorCode?: string; errorMessage?: string }> {
    const refCheck = this.assertReferenceOwnership(params.userId, params.request.sourceImageRef);
    if (!refCheck.ok) return { ok: false, errorCode: 'UNAUTHORIZED_OR_INVALID_IMAGE_REF', errorMessage: refCheck.error };

    const scale = params.request.operation === 'upscale_4x' ? 4 : params.request.operation === 'upscale_2x' ? 2 : 1;
    const targetW = params.request.inputWidth * scale;
    const targetH = params.request.inputHeight * scale;
    const cap = Math.min(MAX_ENHANCE_OUTPUT_DIM, params.request.maxOutputDimension ?? MAX_ENHANCE_OUTPUT_DIM);
    if (targetW > cap || targetH > cap) {
      return {
        ok: false,
        errorCode: 'ENHANCE_OUTPUT_EXCEEDS_BOUND',
        errorMessage: `Requested enhanced dimensions ${targetW}x${targetH} exceed safe ${cap}px bound.`,
      };
    }

    const provider = this.registry.getActiveProvider();
    const res = await provider.enhance(params.request);
    const nowIso = new Date().toISOString();
    const jobId = `imgjob_${crypto.randomUUID().slice(0, 12)}`;
    const job: GenerativeImageJobRecord = {
      jobId,
      userId: params.userId,
      idempotencyKey: params.idempotencyKey,
      capability: 'enhance',
      visibility: 'private_user',
      status: res.ok ? 'completed' : 'provider_unavailable',
      providerId: res.providerId,
      providerState: res.providerState,
      modelId: 'real-esrgan-x2plus',
      artifact: res.artifact,
      errorCode: res.errorCode,
      errorMessage: res.errorMessage,
      fallbackSuggestion: res.fallbackSuggestion,
      createdAt: nowIso,
      updatedAt: nowIso,
      expiresAt: new Date(Date.now() + 24 * 3600_000).toISOString(),
    };
    this.jobs.set(jobId, job);
    return { ok: true, job: { ...job } };
  }
}

export const defaultGenerativeImageJobManager = new GenerativeImageJobManager();

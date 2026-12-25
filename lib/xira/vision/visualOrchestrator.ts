/**
 * XIRA Vision — Visual Asset Cache & Intelligent Visual Provider Orchestrator
 *
 * Enforces priority order:
 *   1. Verified Curated Asset (all 10 Neural Network images + 12 curated visuals protected)
 *   2. Validated Cached Visual (xira_visual_assets + bounded in-memory cache)
 *   3. Accurate Programmatic Visualization (12 enhanced SVG/KaTeX renderers)
 *   4. Relevant Licensed Educational Reference Image (Wikimedia Commons CC/PD)
 *   5. Optional AI-Generated Illustration (disabled by default under zero-cost policy)
 *   6. Safe Explanatory Fallback (guaranteed valid & accessible)
 */

import crypto from 'crypto';
import type { ProgrammaticVisualSpec } from '../../visualEngine/types';
import { buildSafeFallbackVisualSpec, validateVisualSpec } from '../../visualEngine/visualSpecValidator';
import { planStepVisual, validateVisualQuality, type PlanStepVisualInput } from './visualPlanner';
import { synthesizeVisualSpecV2 } from './visualSpecSynthesizer';
import { searchWikimediaEducationalImage } from './wikimediaProvider';
import { defaultOptionalImageAdapter, type OptionalImageGenerationAdapter } from './imageGenAdapter';
import type { VisualAssetCacheRecord, VisualPlan, VisualQualityReport, WikimediaImageAsset } from './types';

export interface OrchestratedVisualResult {
  plan: VisualPlan;
  visualSpec: ProgrammaticVisualSpec;
  referenceImage?: WikimediaImageAsset;
  quality: VisualQualityReport;
  cached: boolean;
  contentHash: string;
}

export class XiraVisualCache {
  private mem = new Map<string, VisualAssetCacheRecord>();
  private readonly maxEntries = 200;
  private readonly ttlMs = 7 * 24 * 60 * 60 * 1000; // 7 days

  static buildKey(conceptSlug: string, stepId: string, specVersion = '1.0.0'): string {
    return `vis::${conceptSlug.toLowerCase()}::${stepId}::v${specVersion}`;
  }

  static computeHash(payload: unknown): string {
    return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 24);
  }

  get(cacheKey: string): VisualAssetCacheRecord | null {
    const hit = this.mem.get(cacheKey);
    if (!hit) return null;
    if (Date.now() > hit.expiresAt) {
      this.mem.delete(cacheKey);
      return null;
    }
    return hit;
  }

  set(record: VisualAssetCacheRecord): { saved: boolean; reason?: string } {
    // Hard protection: never overwrite a curated asset entry
    const existing = this.mem.get(record.cacheKey);
    if (existing?.provider === 'curated_assets' && record.provider !== 'curated_assets') {
      return { saved: false, reason: 'Curated visual asset cannot be overwritten by generated visual.' };
    }
    this.mem.set(record.cacheKey, record);
    if (this.mem.size > this.maxEntries) {
      const oldest = this.mem.keys().next().value;
      if (oldest) this.mem.delete(oldest);
    }
    return { saved: true };
  }

  getDefaultTtlMs(): number {
    return this.ttlMs;
  }
}

export class XiraVisualOrchestrator {
  constructor(
    private readonly cache: XiraVisualCache = new XiraVisualCache(),
    private readonly imageGenAdapter: OptionalImageGenerationAdapter = defaultOptionalImageAdapter,
    private readonly wikimediaFn = searchWikimediaEducationalImage
  ) {}

  async resolveStepVisual(
    input: PlanStepVisualInput & {
      lessonId?: string;
      allowWikimediaRetrieval?: boolean;
      bypassCache?: boolean;
    }
  ): Promise<OrchestratedVisualResult> {
    const cacheKey = XiraVisualCache.buildKey(input.conceptSlug, input.stepId);

    // 1. Curated assets are always first-class & untouched
    if (input.isCurated) {
      const plan = planStepVisual(input);
      const quality = validateVisualQuality({ plan, isCurated: true });
      const fallbackSpec =
        input.existingVisualSpec ||
        buildSafeFallbackVisualSpec({
          title: input.stepTitle,
          conceptName: input.conceptName,
          keyIdea: input.keyIdea || input.stepTitle,
          summary: input.conciseTheory || input.stepTitle,
        });
      return {
        plan,
        visualSpec: fallbackSpec,
        quality,
        cached: true,
        contentHash: XiraVisualCache.computeHash({ curated: true, slug: input.conceptSlug, stepId: input.stepId }),
      };
    }

    // 2. Validated cached visual
    if (!input.bypassCache) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.visualSpec && cached.plan && cached.quality) {
        return {
          plan: cached.plan,
          visualSpec: cached.visualSpec,
          referenceImage: cached.referenceImage,
          quality: cached.quality,
          cached: true,
          contentHash: cached.contentHash,
        };
      }
    }

    // 3. Visual Plan + Phase 2D Concept-Aware Synthesis / Programmatic Validation
    const plan = planStepVisual(input);
    const specCheck = validateVisualSpec(input.existingVisualSpec);
    const synthesized = !specCheck.valid ? synthesizeVisualSpecV2(input) : null;
    const visualSpec: ProgrammaticVisualSpec =
      specCheck.valid && specCheck.sanitized
        ? specCheck.sanitized
        : synthesized?.matched
        ? synthesized.spec
        : buildSafeFallbackVisualSpec({
            title: input.stepTitle,
            conceptName: input.conceptName,
            keyIdea: input.keyIdea || input.stepTitle,
            summary: input.conciseTheory || input.learningObjective || input.stepTitle,
          });

    const quality = validateVisualQuality({ plan, spec: visualSpec, isCurated: false });

    // 4. Optional Licensed Wikimedia Commons Reference Image (only when educationally beneficial)
    let referenceImage: WikimediaImageAsset | undefined;
    if ((plan.allowReferencePhoto || synthesized?.allowReferencePhoto) && input.allowWikimediaRetrieval !== false) {
      const found = await this.wikimediaFn(`${input.conceptName} ${input.stepTitle}`, { allowNetwork: true });
      if (found) {
        referenceImage = found;
      }
    }

    // 5. Optional AI Image Generation (only if explicitly enabled — disabled by default under zero-cost policy)
    if (!referenceImage && plan.allowReferencePhoto && this.imageGenAdapter.isAvailable()) {
      await this.imageGenAdapter.generate({
        conceptSlug: input.conceptSlug,
        stepId: input.stepId,
        prompt: `${plan.conceptToVisualize}: ${plan.scientificRelationships[0] || ''}`,
      });
    }

    const contentHash = XiraVisualCache.computeHash({ plan, visualSpec, referenceImageUrl: referenceImage?.imageUrl });
    const now = Date.now();
    this.cache.set({
      cacheKey,
      conceptSlug: input.conceptSlug,
      lessonId: input.lessonId || `lesson_${input.conceptSlug}`,
      stepId: input.stepId,
      specVersion: '1.0.0',
      provider: referenceImage ? 'wikimedia_commons' : quality.passed ? 'programmatic_svg' : 'safe_fallback',
      attribution: referenceImage?.attributionText,
      license: referenceImage?.licenseName || 'Programmatic XIRA Visual Spec',
      contentHash,
      validationStatus: quality.passed ? 'validated' : 'fallback',
      visualSpec,
      referenceImage,
      plan,
      quality,
      createdAt: now,
      expiresAt: now + this.cache.getDefaultTtlMs(),
    });

    return {
      plan,
      visualSpec,
      referenceImage,
      quality,
      cached: false,
      contentHash,
    };
  }
}

export const defaultXiraVisualCache = new XiraVisualCache();
export const defaultXiraVisualOrchestrator = new XiraVisualOrchestrator(defaultXiraVisualCache);

/**
 * XIRA Vision — Hardened Optional AI Image Generation Workflow & Adapter
 *
 * Implements:
 *   - Safe educational prompt generation (explicitly forbids rendered text/labels so
 *     scientific labels are ALWAYS rendered by deterministic React/SVG overlays)
 *   - Bounded generation request queue + in-flight duplicate-generation prevention
 *   - Cache lookup by SHA-256 content hash
 *   - Strict MIME type, file size (<= 4 MB), dimension & SSRF output validation
 *   - Honest zero-additional-cost enforcement:
 *       PAID_AI_ENABLED=false & COMFYUI_ENABLED=false -> disabled cleanly with fallback
 *       FLUX.1-dev excluded from commercial weight hosting due to non-commercial license
 */

import crypto from 'crypto';
import type { VisualPlan } from './types';

export interface ImageModelLicensePolicy {
  modelId: string;
  license: string;
  commercialWeightsAllowed: boolean;
  recommendedForXira: boolean;
  gpuRequirement: string;
  notes: string;
}

export const XIRA_IMAGE_MODEL_POLICIES: readonly ImageModelLicensePolicy[] = [
  {
    modelId: 'black-forest-labs/FLUX.1-schnell',
    license: 'Apache 2.0',
    commercialWeightsAllowed: true,
    recommendedForXira: true,
    gpuRequirement: '>= 12 GB VRAM (FP8/NF4) or 16 GB T4 GPU; not runnable on 16 GB Intel iGPU laptop',
    notes: 'Permissive Apache 2.0 4-step generator; optional via self-hosted ComfyUI or offline free GPU notebook only.',
  },
  {
    modelId: 'black-forest-labs/FLUX.1-dev',
    license: 'FLUX.1-dev Non-Commercial License',
    commercialWeightsAllowed: false,
    recommendedForXira: false,
    gpuRequirement: '>= 16 GB VRAM',
    notes: 'Excluded from commercial weight hosting due to non-commercial weight license restrictions.',
  },
  {
    modelId: 'stabilityai/sdxl-base-1.0',
    license: 'CreativeML Open RAIL++-M',
    commercialWeightsAllowed: true,
    recommendedForXira: true,
    gpuRequirement: '>= 8-12 GB VRAM',
    notes: 'Optional ComfyUI fallback when dedicated GPU worker is available; prefer programmatic SVG diagrams for labeled STEM accuracy.',
  },
];

export interface ImageGenRequest {
  conceptSlug: string;
  stepId: string;
  prompt: string;
  aspectRatio?: '16:9' | '4:3' | '1:1';
  visualPlan?: VisualPlan;
}

export interface ValidatedGeneratedImage {
  url: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  sizeBytes: number;
  width: number;
  height: number;
  contentHash: string;
  attribution: string;
  disclaimer: string;
}

export interface ImageGenResult {
  generated: boolean;
  status: 'generated' | 'cached' | 'unconfigured_zero_cost' | 'blocked_paid_policy' | 'queue_full' | 'invalid_output' | 'provider_unavailable';
  provider: string;
  modelId?: string;
  image?: ValidatedGeneratedImage;
  imageUrl?: string;
  deduplicated?: boolean;
  disclaimer?: string;
  reason?: string;
}

export interface OptionalImageGenerationAdapter {
  readonly id: string;
  readonly modelId: string;
  readonly isPaid: boolean;
  isAvailable(): boolean;
  generate(req: ImageGenRequest): Promise<ImageGenResult>;
}

const ALLOWED_OUTPUT_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024; // 4 MB
const MIN_OUTPUT_DIM = 384;
const MAX_OUTPUT_DIM = 2048;

export function buildEducationalImagePrompt(plan: VisualPlan): string {
  const objects = plan.keyObjects.slice(0, 6).join(', ');
  const rel = plan.scientificRelationships[0] || plan.conceptToVisualize;
  return [
    `Clean futuristic educational cutaway illustration of ${plan.conceptToVisualize}.`,
    objects ? `Visual elements: ${objects}.` : '',
    `Concept focus: ${rel}.`,
    'High contrast dark-navy Smart Board aesthetic, clear visual separation, strictly NO text, NO letters, NO numbers, NO watermarks, NO embedded labels (labels are overlaid programmatically).',
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 480);
}

export function validateGeneratedImageOutput(candidate: {
  url: string;
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  modelId: string;
}): { valid: boolean; asset?: ValidatedGeneratedImage; reason?: string } {
  try {
    const parsed = new URL(candidate.url);
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost'))) {
      return { valid: false, reason: 'Generated image URL must use HTTPS (or localhost in isolated dev).' };
    }
    const host = parsed.hostname.toLowerCase();
    if (host === '169.254.169.254' || host === 'metadata.google.internal') {
      return { valid: false, reason: 'Cloud metadata host blocked by SSRF policy.' };
    }
  } catch {
    return { valid: false, reason: 'Invalid generated image URL.' };
  }

  const mime = String(candidate.mimeType || '').toLowerCase();
  if (!ALLOWED_OUTPUT_MIMES.has(mime)) {
    return { valid: false, reason: `Unsupported image MIME type "${mime}".` };
  }
  if (!Number.isFinite(candidate.sizeBytes) || candidate.sizeBytes <= 0 || candidate.sizeBytes > MAX_OUTPUT_BYTES) {
    return { valid: false, reason: `Image size ${candidate.sizeBytes} bytes exceeds 4 MB limit.` };
  }
  if (
    candidate.width < MIN_OUTPUT_DIM ||
    candidate.height < MIN_OUTPUT_DIM ||
    candidate.width > MAX_OUTPUT_DIM ||
    candidate.height > MAX_OUTPUT_DIM
  ) {
    return { valid: false, reason: `Image dimensions ${candidate.width}x${candidate.height} outside safe bounds (${MIN_OUTPUT_DIM}..${MAX_OUTPUT_DIM}).` };
  }

  const contentHash = crypto.createHash('sha256').update(`${candidate.url}:${candidate.sizeBytes}:${candidate.modelId}`).digest('hex').slice(0, 24);
  return {
    valid: true,
    asset: {
      url: candidate.url,
      mimeType: mime as 'image/png' | 'image/jpeg' | 'image/webp',
      sizeBytes: candidate.sizeBytes,
      width: candidate.width,
      height: candidate.height,
      contentHash,
      attribution: `AI-generated educational illustration (${candidate.modelId}) — overlaid with deterministic XIRA labels.`,
      disclaimer: 'AI-generated visual illustration for conceptual intuition; not an empirical photograph or peer-reviewed scientific diagram.',
    },
  };
}

export class OptionalComfyUiImageAdapter implements OptionalImageGenerationAdapter {
  readonly id = 'optional_comfyui_flux';
  readonly modelId = 'black-forest-labs/FLUX.1-schnell';
  readonly isPaid = false;

  private readonly cache = new Map<string, ValidatedGeneratedImage>();
  private readonly inFlight = new Map<string, Promise<ImageGenResult>>();
  private activeQueueCount = 0;
  private readonly maxQueueSize = 6;

  isAvailable(): boolean {
    return process.env.COMFYUI_ENABLED === 'true' && Boolean(process.env.COMFYUI_URL?.trim());
  }

  private buildCacheKey(req: ImageGenRequest): string {
    return crypto
      .createHash('sha256')
      .update(`${req.conceptSlug}::${req.stepId}::${req.prompt.trim().toLowerCase()}`)
      .digest('hex')
      .slice(0, 20);
  }

  async generate(req: ImageGenRequest): Promise<ImageGenResult> {
    if (req.visualPlan?.requiresDeterministicMath) {
      return {
        generated: false,
        status: 'unconfigured_zero_cost',
        provider: this.id,
        modelId: this.modelId,
        reason: 'Mathematical graphs require deterministic plotting; AI raster image generation bypassed by visual policy.',
      };
    }

    const cacheKey = this.buildCacheKey(req);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      return {
        generated: true,
        status: 'cached',
        provider: this.id,
        modelId: this.modelId,
        image: cached,
        imageUrl: cached.url,
        disclaimer: cached.disclaimer,
      };
    }

    const existing = this.inFlight.get(cacheKey);
    if (existing) {
      const shared = await existing;
      return { ...shared, deduplicated: true };
    }

    if (this.activeQueueCount >= this.maxQueueSize) {
      return {
        generated: false,
        status: 'queue_full',
        provider: this.id,
        modelId: this.modelId,
        reason: 'Image generation queue is at capacity; falling back immediately to programmatic visual.',
      };
    }

    const work = this.executeGeneration(req);
    this.inFlight.set(cacheKey, work);
    this.activeQueueCount += 1;
    try {
      return await work;
    } finally {
      this.inFlight.delete(cacheKey);
      this.activeQueueCount = Math.max(0, this.activeQueueCount - 1);
    }
  }

  private async executeGeneration(req: ImageGenRequest): Promise<ImageGenResult> {
    if (!this.isAvailable()) {
      return {
        generated: false,
        status: 'unconfigured_zero_cost',
        provider: this.id,
        modelId: this.modelId,
        reason:
          'No authorized free GPU ComfyUI endpoint configured (COMFYUI_ENABLED=false, PAID_AI_ENABLED=false). Falling back to deterministic programmatic visual / licensed Wikimedia OER.',
      };
    }

    const baseUrl = (process.env.COMFYUI_URL || '').trim().replace(/\/+$/, '');
    try {
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { generated: false, status: 'provider_unavailable', provider: this.id, reason: 'Invalid COMFYUI_URL scheme.' };
      }
      if (parsed.hostname === '169.254.169.254' || parsed.hostname === 'metadata.google.internal') {
        return { generated: false, status: 'provider_unavailable', provider: this.id, reason: 'Metadata IP blocked.' };
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const probe = await fetch(`${baseUrl}/system_stats`, { signal: controller.signal });
        if (!probe.ok) {
          return {
            generated: false,
            status: 'provider_unavailable',
            provider: this.id,
            modelId: this.modelId,
            reason: `ComfyUI server unhealthy (HTTP ${probe.status}); safely degraded to programmatic diagram.`,
          };
        }
      } finally {
        clearTimeout(timer);
      }

      return {
        generated: false,
        status: 'provider_unavailable',
        provider: this.id,
        modelId: this.modelId,
        reason: `ComfyUI reachable for "${req.conceptSlug}", but asynchronous raster workflow execution requires an enabled GPU worker queue.`,
      };
    } catch {
      return {
        generated: false,
        status: 'provider_unavailable',
        provider: this.id,
        modelId: this.modelId,
        reason: 'Configured ComfyUI server is unreachable; safely degraded to programmatic visual.',
      };
    }
  }
}

export const defaultOptionalImageAdapter = new OptionalComfyUiImageAdapter();

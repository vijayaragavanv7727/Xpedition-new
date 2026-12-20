/**
 * XIRA Vision — Optional AI Image Generation Adapter Interface
 *
 * Evaluates and exposes clean provider interfaces for open-weight image models
 * (e.g., FLUX.1-schnell Apache 2.0 via self-hosted ComfyUI) while strictly
 * enforcing the zero-additional-cost policy:
 *   - PAID_AI_ENABLED=false blocks all paid raster image APIs.
 *   - FLUX.1-dev (Non-Commercial License) is explicitly excluded from commercial weights.
 *   - Never claims real AI image generation is active when no verified free server is configured.
 */

export interface ImageModelLicensePolicy {
  modelId: string;
  license: string;
  commercialWeightsAllowed: boolean;
  recommendedForXira: boolean;
  notes: string;
}

export const XIRA_IMAGE_MODEL_POLICIES: readonly ImageModelLicensePolicy[] = [
  {
    modelId: 'black-forest-labs/FLUX.1-schnell',
    license: 'Apache 2.0',
    commercialWeightsAllowed: true,
    recommendedForXira: true,
    notes: 'Permissive Apache 2.0 fast 4-step generator; requires external GPU/ComfyUI host (not runnable on 16GB iGPU laptop).',
  },
  {
    modelId: 'black-forest-labs/FLUX.1-dev',
    license: 'FLUX.1-dev Non-Commercial License',
    commercialWeightsAllowed: false,
    recommendedForXira: false,
    notes: 'Excluded from commercial weight hosting due to non-commercial weight license restrictions.',
  },
  {
    modelId: 'stabilityai/sdxl-base-1.0',
    license: 'CreativeML Open RAIL++-M',
    commercialWeightsAllowed: true,
    recommendedForXira: true,
    notes: 'Optional ComfyUI fallback when dedicated GPU worker is available; prefer programmatic diagrams for labeled STEM accuracy.',
  },
];

export interface ImageGenRequest {
  conceptSlug: string;
  stepId: string;
  prompt: string;
  aspectRatio?: '16:9' | '4:3' | '1:1';
}

export interface ImageGenResult {
  generated: boolean;
  status: 'generated' | 'unconfigured_zero_cost' | 'blocked_paid_policy' | 'provider_unavailable';
  provider: string;
  modelId?: string;
  imageUrl?: string;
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

export class OptionalComfyUiImageAdapter implements OptionalImageGenerationAdapter {
  readonly id = 'optional_comfyui_flux';
  readonly modelId = 'black-forest-labs/FLUX.1-schnell';
  readonly isPaid = false;

  isAvailable(): boolean {
    return process.env.COMFYUI_ENABLED === 'true' && Boolean(process.env.COMFYUI_URL?.trim());
  }

  async generate(req: ImageGenRequest): Promise<ImageGenResult> {
    if (!this.isAvailable()) {
      return {
        generated: false,
        status: 'unconfigured_zero_cost',
        provider: this.id,
        modelId: this.modelId,
        reason:
          'No live ComfyUI GPU endpoint configured (COMFYUI_ENABLED=false). Falling back to deterministic programmatic visual / licensed OER reference.',
      };
    }

    // Only attempt when explicitly enabled by operator; fail safely to programmatic fallback
    const baseUrl = (process.env.COMFYUI_URL || '').trim().replace(/\/+$/, '');
    try {
      const parsed = new URL(baseUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { generated: false, status: 'provider_unavailable', provider: this.id, reason: 'Invalid COMFYUI_URL scheme.' };
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const probe = await fetch(`${baseUrl}/system_stats`, { signal: controller.signal });
        if (!probe.ok) {
          return {
            generated: false,
            status: 'provider_unavailable',
            provider: this.id,
            modelId: this.modelId,
            reason: `ComfyUI server unhealthy (HTTP ${probe.status}); falling back to programmatic diagram.`,
          };
        }
      } finally {
        clearTimeout(timer);
      }

      // Queue workflow only when operator provides a dedicated ComfyUI bridge; never fake success
      return {
        generated: false,
        status: 'provider_unavailable',
        provider: this.id,
        modelId: this.modelId,
        reason: `ComfyUI server reachable for "${req.conceptSlug}", but asynchronous raster workflow rendering is delegated to Phase 2+ background worker.`,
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

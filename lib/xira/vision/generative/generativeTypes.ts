/**
 * XPEDITION Phase 3A.2 — XIRA Vision Advanced Generative Image Intelligence Contracts
 *
 * Covers:
 *   - Candidate pretrained model catalog with verified licenses & T4 16 GB VRAM constraints
 *   - XIRA Imagine (text-to-image), XIRA Edit, XIRA Control, XIRA Enhance schemas
 *   - Modular inference provider states (`disabled`, `unconfigured`, `unavailable`,
 *     `experimental`, `verified`, `quota_exhausted`)
 *   - Strict provenance & AI-generated disclosure metadata
 *   - Private vs. public cache separation & retention rules
 *
 * Production Policy: Generative inference remains disabled by default until actual GPU
 * verification gates AND an authorized sustainable hosting provider pass.
 */

export type GenerativeProviderState =
  | 'disabled'
  | 'unconfigured'
  | 'unavailable'
  | 'experimental'
  | 'verified'
  | 'quota_exhausted';

export type GenerativeCapabilityMode =
  | 'imagine'
  | 'edit'
  | 'control'
  | 'enhance'
  | 'educational_illustration';

export type ImagineCategory =
  | 'photorealistic'
  | 'educational_illustration'
  | 'scientific_concept'
  | 'cinematic_scene'
  | 'digital_artwork'
  | 'product_concept'
  | 'architectural_concept'
  | 'landscape'
  | 'object_study'
  | 'original_character';

export type ResolutionPresetId =
  | '512x512'
  | '768x768'
  | '1024x1024'
  | '768x512'
  | '512x768'
  | '1024x576'
  | '576x1024';

export interface ResolutionPresetSpec {
  id: ResolutionPresetId;
  width: number;
  height: number;
  aspectRatio: string;
  maxPixels: number;
  recommendedModels: string[];
}

export const BOUNDED_RESOLUTION_PRESETS: Readonly<Record<ResolutionPresetId, ResolutionPresetSpec>> = Object.freeze({
  '512x512': {
    id: '512x512',
    width: 512,
    height: 512,
    aspectRatio: '1:1',
    maxPixels: 262_144,
    recommendedModels: [
      'stable-diffusion-v1-5/stable-diffusion-v1-5',
      'stabilityai/sdxl-turbo',
      'timbrooks/instruct-pix2pix',
      'black-forest-labs/FLUX.1-schnell',
    ],
  },
  '768x768': {
    id: '768x768',
    width: 768,
    height: 768,
    aspectRatio: '1:1',
    maxPixels: 589_824,
    recommendedModels: ['stabilityai/stable-diffusion-xl-base-1.0', 'black-forest-labs/FLUX.1-schnell'],
  },
  '1024x1024': {
    id: '1024x1024',
    width: 1024,
    height: 1024,
    aspectRatio: '1:1',
    maxPixels: 1_048_576,
    recommendedModels: ['stabilityai/stable-diffusion-xl-base-1.0', 'black-forest-labs/FLUX.1-schnell'],
  },
  '768x512': {
    id: '768x512',
    width: 768,
    height: 512,
    aspectRatio: '3:2',
    maxPixels: 393_216,
    recommendedModels: ['stabilityai/stable-diffusion-xl-base-1.0', 'black-forest-labs/FLUX.1-schnell'],
  },
  '512x768': {
    id: '512x768',
    width: 512,
    height: 768,
    aspectRatio: '2:3',
    maxPixels: 393_216,
    recommendedModels: ['stabilityai/stable-diffusion-xl-base-1.0', 'black-forest-labs/FLUX.1-schnell'],
  },
  '1024x576': {
    id: '1024x576',
    width: 1024,
    height: 576,
    aspectRatio: '16:9',
    maxPixels: 589_824,
    recommendedModels: ['stabilityai/stable-diffusion-xl-base-1.0', 'black-forest-labs/FLUX.1-schnell'],
  },
  '576x1024': {
    id: '576x1024',
    width: 576,
    height: 1024,
    aspectRatio: '9:16',
    maxPixels: 589_824,
    recommendedModels: ['stabilityai/stable-diffusion-xl-base-1.0', 'black-forest-labs/FLUX.1-schnell'],
  },
});

export interface GenerativeModelCandidate {
  id: string;
  repoId: string;
  pinnedRevision: string; // Recorded as 'main_pending_gpu_pin' until Colab records exact commit hash
  displayName: string;
  role: 'text_to_image' | 'image_editing' | 'control_reference' | 'enhancement';
  parameterCount: string;
  license: string;
  commercialUsePolicy: 'allowed' | 'conditional_under_1m_revenue' | 'excluded_non_commercial';
  requiredVramGb: string;
  requiredSystemRamGb: string;
  downloadSizeGb: string;
  supportedResolutions: ResolutionPresetId[];
  defaultSteps: number;
  stepBounds: [number, number];
  capabilities: GenerativeCapabilityMode[];
  quantizationSupport: string;
  t4Compatible: boolean;
  expectedT4LatencySec: string;
  safetyLimitations: string;
  verificationState: 'pending_gpu_benchmark' | 'excluded_license_or_vram';
}

export const PHASE_3A2_MODEL_CATALOG: readonly GenerativeModelCandidate[] = Object.freeze([
  {
    id: 'sdxl-base-1.0',
    repoId: 'stabilityai/stable-diffusion-xl-base-1.0',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'Stable Diffusion XL Base 1.0',
    role: 'text_to_image',
    parameterCount: '~3.5B (2.6B UNet + dual CLIP)',
    license: 'CreativeML Open RAIL++-M',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '8–12 GB FP16 (with attention slicing & VAE tiling)',
    requiredSystemRamGb: '12–16 GB',
    downloadSizeGb: '~6.9 GB (fp16 variant)',
    supportedResolutions: ['768x768', '1024x1024', '768x512', '512x768', '1024x576', '576x1024'],
    defaultSteps: 25,
    stepBounds: [15, 40],
    capabilities: ['imagine', 'educational_illustration'],
    quantizationSupport: 'FP16 native on T4; optional 8-bit/4-bit via bitsandbytes',
    t4Compatible: true,
    expectedT4LatencySec: '~14–28s @ 1024x1024 (25 steps, FP16)',
    safetyLimitations: 'Struggles with exact text, math formulas, and anatomical precision; requires safety filter & deterministic label overlays.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'flux-1-schnell-nf4',
    repoId: 'black-forest-labs/FLUX.1-schnell',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'FLUX.1 [schnell] (4-bit NF4 Quantized)',
    role: 'text_to_image',
    parameterCount: '12B rectified flow transformer + T5-XXL',
    license: 'Apache 2.0',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '~12–15 GB (4-bit NF4 + model CPU offload; ~24 GB unquantized)',
    requiredSystemRamGb: '16–24 GB (tight on 12.7 GB Colab CPU RAM during live quantize)',
    downloadSizeGb: '~23.8 GB unquantized (~7–10 GB pre-quantized NF4)',
    supportedResolutions: ['512x512', '768x768', '1024x1024', '1024x576', '576x1024'],
    defaultSteps: 4,
    stepBounds: [1, 8],
    capabilities: ['imagine', 'educational_illustration'],
    quantizationSupport: '4-bit NF4 (bitsandbytes) + sequential CPU offload required on T4 16 GB',
    t4Compatible: true,
    expectedT4LatencySec: '~25–65s @ 512–1024px (4 steps, NF4 + CPU offload on T4)',
    safetyLimitations: 'T4 lacks native BF16 tensor cores; requires float16 compute dtype and careful CPU RAM management to avoid Colab OOM.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'sdxl-turbo',
    repoId: 'stabilityai/sdxl-turbo',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'SDXL Turbo (Fast 1–4 Step Smoke Baseline)',
    role: 'text_to_image',
    parameterCount: '~3.5B',
    license: 'Stability AI Community License (< $1M annual revenue)',
    commercialUsePolicy: 'conditional_under_1m_revenue',
    requiredVramGb: '7–10 GB FP16',
    requiredSystemRamGb: '12 GB',
    downloadSizeGb: '~6.9 GB (fp16 variant)',
    supportedResolutions: ['512x512'],
    defaultSteps: 4,
    stepBounds: [1, 4],
    capabilities: ['imagine'],
    quantizationSupport: 'FP16 native on T4',
    t4Compatible: true,
    expectedT4LatencySec: '~2–5s @ 512x512 (4 steps, FP16)',
    safetyLimitations: 'Native resolution strictly 512x512 (artifacts at 1024x1024); commercial use capped at <$1M annual revenue under Stability Community License.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'sd-1.5-baseline',
    repoId: 'stable-diffusion-v1-5/stable-diffusion-v1-5',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'Stable Diffusion v1.5 (Lightweight Smoke Baseline)',
    role: 'text_to_image',
    parameterCount: '~0.98B',
    license: 'CreativeML Open RAIL-M',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '4–6 GB FP16',
    requiredSystemRamGb: '8 GB',
    downloadSizeGb: '~4.2 GB',
    supportedResolutions: ['512x512'],
    defaultSteps: 25,
    stepBounds: [15, 40],
    capabilities: ['imagine'],
    quantizationSupport: 'FP16 native on T4',
    t4Compatible: true,
    expectedT4LatencySec: '~4–8s @ 512x512 (25 steps, FP16)',
    safetyLimitations: 'Older architecture; lower composition & text fidelity than SDXL/FLUX; useful as fast T4 smoke benchmark.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'instruct-pix2pix',
    repoId: 'timbrooks/instruct-pix2pix',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'InstructPix2Pix (Natural-Language Image Editing)',
    role: 'image_editing',
    parameterCount: '~0.98B (SD 1.5 backbone)',
    license: 'MIT (inherits SD 1.5 CreativeML Open RAIL-M ethical restrictions)',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '5–7 GB FP16',
    requiredSystemRamGb: '8–12 GB',
    downloadSizeGb: '~4.3 GB',
    supportedResolutions: ['512x512'],
    defaultSteps: 20,
    stepBounds: [10, 35],
    capabilities: ['edit'],
    quantizationSupport: 'FP16 native on T4',
    t4Compatible: true,
    expectedT4LatencySec: '~5–9s @ 512x512',
    safetyLimitations: 'Global image-to-image regeneration can subtly alter unedited regions; never promised as exact facial identity preservation.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'sdxl-inpainting-0.1',
    repoId: 'diffusers/stable-diffusion-xl-1.0-inpainting-0.1',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'SDXL 1.0 Mask Inpainting',
    role: 'image_editing',
    parameterCount: '~3.5B',
    license: 'CreativeML Open RAIL++-M',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '9–13 GB FP16 (with VAE tiling + attention slicing)',
    requiredSystemRamGb: '12–16 GB',
    downloadSizeGb: '~6.9 GB',
    supportedResolutions: ['768x768', '1024x1024'],
    defaultSteps: 25,
    stepBounds: [15, 35],
    capabilities: ['edit'],
    quantizationSupport: 'FP16 native on T4',
    t4Compatible: true,
    expectedT4LatencySec: '~16–30s @ 1024x1024',
    safetyLimitations: 'Mask boundaries require slight feathering; unmasked pixels preserved strictly outside mask.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'flux-kontext-dev-excluded',
    repoId: 'black-forest-labs/FLUX.1-Kontext-dev',
    pinnedRevision: 'excluded_non_commercial',
    displayName: 'FLUX.1 Kontext [dev] (EXCLUDED — Non-Commercial License)',
    role: 'image_editing',
    parameterCount: '12B',
    license: 'FLUX.1 [dev] Non-Commercial License',
    commercialUsePolicy: 'excluded_non_commercial',
    requiredVramGb: '~24 GB unquantized (~14–16 GB quantized)',
    requiredSystemRamGb: '24 GB',
    downloadSizeGb: '~24 GB',
    supportedResolutions: ['1024x1024'],
    defaultSteps: 20,
    stepBounds: [10, 28],
    capabilities: ['edit'],
    quantizationSupport: '4-bit experimental',
    t4Compatible: false,
    expectedT4LatencySec: 'N/A (excluded from production hosting)',
    safetyLimitations: 'Excluded from production hosting due to Non-Commercial license and high VRAM/RAM pressure.',
    verificationState: 'excluded_license_or_vram',
  },
  {
    id: 'controlnet-canny-sdxl',
    repoId: 'diffusers/controlnet-canny-sdxl-1.0',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'ControlNet Canny SDXL 1.0 (Edge-Guided Conditioning)',
    role: 'control_reference',
    parameterCount: '~1.2B adapter (+ SDXL base)',
    license: 'CreativeML Open RAIL++-M',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '11–14.5 GB FP16 (with CPU offload on T4)',
    requiredSystemRamGb: '12–16 GB',
    downloadSizeGb: '~2.5 GB adapter',
    supportedResolutions: ['768x768', '1024x1024'],
    defaultSteps: 25,
    stepBounds: [15, 35],
    capabilities: ['control'],
    quantizationSupport: 'FP16 + sequential CPU offload on T4',
    t4Compatible: true,
    expectedT4LatencySec: '~22–38s @ 1024x1024',
    safetyLimitations: 'Requires clean Canny edge map extraction; must unload base pipeline before loading other heavy models.',
    verificationState: 'pending_gpu_benchmark',
  },
  {
    id: 'real-esrgan-x2plus',
    repoId: 'xinntao/Real-ESRGAN',
    pinnedRevision: 'pending_gpu_commit_hash_capture',
    displayName: 'Real-ESRGAN (x2plus / x4plus Super-Resolution)',
    role: 'enhancement',
    parameterCount: '~16.7M (RRDBNet)',
    license: 'BSD 3-Clause License',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '1–3 GB FP16 (tiled)',
    requiredSystemRamGb: '4 GB',
    downloadSizeGb: '~0.067 GB (67 MB)',
    supportedResolutions: ['512x512', '768x768', '1024x1024'],
    defaultSteps: 1,
    stepBounds: [1, 1],
    capabilities: ['enhance'],
    quantizationSupport: 'FP16 tiled inference on T4',
    t4Compatible: true,
    expectedT4LatencySec: '~0.8–2.5s (512px -> 1024/2048px)',
    safetyLimitations: 'Hallucinates plausible fine textures rather than recovering ground-truth original details; must be disclosed clearly.',
    verificationState: 'pending_gpu_benchmark',
  },
]);

export interface ImagineRequest {
  prompt: string;
  negativePrompt?: string;
  resolutionPreset?: ResolutionPresetId;
  seed?: number;
  stylePreference?: string;
  qualityPreference?: 'draft' | 'balanced' | 'high';
  intent: 'educational' | 'general';
  category?: ImagineCategory;
  modelId?: string;
  steps?: number;
  guidanceScale?: number;
  conceptSlug?: string;
  lessonStepId?: string;
  verifiedLessonFacts?: string[];
}

export type EditOperationType =
  | 'background_replacement'
  | 'object_addition'
  | 'object_removal'
  | 'color_change'
  | 'lighting_change'
  | 'style_transformation'
  | 'image_to_image'
  | 'mask_inpainting'
  | 'outpainting'
  | 'natural_language_edit';

export interface EditImageRequest {
  instruction: string;
  operation: EditOperationType;
  sourceImageRef: string; // Private temporary upload token or verified HTTPS URL
  maskImageRef?: string;
  preserveUneditedRegions: boolean;
  strength?: number; // 0.15..0.95
  seed?: number;
  modelId?: string;
  steps?: number;
}

export type ControlConditionType =
  | 'edge_canny'
  | 'depth'
  | 'pose'
  | 'composition'
  | 'style_reference'
  | 'mask_guided';

export interface ControlImageRequest {
  prompt: string;
  conditionType: ControlConditionType;
  referenceImageRef: string;
  conditioningScale?: number; // 0.2..1.2
  resolutionPreset?: ResolutionPresetId;
  seed?: number;
  modelId?: string;
  /** Temporary uploaded references must be purged within retention window (max 15 min). */
  referenceRetentionMinutes?: number;
}

export type EnhanceOperationType =
  | 'upscale_2x'
  | 'upscale_4x'
  | 'denoise'
  | 'deblock_compression'
  | 'sharpen'
  | 'restoration';

export interface EnhanceImageRequest {
  operation: EnhanceOperationType;
  sourceImageRef: string;
  inputWidth: number;
  inputHeight: number;
  maxOutputDimension?: number; // Strictly capped <= 2048
  methodPreference?: 'super_resolution_inference' | 'lightweight_filter';
}

export interface GeneratedImageOverlayCallout {
  id: string;
  label: string;
  detail: string;
  xPercent: number;
  yPercent: number;
}

export interface GeneratedImageArtifact {
  imageId: string;
  capability: GenerativeCapabilityMode;
  imageUrl: string;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
  inputWidth?: number;
  inputHeight?: number;
  modelId: string;
  modelRevision: string;
  license: string;
  seed: number;
  steps: number;
  quantization: string;
  generationDurationMs: number;
  originalPrompt: string;
  enhancedPrompt: string;
  /** Strictly true: every generated visual is explicitly labeled as AI-generated. */
  isAiGenerated: true;
  /** Clearly distinguishes real neural SR from interpolation, and im2img from exact mask editing. */
  methodDisclosure: string;
  educationalDisclaimer: string;
  programmaticCallouts?: GeneratedImageOverlayCallout[];
  createdAt: string;
}

export type GenerativeJobStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'provider_unavailable';

export interface GenerativeImageJobRecord {
  jobId: string;
  userId: string;
  idempotencyKey: string;
  capability: GenerativeCapabilityMode;
  visibility: 'private_user' | 'public_educational_cache';
  status: GenerativeJobStatus;
  providerId: string;
  providerState: GenerativeProviderState;
  modelId: string;
  conceptSlug?: string;
  lessonStepId?: string;
  artifact?: GeneratedImageArtifact;
  errorCode?: string;
  errorMessage?: string;
  fallbackSuggestion?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

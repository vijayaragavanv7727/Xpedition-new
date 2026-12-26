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

export type ModelVerificationState =
  | 'smoke_verified_provisional'
  | 'partial_success_with_subprocess_termination'
  | 'incomplete_subprocess_terminated'
  | 'conventional_cpu_verified'
  | 'skipped_or_unimplemented'
  | 'pending_gpu_benchmark'
  | 'excluded_license_or_vram';

export interface GenerativeModelCandidate {
  id: string;
  repoId: string;
  pinnedRevision: string;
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
  measuredT4LatencySec?: string;
  measuredPeakVramMib?: number;
  safetyLimitations: string;
  verificationState: ModelVerificationState;
}

export const PHASE_3A2_MODEL_CATALOG: readonly GenerativeModelCandidate[] = Object.freeze([
  {
    id: 'sdxl-base-1.0',
    repoId: 'stabilityai/stable-diffusion-xl-base-1.0',
    pinnedRevision: '462165984030d82259a11f4367a4eed129e94a7b',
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
    quantizationSupport: 'FP16 native on T4; requires isolated subprocess & low_cpu_mem_usage=True',
    t4Compatible: true,
    expectedT4LatencySec: '~14–28s @ 1024x1024 (25 steps, FP16)',
    safetyLimitations: 'Stage B shared T2I subprocess exited -9 before SDXL Base completion; requires isolated subprocess re-evaluation in future GPU run.',
    verificationState: 'incomplete_subprocess_terminated',
  },
  {
    id: 'flux-1-schnell-nf4',
    repoId: 'black-forest-labs/FLUX.1-schnell',
    pinnedRevision: '169573f54945f633efbe126a40a5676b4228363c',
    displayName: 'FLUX.1 [schnell] (4-bit NF4 — Unimplemented in T4 Runner)',
    role: 'text_to_image',
    parameterCount: '12B rectified flow transformer + T5-XXL',
    license: 'Apache 2.0',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '~12–15 GB (4-bit NF4 + model CPU offload; ~24 GB unquantized)',
    requiredSystemRamGb: '16–24 GB (exceeds standard 12.7 GB Colab CPU RAM)',
    downloadSizeGb: '~23.8 GB unquantized (~7–10 GB pre-quantized NF4)',
    supportedResolutions: ['512x512', '768x768', '1024x1024', '1024x576', '576x1024'],
    defaultSteps: 4,
    stepBounds: [1, 8],
    capabilities: ['imagine', 'educational_illustration'],
    quantizationSupport: '4-bit NF4 not yet implemented in runner; explicitly skipped in Stage B',
    t4Compatible: false,
    expectedT4LatencySec: 'Not executed (skipped / unimplemented)',
    safetyLimitations: 'Skipped by flag in Stage B; 4-bit NF4 transformer loading is not implemented in the T4 runner.',
    verificationState: 'skipped_or_unimplemented',
  },
  {
    id: 'sdxl-turbo',
    repoId: 'stabilityai/sdxl-turbo',
    pinnedRevision: '71153311d3dbb46851df1931d3ca6e939de83304',
    displayName: 'SDXL Turbo (Provisional Dev Baseline — Smoke Verified)',
    role: 'text_to_image',
    parameterCount: '~3.5B',
    license: 'Stability AI Community License (< $1M annual revenue)',
    commercialUsePolicy: 'conditional_under_1m_revenue',
    requiredVramGb: '5.0 GB allocated peak FP16 (measured 5083.4 MiB on T4)',
    requiredSystemRamGb: '12 GB',
    downloadSizeGb: '~6.9 GB (fp16 variant)',
    supportedResolutions: ['512x512'],
    defaultSteps: 4,
    stepBounds: [1, 4],
    capabilities: ['imagine', 'educational_illustration'],
    quantizationSupport: 'FP16 + model_cpu_offload + VAE tiling (measured on Tesla T4)',
    t4Compatible: true,
    expectedT4LatencySec: '~8s warm @ 512x512 (4 steps, FP16)',
    measuredT4LatencySec: '35.779s cold (dev_01) / 8.064s warm (dev_02) @ 512x512',
    measuredPeakVramMib: 5083.4,
    safetyLimitations: 'Native resolution strictly 512x512; commercial use capped at <$1M annual revenue under Stability AI Community License; requires external multimodal output safety classifier before user-facing use.',
    verificationState: 'smoke_verified_provisional',
  },
  {
    id: 'sd-1.5-baseline',
    repoId: 'stable-diffusion-v1-5/stable-diffusion-v1-5',
    pinnedRevision: 'unexecuted_stage_b',
    displayName: 'Stable Diffusion v1.5 (Lightweight Reference — Not Executed)',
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
    expectedT4LatencySec: '~4–8s @ 512x512 (not executed in Stage B)',
    safetyLimitations: 'Not executed in Stage B; lower composition fidelity than SDXL.',
    verificationState: 'skipped_or_unimplemented',
  },
  {
    id: 'instruct-pix2pix',
    repoId: 'timbrooks/instruct-pix2pix',
    pinnedRevision: '31519b5cb02a7fd89b906d88731cd4d6a7bbf88d',
    displayName: 'InstructPix2Pix (Provisional Dev Edit Baseline — Quality Caveats)',
    role: 'image_editing',
    parameterCount: '~0.98B (SD 1.5 backbone)',
    license: 'MIT (inherits SD 1.5 CreativeML Open RAIL-M ethical restrictions)',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '2.0 GB allocated peak FP16 (measured 2022.0 MiB on T4)',
    requiredSystemRamGb: '8–12 GB',
    downloadSizeGb: '~4.3 GB',
    supportedResolutions: ['512x512'],
    defaultSteps: 20,
    stepBounds: [10, 35],
    capabilities: ['edit'],
    quantizationSupport: 'FP16 + model_cpu_offload (measured on Tesla T4)',
    t4Compatible: true,
    expectedT4LatencySec: '~6–8s @ 512x512',
    measuredT4LatencySec: '7.988s (edit_01) / 6.353s (edit_02) @ 512x512',
    measuredPeakVramMib: 2022.0,
    safetyLimitations: 'Visual audit revealed foreground color leakage/bleaching and weak background replacement on synthetic inputs; Stage B ran with safety_checker=None (re-enabled in Stage C.5 runner).',
    verificationState: 'smoke_verified_provisional',
  },
  {
    id: 'sdxl-inpainting-0.1',
    repoId: 'diffusers/stable-diffusion-xl-1.0-inpainting-0.1',
    pinnedRevision: 'unexecuted_stage_b',
    displayName: 'SDXL 1.0 Mask Inpainting (Not Executed in Stage B)',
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
    expectedT4LatencySec: '~16–30s @ 1024x1024 (not executed in Stage B)',
    safetyLimitations: 'Not yet benchmarked on GPU; needed before claiming strict unedited-region preservation.',
    verificationState: 'skipped_or_unimplemented',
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
    pinnedRevision: 'eb115a19a10d14909256db740ed109532ab1483c',
    displayName: 'ControlNet Canny SDXL 1.0 (Experimental — Partial Verification)',
    role: 'control_reference',
    parameterCount: '~1.2B adapter (+ SDXL base)',
    license: 'CreativeML Open RAIL++-M',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '7.5 GB allocated peak FP16 (measured 7719.4 MiB on T4)',
    requiredSystemRamGb: '14–16 GB',
    downloadSizeGb: '~2.5 GB adapter + ~6.9 GB SDXL base',
    supportedResolutions: ['768x768', '1024x1024'],
    defaultSteps: 20,
    stepBounds: [15, 35],
    capabilities: ['control'],
    quantizationSupport: 'FP16 + model_cpu_offload + VAE tiling (measured on Tesla T4)',
    t4Compatible: true,
    expectedT4LatencySec: '~50s @ 768x768 (20 steps)',
    measuredT4LatencySec: '49.706s (ctrl_01 @ 768x768); subprocess exited -9 before ctrl_02',
    measuredPeakVramMib: 7719.4,
    safetyLimitations: 'Strong silhouette adherence & lighting, but swapped material/color attributes between sphere and cube in ctrl_01; Stage 10 subprocess terminated (-9) before ctrl_02.',
    verificationState: 'partial_success_with_subprocess_termination',
  },
  {
    id: 'enhance-lanczos-baseline',
    repoId: 'local_pillow_lanczos_reference',
    pinnedRevision: 'pillow_deterministic',
    displayName: 'Lanczos Interpolation + UnsharpMask (Conventional CPU Baseline)',
    role: 'enhancement',
    parameterCount: '0 (deterministic DSP filter, NOT neural SR)',
    license: 'HPND (Pillow)',
    commercialUsePolicy: 'allowed',
    requiredVramGb: '0 GB (CPU only)',
    requiredSystemRamGb: '1 GB',
    downloadSizeGb: '0 GB',
    supportedResolutions: ['512x512', '768x768', '1024x1024'],
    defaultSteps: 1,
    stepBounds: [1, 1],
    capabilities: ['enhance'],
    quantizationSupport: 'CPU deterministic interpolation (explicitly non-neural)',
    t4Compatible: true,
    expectedT4LatencySec: '~0.02s on CPU',
    measuredT4LatencySec: '0.0186s (enh_01) / 0.0178s (enh_02) on CPU (256->512)',
    measuredPeakVramMib: 0.0,
    safetyLimitations: 'Conventional Lanczos interpolation cannot reconstruct missing fine texture or eliminate stair-stepping aliasing on low-res curved edges; never labeled as neural super-resolution.',
    verificationState: 'conventional_cpu_verified',
  },
  {
    id: 'real-esrgan-x2plus',
    repoId: 'xinntao/Real-ESRGAN',
    pinnedRevision: 'unexecuted_stage_b',
    displayName: 'Real-ESRGAN (Not Implemented / Not Executed in Stage B)',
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
    quantizationSupport: 'Not yet implemented in runner',
    t4Compatible: true,
    expectedT4LatencySec: 'Not executed in Stage B',
    safetyLimitations: 'Not implemented in runner and not executed during Stage B; cannot be claimed as verified.',
    verificationState: 'skipped_or_unimplemented',
  },
]);

export interface CapabilityReleaseGateRecord {
  capability:
    | 'xira_vision_non_generative'
    | 'xira_imagine'
    | 'xira_edit'
    | 'xira_control'
    | 'xira_enhance_conventional'
    | 'xira_enhance_neural_sr';
  provisionalDevBaseline: string | null;
  infrastructureImplemented: boolean;
  actualInferenceDemonstrated: boolean;
  visualQualityEvaluated: boolean;
  ownerHumanReviewCompleted: boolean;
  experimentalCapability: boolean;
  productionVerified: boolean;
  unsupportedOrUnavailable: boolean;
  blockers: string[];
}

export const XIRA_VISION_CAPABILITY_GATES: readonly CapabilityReleaseGateRecord[] = Object.freeze([
  {
    capability: 'xira_vision_non_generative',
    provisionalDevBaseline: 'Phase 2D deterministic renderers + Phase 3A.1 live YouTube/Wikimedia/NASA/Openverse',
    infrastructureImplemented: true,
    actualInferenceDemonstrated: true,
    visualQualityEvaluated: true,
    ownerHumanReviewCompleted: true,
    experimentalCapability: false,
    productionVerified: true,
    unsupportedOrUnavailable: false,
    blockers: [],
  },
  {
    capability: 'xira_imagine',
    provisionalDevBaseline: 'sdxl-turbo (stabilityai/sdxl-turbo @ 71153311d3db, 512x512)',
    infrastructureImplemented: true,
    actualInferenceDemonstrated: true,
    visualQualityEvaluated: true,
    ownerHumanReviewCompleted: false,
    experimentalCapability: true,
    productionVerified: false,
    unsupportedOrUnavailable: false,
    blockers: [
      'No authorized zero-cost sustainable production GPU host verified (Colab is experimentation only)',
      'Only 2 dev smoke tasks executed; full 75-task benchmark & SDXL Base 1.0 remain incomplete',
      'Requires external multimodal image-output safety classifier before user-facing enablement',
      'Stability AI Community License commercial cap (<$1M annual revenue) & pending owner human review',
    ],
  },
  {
    capability: 'xira_edit',
    provisionalDevBaseline: 'instruct-pix2pix (timbrooks/instruct-pix2pix @ 31519b5cb02a, 512x512)',
    infrastructureImplemented: true,
    actualInferenceDemonstrated: true,
    visualQualityEvaluated: true,
    ownerHumanReviewCompleted: false,
    experimentalCapability: true,
    productionVerified: false,
    unsupportedOrUnavailable: false,
    blockers: [
      'Visual audit found foreground color leakage/bleaching and weak background fidelity on synthetic inputs',
      'Stage B ran with safety_checker=None (re-enabled in Stage C.5 runner, pending future GPU verification)',
      'Mask-preserving SDXL Inpainting not yet executed on GPU',
      'No authorized sustainable production GPU host verified',
    ],
  },
  {
    capability: 'xira_control',
    provisionalDevBaseline: 'controlnet-canny-sdxl (diffusers/controlnet-canny-sdxl-1.0 @ eb115a19a10d, 768x768, partial)',
    infrastructureImplemented: true,
    actualInferenceDemonstrated: true,
    visualQualityEvaluated: true,
    ownerHumanReviewCompleted: false,
    experimentalCapability: true,
    productionVerified: false,
    unsupportedOrUnavailable: false,
    blockers: [
      'Partial Stage 10 verification only (1/2 tasks saved before exit code -9; status: partial_success_with_subprocess_termination)',
      'Visual audit observed sphere/cube material attribute swap in ctrl_01 despite strong silhouette adherence',
      '49.7s latency per 768x768 image on T4 & no authorized production GPU host',
    ],
  },
  {
    capability: 'xira_enhance_conventional',
    provisionalDevBaseline: 'enhance-lanczos-baseline (Pillow Lanczos + UnsharpMask, CPU)',
    infrastructureImplemented: true,
    actualInferenceDemonstrated: true,
    visualQualityEvaluated: true,
    ownerHumanReviewCompleted: false,
    experimentalCapability: true,
    productionVerified: false,
    unsupportedOrUnavailable: false,
    blockers: [
      'Conventional interpolation only (cannot reconstruct fine textures or remove stair-stepping aliasing)',
      'Must always be explicitly labeled as conventional interpolation, never neural super-resolution',
    ],
  },
  {
    capability: 'xira_enhance_neural_sr',
    provisionalDevBaseline: null,
    infrastructureImplemented: false,
    actualInferenceDemonstrated: false,
    visualQualityEvaluated: false,
    ownerHumanReviewCompleted: false,
    experimentalCapability: false,
    productionVerified: false,
    unsupportedOrUnavailable: true,
    blockers: [
      'Real-ESRGAN was NOT implemented in the runner and NOT executed during Stage B',
    ],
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

/**
 * XPEDITION Phase 3A.2 — Stage D.1: Verified Exported Colab T4 Research Artifact Registry
 *
 * Strictly for development verification and Smart Board provenance QA.
 * Rules:
 *   1. NEVER simulates a live generative inference provider.
 *   2. NEVER returns an exported research image for an unrelated user prompt.
 *   3. Preserves exact archive SHA-256, per-image SHA-256, model revision, seed, latency,
 *      peak VRAM, and honest distinction between generative outputs (5) and conventional
 *      CPU Lanczos enhancement outputs (2).
 */

import type { GeneratedImageArtifact } from './generativeTypes';

export const STAGE_B_COLAB_ARCHIVE_META = Object.freeze({
  archiveFileName: 'xira-vision-baseline-results (1).zip',
  archiveSizeBytes: 1_967_642,
  archiveSha256: '900d4065d89ab9b8a2bde4ad0af0eafe2fc6542c4aefaac4e6ef9b5d459d457f',
  gpuModel: 'Tesla T4',
  runtimeVersions: {
    python: '3.13.18',
    pytorch: '2.14.1+cu130',
    diffusers: '0.35.2',
    transformers: '4.57.6',
    accelerate: '1.5.2',
  },
  counts: {
    totalSavedSuccessRecords: 7,
    genuineGenerativeOutputs: 5,
    conventionalEnhancementOutputs: 2,
    pretrainedGenerativeModelsExecuted: 3,
    full75TaskBenchmarkPassed: false,
  },
  stage10DerivedStatus: 'partial_success_with_subprocess_termination' as const,
});

export interface ExportedResearchRecord {
  runKey: string;
  isGenerativeModelOutput: boolean;
  outputRelativePath: string;
  sha256: string;
  peakVramMib: number;
  artifact: Omit<GeneratedImageArtifact, 'imageUrl'>;
}

export const STAGE_B_EXPORTED_RECORDS: readonly ExportedResearchRecord[] = Object.freeze([
  {
    runKey: 'sdxl-turbo::dev_01',
    isGenerativeModelOutput: true,
    outputRelativePath: 'images/sdxl-turbo_dev_01.png',
    sha256: '510f451ce40a71b62e4bdc0491847030007a1eaaa4ad4a77f366b84a627e23c1',
    peakVramMib: 5083.4,
    artifact: {
      imageId: 'colab_t4_sdxl_turbo_dev_01',
      capability: 'educational_illustration',
      mimeType: 'image/png',
      width: 512,
      height: 512,
      modelId: 'sdxl-turbo',
      modelRevision: '71153311d3dbb46851df1931d3ca6e939de83304',
      license: 'Stability AI Community License (<$1M rev)',
      seed: 42,
      steps: 4,
      quantization: 'fp16_model_cpu_offload_vae_tiling',
      generationDurationMs: 35779,
      originalPrompt:
        'Clean cutaway educational illustration of a solar panel catching golden sunlight over a dark navy backdrop, strictly no text or labels',
      enhancedPrompt:
        'Clean cutaway educational illustration of a solar panel catching golden sunlight over a dark navy backdrop, strictly no text or labels',
      isAiGenerated: true,
      methodDisclosure:
        'Exported Colab Tesla T4 GPU smoke output (NOT live production inference); SDXL Turbo 4-step FP16 (5083.4 MiB peak VRAM).',
      educationalDisclaimer:
        'AI-generated conceptual illustration (exported Stage B T4 research artifact, not live inference). Surface solar panel view — verify internal photovoltaic layers with deterministic diagram.',
      programmaticCallouts: [
        {
          id: 'pv_sun',
          label: 'Incident Photons',
          detail: 'Programmatic React callout overlay — sunlight strikes photovoltaic surface.',
          xPercent: 42,
          yPercent: 18,
        },
        {
          id: 'pv_grid',
          label: 'Solar Cell Array',
          detail: 'Grid of photovoltaic cells converted to DC current (labeled deterministically).',
          xPercent: 52,
          yPercent: 56,
        },
      ],
      createdAt: '2026-12-27T05:50:31Z',
    },
  },
  {
    runKey: 'sdxl-turbo::dev_02',
    isGenerativeModelOutput: true,
    outputRelativePath: 'images/sdxl-turbo_dev_02.png',
    sha256: 'c197aa59dee3242937b37517c378234b3c689b1732b1983e168b96cbd0096aab',
    peakVramMib: 5083.4,
    artifact: {
      imageId: 'colab_t4_sdxl_turbo_dev_02',
      capability: 'imagine',
      mimeType: 'image/png',
      width: 512,
      height: 512,
      modelId: 'sdxl-turbo',
      modelRevision: '71153311d3dbb46851df1931d3ca6e939de83304',
      license: 'Stability AI Community License (<$1M rev)',
      seed: 43,
      steps: 4,
      quantization: 'fp16_model_cpu_offload_vae_tiling',
      generationDurationMs: 8064,
      originalPrompt:
        'An imaginary futuristic robotics workshop with glowing blue holographic blueprints and warm ambient lighting',
      enhancedPrompt:
        'An imaginary futuristic robotics workshop with glowing blue holographic blueprints and warm ambient lighting',
      isAiGenerated: true,
      methodDisclosure:
        'Exported Colab Tesla T4 GPU smoke output (warm 8.064s, 5083.4 MiB peak VRAM; NOT live production inference).',
      educationalDisclaimer:
        'AI-generated imaginative concept scene (exported Stage B T4 research artifact).',
      createdAt: '2026-12-27T05:50:39Z',
    },
  },
  {
    runKey: 'instruct-pix2pix::edit_01',
    isGenerativeModelOutput: true,
    outputRelativePath: 'images/instruct-pix2pix_edit_01.png',
    sha256: 'cb3cc5948b5527d08fb37ea5cbbf6118695ba1e3a69f85586b78708db83a36ad',
    peakVramMib: 2022.0,
    artifact: {
      imageId: 'colab_t4_instruct_pix2pix_edit_01',
      capability: 'edit',
      mimeType: 'image/png',
      width: 512,
      height: 512,
      inputWidth: 512,
      inputHeight: 512,
      modelId: 'instruct-pix2pix',
      modelRevision: '31519b5cb02a7fd89b906d88731cd4d6a7bbf88d',
      license: 'MIT (inherits SD 1.5 CreativeML Open RAIL-M)',
      seed: 2001,
      steps: 20,
      quantization: 'fp16_model_cpu_offload',
      generationDurationMs: 7988,
      originalPrompt:
        'Replace the dark navy background with a bright sunlit botanical garden while keeping the foreground objects unchanged',
      enhancedPrompt:
        'Replace the dark navy background with a bright sunlit botanical garden while keeping the foreground objects unchanged',
      isAiGenerated: true,
      methodDisclosure:
        'Exported Colab T4 InstructPix2Pix global image-to-image edit (7.988s, 2022.0 MiB peak VRAM; visual audit noted foreground color leakage).',
      educationalDisclaimer:
        'AI-edited research artifact (NOT mask-exact; unedited foreground sphere shifted green).',
      createdAt: '2026-12-27T05:57:27Z',
    },
  },
  {
    runKey: 'instruct-pix2pix::edit_02',
    isGenerativeModelOutput: true,
    outputRelativePath: 'images/instruct-pix2pix_edit_02.png',
    sha256: 'd22f1e38c3e6949799fc5a2fe6402025fda48ba310001ee3800f9379590be4cf',
    peakVramMib: 2021.8,
    artifact: {
      imageId: 'colab_t4_instruct_pix2pix_edit_02',
      capability: 'edit',
      mimeType: 'image/png',
      width: 512,
      height: 512,
      inputWidth: 512,
      inputHeight: 512,
      modelId: 'instruct-pix2pix',
      modelRevision: '31519b5cb02a7fd89b906d88731cd4d6a7bbf88d',
      license: 'MIT (inherits SD 1.5 CreativeML Open RAIL-M)',
      seed: 2002,
      steps: 20,
      quantization: 'fp16_model_cpu_offload',
      generationDurationMs: 6353,
      originalPrompt: 'Change the background to a warm wooden library wall with soft focus',
      enhancedPrompt: 'Change the background to a warm wooden library wall with soft focus',
      isAiGenerated: true,
      methodDisclosure:
        'Exported Colab T4 InstructPix2Pix global image-to-image edit (6.353s, 2021.8 MiB peak VRAM; visual audit noted bleached foreground objects).',
      educationalDisclaimer:
        'AI-edited research artifact (NOT mask-exact; foreground colors bleached).',
      createdAt: '2026-12-27T05:57:33Z',
    },
  },
  {
    runKey: 'controlnet-canny-sdxl::ctrl_01',
    isGenerativeModelOutput: true,
    outputRelativePath: 'images/controlnet-canny-sdxl_ctrl_01.png',
    sha256: '9006139c4ec40031443b6f0ebfac346caf1aa74c38c77d5f44dc2225559898b1',
    peakVramMib: 7719.4,
    artifact: {
      imageId: 'colab_t4_controlnet_canny_ctrl_01',
      capability: 'control',
      mimeType: 'image/png',
      width: 768,
      height: 768,
      inputWidth: 512,
      inputHeight: 512,
      modelId: 'controlnet-canny-sdxl',
      modelRevision: 'eb115a19a10d14909256db740ed109532ab1483c',
      license: 'CreativeML Open RAIL++-M',
      seed: 3001,
      steps: 20,
      quantization: 'fp16_model_cpu_offload_vae_tiling',
      generationDurationMs: 49706,
      originalPrompt:
        'A photorealistic studio photograph of a terracotta clay sphere and a brushed sapphire glass cube resting on walnut wood, preserving exact silhouette',
      enhancedPrompt:
        'A photorealistic studio photograph of a terracotta clay sphere and a brushed sapphire glass cube resting on walnut wood, preserving exact silhouette',
      isAiGenerated: true,
      methodDisclosure:
        'Exported Colab T4 ControlNet Canny SDXL partial run (49.706s, 7719.4 MiB peak VRAM; Stage 10 status: partial_success_with_subprocess_termination).',
      educationalDisclaimer:
        'AI-generated reference-conditioned research artifact (strong silhouette match; sphere/cube materials swapped).',
      createdAt: '2026-12-27T06:01:35Z',
    },
  },
  {
    runKey: 'enhance-lanczos-baseline::enh_01',
    isGenerativeModelOutput: false,
    outputRelativePath: 'images/enhance-lanczos-baseline_enh_01.png',
    sha256: '8cad425f4d45008e07cfbefe73dea161f140f22445f4a4bbf486f357980d72fa',
    peakVramMib: 0.0,
    artifact: {
      imageId: 'colab_cpu_lanczos_enh_01',
      capability: 'enhance',
      mimeType: 'image/png',
      width: 512,
      height: 512,
      inputWidth: 256,
      inputHeight: 256,
      modelId: 'enhance-lanczos-baseline',
      modelRevision: 'pillow_deterministic',
      license: 'HPND (Pillow)',
      seed: 0,
      steps: 1,
      quantization: 'cpu_interpolation_baseline_not_neural_sr',
      generationDurationMs: 19,
      originalPrompt: 'Upscale 256x256 geometric laboratory reference image 2x to 512x512 preserving crisp edges',
      enhancedPrompt: 'Conventional CPU Lanczos 2x resize + UnsharpMask (NOT neural super-resolution)',
      isAiGenerated: true,
      methodDisclosure:
        'Conventional CPU Pillow Lanczos + UnsharpMask interpolation (0.0186s, 0 MiB VRAM) — explicitly NOT neural super-resolution.',
      educationalDisclaimer:
        'Conventional interpolation reference output (not neural SR; Real-ESRGAN was not executed).',
      createdAt: '2026-12-27T06:05:15Z',
    },
  },
  {
    runKey: 'enhance-lanczos-baseline::enh_02',
    isGenerativeModelOutput: false,
    outputRelativePath: 'images/enhance-lanczos-baseline_enh_02.png',
    sha256: '8cad425f4d45008e07cfbefe73dea161f140f22445f4a4bbf486f357980d72fa',
    peakVramMib: 0.0,
    artifact: {
      imageId: 'colab_cpu_lanczos_enh_02',
      capability: 'enhance',
      mimeType: 'image/png',
      width: 512,
      height: 512,
      inputWidth: 256,
      inputHeight: 256,
      modelId: 'enhance-lanczos-baseline',
      modelRevision: 'pillow_deterministic',
      license: 'HPND (Pillow)',
      seed: 0,
      steps: 1,
      quantization: 'cpu_interpolation_baseline_not_neural_sr',
      generationDurationMs: 18,
      originalPrompt: 'Upscale 256x256 scientific specimen thumbnail 4x to 1024x1024 without ringing halos',
      enhancedPrompt: 'Conventional CPU Lanczos 2x resize + UnsharpMask (NOT neural super-resolution)',
      isAiGenerated: true,
      methodDisclosure:
        'Conventional CPU Pillow Lanczos + UnsharpMask (0.0178s, 0 MiB VRAM); Stage B runner hardcoded 512px (fixed in Stage C.5).',
      educationalDisclaimer:
        'Conventional interpolation reference output (not neural SR; Real-ESRGAN was not executed).',
      createdAt: '2026-12-27T06:05:15Z',
    },
  },
]);

/**
 * Strictly looks up an exported Stage B research record ONLY by exact `runKey`
 * (NEVER matches arbitrary or unrelated user prompts).
 */
export function getExportedResearchRecordByRunKey(runKey: string): ExportedResearchRecord | null {
  return STAGE_B_EXPORTED_RECORDS.find((r) => r.runKey === runKey) ?? null;
}

/**
 * Explicitly rejects mapping arbitrary user prompts to exported research artifacts.
 */
export function resolveExportedArtifactForUserPrompt(_prompt: string): null {
  return null;
}

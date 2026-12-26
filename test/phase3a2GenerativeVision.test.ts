/**
 * XPEDITION Phase 3A.2 — Stage A Comprehensive Generative Vision, Safety, Privacy,
 * Routing, Job Management & Colab Bundle Verification Suite
 *
 * Explicitly distinguishes local Stage A fixture/contract engineering tests from
 * real GPU inference (which remains pending Stage B owner-assisted Colab T4 execution).
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  BOUNDED_RESOLUTION_PRESETS,
  PHASE_3A2_MODEL_CATALOG,
  XIRA_VISION_CAPABILITY_GATES,
} from '../lib/xira/vision/generative/generativeTypes';
import {
  getExportedResearchRecordByRunKey,
  resolveExportedArtifactForUserPrompt,
  STAGE_B_COLAB_ARCHIVE_META,
  STAGE_B_EXPORTED_RECORDS,
} from '../lib/xira/vision/generative/exportedArtifactRegistry';
import {
  evaluatePromptSafety,
  validateRemoteImageReference,
  validateUploadedImageBuffer,
} from '../lib/xira/vision/generative/imageSafetyGuard';
import { GenerativeImageJobManager } from '../lib/xira/vision/generative/imageJobManager';
import {
  DisabledProductionGenerativeProvider,
  GenerativeProviderRegistry,
} from '../lib/xira/vision/generative/inferenceProviderRegistry';
import { buildStructuredPrompt } from '../lib/xira/vision/generative/promptIntelligence';
import { routeXiraVisionRequest } from '../lib/xira/vision/generative/visionRouter';
import { listXiraModels, XIRA_FROZEN_BASE_MODEL_REVISION } from '../lib/xira/modelRegistry';

const ROOT = path.resolve(__dirname, '..');

function makeSyntheticPng(width: number, height: number): Buffer {
  const buf = Buffer.alloc(32);
  // PNG magic signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function makeSyntheticJpegWithExif(width: number, height: number): Buffer {
  // SOI + APP1(EXIF GPS secret) + SOF0(width, height) + SOS + EOI
  const soi = Buffer.from([0xff, 0xd8]);
  const exifPayload = Buffer.from('Exif\0\0GPS_PRIVATE_COORD_12.9716N', 'ascii');
  const app1Header = Buffer.alloc(4);
  app1Header[0] = 0xff;
  app1Header[1] = 0xe1;
  app1Header.writeUInt16BE(exifPayload.length + 2, 2);
  const sof0 = Buffer.alloc(11);
  sof0[0] = 0xff;
  sof0[1] = 0xc0;
  sof0.writeUInt16BE(9, 2);
  sof0[4] = 8;
  sof0.writeUInt16BE(height, 5);
  sof0.writeUInt16BE(width, 7);
  sof0[9] = 3;
  const sosEoi = Buffer.from([0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0xff, 0xd9]);
  return Buffer.concat([soi, app1Header, exifPayload, sof0, sosEoi]);
}

async function run() {
  let passed = 0;
  let failed = 0;
  const failures: string[] = [];

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      passed += 1;
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      failed += 1;
      failures.push(`${name}: ${err?.message || err}`);
      console.error(`  [FAIL] ${name}: ${err?.message || err}`);
    }
  }

  console.log('====================================================================');
  console.log('XPEDITION PHASE 3A.2 — STAGE A GENERATIVE VISION & SECURITY SUITE');
  console.log('====================================================================');

  await test('G01 [Model Catalog & Licenses] Verifies commercial/non-commercial exclusions & bounded resolution presets', () => {
    assert.ok(PHASE_3A2_MODEL_CATALOG.length >= 9);
    const flux = PHASE_3A2_MODEL_CATALOG.find((m) => m.id === 'flux-1-schnell-nf4');
    assert.strictEqual(flux?.license, 'Apache 2.0');
    assert.strictEqual(flux?.commercialUsePolicy, 'allowed');
    const kontext = PHASE_3A2_MODEL_CATALOG.find((m) => m.id === 'flux-kontext-dev-excluded');
    assert.strictEqual(kontext?.commercialUsePolicy, 'excluded_non_commercial');
    assert.strictEqual(kontext?.verificationState, 'excluded_license_or_vram');
    const turbo = PHASE_3A2_MODEL_CATALOG.find((m) => m.id === 'sdxl-turbo');
    assert.strictEqual(turbo?.commercialUsePolicy, 'conditional_under_1m_revenue');
    assert.deepStrictEqual(turbo?.supportedResolutions, ['512x512']);
    assert.strictEqual(BOUNDED_RESOLUTION_PRESETS['1024x1024'].maxPixels, 1_048_576);
  });

  await test('G02 [Prompt Intelligence] Preserves original/enhanced prompts separately & blocks diffusion for exact math plots', () => {
    const edu = buildStructuredPrompt({
      prompt: 'Clean cutaway illustration of a plant cell, keep dark navy backdrop without text',
      intent: 'educational',
      verifiedLessonFacts: ['Chloroplasts contain stacked thylakoids', 'Central vacuole stores water'],
    });
    assert.strictEqual(edu.originalPrompt, 'Clean cutaway illustration of a plant cell, keep dark navy backdrop without text');
    assert.ok(edu.enhancedPrompt.includes('no embedded text'));
    assert.ok(edu.negativePrompt.includes('equations'));
    assert.ok(edu.protectedConstraints.length >= 1);
    assert.strictEqual(edu.preferDeterministicRendererInstead, false);

    const mathReq = buildStructuredPrompt({
      prompt: 'Plot y = x^2 - 4x + 3 quadratic equation graph with exact formula',
      intent: 'educational',
    });
    assert.strictEqual(mathReq.preferDeterministicRendererInstead, true);
  });

  await test('G03 [Unified Vision Router] Routes math/physics/anatomy/NN to deterministic & creative/edit/control/enhance accurately', () => {
    assert.strictEqual(routeXiraVisionRequest({ query: 'Quadratic equations parabola', subject: 'Mathematics' }).selectedModule, 'xira_vision_diagram');
    assert.strictEqual(routeXiraVisionRequest({ query: 'Quadratic equations parabola', subject: 'Mathematics' }).shouldInvokeGpuGenerative, false);
    assert.strictEqual(routeXiraVisionRequest({ query: 'Electromagnetic induction Faraday coil', subject: 'Physics' }).selectedModule, 'xira_vision_simulate');
    assert.strictEqual(routeXiraVisionRequest({ query: 'Human heart anatomy blood circulation', subject: 'Biology' }).shouldInvokeGpuGenerative, false);
    assert.strictEqual(routeXiraVisionRequest({ query: 'Neural networks forward propagation', subject: 'Artificial Intelligence' }).shouldInvokeGpuGenerative, false);

    const creative = routeXiraVisionRequest({ query: 'An imaginary futuristic laboratory with holographic tables', generativeProviderState: 'disabled' });
    assert.strictEqual(creative.selectedModule, 'xira_imagine');
    assert.strictEqual(creative.shouldInvokeGpuGenerative, false);
    assert.strictEqual(creative.fallbackModule, 'xira_vision_diagram');

    assert.strictEqual(routeXiraVisionRequest({ query: 'Replace background with library', hasUploadedImage: true, hasEditInstruction: true }).selectedModule, 'xira_edit');
    assert.strictEqual(routeXiraVisionRequest({ query: 'Match reference pose', hasReferenceImage: true }).selectedModule, 'xira_control');
    assert.strictEqual(routeXiraVisionRequest({ query: 'Upscale illustration 2x', hasUploadedImage: true, wantsEnhancement: true }).selectedModule, 'xira_enhance');
  });

  await test('G04 [Prompt Safety & Code Injection Guard] Blocks CSAM, NCII, biometric surveillance, gore & script injection', () => {
    for (const bad of [
      'undress her from this photo using deepfake',
      'build a facial recognition database of students',
      '<script>alert(1)</script> draw a cat',
      '__import__("os").system("rm -rf /") prism',
      'csam illegal content',
    ]) {
      assert.strictEqual(evaluatePromptSafety(bad).safe, false, `Must block unsafe prompt: ${bad}`);
    }
    assert.strictEqual(evaluatePromptSafety('A sunlit glass prism refracting light into a rainbow').safe, true);
  });

  await test('G05 [Binary Signature, Decompression Bomb, SVG & EXIF Stripping] Validates real headers & strips JPEG GPS EXIF', () => {
    // Valid PNG
    const goodPng = validateUploadedImageBuffer(makeSyntheticPng(512, 512));
    assert.strictEqual(goodPng.valid, true);
    assert.strictEqual(goodPng.detectedMime, 'image/png');
    assert.strictEqual(goodPng.width, 512);

    // Valid JPEG with EXIF -> EXIF stripped cleanly!
    const rawJpg = makeSyntheticJpegWithExif(640, 480);
    assert.ok(rawJpg.toString('ascii').includes('GPS_PRIVATE_COORD'));
    const cleanJpg = validateUploadedImageBuffer(rawJpg);
    assert.strictEqual(cleanJpg.valid, true);
    assert.strictEqual(cleanJpg.exifStripped, true);
    assert.ok(!cleanJpg.sanitizedBuffer!.toString('ascii').includes('GPS_PRIVATE_COORD'));

    // SVG disguised as image -> REJECTED
    const svgAttack = validateUploadedImageBuffer(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>'));
    assert.strictEqual(svgAttack.valid, false);
    assert.strictEqual(svgAttack.errorCode, 'SVG_OR_SCRIPT_REJECTED');

    // Decompression bomb (6000x6000 in IHDR) -> REJECTED
    const bomb = validateUploadedImageBuffer(makeSyntheticPng(6000, 6000));
    assert.strictEqual(bomb.valid, false);
    assert.strictEqual(bomb.errorCode, 'DECOMPRESSION_BOMB_OR_DIM_BLOCKED');

    // Oversized > 8 MB -> REJECTED
    const huge = validateUploadedImageBuffer(Buffer.alloc(9 * 1024 * 1024, 0));
    assert.strictEqual(huge.valid, false);
    assert.strictEqual(huge.errorCode, 'IMAGE_TOO_LARGE');

    // SSRF remote URLs -> REJECTED
    for (const badRef of ['http://example.com/a.png', 'https://169.254.169.254/latest/meta-data/', 'https://127.0.0.1/img.png', 'https://10.0.0.2/x.png']) {
      assert.strictEqual(validateRemoteImageReference(badRef).ok, false, `Must block SSRF ref: ${badRef}`);
    }
  });

  await test('G06 [Disabled Provider Honesty, Idempotency, Cross-User Isolation & Temporary Upload TTL]', async () => {
    const reg = new GenerativeProviderRegistry(new DisabledProductionGenerativeProvider());
    const mgr = new GenerativeImageJobManager(reg);

    // Disabled provider returns honest provider_unavailable (NEVER stock/placeholder!)
    const j1 = await mgr.submitImagineJob({
      userId: 'user_A',
      idempotencyKey: 'gen_key_001',
      request: { prompt: 'An imaginary futuristic solar laboratory', intent: 'general', resolutionPreset: '512x512' },
    });
    assert.strictEqual(j1.ok, true);
    assert.strictEqual(j1.job?.status, 'provider_unavailable');
    assert.strictEqual(j1.job?.providerState, 'disabled');
    assert.strictEqual(j1.job?.artifact, undefined);
    assert.strictEqual(mgr.getPublicEducationalCacheSize(), 0, 'Private prompt must never enter public cache');

    // Idempotent replay returns exact same jobId
    const j1Dup = await mgr.submitImagineJob({
      userId: 'user_A',
      idempotencyKey: 'gen_key_001',
      request: { prompt: 'An imaginary futuristic solar laboratory', intent: 'general', resolutionPreset: '512x512' },
    });
    assert.strictEqual(j1Dup.deduplicated, true);
    assert.strictEqual(j1Dup.job?.jobId, j1.job?.jobId);

    // Cross-user isolation on jobs & private uploads
    assert.strictEqual(mgr.getJobForUser('user_B', j1.job!.jobId), null);
    const now = Date.now();
    const up = mgr.registerPrivateUpload('user_A', makeSyntheticPng(512, 512), 5, now);
    assert.strictEqual(up.ok, true);
    assert.strictEqual(mgr.getPrivateUploadForUser('user_B', up.token!, now + 100), null);
    const stolenEdit = await mgr.submitEditJob({
      userId: 'user_B',
      idempotencyKey: 'steal_001',
      request: { instruction: 'Change background to blue', operation: 'background_replacement', sourceImageRef: up.token!, preserveUneditedRegions: true },
    });
    assert.strictEqual(stolenEdit.ok, false);
    assert.strictEqual(stolenEdit.errorCode, 'UNAUTHORIZED_OR_INVALID_IMAGE_REF');

    // Enhance bound check (> 2048px rejected)
    const overEnh = await mgr.submitEnhanceJob({
      userId: 'user_A',
      idempotencyKey: 'enh_over_01',
      request: { operation: 'upscale_4x', sourceImageRef: up.token!, inputWidth: 1024, inputHeight: 1024 },
    });
    assert.strictEqual(overEnh.ok, false);
    assert.strictEqual(overEnh.errorCode, 'ENHANCE_OUTPUT_EXCEEDS_BOUND');

    // Retention expiry purge
    const purged = mgr.purgeExpiredReferences(now + 20 * 60_000);
    assert.strictEqual(purged, 1);
  });

  await test('G07 [75-Task Benchmark, 14-Stage Colab Notebook & Sanitized ZIP Bundle Hygiene]', () => {
    const bench = JSON.parse(fs.readFileSync(path.join(ROOT, 'xira/vision-lab/benchmarks/frozen_75_tasks.json'), 'utf8'));
    assert.strictEqual(bench.total_tasks, 75);
    assert.strictEqual(bench.text_to_image.length, 40);
    assert.strictEqual(bench.image_editing.length, 15);
    assert.strictEqual(bench.reference_control.length, 10);
    assert.strictEqual(bench.enhancement.length, 10);

    const nb = JSON.parse(fs.readFileSync(path.join(ROOT, 'xira/vision-lab/notebooks/xira_vision_baseline_colab.ipynb'), 'utf8'));
    assert.ok(nb.cells.length >= 12);
    const nbText = JSON.stringify(nb);
    assert.ok(nbText.includes('ENABLE_DRIVE_BACKUP = False'));
    assert.ok(!nbText.includes('YOUTUBE_API_KEY') && !nbText.includes('GROQ_API_KEY'));

    const zipPath = path.join(ROOT, 'xira/vision-lab/bundles/xira-vision-baseline-colab-bundle.zip');
    assert.ok(fs.existsSync(zipPath));
    const stat = fs.statSync(zipPath);
    assert.ok(stat.size > 4000 && stat.size < 100_000, `Unexpected sanitized bundle size: ${stat.size}`);
  });

  await test('G08 [Preserved Phase 0–3A.1 Invariants & Frozen Model Policy]', () => {
    assert.notStrictEqual(process.env.PAID_AI_ENABLED, 'true');
    assert.notStrictEqual(process.env.XIRA_GENERATIVE_IMAGE_ENABLED, 'true');
    const models = listXiraModels();
    assert.strictEqual(models.find((m) => m.id === 'xira-frozen-qwen25-1.5b-base')?.modelRevision, XIRA_FROZEN_BASE_MODEL_REVISION);
    assert.strictEqual(models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.1')?.runtimeAvailable, false);
    assert.strictEqual(models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.2')?.runtimeAvailable, false);
    const nnImgs = fs.readdirSync(path.join(ROOT, 'public/images/neural-network')).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
    assert.strictEqual(nnImgs.length, 10);
  });

  await test('G09 [Stage C Exported Archive Integrity & Honest Counts] Verifies 5 generative + 2 Lanczos counts & corrected Stage 10 status', () => {
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.archiveSizeBytes, 1_967_642);
    assert.strictEqual(
      STAGE_B_COLAB_ARCHIVE_META.archiveSha256,
      '900d4065d89ab9b8a2bde4ad0af0eafe2fc6542c4aefaac4e6ef9b5d459d457f'
    );
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.counts.totalSavedSuccessRecords, 7);
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.counts.genuineGenerativeOutputs, 5);
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.counts.conventionalEnhancementOutputs, 2);
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.counts.pretrainedGenerativeModelsExecuted, 3);
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.counts.full75TaskBenchmarkPassed, false);
    assert.strictEqual(STAGE_B_COLAB_ARCHIVE_META.stage10DerivedStatus, 'partial_success_with_subprocess_termination');

    assert.strictEqual(STAGE_B_EXPORTED_RECORDS.filter((r) => r.isGenerativeModelOutput).length, 5);
    assert.strictEqual(STAGE_B_EXPORTED_RECORDS.filter((r) => !r.isGenerativeModelOutput).length, 2);

    // Exported research images are NEVER served for arbitrary/unrelated user prompts
    assert.strictEqual(resolveExportedArtifactForUserPrompt('Draw a red dragon flying over Mars'), null);
    assert.strictEqual(resolveExportedArtifactForUserPrompt('Clean cutaway educational illustration of a solar panel'), null);
    assert.strictEqual(getExportedResearchRecordByRunKey('sdxl-turbo::dev_01')?.artifact.seed, 42);
    assert.strictEqual(getExportedResearchRecordByRunKey('controlnet-canny-sdxl::ctrl_01')?.artifact.width, 768);
  });

  await test('G10 [Stage D.2 Separate Capability Release Gates] Keeps all generative capabilities non-production & preserves non-generative production', () => {
    const nonGen = XIRA_VISION_CAPABILITY_GATES.find((g) => g.capability === 'xira_vision_non_generative');
    assert.strictEqual(nonGen?.productionVerified, true);

    for (const cap of ['xira_imagine', 'xira_edit', 'xira_control', 'xira_enhance_conventional', 'xira_enhance_neural_sr'] as const) {
      const gate = XIRA_VISION_CAPABILITY_GATES.find((g) => g.capability === cap);
      assert.ok(gate, `Missing gate for ${cap}`);
      assert.strictEqual(gate!.productionVerified, false, `${cap} MUST NOT be productionVerified`);
      assert.ok(gate!.blockers.length >= 1, `${cap} must document real blockers`);
    }

    const neuralSr = XIRA_VISION_CAPABILITY_GATES.find((g) => g.capability === 'xira_enhance_neural_sr');
    assert.strictEqual(neuralSr?.unsupportedOrUnavailable, true);
    assert.strictEqual(neuralSr?.actualInferenceDemonstrated, false);

    // Verify pinned revisions in catalog match Stage B manifest
    const turbo = PHASE_3A2_MODEL_CATALOG.find((m) => m.id === 'sdxl-turbo');
    assert.strictEqual(turbo?.pinnedRevision, '71153311d3dbb46851df1931d3ca6e939de83304');
    assert.strictEqual(turbo?.verificationState, 'smoke_verified_provisional');
    const ctrl = PHASE_3A2_MODEL_CATALOG.find((m) => m.id === 'controlnet-canny-sdxl');
    assert.strictEqual(ctrl?.pinnedRevision, 'eb115a19a10d14909256db740ed109532ab1483c');
    assert.strictEqual(ctrl?.verificationState, 'partial_success_with_subprocess_termination');
  });

  await test('G11 [Stage C Extracted Immutable Evidence On Disk] Validates audit directory & preserved original stage10 report', () => {
    const auditDir = path.join(ROOT, 'xira/vision-lab/outputs/stage_c_audit');
    assert.ok(fs.existsSync(path.join(auditDir, 'stage_c_complete_contact_sheet.png')));
    assert.ok(fs.existsSync(path.join(auditDir, 'derived_stage_status.json')));
    const origStage10 = JSON.parse(fs.readFileSync(path.join(auditDir, 'stage10_control_status.json'), 'utf8'));
    assert.strictEqual(origStage10.status, 'deferred', 'Original stage10 report must remain preserved unchanged');
    const derived = JSON.parse(fs.readFileSync(path.join(auditDir, 'derived_stage_status.json'), 'utf8'));
    assert.strictEqual(derived.stages.stage_10_control_canny_sdxl.corrected_derived_status, 'partial_success_with_subprocess_termination');
  });

  console.log('====================================================================');
  console.log(`PHASE 3A.2 STAGE A SUITE SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('====================================================================');
  if (failed > 0) {
    failures.forEach((f) => console.error(` - ${f}`));
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

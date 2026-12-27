import assert from 'node:assert/strict';
import test from 'node:test';
import sharp from 'sharp';
import {
  buildEducationalImageProxyUrl,
  fetchAndProcessEducationalImage,
  isAllowedProxyImageUrl,
  isDerivativeProcessingPermitted,
} from '../lib/xira/vision/imageProcessing';
import { buildEducationalImageAnnotation } from '../lib/xira/vision/imageAnnotationEngine';
import { planStepMultimediaQueries } from '../lib/xira/vision/multimedia/queryPlanner';
import { classifyMultimediaIntent } from '../lib/xira/vision/multimedia/multimediaRouter';
import type { MultimediaResourceV1 } from '../lib/xira/vision/multimedia/multimediaTypes';

test('Phase 4B.2-R4: SSRF allowlist blocks private hosts, non-HTTPS, and arbitrary domains', () => {
  assert.equal(isAllowedProxyImageUrl('https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg'), true);
  assert.equal(isAllowedProxyImageUrl('https://images-assets.nasa.gov/image/PIA12345/PIA12345~thumb.jpg'), true);
  assert.equal(isAllowedProxyImageUrl('http://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg'), false);
  assert.equal(isAllowedProxyImageUrl('https://127.0.0.1/secret.png'), false);
  assert.equal(isAllowedProxyImageUrl('https://169.254.169.254/latest/meta-data'), false);
  assert.equal(isAllowedProxyImageUrl('https://evil.example.com/payload.png'), false);
  assert.equal(
    buildEducationalImageProxyUrl('https://upload.wikimedia.org/wikipedia/commons/a/a9/Example.jpg', 'CC BY-SA 4.0', 960)
      .startsWith('/api/xira/v1/image-proxy?'),
    true
  );
});

test('Phase 4B.2-R4: License derivative gate permits CC0/PD/CC-BY/CC-BY-SA and blocks NC/ND/unknown', () => {
  assert.equal(isDerivativeProcessingPermitted('CC0 1.0'), true);
  assert.equal(isDerivativeProcessingPermitted('Public domain'), true);
  assert.equal(isDerivativeProcessingPermitted('CC BY 4.0'), true);
  assert.equal(isDerivativeProcessingPermitted('CC BY-SA 3.0'), true);
  assert.equal(isDerivativeProcessingPermitted('CC BY-NC 4.0'), false);
  assert.equal(isDerivativeProcessingPermitted('CC BY-ND 4.0'), false);
  assert.equal(isDerivativeProcessingPermitted('All rights reserved'), false);
  assert.equal(isDerivativeProcessingPermitted(''), false);
});

test('Phase 4B.2-R4: Sharp conventional image processor optimizes PNG -> WebP and caches repeat calls', async () => {
  const samplePng = await sharp({
    create: { width: 1400, height: 900, channels: 3, background: { r: 20, g: 84, b: 61 } },
  })
    .png()
    .toBuffer();

  const mockFetch: typeof fetch = async () =>
    new Response(new Uint8Array(samplePng), {
      status: 200,
      headers: { 'content-type': 'image/png', 'content-length': String(samplePng.length) },
    });

  const url = 'https://upload.wikimedia.org/wikipedia/commons/test/photosynthesis_test_unit.png';
  const first = await fetchAndProcessEducationalImage({
    url,
    maxWidth: 960,
    licenseName: 'CC BY-SA 4.0',
    fetchImpl: mockFetch,
  });

  assert.equal(first.ok, true);
  assert.equal(first.processed, true);
  assert.equal(first.contentType, 'image/webp');
  assert.equal(first.cached, false);
  assert.ok(first.operations.includes('webp_encode'));
  assert.ok(first.buffer && first.buffer.length > 0);

  const meta = await sharp(first.buffer!).metadata();
  assert.equal(meta.width, 960);

  // Second request hits LRU cache cleanly
  const second = await fetchAndProcessEducationalImage({
    url,
    maxWidth: 960,
    licenseName: 'CC BY-SA 4.0',
    fetchImpl: mockFetch,
  });
  assert.equal(second.ok, true);
  assert.equal(second.cached, true);

  // Non-derivative license passes through unmodified
  const ncUrl = 'https://upload.wikimedia.org/wikipedia/commons/test/photosynthesis_nc_unit.png';
  const ncRes = await fetchAndProcessEducationalImage({
    url: ncUrl,
    maxWidth: 960,
    licenseName: 'CC BY-NC-ND 4.0',
    fetchImpl: mockFetch,
  });
  assert.equal(ncRes.ok, true);
  assert.equal(ncRes.processed, false);
  assert.equal(ncRes.contentType, 'image/png');
});

test('Phase 4B.2-R4: Query planner generates concise multi-stage image queries & annotation engine builds accurate legends', () => {
  const input = {
    conceptSlug: 'photosynthesis',
    conceptName: 'Photosynthesis',
    subject: 'Biology',
    stepId: 'step_1',
    stepNumber: 1,
    stepTitle: 'How Plants Convert Sunlight into Chemical Energy in Chloroplasts',
  };
  const intent = classifyMultimediaIntent(input);
  const planned = planStepMultimediaQueries(input, intent);

  assert.ok(planned.imageQueries.length >= 2);
  assert.ok(planned.imageQueries.some((q) => /photosynthesis/i.test(q)));
  assert.ok(planned.imageQueries.some((q) => /chloroplast/i.test(q)));

  const sampleResource: MultimediaResourceV1 = {
    schemaVersion: '1.0.0',
    resourceId: 'wiki_photo_1',
    conceptId: 'photosynthesis',
    lessonStepId: 'step_1',
    mediaType: 'scientific_diagram',
    title: 'Photosynthesis en',
    description: 'Overview of photosynthesis in a plant leaf and chloroplast.',
    provider: 'wikimedia_commons',
    originalSourceUrl: 'https://commons.wikimedia.org/wiki/File:Photosynthesis_en.svg',
    authorizedEmbedUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Photosynthesis_en.svg/960px-Photosynthesis_en.svg.png',
    thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Photosynthesis_en.svg/960px-Photosynthesis_en.svg.png',
    creatorOrOrg: 'At09kg',
    licenseName: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    attributionText: 'Photosynthesis en — At09kg (CC BY-SA 4.0, via Wikimedia Commons).',
    embeddingPermission: 'allowed',
    commercialUsePermission: 'allowed',
    educationalRelevanceScore: 0.9,
    sourceTrustScore: 0.9,
    difficultyLevel: 'intermediate',
    language: 'english',
    durationSeconds: null,
    verifiedSegment: null,
    retrievedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    refreshPolicyHours: 24,
    accessibility: {
      altText: 'Photosynthesis diagram',
      captionsAvailable: 'unknown',
      transcriptAvailable: 'unknown',
      reducedMotionSafe: true,
      keyboardAccessible: true,
    },
    verificationStatus: 'verified_live',
    metadataRelevanceOnly: true,
    selectionReasonCodes: ['wikimedia_open_license_verified'],
    fallbackResource: { mediaType: 'scientific_diagram', title: 'Fallback', description: 'Fallback' },
  };

  const ann = buildEducationalImageAnnotation({
    resource: sampleResource,
    conceptName: 'Photosynthesis',
    subject: 'Biology',
    stepTitle: 'Light-Dependent Reactions',
    imageIndex: 0,
    totalImages: 4,
  });

  assert.equal(ann.mode, 'legend');
  assert.ok(ann.items.length >= 3);
  assert.ok(ann.items.some((i) => /thylakoid/i.test(i.label)));
  assert.ok(ann.items.some((i) => /stroma/i.test(i.label)));
  assert.ok(ann.buddySummaryScript.includes('Photosynthesis en'));
});

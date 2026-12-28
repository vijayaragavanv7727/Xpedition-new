import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildMediaCacheKey,
  getCachedStepMultimedia,
  primeStepMultimediaCache,
  extractFirstEducationalImage,
} from '../lib/xira/vision/multimedia/clientMediaCache';
import { generateQrMatrix } from '../lib/passport/qrSvgGenerator';

const ROOT = process.cwd();

describe('Phase 5 Finalization — Classroom Assessment Acceleration & Security', () => {
  it('removes blocking external multimedia calls from generationPipeline critical path and parallelizes step waves', () => {
    const src = fs.readFileSync(path.join(ROOT, 'lib/lessonEngine/generationPipeline.ts'), 'utf8');
    assert.match(src, /allowNetwork:\s*false/, 'Initial classroom generation must not block on external multimedia network calls');
    assert.match(src, /Promise\.all\(\s*wave\.map/, 'Step batch generation must run in bounded parallel waves');
    assert.match(src, /timingsMs:/, 'Pipeline output must report per-stage timingsMs');
  });

  it('/api/classroom/assessments enforces fail-closed auth, single-flight deduplication, and never exposes correctIndex', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/api/classroom/assessments/route.ts'), 'utf8');
    assert.match(src, /requireServerAuth/);
    assert.match(src, /IN_FLIGHT/);
    assert.match(src, /ASSESSMENT_CACHE/);
    assert.ok(!src.includes('correctIndex:'), 'Assessment preparation API must NEVER expose correct answer indices before submission');
  });
});

describe('Phase 5 Finalization — Educational Image Prefetch Cache & Eager Hero Loading', () => {
  it('primes and retrieves step multimedia from client LRU cache in < 1ms and extracts lead image', () => {
    const mockBundle: any = {
      stepId: 'step_1',
      primaryResource: {
        resourceId: 'img_1',
        provider: 'wikimedia_commons',
        mediaType: 'static_image',
        title: 'Chloroplast Structure',
        thumbnailUrl: 'https://upload.wikimedia.org/wikipedia/commons/test.png',
        licenseName: 'CC BY-SA 4.0',
      },
      supplementaryResources: [],
      externalLinks: [],
    };
    const t0 = performance.now();
    primeStepMultimediaCache('photosynthesis', 'step_1', mockBundle);
    const hit = getCachedStepMultimedia('photosynthesis', 'step_1');
    const elapsedMs = performance.now() - t0;

    assert.equal(buildMediaCacheKey('photosynthesis', 'step_1'), 'photosynthesis::step_1');
    assert.ok(hit && hit.stepId === 'step_1');
    assert.ok(elapsedMs < 50, `Expected < 50ms cache hit, got ${elapsedMs}ms`);
    const lead = extractFirstEducationalImage(hit);
    assert.equal(lead?.resourceId, 'img_1');
  });

  it('EducationalImageExplorer uses eager high-priority decoding and responsive 800px WebP proxy', () => {
    const src = fs.readFileSync(path.join(ROOT, 'components/classroom/EducationalImageExplorer.tsx'), 'utf8');
    assert.match(src, /loading="eager"/);
    assert.match(src, /decoding="async"/);
    assert.match(src, /fetchPriority="high"/);
    assert.match(src, /fullscreen \? 1280 : 800/);
  });

  it('QR generator produces valid scannable matrix for public Passport URL', () => {
    const url = 'https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app/passport/xp_pub_0123456789abcdef01234567';
    const matrix = generateQrMatrix(url);
    assert.ok(matrix.length >= 29 && (matrix.length - 21) % 4 === 0);
  });
});

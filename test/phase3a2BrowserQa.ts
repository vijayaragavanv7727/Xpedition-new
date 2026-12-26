/**
 * XPEDITION Phase 3A.2 — Stage A Real Chromium Browser QA (1920x1080 + 390x844)
 *
 * Clearly labeled as Stage A UI & fallback contract verification (NOT real GPU outputs,
 * which remain pending Stage B owner-assisted Colab T4 execution).
 *
 * Verifies:
 *   1. Disabled generative provider state inside Smart Board + one-click fallback to deterministic diagram
 *   2. Fixture-labeled AI-generated illustration display with provenance badge, callouts & metadata
 *   3. Broken generated-image URL automatic error recovery
 *   4. Mobile 390x844 responsiveness + reduced-motion compatibility
 *   5. Curated Neural Networks & COC World preservation
 */

import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { synthesizeVisualSpecV2 } from '../lib/xira/vision/visualSpecSynthesizer';

const ROOT = 'C:\\Users\\VIJAYA RAGAVAN\\Desktop\\xpedition\\XPEDITION\\Production';
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');

const ART_DIR = path.join(ROOT, 'test', 'artifacts', 'phase3a2');
const PORT = 3130;
const BASE_URL = `http://127.0.0.1:${PORT}`;
fs.mkdirSync(ART_DIR, { recursive: true });

function makeLesson(slug: string, name: string, subject: string, visualSpec: any) {
  return {
    status: 'ready',
    cached: true,
    classroomLesson: {
      id: `p3a2_${slug}`,
      conceptId: slug,
      topicTitle: name,
      subject,
      category: subject,
      difficulty: 'intermediate',
      estimatedMinutes: 8,
      definition: `${name} — Phase 3A.2 Stage A Smart Board verification.`,
      learningObjective: `Inspect generative visual provenance & fallback handling for ${name}.`,
      contentOrigin: 'generated',
      steps: [
        {
          id: `${slug}_s1`,
          stepNumber: 1,
          title: name,
          boardTitle: name,
          boardSummary: `Stage A Smart Board verification for ${name}.`,
          buddyDialogue: `Let us inspect how XIRA handles visual fallbacks and provenance for ${name}.`,
          keyPrinciple: `Verified visuals always disclose their origin clearly.`,
          visualSpec,
          stage: 'explain',
        },
      ],
      notes: [],
      flashcards: [],
      sources: [],
      formulas: [],
    },
  };
}

async function waitForServer(url: string, timeoutMs = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok || r.status === 401 || r.status === 503) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  return false;
}

async function run() {
  const fixtures = new Map<string, any>();

  // 1. Disabled-provider honest unavailable state
  const disabledSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'futuristic_lab_3a2', conceptName: 'Futuristic Robotics Lab', subject: 'Engineering', stepId: 's1', stepNumber: 1, stepTitle: 'Concept Visualization' }).spec,
    generativeStatus: 'disabled',
  };
  fixtures.set('futuristic_lab_3a2', makeLesson('futuristic_lab_3a2', 'Futuristic Robotics Lab', 'Engineering', disabledSpec));

  // 2. Fixture-labeled generated-image display (uses local public PNG strictly as Stage A UI rendering fixture)
  const previewSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'gen_preview_3a2', conceptName: 'Neural Network Cutaway Concept', subject: 'Artificial Intelligence', stepId: 's1', stepNumber: 1, stepTitle: 'AI Provenance Preview' }).spec,
    generativeStatus: 'experimental',
    generatedImage: {
      imageId: 'fixture_stage_a_01',
      capability: 'educational_illustration',
      imageUrl: '/images/neural-network/step-01-one-neuron.png',
      mimeType: 'image/png',
      width: 1024,
      height: 1024,
      modelId: 'sdxl-base-1.0',
      modelRevision: 'stage_a_ui_fixture_not_gpu_output',
      license: 'CreativeML Open RAIL++-M',
      seed: 42,
      steps: 25,
      quantization: 'fp16',
      generationDurationMs: 0,
      originalPrompt: 'Stage A UI fixture verifying AI provenance badge & callout overlays',
      enhancedPrompt: 'Stage A UI fixture',
      isAiGenerated: true,
      methodDisclosure: 'Stage A UI fixture (real GPU output pending Stage B).',
      educationalDisclaimer: 'AI-generated conceptual illustration (Stage A UI Fixture); verify technical facts with diagram.',
      programmaticCallouts: [
        { id: 'c1', label: 'Input Layer', detail: 'Programmatically overlaid label — never relies on diffusion text.', xPercent: 25, yPercent: 50 },
        { id: 'c2', label: 'Hidden Nodes', detail: 'Interactive focus callout rendered in React.', xPercent: 60, yPercent: 45 },
      ],
      createdAt: new Date().toISOString(),
    },
  };
  fixtures.set('gen_preview_3a2', makeLesson('gen_preview_3a2', 'AI Provenance Preview', 'Artificial Intelligence', previewSpec));

  // 3. Broken generated-image URL recovery
  const brokenSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'gen_broken_3a2', conceptName: 'Broken Generated Asset Recovery', subject: 'Science', stepId: 's1', stepNumber: 1, stepTitle: 'Broken URL Fallback' }).spec,
    generativeStatus: 'experimental',
    generatedImage: {
      ...previewSpec.generatedImage,
      imageId: 'fixture_broken_01',
      imageUrl: '/images/nonexistent_broken_3a2_test.png',
    },
  };
  fixtures.set('gen_broken_3a2', makeLesson('gen_broken_3a2', 'Broken Asset Recovery', 'Science', brokenSpec));

  const srv = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['next', 'start', '-p', String(PORT)], {
    cwd: ROOT,
    env: {
      ...process.env,
      PAID_AI_ENABLED: 'false',
      XIRA_SLM_ENABLED: 'false',
      XIRA_SLM_RELEASE_GATE_PASSED: 'false',
      COMFYUI_ENABLED: 'false',
      SARVAM_TTS_ENABLED: 'false',
      XIRA_GENERATIVE_IMAGE_ENABLED: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });

  try {
    const up = await waitForServer(`${BASE_URL}/api/health`);
    if (!up) throw new Error('Production server failed to start');

    const browser = await chromium.launch({ headless: true });
    const results: any[] = [];

    // Desktop 1920x1080
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    await page.route('**/api/classroom/generate', async (route: any) => {
      const slug = new URL(page.url()).pathname.split('/').pop() || '';
      const payload = fixtures.get(slug);
      if (payload) await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
      else await route.continue();
    });

    // Case 1: Disabled provider honest state + fallback button
    const errs1: string[] = [];
    page.on('pageerror', (e: any) => errs1.push(String(e)));
    await page.goto(`${BASE_URL}/class/futuristic_lab_3a2`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForSelector('[data-testid="smartboard-generated-unavailable"]', { timeout: 10000 });
    const shot1 = path.join(ART_DIR, 'p3a2_disabled_state_1920x1080.png');
    await page.screenshot({ path: shot1, fullPage: false });
    await page.click('[data-testid="generated-fallback-diagram-btn"]');
    const ov1 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    results.push({ testType: 'stage_a_disabled_provider_fallback', viewport: '1920x1080', overflowX: ov1, pageErrors: errs1, passed: errs1.length === 0 && !ov1, screenshot: shot1 });

    // Case 2: Provenance badge + programmatic callouts (Stage A UI fixture)
    const errs2: string[] = [];
    page.on('pageerror', (e: any) => errs2.push(String(e)));
    await page.goto(`${BASE_URL}/class/gen_preview_3a2`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForSelector('[data-testid="ai-generated-provenance-badge"]', { timeout: 10000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="smartboard-generated-image-view"] img') as HTMLImageElement | null;
      return Boolean(img && img.complete && img.naturalWidth > 0);
    }, { timeout: 10000 });
    const shot2 = path.join(ART_DIR, 'p3a2_provenance_overlay_1920x1080.png');
    await page.screenshot({ path: shot2, fullPage: false });
    const ov2 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    results.push({ testType: 'stage_a_fixture_provenance_and_callouts', viewport: '1920x1080', overflowX: ov2, pageErrors: errs2, passed: errs2.length === 0 && !ov2, screenshot: shot2 });

    // Case 3: Broken URL automatic fallback
    const errs3: string[] = [];
    page.on('pageerror', (e: any) => errs3.push(String(e)));
    await page.goto(`${BASE_URL}/class/gen_broken_3a2`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForSelector('[data-testid="smartboard-generated-unavailable"]', { timeout: 10000 });
    results.push({ testType: 'stage_a_broken_url_recovery', viewport: '1920x1080', pageErrors: errs3, passed: errs3.length === 0 });

    // Case 4 & 5: Curated Neural Networks & COC World preservation
    for (const r of ['/class/neural_network_basics', '/world']) {
      const e: string[] = [];
      page.on('pageerror', (x: any) => e.push(String(x)));
      await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle', timeout: 25000 });
      const ov = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
      results.push({ testType: 'preserved_ui_check', slug: r, viewport: '1920x1080', overflowX: ov, pageErrors: e, passed: e.length === 0 && !ov });
    }
    await ctx.close();

    // Mobile 390x844 + reduced-motion
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const mobPage = await mobCtx.newPage();
    await mobPage.route('**/api/classroom/generate', async (route: any) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fixtures.get('futuristic_lab_3a2')) });
    });
    const mobErrs: string[] = [];
    mobPage.on('pageerror', (e: any) => mobErrs.push(String(e)));
    await mobPage.goto(`${BASE_URL}/class/futuristic_lab_3a2`, { waitUntil: 'networkidle', timeout: 25000 });
    await mobPage.click('[data-testid="smartboard-toggle-generated-btn"]');
    await mobPage.waitForSelector('[data-testid="smartboard-generated-unavailable"]', { timeout: 10000 });
    const mobOv = await mobPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    const mobShot = path.join(ART_DIR, 'p3a2_disabled_mobile_390x844.png');
    await mobPage.screenshot({ path: mobShot, fullPage: false });
    results.push({ testType: 'stage_a_mobile_reduced_motion', viewport: '390x844', overflowX: mobOv, pageErrors: mobErrs, passed: mobErrs.length === 0 && !mobOv, screenshot: mobShot });
    await mobCtx.close();

    await browser.close();
    const out = { totalScenarios: results.length, passedCount: results.filter((r) => r.passed).length, allOk: results.every((r) => r.passed), results };
    fs.writeFileSync(path.join(ART_DIR, 'phase3a2_browser_qa_report.json'), JSON.stringify(out, null, 2));
    console.log(JSON.stringify({ totalScenarios: out.totalScenarios, passedCount: out.passedCount, allOk: out.allOk }, null, 2));
    if (!out.allOk) process.exit(1);
  } finally {
    if (process.platform === 'win32' && srv.pid) {
      spawn('taskkill', ['/pid', String(srv.pid), '/f', '/t']);
    } else {
      srv.kill('SIGTERM');
    }
  }
}

run().catch((err) => {
  console.error('PHASE3A2_BROWSER_QA_ERROR:', err);
  process.exit(1);
});

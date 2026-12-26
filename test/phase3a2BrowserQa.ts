/**
 * XPEDITION Phase 3A.2 — Stage D.3 Real Chromium Browser QA (1920x1080 + 390x844)
 *
 * Explicitly distinguishes:
 *   - Real exported Colab T4 GPU PNG rendering (served strictly via local Playwright route
 *     interception from gitignored `xira/vision-lab/outputs/stage_c_audit/images/` — NEVER
 *     simulating a live inference provider!)
 *   - Disabled production provider honest fallback (`XIRA_GENERATIVE_IMAGE_ENABLED=false`)
 *   - Broken image-URL automatic recovery
 *   - Preserved curated Neural Networks & COC World pages
 */

import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { synthesizeVisualSpecV2 } from '../lib/xira/vision/visualSpecSynthesizer';
import { getExportedResearchRecordByRunKey } from '../lib/xira/vision/generative/exportedArtifactRegistry';

const ROOT = 'C:\\Users\\VIJAYA RAGAVAN\\Desktop\\xpedition\\XPEDITION\\Production';
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');

const ART_DIR = path.join(ROOT, 'test', 'artifacts', 'phase3a2');
const AUDIT_IMAGES_DIR = path.join(ROOT, 'xira', 'vision-lab', 'outputs', 'stage_c_audit', 'images');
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
      definition: `${name} — Phase 3A.2 Stage D Smart Board verification.`,
      learningObjective: `Inspect real exported GPU artifact provenance & fallback handling for ${name}.`,
      contentOrigin: 'generated',
      steps: [
        {
          id: `${slug}_s1`,
          stepNumber: 1,
          title: name,
          boardTitle: name,
          boardSummary: `Stage D Smart Board verification for ${name}.`,
          buddyDialogue: `Let us inspect how XIRA displays verified visual provenance and safe fallbacks for ${name}.`,
          keyPrinciple: `Verified visuals always disclose model, seed, latency, and research vs live origin clearly.`,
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

  // 2. Real Exported Colab T4 GPU Output #1: SDXL Turbo Solar Panel + Programmatic Callout Overlays
  const turboRec = getExportedResearchRecordByRunKey('sdxl-turbo::dev_01')!;
  const realTurboSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'solar_panel_exported_gpu', conceptName: 'Solar Panel (Exported Colab T4 Output)', subject: 'Physics', stepId: 's1', stepNumber: 1, stepTitle: 'Photovoltaic Concept Visual' }).spec,
    generativeStatus: 'experimental',
    generatedImage: {
      ...turboRec.artifact,
      imageUrl: '/images/_qa_stage_c_exported/sdxl-turbo_dev_01.png',
    },
  };
  fixtures.set('solar_panel_exported_gpu', makeLesson('solar_panel_exported_gpu', 'Solar Panel (Exported T4 Output)', 'Physics', realTurboSpec));

  // 3. Real Exported Colab T4 GPU Output #2: ControlNet Canny SDXL (768x768)
  const ctrlRec = getExportedResearchRecordByRunKey('controlnet-canny-sdxl::ctrl_01')!;
  const realCtrlSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'controlnet_exported_gpu', conceptName: 'ControlNet Canny SDXL (Exported T4 Output)', subject: 'Design', stepId: 's1', stepNumber: 1, stepTitle: 'Edge-Guided Reference Visual' }).spec,
    generativeStatus: 'experimental',
    generatedImage: {
      ...ctrlRec.artifact,
      imageUrl: '/images/_qa_stage_c_exported/controlnet-canny-sdxl_ctrl_01.png',
    },
  };
  fixtures.set('controlnet_exported_gpu', makeLesson('controlnet_exported_gpu', 'ControlNet Canny (Exported T4)', 'Design', realCtrlSpec));

  // 4. Real Exported Conventional CPU Lanczos Enhancement (honestly labeled NOT neural SR)
  const enhRec = getExportedResearchRecordByRunKey('enhance-lanczos-baseline::enh_01')!;
  const realEnhSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'lanczos_exported_cpu', conceptName: 'Lanczos CPU Reference (Not Neural SR)', subject: 'Engineering', stepId: 's1', stepNumber: 1, stepTitle: 'Conventional Interpolation Reference' }).spec,
    generativeStatus: 'experimental',
    generatedImage: {
      ...enhRec.artifact,
      imageUrl: '/images/_qa_stage_c_exported/enhance-lanczos-baseline_enh_01.png',
    },
  };
  fixtures.set('lanczos_exported_cpu', makeLesson('lanczos_exported_cpu', 'Lanczos CPU Enhancement', 'Engineering', realEnhSpec));

  // 5. Broken generated-image URL recovery
  const brokenSpec = {
    ...synthesizeVisualSpecV2({ conceptSlug: 'gen_broken_3a2', conceptName: 'Broken Generated Asset Recovery', subject: 'Science', stepId: 's1', stepNumber: 1, stepTitle: 'Broken URL Fallback' }).spec,
    generativeStatus: 'experimental',
    generatedImage: {
      ...turboRec.artifact,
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
      XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });

  async function wireQaRoutes(page: any) {
    await page.route('**/api/classroom/generate', async (route: any) => {
      const slug = new URL(page.url()).pathname.split('/').pop() || '';
      const payload = fixtures.get(slug);
      if (payload) await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
      else await route.continue();
    });
    await page.route('**/images/_qa_stage_c_exported/*', async (route: any) => {
      const fname = path.basename(new URL(route.request().url()).pathname);
      const fp = path.join(AUDIT_IMAGES_DIR, fname);
      if (fs.existsSync(fp)) {
        await route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(fp) });
      } else {
        await route.fulfill({ status: 404, body: 'Not found' });
      }
    });
  }

  try {
    const up = await waitForServer(`${BASE_URL}/api/health`);
    if (!up) throw new Error('Production server failed to start');

    const browser = await chromium.launch({ headless: true });
    const results: any[] = [];

    // Desktop 1920x1080
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    await wireQaRoutes(page);

    // Case 1: Disabled production provider honest state + fallback button
    const errs1: string[] = [];
    page.on('pageerror', (e: any) => errs1.push(String(e)));
    await page.goto(`${BASE_URL}/class/futuristic_lab_3a2`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForSelector('[data-testid="smartboard-generated-unavailable"]', { timeout: 10000 });
    const shot1 = path.join(ART_DIR, 'p3a2_disabled_state_1920x1080.png');
    await page.screenshot({ path: shot1, fullPage: false });
    await page.click('[data-testid="generated-fallback-diagram-btn"]');
    const ov1 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    results.push({ testType: 'disabled_provider_honest_fallback', liveInference: false, viewport: '1920x1080', overflowX: ov1, pageErrors: errs1, passed: errs1.length === 0 && !ov1, screenshot: shot1 });

    // Case 2: Real Exported Colab T4 SDXL Turbo Image + Programmatic Callout Overlays + Latency/Provenance
    const errs2: string[] = [];
    page.on('pageerror', (e: any) => errs2.push(String(e)));
    await page.goto(`${BASE_URL}/class/solar_panel_exported_gpu`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForSelector('[data-testid="ai-generated-provenance-badge"]', { timeout: 10000 });
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="smartboard-generated-image-view"] img') as HTMLImageElement | null;
      return Boolean(img && img.complete && img.naturalWidth === 512 && img.naturalHeight === 512);
    }, { timeout: 10000 });
    const meta2 = await page.textContent('[data-testid="generated-provenance-meta"]');
    const shot2 = path.join(ART_DIR, 'p3a2_real_exported_sdxl_turbo_1920x1080.png');
    await page.screenshot({ path: shot2, fullPage: false });
    const ov2 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    results.push({
      testType: 'exported_colab_t4_sdxl_turbo_with_callouts',
      liveInference: false,
      exportedGpuImage: 'images/sdxl-turbo_dev_01.png',
      viewport: '1920x1080',
      overflowX: ov2,
      pageErrors: errs2,
      hasLatencyAndRev: Boolean(meta2?.includes('71153311d3db') && meta2?.includes('35.78s')),
      passed: errs2.length === 0 && !ov2 && Boolean(meta2?.includes('71153311d3db')),
      screenshot: shot2,
    });

    // Case 3: Real Exported Colab T4 ControlNet Canny SDXL (768x768)
    const errs3: string[] = [];
    page.on('pageerror', (e: any) => errs3.push(String(e)));
    await page.goto(`${BASE_URL}/class/controlnet_exported_gpu`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="smartboard-generated-image-view"] img') as HTMLImageElement | null;
      return Boolean(img && img.complete && img.naturalWidth === 768 && img.naturalHeight === 768);
    }, { timeout: 10000 });
    const shot3 = path.join(ART_DIR, 'p3a2_real_exported_controlnet_1920x1080.png');
    await page.screenshot({ path: shot3, fullPage: false });
    const ov3 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    results.push({ testType: 'exported_colab_t4_controlnet_768', liveInference: false, exportedGpuImage: 'images/controlnet-canny-sdxl_ctrl_01.png', viewport: '1920x1080', overflowX: ov3, pageErrors: errs3, passed: errs3.length === 0 && !ov3, screenshot: shot3 });

    // Case 4: Real Exported Conventional CPU Lanczos Enhancement Disclosure
    const errs4: string[] = [];
    page.on('pageerror', (e: any) => errs4.push(String(e)));
    await page.goto(`${BASE_URL}/class/lanczos_exported_cpu`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForFunction(() => {
      const img = document.querySelector('[data-testid="smartboard-generated-image-view"] img') as HTMLImageElement | null;
      return Boolean(img && img.complete && img.naturalWidth === 512);
    }, { timeout: 10000 });
    const disclosure4 = await page.textContent('[data-testid="generated-method-disclosure"]');
    results.push({ testType: 'exported_conventional_lanczos_disclosure', liveInference: false, viewport: '1920x1080', pageErrors: errs4, disclosesNonNeural: Boolean(disclosure4?.includes('NOT neural super-resolution')), passed: errs4.length === 0 && Boolean(disclosure4?.includes('NOT neural super-resolution')) });

    // Case 5: Broken URL automatic fallback
    const errs5: string[] = [];
    page.on('pageerror', (e: any) => errs5.push(String(e)));
    await page.goto(`${BASE_URL}/class/gen_broken_3a2`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.click('[data-testid="smartboard-toggle-generated-btn"]');
    await page.waitForSelector('[data-testid="smartboard-generated-unavailable"]', { timeout: 10000 });
    results.push({ testType: 'broken_url_safe_recovery', liveInference: false, viewport: '1920x1080', pageErrors: errs5, passed: errs5.length === 0 });

    // Case 6 & 7: Curated Neural Networks & COC World preservation
    for (const r of ['/class/neural_network_basics', '/world']) {
      const e: string[] = [];
      page.on('pageerror', (x: any) => e.push(String(x)));
      await page.goto(`${BASE_URL}${r}`, { waitUntil: 'networkidle', timeout: 25000 });
      const ov = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
      results.push({ testType: 'preserved_ui_check', slug: r, viewport: '1920x1080', overflowX: ov, pageErrors: e, passed: e.length === 0 && !ov });
    }
    await ctx.close();

    // Case 8: Mobile 390x844 + reduced-motion rendering real exported Colab T4 SDXL Turbo output
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const mobPage = await mobCtx.newPage();
    await wireQaRoutes(mobPage);
    const mobErrs: string[] = [];
    mobPage.on('pageerror', (e: any) => mobErrs.push(String(e)));
    await mobPage.goto(`${BASE_URL}/class/solar_panel_exported_gpu`, { waitUntil: 'networkidle', timeout: 25000 });
    await mobPage.click('[data-testid="smartboard-toggle-generated-btn"]');
    await mobPage.waitForFunction(() => {
      const img = document.querySelector('[data-testid="smartboard-generated-image-view"] img') as HTMLImageElement | null;
      return Boolean(img && img.complete && img.naturalWidth === 512);
    }, { timeout: 10000 });
    const mobOv = await mobPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    const mobShot = path.join(ART_DIR, 'p3a2_real_exported_mobile_390x844.png');
    await mobPage.screenshot({ path: mobShot, fullPage: false });
    results.push({ testType: 'exported_colab_t4_mobile_390x844_reduced_motion', liveInference: false, viewport: '390x844', overflowX: mobOv, pageErrors: mobErrs, passed: mobErrs.length === 0 && !mobOv, screenshot: mobShot });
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

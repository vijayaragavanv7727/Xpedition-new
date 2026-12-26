import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { synthesizeVisualSpecV2 } from '../lib/xira/vision/visualSpecSynthesizer';

const ROOT = 'C:\\Users\\VIJAYA RAGAVAN\\Desktop\\xpedition\\XPEDITION\\Production';
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');

const ART_DIR = path.join(ROOT, 'test', 'artifacts', 'phase2d_final');
const PORT = 3125;
const BASE_URL = `http://127.0.0.1:${PORT}`;
fs.mkdirSync(ART_DIR, { recursive: true });

function makeFixtureLesson(slug: string, name: string, subject: string, stepTitle: string, visualSpec: any) {
  return {
    status: 'ready',
    cached: true,
    classroomLesson: {
      id: `dyn_${slug}`,
      conceptId: slug,
      topicTitle: name,
      subject,
      category: subject,
      difficulty: 'intermediate',
      estimatedMinutes: 8,
      definition: `${name} — fixture lesson for Phase 2D dynamic renderer browser verification.`,
      learningObjective: `Explore interactive visualization for ${name}.`,
      contentOrigin: 'generated',
      steps: [
        {
          id: `${slug}_s1`,
          stepNumber: 1,
          title: stepTitle,
          boardTitle: stepTitle,
          boardSummary: `Interactive Smart Board verification for ${name}.`,
          buddyDialogue: `Let us inspect ${name} together on the Smart Board. Notice how each parameter changes the model.`,
          keyPrinciple: `Core principle of ${name}.`,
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
  const scenarios = [
    { slug: 'quadratic_functions', name: 'Quadratic Equations', subject: 'Mathematics', step: 'Parabola Vertex and Discriminant', expectedTestId: 'interactive-math-graph', sliderTest: true },
    { slug: 'trigonometric_functions', name: 'Trigonometric Functions', subject: 'Mathematics', step: 'Sine Wave Amplitude and Period', expectedTestId: 'interactive-math-graph', sliderTest: true },
    { slug: 'projectile_motion_kinematics', name: 'Projectile Motion', subject: 'Physics', step: 'Parabolic Trajectory Launch Angle', expectedTestId: 'scientific-simulation-view', sliderTest: true },
    { slug: 'wave_interference', name: 'Wave Interference', subject: 'Physics', step: 'Constructive Interference and Superposition', expectedTestId: 'scientific-simulation-view', sliderTest: true },
    { slug: 'sorting_algorithms', name: 'Bubble Sort', subject: 'Computer Science', step: 'Sorting Algorithm Pairwise Swaps', expectedTestId: 'scientific-simulation-view', sliderTest: true },
    { slug: 'water_molecule_geometry', name: 'Water Molecule', subject: 'Chemistry', step: 'H2O Bent Molecular Geometry', expectedTestId: 'procedural-3d-stage', sliderTest: false },
    { slug: 'gaussian_normal_distribution', name: 'Normal Distribution', subject: 'Data Science', step: 'Gaussian Bell Curve Standard Deviation', expectedTestId: 'interactive-bar-prob-chart', sliderTest: true },
    { slug: 'linear_regression_ols', name: 'Linear Regression', subject: 'Data Science', step: 'Ordinary Least Squares Scatter Plot', expectedTestId: 'interactive-scatter-regression', sliderTest: false },
    { slug: 'kantian_deontology', name: 'Kantian Deontology', subject: 'Philosophy', step: 'Categorical Imperative Ethics', expectedTestId: 'programmatic-visual-stage', sliderTest: false },
  ];

  const fixtureBySlug = new Map<string, any>();
  for (const s of scenarios) {
    const synth = synthesizeVisualSpecV2({
      conceptSlug: s.slug,
      conceptName: s.name,
      subject: s.subject,
      stepId: `${s.slug}_s1`,
      stepNumber: 1,
      stepTitle: s.step,
    });
    fixtureBySlug.set(s.slug, makeFixtureLesson(s.slug, s.name, s.subject, s.step, synth.spec));
  }
  // Extra reliability fixture: malformed visualSpec with XSS + bad bounds -> must render safe fallback without crashing!
  fixtureBySlug.set(
    'invalid_spec_recovery',
    makeFixtureLesson('invalid_spec_recovery', 'Invalid Spec Recovery', 'General', 'Malformed Visual Spec', {
      kind: 'math_graph',
      title: '<script>alert(1)</script>',
      caption: 'Bad spec',
      altText: 'Bad',
      explanation: 'Bad',
      data: { xLabel: 'x', yLabel: 'y', xRange: [5, -5], yRange: [1, 1], series: [] },
    })
  );

  const srv = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['next', 'start', '-p', String(PORT)], {
    cwd: ROOT,
    env: {
      ...process.env,
      PAID_AI_ENABLED: 'false',
      XIRA_SLM_ENABLED: 'false',
      XIRA_SLM_RELEASE_GATE_PASSED: 'false',
      COMFYUI_ENABLED: 'false',
      SARVAM_TTS_ENABLED: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });

  try {
    const up = await waitForServer(`${BASE_URL}/api/health`);
    if (!up) throw new Error('Production server failed to start');

    const browser = await chromium.launch({ headless: true });
    const report: any[] = [];

    // 1. Desktop 1920x1080 across all 9 dynamic concepts + invalid spec recovery
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await ctx.newPage();
    await page.route('**/api/classroom/generate', async (route: any) => {
      const urlPath = new URL(page.url()).pathname;
      const slug = urlPath.split('/').pop() || '';
      const payload = fixtureBySlug.get(slug);
      if (payload) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
      } else {
        await route.continue();
      }
    });

    for (const s of [
      ...scenarios,
      { slug: 'invalid_spec_recovery', name: 'Invalid Spec Recovery', subject: 'General', step: 'Fallback', expectedTestId: 'programmatic-visual-stage', sliderTest: false },
    ]) {
      const pageErrors: string[] = [];
      const onErr = (e: any) => pageErrors.push(String(e));
      page.on('pageerror', onErr);

      const t0 = Date.now();
      await page.goto(`${BASE_URL}/class/${s.slug}`, { waitUntil: 'networkidle', timeout: 25000 });
      await page.waitForSelector(`[data-testid="${s.expectedTestId}"]`, { timeout: 10000 });
      const renderMs = Date.now() - t0;

      // Test slider interaction if present
      let sliderInteracted = false;
      if (s.sliderTest) {
        const slider = page.locator('[data-testid="programmatic-visual-stage"] input[type="range"]').first();
        if ((await slider.count()) > 0) {
          const maxVal = await slider.getAttribute('max');
          if (maxVal) {
            await slider.fill(maxVal);
            sliderInteracted = true;
          }
        }
      }

      // Test Buddy nonvisual narration progress event forwarding on Quadratic
      let narrationSynced = false;
      if (s.slug === 'quadratic_functions') {
        await page.evaluate(() => {
          window.dispatchEvent(
            new CustomEvent('xpedition:buddy-narration-progress', {
              detail: { ratio: 0.75, charIndex: 60, totalChars: 80, source: 'speech_boundary', speaking: true },
            })
          );
        });
        narrationSynced = true;
      }

      const stageKind = await page.locator('[data-testid="programmatic-visual-stage"]').getAttribute('data-visual-kind');
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
      const visualCheck = await page.evaluate(() => {
        const el = document.querySelector('[data-testid="programmatic-visual-stage"]');
        if (!el) return { hasSvgOrCanvas: false, hasAccessibleText: false, hasRawScriptTag: false };
        const hasSvgOrCanvas = Boolean(
          el.querySelector('svg') || el.querySelector('canvas') || el.querySelector('[data-testid="procedural-3d-2d-fallback"]')
        );
        const hasAccessibleText = (el.textContent || '').trim().length >= 30;
        const hasRawScriptTag = Boolean(el.querySelector('script'));
        return { hasSvgOrCanvas, hasAccessibleText, hasRawScriptTag };
      });
      const visualOk =
        !visualCheck.hasRawScriptTag &&
        (stageKind === 'process_diagram' ? visualCheck.hasAccessibleText : visualCheck.hasSvgOrCanvas);

      let screenshot = '';
      if (['quadratic_functions', 'projectile_motion_kinematics', 'water_molecule_geometry', 'sorting_algorithms', 'gaussian_normal_distribution', 'kantian_deontology'].includes(s.slug)) {
        screenshot = path.join(ART_DIR, `dyn_${s.slug}_1920x1080.png`);
        await page.screenshot({ path: screenshot, fullPage: false });
      }

      page.off('pageerror', onErr);
      report.push({
        testType: 'fixture_based_browser',
        slug: s.slug,
        viewport: '1920x1080',
        stageKind,
        renderMs,
        hasSvgOrCanvas: visualCheck.hasSvgOrCanvas,
        hasAccessibleText: visualCheck.hasAccessibleText,
        hasRawScriptTag: visualCheck.hasRawScriptTag,
        sliderInteracted,
        narrationSynced,
        overflowX,
        pageErrors,
        passed: pageErrors.length === 0 && !overflowX && visualOk,
        screenshot,
      });
    }
    await ctx.close();

    // 2. WebGL-disabled + Reduced-Motion + Mobile 390x844 reliability test on Water Molecule (3D -> automatic 2D fallback!)
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await mobCtx.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext as (...a: unknown[]) => unknown;
      (HTMLCanvasElement.prototype as unknown as { getContext: (...a: unknown[]) => unknown }).getContext = function (
        type: unknown,
        ...args: unknown[]
      ) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
        return orig.apply(this, [type, ...args]);
      };
    });
    const mobPage = await mobCtx.newPage();
    await mobPage.route('**/api/classroom/generate', async (route: any) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fixtureBySlug.get('water_molecule_geometry')),
      });
    });
    const mobErrors: string[] = [];
    mobPage.on('pageerror', (e: any) => mobErrors.push(String(e)));
    await mobPage.goto(`${BASE_URL}/class/water_molecule_geometry`, { waitUntil: 'networkidle', timeout: 25000 });
    await mobPage.waitForSelector('[data-testid="procedural-3d-2d-fallback"]', { timeout: 10000 });
    const mobOverflow = await mobPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
    const mobShot = path.join(ART_DIR, 'dyn_water_webgl_disabled_mobile_390x844.png');
    await mobPage.screenshot({ path: mobShot, fullPage: false });
    report.push({
      testType: 'fixture_based_browser_webgl_disabled_reduced_motion',
      slug: 'water_molecule_geometry',
      viewport: '390x844',
      webglFallbackRendered: true,
      overflowX: mobOverflow,
      pageErrors: mobErrors,
      passed: mobErrors.length === 0 && !mobOverflow,
      screenshot: mobShot,
    });
    await mobCtx.close();

    // 3. Repeated lesson switching & unmount reliability test (Quadratic -> Projectile -> Water 3D -> Quadratic)
    const switchCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const switchPage = await switchCtx.newPage();
    const switchErrors: string[] = [];
    switchPage.on('pageerror', (e: unknown) => switchErrors.push(String(e)));
    await switchPage.route('**/api/classroom/generate', async (route: any) => {
      const body = route.request().postDataJSON?.() || {};
      const slug = String(body.slug || body.concept || 'quadratic_functions').toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const payload = fixtureBySlug.get(slug) || fixtureBySlug.get('quadratic_functions');
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) });
    });
    const switchOrder = ['quadratic_functions', 'projectile_motion_kinematics', 'water_molecule_geometry', 'sorting_algorithms', 'quadratic_functions'];
    const switchStart = Date.now();
    for (const sl of switchOrder) {
      await switchPage.goto(`${BASE_URL}/class/${sl}`, { waitUntil: 'networkidle', timeout: 25000 });
      await switchPage.waitForTimeout(350);
    }
    const switchTotalMs = Date.now() - switchStart;
    report.push({
      testType: 'fixture_based_browser_repeated_lesson_switching',
      sequence: switchOrder,
      totalMs: switchTotalMs,
      pageErrors: switchErrors,
      passed: switchErrors.length === 0,
    });
    await switchCtx.close();

    await browser.close();
    const outPath = path.join(ART_DIR, 'phase2d_dynamic_qa_report.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    const allOk = report.every((r) => r.passed);
    console.log(JSON.stringify({ totalScenarios: report.length, passedCount: report.filter((r) => r.passed).length, allOk, report }, null, 2));
    if (!allOk) process.exit(1);
  } finally {
    if (process.platform === 'win32' && srv.pid) {
      spawn('taskkill', ['/pid', String(srv.pid), '/f', '/t'], { stdio: 'ignore' });
    } else {
      srv.kill('SIGTERM');
    }
  }
}

run().catch((err) => {
  console.error('PHASE2D_DYNAMIC_QA_ERROR:', err);
  process.exit(1);
});

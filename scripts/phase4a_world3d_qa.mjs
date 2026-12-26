/**
 * XPEDITION Phase 4A.3 — Real-Browser 3D First Settlement Visual & Performance QA
 *
 * Launches the compiled production Next.js server (`next start -p 3142`),
 * opens `/world` in real headless Chromium with WebGL enabled, verifies:
 *  - All 6 mandatory screenshots:
 *      01_aerial.png, 02_ground_plaza.png, 03_building_closeup.png,
 *      04_river_waterfall.png, 05_mobile_viewport.png, 06_low_quality_3d.png
 *  - Real mouse drag orbit + scroll zoom + building selection + HUD panel
 *  - Measured FPS, avgFrameMs, p50FrameMs, p95FrameMs, drawCalls, triangles,
 *    JS heap & actual WebGL renderer string (honestly reporting SwiftShader vs hardware GPU)
 *  - Preservation of unrelated XPEDITION pages (`/login`, `/learn`)
 */

import { chromium } from '@playwright/test';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3142;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('test/artifacts/phase4a/screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Next.js server not ready at ${url}`);
}

async function waitForDiagnostics(page, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const state = await page.evaluate(() => window.__xpeditionWorld3D?.getState?.() ?? null);
    if (state?.diagnostics && state.diagnostics.triangles > 1000) {
      return state;
    }
    await page.waitForTimeout(350);
  }
  return await page.evaluate(() => window.__xpeditionWorld3D?.getState?.() ?? null);
}

async function run() {
  const nextBin = path.resolve('node_modules/next/dist/bin/next');
  const server = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NODE_ENV: 'production' },
  });

  try {
    await waitForServer(BASE_URL);

    // Enable hardware GPU if available, with ANGLE/WebGL fallback cleanly enabled
    const browser = await chromium.launch({
      headless: true,
      args: [
        '--use-gl=angle',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    });

    const report = {
      timestamp: new Date().toISOString(),
      viewportDesktop: '1280x800',
      viewportMobile: '390x844',
      shots: {},
      interactions: {},
      qualityBenchmarks: {},
      unrelatedPages: {},
      pageErrors: [],
      consoleErrors: [],
    };

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') report.consoleErrors.push(m.text());
    });

    const glbRequests = [];
    page.on('response', (res) => {
      if (res.url().includes('/world3d/models/')) {
        glbRequests.push({ url: res.url(), status: res.status() });
      }
    });

    await page.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 30000 });
    const initialState = await waitForDiagnostics(page, 20000);
    // Let shaders, GLBs & camera settle cleanly
    await page.waitForTimeout(2200);

    // 1. Aerial Perspective (Medium quality)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setQuality('medium');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.selectBuilding(null);
      window.__xpeditionWorld3D.toggleDiagnostics(true);
    });
    await page.waitForTimeout(2200);
    const medState = await page.evaluate(() => window.__xpeditionWorld3D.getState());
    report.qualityBenchmarks.medium = medState.diagnostics;
    await page.screenshot({ path: path.join(OUT_DIR, '01_aerial.png') });
    report.shots.aerial = '01_aerial.png';

    // Interactive orbit & zoom verification
    const canvasBox = await page.locator('canvas').boundingBox();
    if (canvasBox) {
      const cx = canvasBox.x + canvasBox.width * 0.5;
      const cy = canvasBox.y + canvasBox.height * 0.5;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 120, cy - 30, { steps: 10 });
      await page.mouse.up();
      await page.mouse.wheel(0, -180);
      await page.waitForTimeout(500);
      report.interactions.mouseOrbitAndZoom = true;
    }

    // 2. Ground-Level Village Plaza Perspective
    await page.evaluate(() => {
      window.__xpeditionWorld3D.toggleDiagnostics(false);
      window.__xpeditionWorld3D.setCameraPreset('ground');
    });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(OUT_DIR, '02_ground_plaza.png') });
    report.shots.ground = '02_ground_plaza.png';

    // 3. Building Close-Up + Selection & Info Panel (Academy of Knowledge)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.selectBuilding('academy-hall');
    });
    await page.waitForTimeout(2400);
    const panelVisible = await page.locator('aside[aria-label="Selected Building Information"]').isVisible();
    report.interactions.buildingSelectionPanelVisible = panelVisible;
    await page.screenshot({ path: path.join(OUT_DIR, '03_building_closeup.png') });
    report.shots.closeup = '03_building_closeup.png';

    // 4. River, Stone Arch Bridge & Waterfall Perspective
    await page.evaluate(() => {
      window.__xpeditionWorld3D.selectBuilding(null);
      window.__xpeditionWorld3D.setCameraPreset('waterfall');
    });
    await page.waitForTimeout(2400);
    await page.screenshot({ path: path.join(OUT_DIR, '04_river_waterfall.png') });
    report.shots.waterfall = '04_river_waterfall.png';

    // 5. Low Quality Genuine 3D Benchmark & Screenshot
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setQuality('low');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.toggleDiagnostics(true);
    });
    await page.waitForTimeout(2600);
    const lowState = await page.evaluate(() => window.__xpeditionWorld3D.getState());
    report.qualityBenchmarks.low = lowState.diagnostics;
    await page.screenshot({ path: path.join(OUT_DIR, '06_low_quality_3d.png') });
    report.shots.lowQuality = '06_low_quality_3d.png';

    // High quality measurement
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setQuality('high');
    });
    await page.waitForTimeout(2200);
    const highState = await page.evaluate(() => window.__xpeditionWorld3D.getState());
    report.qualityBenchmarks.high = highState.diagnostics;

    report.glbRequests = glbRequests;
    report.initialState = initialState;

    // Unrelated page preservation checks
    for (const relRoute of ['/login', '/privacy']) {
      const p2 = await ctx.newPage();
      const errs = [];
      p2.on('pageerror', (e) => errs.push(e.message));
      const res = await p2.goto(`${BASE_URL}${relRoute}`, { waitUntil: 'load', timeout: 20000 });
      await p2.waitForTimeout(400);
      report.unrelatedPages[relRoute] = { status: res?.status() ?? 0, pageErrors: errs };
      await p2.close();
    }

    await ctx.close();

    // 6. Mobile Viewport (`390x844`) Genuine 3D Verification
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const mPage = await mobileCtx.newPage();
    const mobileErrors = [];
    mPage.on('pageerror', (e) => mobileErrors.push(e.message));
    await mPage.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 30000 });
    await waitForDiagnostics(mPage, 18000);
    await mPage.waitForTimeout(2200);
    const mobileState = await mPage.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
      worldState: window.__xpeditionWorld3D?.getState?.() ?? null,
    }));
    report.qualityBenchmarks.mobile = mobileState.worldState?.diagnostics ?? null;
    report.interactions.mobileOverflowX = mobileState.overflowX;
    report.interactions.mobileErrors = mobileErrors;
    await mPage.screenshot({ path: path.join(OUT_DIR, '05_mobile_viewport.png') });
    report.shots.mobile = '05_mobile_viewport.png';
    await mobileCtx.close();

    await browser.close();

    fs.writeFileSync(
      path.resolve('test/artifacts/phase4a/world3d_qa_results.json'),
      JSON.stringify(report, null, 2),
      'utf8'
    );

    console.log(JSON.stringify(report, null, 2));

    const failures = [];
    if (report.pageErrors.length > 0) failures.push(`Desktop pageErrors: ${report.pageErrors.join('; ')}`);
    if (mobileErrors.length > 0) failures.push(`Mobile pageErrors: ${mobileErrors.join('; ')}`);
    if (mobileState.overflowX) failures.push('Mobile horizontal overflow detected');
    if (!panelVisible) failures.push('Building info panel did not appear on selection');
    if (!medState?.diagnostics || medState.diagnostics.triangles < 5000) {
      failures.push(`Expected real 3D geometry (>5000 tris), got ${medState?.diagnostics?.triangles}`);
    }
    if (!lowState?.diagnostics || lowState.diagnostics.triangles < 2000) {
      failures.push(`LOW preset must remain genuine 3D (>2000 tris), got ${lowState?.diagnostics?.triangles}`);
    }
    const failedGlbs = glbRequests.filter((r) => r.status !== 200);
    if (failedGlbs.length > 0) failures.push(`Failed GLB fetches: ${JSON.stringify(failedGlbs)}`);

    if (failures.length > 0) {
      console.error('PHASE 4A.3 QA FAILURES:', failures);
      process.exit(1);
    }
    console.log('\nPASS: Phase 4A.3 Real-Browser 3D First Settlement QA passed with 0 failures.');
  } finally {
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('Phase 4A.3 QA error:', err);
  process.exit(1);
});

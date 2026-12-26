/**
 * XPEDITION Phase 4A.3-R — 8-Shot Real-Browser 3D Visual Refinement & GPU QA
 *
 * Captures ALL 8 mandatory real-time WebGL screenshots on actual Intel Graphics
 * into `test/artifacts/phase4a_refined/screenshots/` (preserving baseline Stage 4A.3
 * screenshots in `test/artifacts/phase4a/screenshots/` for direct before/after comparison):
 *   1. 01_aerial_settlement.png   (Complete settlement aerial view — HIGH, clean HUD)
 *   2. 02_ground_village.png      (Ground-level village plaza view)
 *   3. 03_academy_closeup.png     (L-shaped Academy close-up + Building Info Panel)
 *   4. 04_forest_vegetation.png   (Multi-species oaks, birches, pines, bushes, ferns & grass)
 *   5. 05_river_waterfall.png     (Reflective river, seamless waterfall & stone arch bridge)
 *   6. 06_villager_closeup.png    (Proportional sculpted medieval scholar close-up)
 *   7a. 07a_low_quality.png       (LOW 3D quality with diagnostics overlay)
 *   7b. 07b_ultra_quality.png     (ULTRA 3D quality with diagnostics overlay)
 *   8. 08_mobile_viewport.png     (Desktop Chromium 390x844 mobile-viewport simulation)
 */

import { chromium } from '@playwright/test';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3143;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_ROOT = path.resolve(process.env.XP_QA_OUT || 'test/artifacts/phase4a_refined');
const OUT_DIR = path.join(OUT_ROOT, 'screenshots');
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

async function waitForDiagnostics(page, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const state = await page.evaluate(() => window.__xpeditionWorld3D?.getState?.() ?? null);
    if (state?.diagnostics && state.diagnostics.triangles > 5000) return state;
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

    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist'],
    });

    const report = {
      timestamp: new Date().toISOString(),
      milestone: process.env.XP_QA_MILESTONE || 'Phase 4A.3-R Visual Quality Refinement',
      viewportDesktop: '1280x800',
      viewportMobileSimulation: '390x844 (Desktop Chromium simulation — NOT physical Android device)',
      shots: {},
      interactions: {},
      qualityBenchmarks: {},
      unrelatedPages: {},
      pageErrors: [],
      gltfErrors: [],
      assetRequests: [],
    };

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && (m.text().includes('THREE.GLTFLoader') || m.text().includes('THREE.WebGL'))) {
        report.gltfErrors.push(m.text());
      }
    });
    page.on('response', (res) => {
      if (res.url().includes('/world3d/')) {
        report.assetRequests.push({ url: res.url().replace(BASE_URL, ''), status: res.status() });
      }
    });

    await page.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 35000 });
    await waitForDiagnostics(page, 25000);
    await page.waitForTimeout(2400);

    // Verify developer diagnostics panel is HIDDEN by default
    const diagHiddenByDefault = !(await page.locator('text=FPS / Avg:').isVisible());
    report.interactions.diagnosticsHiddenByDefault = diagHiddenByDefault;

    // HUD overlap audit: no two visible HUD panels may intersect (desktop 1280x800)
    const hudBoxes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-hud]'))
        .map((el) => ({ id: el.getAttribute('data-hud'), r: el.getBoundingClientRect() }))
        .filter((b) => b.r.width > 0 && b.r.height > 0)
        .map((b) => ({ id: b.id, x: b.r.x, y: b.r.y, w: b.r.width, h: b.r.height }))
    );
    const overlaps = [];
    for (let i = 0; i < hudBoxes.length; i++) {
      for (let j = i + 1; j < hudBoxes.length; j++) {
        const a = hudBoxes[i];
        const b = hudBoxes[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
          overlaps.push(`${a.id}<->${b.id}`);
        }
      }
    }
    report.interactions.desktopHudPanels = hudBoxes.map((b) => b.id);
    report.interactions.desktopHudOverlaps = overlaps;

    // 1. Aerial Settlement View (HIGH quality, clean uncluttered UI)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setQuality('high');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.selectBuilding(null);
      window.__xpeditionWorld3D.toggleDiagnostics(false);
    });
    await page.waitForTimeout(2600);
    report.qualityBenchmarks.high = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;
    await page.screenshot({ path: path.join(OUT_DIR, '01_aerial_settlement.png') });
    report.shots.aerial = '01_aerial_settlement.png';

    // 2. Ground-Level Village View
    await page.evaluate(() => window.__xpeditionWorld3D.setCameraPreset('ground'));
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(OUT_DIR, '02_ground_village.png') });
    report.shots.ground = '02_ground_village.png';

    // 3. Academy Close-Up + Building Info Panel
    await page.evaluate(() => window.__xpeditionWorld3D.selectBuilding('academy-hall'));
    await page.waitForTimeout(2400);
    const panelVisible = await page.locator('aside[aria-label="Selected Building Information"]').isVisible();
    report.interactions.buildingSelectionPanelVisible = panelVisible;
    await page.screenshot({ path: path.join(OUT_DIR, '03_academy_closeup.png') });
    report.shots.academyCloseup = '03_academy_closeup.png';

    // 4. Detailed Forest & Multi-Species Vegetation View
    await page.evaluate(() => {
      window.__xpeditionWorld3D.selectBuilding(null);
      window.__xpeditionWorld3D.setCameraPreset('forest');
    });
    await page.waitForTimeout(2400);
    await page.screenshot({ path: path.join(OUT_DIR, '04_forest_vegetation.png') });
    report.shots.forestVegetation = '04_forest_vegetation.png';

    // 5. River, Stone Arch Bridge & Seamless Waterfall
    await page.evaluate(() => window.__xpeditionWorld3D.setCameraPreset('waterfall'));
    await page.waitForTimeout(2400);
    await page.screenshot({ path: path.join(OUT_DIR, '05_river_waterfall.png') });
    report.shots.riverWaterfall = '05_river_waterfall.png';

    // 6. Sculpted Villager Close-Up (pause walk momentarily so close-up portrait stays centered)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setReducedMotion(true);
      window.__xpeditionWorld3D.setCameraPreset('villager');
    });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(OUT_DIR, '06_villager_closeup.png') });
    report.shots.villagerCloseup = '06_villager_closeup.png';
    await page.evaluate(() => window.__xpeditionWorld3D.setReducedMotion(false));

    // Mouse orbit & zoom interaction verification
    const canvasBox = await page.locator('canvas').boundingBox();
    if (canvasBox) {
      const cx = canvasBox.x + canvasBox.width * 0.5;
      const cy = canvasBox.y + canvasBox.height * 0.5;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + 110, cy - 25, { steps: 8 });
      await page.mouse.up();
      await page.mouse.wheel(0, -160);
      await page.waitForTimeout(400);
      report.interactions.mouseOrbitAndZoom = true;
    }

    // 7a. LOW Quality Comparison (wait for LOD1 GLB Suspense + steady-state telemetry)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.selectBuilding(null);
      window.__xpeditionWorld3D.setQuality('low');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.toggleDiagnostics(true);
    });
    await page.waitForTimeout(6500);
    report.qualityBenchmarks.low = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;
    await page.screenshot({ path: path.join(OUT_DIR, '07a_low_quality.png') });
    report.shots.lowQuality = '07a_low_quality.png';

    // Medium benchmark (telemetry)
    await page.evaluate(() => window.__xpeditionWorld3D.setQuality('medium'));
    await page.waitForTimeout(2400);
    report.qualityBenchmarks.medium = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;

    // 7b. ULTRA Quality Comparison (with Diagnostics overlay)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setQuality('ultra');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.toggleDiagnostics(true);
    });
    await page.waitForTimeout(2800);
    report.qualityBenchmarks.ultra = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;
    await page.screenshot({ path: path.join(OUT_DIR, '07b_ultra_quality.png') });
    report.shots.ultraQuality = '07b_ultra_quality.png';

    // Unrelated page preservation checks
    for (const relRoute of ['/login', '/privacy']) {
      const p2 = await ctx.newPage();
      const errs = [];
      p2.on('pageerror', (e) => errs.push(e.message));
      const res = await p2.goto(`${BASE_URL}${relRoute}`, { waitUntil: 'load', timeout: 20000 });
      await p2.waitForTimeout(350);
      report.unrelatedPages[relRoute] = { status: res?.status() ?? 0, pageErrors: errs };
      await p2.close();
    }
    await ctx.close();

    // 8. Mobile Viewport Simulation (390x844, desktop Chromium)
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const mPage = await mobileCtx.newPage();
    const mobileErrors = [];
    mPage.on('pageerror', (e) => mobileErrors.push(e.message));
    await mPage.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 35000 });
    await waitForDiagnostics(mPage, 22000);
    await mPage.waitForTimeout(2400);
    const mobileState = await mPage.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
      worldState: window.__xpeditionWorld3D?.getState?.() ?? null,
    }));
    report.qualityBenchmarks.mobileSimulation = mobileState.worldState?.diagnostics ?? null;
    report.interactions.mobileOverflowX = mobileState.overflowX;
    report.interactions.mobileErrors = mobileErrors;
    await mPage.screenshot({ path: path.join(OUT_DIR, '08_mobile_viewport.png') });
    report.shots.mobileViewport = '08_mobile_viewport.png';
    await mobileCtx.close();

    await browser.close();

    fs.writeFileSync(
      path.join(OUT_ROOT, 'world3d_qa_results.json'),
      JSON.stringify(report, null, 2),
      'utf8'
    );

    console.log(JSON.stringify(report, null, 2));

    const failures = [];
    if (report.pageErrors.length > 0) failures.push(`Desktop pageErrors: ${report.pageErrors.join('; ')}`);
    if (report.gltfErrors.length > 0) failures.push(`GLTF/THREE errors: ${report.gltfErrors.join('; ')}`);
    if (mobileErrors.length > 0) failures.push(`Mobile pageErrors: ${mobileErrors.join('; ')}`);
    if (mobileState.overflowX) failures.push('Mobile horizontal overflow detected');
    if (!diagHiddenByDefault) failures.push('Developer diagnostics must be hidden by default');
    if (!panelVisible) failures.push('Building info panel did not appear on selection');
    if (overlaps.length > 0) failures.push(`Desktop HUD panel overlap: ${overlaps.join(', ')}`);
    const failedAssets = report.assetRequests.filter((r) => r.status !== 200);
    if (failedAssets.length > 0) failures.push(`Failed 3D assets: ${JSON.stringify(failedAssets)}`);

    if (failures.length > 0) {
      console.error('PHASE 4A.3-R QA FAILURES:', failures);
      process.exit(1);
    }
    console.log('\nPASS: Phase 4A.3-R 8-Shot Real-Browser 3D QA passed with 0 failures.');
  } finally {
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('Phase 4A.3-R QA error:', err);
  process.exit(1);
});

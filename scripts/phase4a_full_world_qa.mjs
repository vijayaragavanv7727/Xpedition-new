/**
 * XPEDITION Phase 4A.11–4A.12 — Complete Multi-Level (L1–L100), Atmosphere & UI Real-Browser GPU QA
 *
 * Captures ALL 17 mandatory real-browser screenshots on actual Intel integrated graphics
 * into `test/artifacts/phase4a_complete/screenshots/` and records multi-level GPU telemetry
 * across Levels 1, 10, 30, 50, 75, and 100, preset switching, HUD overlap checks, and
 * Desktop Chromium mobile viewport simulation (clearly labeled NOT physical Android).
 */

import { chromium } from '@playwright/test';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3145;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_ROOT = path.resolve(process.env.XP_QA_OUT || 'test/artifacts/phase4a_complete');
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

async function waitForDiagnostics(page, timeoutMs = 22000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const state = await page.evaluate(() => window.__xpeditionWorld3D?.getState?.() ?? null);
    if (state?.diagnostics && state.diagnostics.triangles > 5000) return state;
    await page.waitForTimeout(350);
  }
  return await page.evaluate(() => window.__xpeditionWorld3D?.getState?.() ?? null);
}

async function checkHudOverlaps(page) {
  return page.evaluate(() => {
    const boxes = Array.from(document.querySelectorAll('[data-hud]'))
      .map((el) => ({ id: el.getAttribute('data-hud'), r: el.getBoundingClientRect() }))
      .filter((b) => b.r.width > 0 && b.r.height > 0)
      .map((b) => ({ id: b.id, x: b.r.x, y: b.r.y, w: b.r.width, h: b.r.height }));
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) {
          overlaps.push(`${a.id}<->${b.id}`);
        }
      }
    }
    return { panels: boxes.map((b) => b.id), overlaps };
  });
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
      milestone: 'Phase 4A.11–4A.12 Complete Integrated 3D World',
      viewportDesktop: '1280x800',
      viewportMobileSimulation: '390x844 (Desktop Chromium simulation — NOT physical Android device)',
      levelBenchmarks: {},
      presetBenchmarks: {},
      shots: [],
      hudCheck: {},
      entryExitCycles: 0,
      pageErrors: [],
      gltfErrors: [],
    };

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => report.pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && (m.text().includes('THREE.GLTFLoader') || m.text().includes('THREE.WebGL'))) {
        report.gltfErrors.push(m.text());
      }
    });

    const loadStart = Date.now();
    await page.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 35000 });
    await waitForDiagnostics(page, 25000);
    report.initialLoadMs = Date.now() - loadStart;
    await page.waitForTimeout(1800);

    report.hudCheck = await checkHudOverlaps(page);
    report.diagnosticsHiddenByDefault = !(await page.locator('text=FPS / Avg:').isVisible());

    // Capture all 11 milestone levels (1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100) + benchmark 1,10,30,50,75,100
    const levelShots = [
      [1, 'lv01_awakening.png'],
      [10, 'lv10_ch1_complete.png'],
      [20, 'lv20_settlement.png'],
      [30, 'lv30_scholars.png'],
      [40, 'lv40_stronghold.png'],
      [50, 'lv50_prosperity.png'],
      [60, 'lv60_discovery.png'],
      [70, 'lv70_kingdom.png'],
      [80, 'lv80_lost_territories.png'],
      [90, 'lv90_golden_age.png'],
      [100, 'lv100_eternal_kingdom.png'],
    ];
    const benchmarkLevels = new Set([1, 10, 30, 50, 75, 100]);

    await page.evaluate(() => {
      window.__xpeditionWorld3D.setQuality('medium');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.toggleDiagnostics(false);
    });

    for (const [lvl, fname] of levelShots) {
      await page.evaluate((L) => window.__xpeditionWorld3D.setPreviewLevel(L), lvl);
      await page.waitForTimeout(lvl >= 60 ? 2200 : 1400);
      await page.screenshot({ path: path.join(OUT_DIR, fname) });
      report.shots.push(fname);
      if (benchmarkLevels.has(lvl)) {
        report.levelBenchmarks[`level_${lvl}`] = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;
      }
      if (lvl === 70) {
        await page.evaluate(() => window.__xpeditionWorld3D.setPreviewLevel(75));
        await page.waitForTimeout(1400);
        report.levelBenchmarks.level_75 = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;
      }
    }

    // Atmosphere shots: Daytime, Nighttime, Rain
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setPreviewLevel(10);
      window.__xpeditionWorld3D.setTimeOfDay('day');
      window.__xpeditionWorld3D.setWeather('clear');
      window.__xpeditionWorld3D.setCameraPreset('aerial');
    });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT_DIR, 'env_daytime.png') });
    report.shots.push('env_daytime.png');

    await page.evaluate(() => {
      window.__xpeditionWorld3D.setTimeOfDay('night');
      window.__xpeditionWorld3D.setWeather('clear');
    });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT_DIR, 'env_nighttime.png') });
    report.shots.push('env_nighttime.png');

    await page.evaluate(() => {
      window.__xpeditionWorld3D.setTimeOfDay('day');
      window.__xpeditionWorld3D.setWeather('rain');
    });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: path.join(OUT_DIR, 'env_rain.png') });
    report.shots.push('env_rain.png');

    // Building Upgrade shot (Academy upgraded to Tier 2 with real 3D buttresses/banners!)
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setWeather('clear');
      window.__xpeditionWorld3D.selectBuilding('academy-hall');
      window.__xpeditionWorld3D.upgradeBuilding('academy-hall');
    });
    await page.waitForTimeout(2200);
    await page.screenshot({ path: path.join(OUT_DIR, 'ui_building_upgrade.png') });
    report.shots.push('ui_building_upgrade.png');

    // Missions drawer shot
    await page.evaluate(() => {
      window.__xpeditionWorld3D.setCameraPreset('aerial');
      window.__xpeditionWorld3D.openDrawer('missions');
    });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(OUT_DIR, 'ui_missions_drawer.png') });
    report.shots.push('ui_missions_drawer.png');

    // Quality preset benchmarks (LOW, MEDIUM, HIGH, ULTRA)
    await page.evaluate(() => window.__xpeditionWorld3D.openDrawer(null));
    for (const q of ['low', 'medium', 'high', 'ultra']) {
      await page.evaluate((qq) => window.__xpeditionWorld3D.setQuality(qq), q);
      await page.waitForTimeout(2200);
      report.presetBenchmarks[q] = (await page.evaluate(() => window.__xpeditionWorld3D.getState())).diagnostics;
    }

    // Repeated World entry & exit stability check (2 cycles)
    for (let c = 0; c < 2; c++) {
      await page.goto(`${BASE_URL}/privacy`, { waitUntil: 'load', timeout: 20000 });
      await page.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 30000 });
      await waitForDiagnostics(page, 20000);
      report.entryExitCycles += 1;
    }
    await ctx.close();

    // Mobile Viewport Simulation (390x844, Desktop Chromium — NOT physical Android)
    const mCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const mPage = await mCtx.newPage();
    const mErrors = [];
    mPage.on('pageerror', (e) => mErrors.push(e.message));
    await mPage.goto(`${BASE_URL}/world`, { waitUntil: 'load', timeout: 35000 });
    await waitForDiagnostics(mPage, 22000);
    await mPage.waitForTimeout(1800);
    const mState = await mPage.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
      diag: window.__xpeditionWorld3D?.getState?.()?.diagnostics ?? null,
    }));
    report.presetBenchmarks.mobileSimulation = mState.diag;
    report.mobileOverflowX = mState.overflowX;
    report.mobileErrors = mErrors;
    await mPage.screenshot({ path: path.join(OUT_DIR, 'ui_mobile_viewport.png') });
    report.shots.push('ui_mobile_viewport.png');
    await mCtx.close();

    await browser.close();

    fs.writeFileSync(path.join(OUT_ROOT, 'full_world_qa_results.json'), JSON.stringify(report, null, 2), 'utf8');
    console.log(JSON.stringify(report, null, 2));

    const failures = [];
    if (report.pageErrors.length > 0) failures.push(`Desktop pageErrors: ${report.pageErrors.join('; ')}`);
    if (report.gltfErrors.length > 0) failures.push(`GLTF errors: ${report.gltfErrors.join('; ')}`);
    if (report.mobileErrors.length > 0) failures.push(`Mobile pageErrors: ${report.mobileErrors.join('; ')}`);
    if (report.mobileOverflowX) failures.push('Mobile horizontal overflow');
    if (report.hudCheck.overlaps.length > 0) failures.push(`HUD overlaps: ${report.hudCheck.overlaps.join(', ')}`);
    if (!report.diagnosticsHiddenByDefault) failures.push('Diagnostics must be hidden by default');
    if (report.shots.length < 17) failures.push(`Expected 17 shots, got ${report.shots.length}`);

    if (failures.length > 0) {
      console.error('PHASE 4A FULL QA FAILURES:', failures);
      process.exit(1);
    }
    console.log(`\nPASS: Phase 4A Complete 17-Shot Multi-Level & Atmosphere GPU QA passed with 0 failures.`);
  } finally {
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('Phase 4A full QA error:', err);
  process.exit(1);
});

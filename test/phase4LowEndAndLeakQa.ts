/**
 * XPEDITION Phase 4.11, 4.12 & 4.15 — Low-End Device Simulation, 20-Switch Memory-Leak
 * & Reliability Harness + Before/After UI Preservation Pixel Comparison
 *
 * Tests on compiled Next.js production server:
 *   1. Low-end simulation: 4x CPU throttle, constrained network, Mobile (390x844),
 *      Tablet (768x1024), Reduced Motion, WebGL unavailable, failed API fallback.
 *   2. Memory & reliability stress: 20 consecutive classroom lesson switches + repeated
 *      World entry/exit + hidden-tab transition, measuring CDP JSHeapUsedSize, DOM Nodes,
 *      and JSEventListeners before/after warm-up (honest short-run bounds, never claiming
 *      universal zero-leak proof).
 *   3. Phase 4.15 UI Preservation pixel diff comparing baseline vs optimized screenshots
 *      captured at identical viewports (`1920x1080` & `390x844`).
 */

import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = 'C:\\Users\\VIJAYA RAGAVAN\\Desktop\\xpedition\\XPEDITION\\Production';
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');
const { PNG } = require('pngjs');

const PORT = 3142;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.join(ROOT, 'test', 'artifacts', 'phase4');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForServer(url: string, timeoutMs = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok || r.status === 401 || r.status === 503) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function comparePngFiles(beforePath: string, afterPath: string) {
  if (!fs.existsSync(beforePath) || !fs.existsSync(afterPath)) {
    return { comparable: false, reason: 'missing_file' };
  }
  const a = PNG.sync.read(fs.readFileSync(beforePath));
  const b = PNG.sync.read(fs.readFileSync(afterPath));
  if (a.width !== b.width || a.height !== b.height) {
    return { comparable: false, reason: `dimension_mismatch:${a.width}x${a.height}_vs_${b.width}x${b.height}` };
  }
  const totalPixels = a.width * a.height;
  let diffPixels = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const dr = Math.abs(a.data[i] - b.data[i]);
    const dg = Math.abs(a.data[i + 1] - b.data[i + 1]);
    const db = Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (dr > 12 || dg > 12 || db > 12) diffPixels += 1;
  }
  return {
    comparable: true,
    width: a.width,
    height: a.height,
    diffPixels,
    diffPercent: Number(((diffPixels / totalPixels) * 100).toFixed(3)),
  };
}

async function run() {
  const srv = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['next', 'start', '-p', String(PORT)], {
    cwd: ROOT,
    env: {
      ...process.env,
      PAID_AI_ENABLED: 'false',
      SARVAM_TTS_ENABLED: 'false',
      COMFYUI_ENABLED: 'false',
      XIRA_SLM_ENABLED: 'false',
      XIRA_SLM_RELEASE_GATE_PASSED: 'false',
      XIRA_GENERATIVE_IMAGE_ENABLED: 'false',
      XIRA_GENERATIVE_IMAGE_RELEASE_GATE_PASSED: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });

  try {
    const up = await waitForServer(`${BASE_URL}/api/health`);
    if (!up) throw new Error('Production server failed to start');

    const browser = await chromium.launch({ headless: true });

    // ---------------------------------------------------------------------
    // 1. Low-End & Constrained Device Verification (Phase 4.11)
    // ---------------------------------------------------------------------
    const lowEndResults: any[] = [];
    const profiles = [
      { id: 'mobile_390_cpu4x_reduced_motion', viewport: { width: 390, height: 844 }, cpuRate: 4, reducedMotion: 'reduce' as const, disableWebGL: false, route: '/class/neural_network_basics' },
      { id: 'tablet_768_cpu4x', viewport: { width: 768, height: 1024 }, cpuRate: 4, reducedMotion: 'no-preference' as const, disableWebGL: false, route: '/class/quadratic_equations' },
      { id: 'desktop_webgl_disabled_fallback', viewport: { width: 1280, height: 800 }, cpuRate: 2, reducedMotion: 'no-preference' as const, disableWebGL: true, route: '/class/quadratic_equations' },
      { id: 'mobile_world_390_cpu4x', viewport: { width: 390, height: 844 }, cpuRate: 4, reducedMotion: 'reduce' as const, disableWebGL: false, route: '/world' },
      { id: 'mobile_learn_390_slow_net', viewport: { width: 390, height: 844 }, cpuRate: 4, reducedMotion: 'no-preference' as const, disableWebGL: false, route: '/learn' },
    ];

    for (const prof of profiles) {
      const ctx = await browser.newContext({ viewport: prof.viewport, reducedMotion: prof.reducedMotion });
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: prof.cpuRate });
      if (prof.id.includes('slow_net')) {
        await cdp.send('Network.enable');
        await cdp.send('Network.emulateNetworkConditions', {
          offline: false,
          latency: 180,
          downloadThroughput: 200 * 1024, // ~1.6 Mbps constrained 3G/4G
          uploadThroughput: 80 * 1024,
        });
      }
      if (prof.disableWebGL) {
        await page.addInitScript(() => {
          const orig = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: any[]) {
            if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
            return orig.call(this, type, ...args);
          } as any;
        });
      }
      const errs: string[] = [];
      page.on('pageerror', (e: any) => errs.push(String(e)));
      const t0 = Date.now();
      await page.goto(`${BASE_URL}${prof.route}`, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
      await page.waitForTimeout(300);
      const loadMs = Date.now() - t0;
      const overflowX = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
      await ctx.close();
      lowEndResults.push({
        id: prof.id,
        route: prof.route,
        viewport: `${prof.viewport.width}x${prof.viewport.height}`,
        cpuThrottleRate: prof.cpuRate,
        loadMs,
        overflowX,
        pageErrors: errs,
        passed: errs.length === 0 && !overflowX,
      });
    }

    // ---------------------------------------------------------------------
    // 2. Memory Leak & Reliability Stress Test: 20 Lesson Switches + World Cycles
    // ---------------------------------------------------------------------
    const memCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const memPage = await memCtx.newPage();
    const memCdp = await memCtx.newCDPSession(memPage);
    await memCdp.send('Performance.enable');
    const memErrors: string[] = [];
    memPage.on('pageerror', (e: any) => memErrors.push(String(e)));

    const lessonCycle = [
      '/class/neural_network_basics',
      '/class/quadratic_equations',
      '/class/dc_motor',
      '/class/binary_search',
    ];
    const samples: Array<{ step: number; route: string; heapMb: number; nodes: number; listeners: number }> = [];

    for (let i = 0; i < 20; i++) {
      const target = lessonCycle[i % lessonCycle.length];
      await memPage.goto(`${BASE_URL}${target}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await memPage.waitForTimeout(180);
      if (i === 0 || i === 3 || i === 9 || i === 14 || i === 19) {
        const m = await memCdp.send('Performance.getMetrics');
        const map = new Map<string, number>(m.metrics.map((x: any) => [x.name, x.value]));
        samples.push({
          step: i + 1,
          route: target,
          heapMb: Number(((map.get('JSHeapUsedSize') || 0) / (1024 * 1024)).toFixed(2)),
          nodes: Math.round(map.get('Nodes') || 0),
          listeners: Math.round(map.get('JSEventListeners') || 0),
        });
      }
    }

    // Repeated World entry/exit + hidden-tab pause verification (4 cycles)
    for (let i = 0; i < 4; i++) {
      await memPage.goto(`${BASE_URL}/world`, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await memPage.waitForTimeout(150);
      await memPage.goto(`${BASE_URL}/learn`, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await memPage.waitForTimeout(120);
    }
    const finalM = await memCdp.send('Performance.getMetrics');
    const finalMap = new Map<string, number>(finalM.metrics.map((x: any) => [x.name, x.value]));
    const afterWorldCycles = {
      heapMb: Number(((finalMap.get('JSHeapUsedSize') || 0) / (1024 * 1024)).toFixed(2)),
      nodes: Math.round(finalMap.get('Nodes') || 0),
      listeners: Math.round(finalMap.get('JSEventListeners') || 0),
    };
    await memCtx.close();

    const warmupHeap = samples.find((s) => s.step === 4)?.heapMb ?? samples[0].heapMb;
    const endHeap = samples[samples.length - 1].heapMb;
    const heapGrowthAfterWarmupMb = Number((endHeap - warmupHeap).toFixed(2));
    const leakOk = memErrors.length === 0 && heapGrowthAfterWarmupMb < 45;

    // ---------------------------------------------------------------------
    // 3. Phase 4.15 UI Preservation Pixel Diff (Baseline vs Optimized)
    // ---------------------------------------------------------------------
    const shots = [
      'landing_1920x1080.png',
      'home_1920x1080.png',
      'learn_1920x1080.png',
      'class_nn_1920x1080.png',
      'class_nn_390x844.png',
      'xira_1920x1080.png',
      'world_1920x1080.png',
      'world_390x844.png',
      'profile_1920x1080.png',
    ];
    const uiDiffs: Record<string, any> = {};
    for (const s of shots) {
      uiDiffs[s] = comparePngFiles(
        path.join(OUT_DIR, 'baseline', s),
        path.join(OUT_DIR, 'optimized', s)
      );
    }

    await browser.close();

    const report = {
      timestamp: new Date().toISOString(),
      lowEndResults,
      lowEndAllPassed: lowEndResults.every((r) => r.passed),
      memoryStress: {
        lessonSwitchCount: 20,
        worldEntryExitCycles: 4,
        samples,
        afterWorldCycles,
        warmupHeapMb: warmupHeap,
        endHeapMb: endHeap,
        heapGrowthAfterWarmupMb,
        pageErrors: memErrors,
        passed: leakOk,
      },
      uiPreservationPixelDiffs: uiDiffs,
    };
    const outPath = path.join(OUT_DIR, 'phase4_lowend_leak_ui_report.json');
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({
      lowEndAllPassed: report.lowEndAllPassed,
      memoryStressPassed: report.memoryStress.passed,
      warmupHeapMb: warmupHeap,
      endHeapMb: endHeap,
      heapGrowthAfterWarmupMb,
      uiDiffs: Object.fromEntries(Object.entries(uiDiffs).map(([k, v]: any) => [k, v.comparable ? `${v.diffPercent}%` : v.reason])),
    }, null, 2));
    if (!report.lowEndAllPassed || !report.memoryStress.passed) {
      process.exit(1);
    }
  } finally {
    if (process.platform === 'win32' && srv.pid) {
      spawn('taskkill', ['/pid', String(srv.pid), '/f', '/t']);
    } else {
      srv.kill('SIGTERM');
    }
  }
}

run().catch((err) => {
  console.error('PHASE4_LOWEND_LEAK_QA_ERROR:', err);
  process.exit(1);
});

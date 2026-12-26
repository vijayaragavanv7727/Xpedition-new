/**
 * XPEDITION Phase 4 — Reproducible Cold & Warm Performance Benchmark + UI Preservation Harness
 *
 * Usage:
 *   npx tsx test/phase4PerformanceBenchmark.ts --phase baseline
 *   npx tsx test/phase4PerformanceBenchmark.ts --phase optimized
 *
 * Measures on compiled `next start` production server across 3 runs (1 cold + 2 warm):
 *   - TTFB, FCP, LCP, CLS, Long Tasks (TBT proxy), DOMContentLoaded, Load
 *   - CDP ScriptDuration, JSHeapUsedSize (MB), DOM Nodes, EventListeners
 *   - Network request count & total transferred bytes (total + JS + images)
 *   - Classroom Next-Step interaction latency
 *   - Saves desktop (1920x1080) & mobile (390x844) screenshots for Phase 4.15 UI preservation diff
 */

import { createRequire } from 'module';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = 'C:\\Users\\VIJAYA RAGAVAN\\Desktop\\xpedition\\XPEDITION\\Production';
const require = createRequire(path.join(ROOT, 'package.json'));
const { chromium } = require('@playwright/test');

const phaseArgIdx = process.argv.indexOf('--phase');
const PHASE = phaseArgIdx >= 0 && process.argv[phaseArgIdx + 1] ? process.argv[phaseArgIdx + 1] : 'baseline';
const PORT = 3140;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.join(ROOT, 'test', 'artifacts', 'phase4', PHASE);
fs.mkdirSync(OUT_DIR, { recursive: true });

interface RouteSpec {
  id: string;
  path: string;
  captureScreenshot?: boolean;
  captureMobile?: boolean;
}

const ROUTES: RouteSpec[] = [
  { id: 'landing', path: '/', captureScreenshot: true },
  { id: 'login', path: '/login' },
  { id: 'home', path: '/home', captureScreenshot: true },
  { id: 'learn', path: '/learn', captureScreenshot: true },
  { id: 'learn_concept', path: '/learn/neural_network_basics' },
  { id: 'class_nn', path: '/class/neural_network_basics', captureScreenshot: true, captureMobile: true },
  { id: 'class_math', path: '/class/quadratic_equations' },
  { id: 'xira', path: '/xira', captureScreenshot: true },
  { id: 'world', path: '/world', captureScreenshot: true, captureMobile: true },
  { id: 'profile', path: '/profile', captureScreenshot: true },
  { id: 'experience', path: '/experience' },
  { id: 'premium', path: '/premium' },
];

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

async function measureOneVisit(browser: any, route: RouteSpec, runType: 'cold' | 'warm', takeShot: boolean) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');

  const pageErrors: string[] = [];
  page.on('pageerror', (e: any) => pageErrors.push(String(e)));

  // Collect LCP, CLS, Long Tasks (TBT proxy) via PerformanceObserver before navigation
  await page.addInitScript(() => {
    (window as any).__xpPerf = { lcp: 0, cls: 0, tbt: 0, fcp: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'first-contentful-paint') {
            (window as any).__xpPerf.fcp = entry.startTime;
          }
        }
      }).observe({ type: 'paint', buffered: true });
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) {
          (window as any).__xpPerf.lcp = entries[entries.length - 1].startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as any[]) {
          if (!entry.hadRecentInput) {
            (window as any).__xpPerf.cls += entry.value || 0;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.duration > 50) {
            (window as any).__xpPerf.tbt += entry.duration - 50;
          }
        }
      }).observe({ type: 'longtask', buffered: true });
    } catch {}
  });

  let reqCount = 0;
  let totalBytes = 0;
  let jsBytes = 0;
  let imgBytes = 0;
  page.on('response', async (res: any) => {
    reqCount += 1;
    try {
      const lenHdr = res.headers()['content-length'];
      let b = lenHdr ? parseInt(lenHdr, 10) : 0;
      if (!b || Number.isNaN(b)) {
        const buf = await res.body().catch(() => null);
        b = buf ? buf.length : 0;
      }
      totalBytes += b;
      const ct = (res.headers()['content-type'] || '').toLowerCase();
      if (ct.includes('javascript') || res.url().endsWith('.js')) jsBytes += b;
      if (ct.includes('image/')) imgBytes += b;
    } catch {}
  });

  const tStart = Date.now();
  await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(async () => {
    await page.waitForLoadState('load').catch(() => {});
  });
  await page.waitForTimeout(450);
  const wallMs = Date.now() - tStart;

  const navAndPerf = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const p = (window as any).__xpPerf || { lcp: 0, cls: 0, tbt: 0, fcp: 0 };
    const paint = performance.getEntriesByName('first-contentful-paint')[0];
    const overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
    return {
      finalPath: window.location.pathname,
      ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : 0,
      dclMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
      loadMs: nav ? Math.round(nav.loadEventEnd) : 0,
      fcpMs: Math.round(p.fcp || (paint ? paint.startTime : 0)),
      lcpMs: Math.round(p.lcp || 0),
      cls: Number((p.cls || 0).toFixed(4)),
      tbtMs: Math.round(p.tbt || 0),
      overflowX,
    };
  });

  const cdpMetricsRaw = await cdp.send('Performance.getMetrics');
  const mMap = new Map<string, number>();
  for (const m of cdpMetricsRaw.metrics) mMap.set(m.name, m.value);

  let interactionMs: number | null = null;
  if (route.id === 'class_nn') {
    const nextBtn = page.locator('button:has-text("Next")').first();
    if (await nextBtn.isVisible().catch(() => false)) {
      const it0 = Date.now();
      await nextBtn.click();
      await page.waitForTimeout(100);
      interactionMs = Date.now() - it0;
    }
  }

  let screenshotPath: string | null = null;
  if (takeShot && route.captureScreenshot) {
    // Re-navigate to clean initial state before taking screenshot for class_nn
    if (route.id === 'class_nn') {
      await page.goto(`${BASE_URL}${route.path}`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
      await page.waitForTimeout(400);
    }
    screenshotPath = path.join(OUT_DIR, `${route.id}_1920x1080.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });
  }

  await context.close();

  return {
    runType,
    wallMs,
    ...navAndPerf,
    scriptDurationMs: Math.round((mMap.get('ScriptDuration') || 0) * 1000),
    jsHeapUsedMb: Number(((mMap.get('JSHeapUsedSize') || 0) / (1024 * 1024)).toFixed(2)),
    domNodes: Math.round(mMap.get('Nodes') || 0),
    jsEventListeners: Math.round(mMap.get('JSEventListeners') || 0),
    requestCount: reqCount,
    totalTransferKb: Number((totalBytes / 1024).toFixed(1)),
    jsTransferKb: Number((jsBytes / 1024).toFixed(1)),
    imgTransferKb: Number((imgBytes / 1024).toFixed(1)),
    interactionMs,
    pageErrors,
    screenshotPath,
  };
}

function median(vals: number[]): number {
  if (!vals.length) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? Number(((s[mid - 1] + s[mid]) / 2).toFixed(2)) : s[mid];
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

    // Measure public API health & protected API TTFB (cold + 3 warm)
    const apiResults: Record<string, any> = {};
    for (const ep of ['/api/health', '/api/xira/v1/vision-gen', '/api/classroom/generate']) {
      const timings: number[] = [];
      let status = 0;
      for (let i = 0; i < 4; i++) {
        const t0 = performance.now();
        const r = await fetch(`${BASE_URL}${ep}`, { method: ep === '/api/health' ? 'GET' : 'POST', headers: { 'content-type': 'application/json' }, body: ep === '/api/health' ? undefined : '{}' });
        status = r.status;
        await r.text();
        timings.push(Number((performance.now() - t0).toFixed(2)));
      }
      apiResults[ep] = { status, coldMs: timings[0], warmMedianMs: median(timings.slice(1)), allMs: timings };
    }

    const browser = await chromium.launch({ headless: true });
    const routeSummaries: any[] = [];

    for (const route of ROUTES) {
      const cold = await measureOneVisit(browser, route, 'cold', true);
      const warm1 = await measureOneVisit(browser, route, 'warm', false);
      const warm2 = await measureOneVisit(browser, route, 'warm', false);
      const warms = [warm1, warm2];

      let mobileSummary: any = null;
      if (route.captureMobile) {
        const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const mobPage = await mobCtx.newPage();
        const mobErrs: string[] = [];
        mobPage.on('pageerror', (e: any) => mobErrs.push(String(e)));
        await mobPage.goto(`${BASE_URL}${route.path}`, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => {});
        await mobPage.waitForTimeout(350);
        const mobOv = await mobPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
        const mobShot = path.join(OUT_DIR, `${route.id}_390x844.png`);
        await mobPage.screenshot({ path: mobShot, fullPage: false });
        await mobCtx.close();
        mobileSummary = { viewport: '390x844', overflowX: mobOv, pageErrors: mobErrs, screenshot: mobShot };
      }

      routeSummaries.push({
        id: route.id,
        path: route.path,
        finalPath: cold.finalPath,
        cold,
        warmMedian: {
          ttfbMs: median(warms.map((w) => w.ttfbMs)),
          fcpMs: median(warms.map((w) => w.fcpMs)),
          lcpMs: median(warms.map((w) => w.lcpMs)),
          cls: median(warms.map((w) => w.cls)),
          tbtMs: median(warms.map((w) => w.tbtMs)),
          scriptDurationMs: median(warms.map((w) => w.scriptDurationMs)),
          jsHeapUsedMb: median(warms.map((w) => w.jsHeapUsedMb)),
          domNodes: median(warms.map((w) => w.domNodes)),
          jsEventListeners: median(warms.map((w) => w.jsEventListeners)),
          requestCount: median(warms.map((w) => w.requestCount)),
          totalTransferKb: median(warms.map((w) => w.totalTransferKb)),
          jsTransferKb: median(warms.map((w) => w.jsTransferKb)),
          imgTransferKb: median(warms.map((w) => w.imgTransferKb)),
        },
        mobile: mobileSummary,
      });
    }

    await browser.close();

    const report = {
      phase: PHASE,
      timestamp: new Date().toISOString(),
      environment: 'Local Windows 16GB RAM iGPU, Next.js 14.2.35 production build (next start), Headless Chromium 1920x1080 & 390x844',
      repetitionsPerRoute: 3,
      apiLatency: apiResults,
      routes: routeSummaries,
    };
    const outFile = path.join(OUT_DIR, `perf_report_${PHASE}.json`);
    fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
    console.log(`=== PHASE 4 BENCHMARK (${PHASE}) COMPLETE -> ${outFile} ===`);
    for (const r of routeSummaries) {
      console.log(
        `${r.path.padEnd(32)} | final=${r.finalPath.padEnd(28)} | FCP=${r.warmMedian.fcpMs}ms | LCP=${r.warmMedian.lcpMs}ms | CLS=${r.warmMedian.cls} | TBT=${r.warmMedian.tbtMs}ms | JS=${r.warmMedian.jsTransferKb}KB | Heap=${r.warmMedian.jsHeapUsedMb}MB | Nodes=${r.warmMedian.domNodes} | Reqs=${r.warmMedian.requestCount}`
      );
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
  console.error('BENCHMARK_ERROR:', err);
  process.exit(1);
});

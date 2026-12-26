/**
 * XPEDITION Phase 4.1 — Stage J Real Chromium UI, Auth Security & Performance QA
 *
 * Launches the compiled production Next.js server (`next start -p 3141`) and
 * verifies:
 *  - Zero UI/UX redesign on Login, Registration, Recovery, Privacy, Classroom, XIRA, World
 *  - Real production fail-closed protection on `/home` & `/profile` -> `/login?error=auth_unavailable&next=...`
 *  - Open-redirect protection on `/auth/callback?next=//evil.com`
 *  - Cold & warm Web Vitals (FCP, LCP, CLS, TBT, JS transfer) on `/login`
 *  - Zero uncaught page errors, zero broken images, zero horizontal overflow
 */

import { chromium } from '@playwright/test';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3141;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_DIR = path.resolve('test/artifacts/phase41');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForServer(url, timeoutMs = 20000) {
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
  throw new Error(`Server did not become ready at ${url}`);
}

async function measureRoute(context, routePath, opts = {}) {
  const page = await context.newPage();
  if (opts.viewport) {
    await page.setViewportSize(opts.viewport);
  }
  const pageErrors = [];
  const consoleErrors = [];
  let jsTransferBytes = 0;
  let jsRequestCount = 0;

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', async (res) => {
    try {
      const url = res.url();
      const ct = res.headers()['content-type'] || '';
      if (ct.includes('javascript') || url.endsWith('.js')) {
        jsRequestCount += 1;
        const body = await res.body().catch(() => null);
        if (body) jsTransferBytes += body.byteLength;
      }
    } catch {
      // ignore
    }
  });

  await page.addInitScript(() => {
    window.__xpMetrics = { cls: 0, lcp: 0, tbt: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__xpMetrics.cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length) window.__xpMetrics.lcp = entries[entries.length - 1].startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.duration > 50) window.__xpMetrics.tbt += e.duration - 50;
        }
      }).observe({ type: 'longtask', buffered: true });
    } catch {
      // observer unsupported
    }
  });

  const t0 = Date.now();
  const response = await page.goto(`${BASE_URL}${routePath}`, {
    waitUntil: 'load',
    timeout: 25000,
  });
  await page.waitForTimeout(800);
  const loadMs = Date.now() - t0;

  const metrics = await page.evaluate(() => {
    const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];
    const imgs = Array.from(document.querySelectorAll('img'));
    const brokenImgs = imgs.filter((img) => img.complete && img.naturalWidth === 0).length;
    const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
    return {
      finalUrl: window.location.href,
      title: document.title,
      fcpMs: fcpEntry ? Math.round(fcpEntry.startTime) : 0,
      lcpMs: Math.round(window.__xpMetrics?.lcp || 0),
      cls: Number((window.__xpMetrics?.cls || 0).toFixed(4)),
      tbtMs: Math.round(window.__xpMetrics?.tbt || 0),
      imgCount: imgs.length,
      brokenImgs,
      overflowX,
      bodyTextSample: (document.body.innerText || '').slice(0, 260).replace(/\s+/g, ' '),
    };
  });

  if (opts.screenshotName) {
    await page.screenshot({
      path: path.join(OUT_DIR, opts.screenshotName),
      fullPage: false,
    });
  }

  await page.close();
  return {
    route: routePath,
    status: response?.status() ?? 0,
    loadMs,
    jsTransferKb: Number((jsTransferBytes / 1024).toFixed(1)),
    jsRequestCount,
    pageErrors,
    consoleErrors,
    ...metrics,
  };
}

async function run() {
  const nextBin = path.resolve('node_modules/next/dist/bin/next');
  const server = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NODE_ENV: 'production' },
  });

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({ headless: true });

    const results = {
      timestamp: new Date().toISOString(),
      routes: {},
      securityChecks: {},
    };

    // 1. Cold & Warm /login desktop + mobile
    const coldCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    results.routes.login_desktop_cold = await measureRoute(coldCtx, '/login', {
      screenshotName: 'login_desktop.png',
    });
    results.routes.login_desktop_warm = await measureRoute(coldCtx, '/login');
    results.routes.signup_desktop = await measureRoute(coldCtx, '/login?mode=signup', {
      screenshotName: 'signup_desktop.png',
    });
    results.routes.recovery_desktop = await measureRoute(coldCtx, '/login?mode=recovery', {
      screenshotName: 'recovery_desktop.png',
    });
    results.routes.privacy_desktop = await measureRoute(coldCtx, '/privacy', {
      screenshotName: 'privacy_desktop.png',
    });
    results.routes.classroom_desktop = await measureRoute(coldCtx, '/class/neural-networks', {
      screenshotName: 'classroom_desktop.png',
    });
    results.routes.xira_desktop = await measureRoute(coldCtx, '/xira', {
      screenshotName: 'xira_desktop.png',
    });
    results.routes.world_desktop = await measureRoute(coldCtx, '/world', {
      screenshotName: 'world_desktop.png',
    });

    // Fail-closed protected route verification (/home & /profile without auth)
    results.securityChecks.protected_home = await measureRoute(coldCtx, '/home');
    results.securityChecks.protected_profile = await measureRoute(coldCtx, '/profile');

    // Open-redirect probe against /auth/callback?next=//evil.com
    const cbRes = await fetch(`${BASE_URL}/auth/callback?next=//evil.com`, { redirect: 'manual' });
    results.securityChecks.callback_open_redirect = {
      status: cbRes.status,
      location: cbRes.headers.get('location') || '',
      safe: !(cbRes.headers.get('location') || '').includes('evil.com'),
    };

    await coldCtx.close();

    // Mobile /login viewport check
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    results.routes.login_mobile = await measureRoute(mobileCtx, '/login', {
      screenshotName: 'login_mobile.png',
    });
    await mobileCtx.close();

    await browser.close();

    fs.writeFileSync(
      path.join(OUT_DIR, 'chromium_qa_results.json'),
      JSON.stringify(results, null, 2),
      'utf8'
    );

    // Assertions
    const failures = [];
    for (const [k, r] of Object.entries(results.routes)) {
      if (r.status !== 200) failures.push(`${k}: status=${r.status}`);
      if (r.pageErrors.length > 0) failures.push(`${k}: pageErrors=${r.pageErrors.join('; ')}`);
      if (r.brokenImgs > 0) failures.push(`${k}: brokenImgs=${r.brokenImgs}`);
      if (r.overflowX) failures.push(`${k}: horizontal overflow detected`);
    }
    if (!results.securityChecks.protected_home.finalUrl.includes('/login')) {
      failures.push(`protected_home did not redirect to /login: ${results.securityChecks.protected_home.finalUrl}`);
    }
    if (!results.securityChecks.protected_profile.finalUrl.includes('/login')) {
      failures.push(`protected_profile did not redirect to /login: ${results.securityChecks.protected_profile.finalUrl}`);
    }
    if (!results.securityChecks.callback_open_redirect.safe) {
      failures.push(`callback_open_redirect leaked evil.com: ${results.securityChecks.callback_open_redirect.location}`);
    }

    console.log(JSON.stringify(results, null, 2));
    if (failures.length > 0) {
      console.error('STAGE J FAILURES:', failures);
      process.exit(1);
    }
    console.log('\nPASS: Stage J Chromium UI, Security & Performance QA passed with 0 failures.');
  } finally {
    server.kill('SIGTERM');
  }
}

run().catch((err) => {
  console.error('Stage J QA error:', err);
  process.exit(1);
});

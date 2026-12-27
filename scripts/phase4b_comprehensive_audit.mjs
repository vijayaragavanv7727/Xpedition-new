/**
 * XPEDITION Phase 4B — Comprehensive Inch-by-Inch Visual, Icon, Interaction,
 * Responsive (12 viewports) & Accessibility Automated Browser Audit.
 *
 * Runs against a local production Next.js server (`http://127.0.0.1:3155`) and
 * writes machine-readable audit JSON + route screenshots to `test/artifacts/phase4b_audit/`.
 */
import { chromium } from '@playwright/test';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3155;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const OUT_ROOT = path.resolve(process.env.PHASE4B_OUT || 'test/artifacts/phase4b_audit');
const SHOT_DIR = path.join(OUT_ROOT, 'screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const ALL_ROUTES = [
  '/',
  '/home',
  '/learn',
  '/learn/neural-networks',
  '/class',
  '/class/neural-networks',
  '/xira',
  '/world',
  '/passport',
  '/profile',
  '/progress',
  '/history',
  '/teach',
  '/quest',
  '/experience',
  '/experience/code',
  '/experience/heart',
  '/experience/molecule',
  '/experience/object',
  '/experience/projectile',
  '/login',
  '/onboarding',
  '/calibrate',
  '/session-summary',
  '/premium',
  '/privacy',
  '/terms',
  '/trust',
  '/ai-transparency',
  '/sources',
  '/disclaimer',
  '/design-system',
  '/admin/items',
];

const RESPONSIVE_ROUTES = ['/home', '/learn', '/class/neural-networks', '/xira', '/world', '/passport', '/profile', '/login'];
const VIEWPORTS = [
  { name: 'mob_320x568', width: 320, height: 568, group: 'mobile' },
  { name: 'mob_360x800', width: 360, height: 800, group: 'mobile' },
  { name: 'mob_390x844', width: 390, height: 844, group: 'mobile' },
  { name: 'mob_412x915', width: 412, height: 915, group: 'mobile' },
  { name: 'mob_430x932', width: 430, height: 932, group: 'mobile' },
  { name: 'tab_768x1024', width: 768, height: 1024, group: 'tablet' },
  { name: 'tab_820x1180', width: 820, height: 1180, group: 'tablet' },
  { name: 'tab_1024x768', width: 1024, height: 768, group: 'tablet' },
  { name: 'desk_1280x720', width: 1280, height: 720, group: 'desktop' },
  { name: 'desk_1366x768', width: 1366, height: 768, group: 'desktop' },
  { name: 'desk_1440x900', width: 1440, height: 900, group: 'desktop' },
  { name: 'desk_1920x1080', width: 1920, height: 1080, group: 'desktop' },
];

async function waitForServer(url, timeoutMs = 25000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(`${url}/api/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server not ready at ${url}`);
}

async function auditDom(page) {
  return await page.evaluate(() => {
    const vw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const overflowPx = Math.max(0, sw - vw);

    const buttons = Array.from(document.querySelectorAll('button, [role="button"]'));
    const links = Array.from(document.querySelectorAll('a[href]'));
    const svgs = Array.from(document.querySelectorAll('svg'));
    const imgs = Array.from(document.querySelectorAll('img'));
    const inputs = Array.from(document.querySelectorAll('input, textarea, select'));

    const unlabeledIconButtons = [];
    const tinyControls = [];
    for (const el of buttons) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const text = (el.textContent || '').trim();
      const aria = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      if (!text && !aria) {
        unlabeledIconButtons.push({
          tag: el.tagName,
          className: (el.className || '').toString().slice(0, 80),
          rect: { w: Math.round(rect.width), h: Math.round(rect.height) },
        });
      }
      if (rect.width < 22 || rect.height < 22) {
        tinyControls.push({
          label: (text || aria || el.className.toString()).slice(0, 40),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        });
      }
    }

    const missingAltImgs = imgs
      .filter((im) => {
        const r = im.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && im.getAttribute('alt') === null;
      })
      .map((im) => im.getAttribute('src') || 'inline');

    const unlabeledInputs = inputs
      .filter((inp) => {
        const r = inp.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const id = inp.getAttribute('id');
        const hasLabel = id && document.querySelector(`label[for="${id}"]`);
        const hasAria = inp.getAttribute('aria-label') || inp.getAttribute('placeholder');
        return !hasLabel && !hasAria;
      })
      .map((inp) => inp.getAttribute('type') || inp.tagName);

    const h1Count = document.querySelectorAll('h1').length;
    const mainCount = document.querySelectorAll('main, [role="main"]').length;
    const navCount = document.querySelectorAll('nav, [role="navigation"]').length;

    return {
      finalPath: window.location.pathname,
      title: document.title,
      vw,
      scrollWidth: sw,
      overflowPx,
      counts: {
        buttons: buttons.length,
        links: links.length,
        svgs: svgs.length,
        imgs: imgs.length,
        inputs: inputs.length,
        h1: h1Count,
        main: mainCount,
        nav: navCount,
      },
      unlabeledIconButtons,
      tinyControlsCount: tinyControls.length,
      missingAltImgs,
      unlabeledInputs,
    };
  });
}

async function run() {
  const srv = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['next', 'start', '-p', String(PORT)], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
    });

    const routeResults = [];
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    for (const route of ALL_ROUTES) {
      const pageErrors = [];
      const consoleErrors = [];
      const onPageErr = (e) => pageErrors.push(e.message);
      const onConsole = (m) => {
        if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 140));
      };
      page.on('pageerror', onPageErr);
      page.on('console', onConsole);

      let status = 0;
      const t0 = Date.now();
      try {
        const resp = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 25000 });
        status = resp ? resp.status() : 0;
        await page.waitForTimeout(route === '/world' ? 2600 : 900);
        const dom = await auditDom(page);
        const slug = route === '/' ? 'root' : route.slice(1).replace(/\//g, '_');
        const shotFile = `route_${slug}.png`;
        await page.screenshot({ path: path.join(SHOT_DIR, shotFile) });
        routeResults.push({
          route,
          status,
          loadMs: Date.now() - t0,
          shot: shotFile,
          pageErrors,
          consoleErrorCount: consoleErrors.length,
          ...dom,
        });
      } catch (err) {
        routeResults.push({ route, status, error: String(err), pageErrors });
      }
      page.off('pageerror', onPageErr);
      page.off('console', onConsole);
    }
    await ctx.close();

    // Responsive 12-viewport matrix across 8 core routes
    const responsiveResults = [];
    for (const vp of VIEWPORTS) {
      const rCtx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const rPage = await rCtx.newPage();
      for (const route of RESPONSIVE_ROUTES) {
        try {
          await rPage.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
          await rPage.waitForTimeout(route === '/world' ? 1400 : 450);
          const dom = await auditDom(rPage);
          responsiveResults.push({
            viewport: vp.name,
            group: vp.group,
            width: vp.width,
            height: vp.height,
            route,
            finalPath: dom.finalPath,
            overflowPx: dom.overflowPx,
            unlabeledIconBtnCount: dom.unlabeledIconButtons.length,
          });
        } catch (err) {
          responsiveResults.push({ viewport: vp.name, route, error: String(err) });
        }
      }
      await rCtx.close();
    }

    await browser.close();

    const summary = {
      timestamp: new Date().toISOString(),
      totalRoutesAudited: routeResults.length,
      totalResponsiveChecks: responsiveResults.length,
      totalIconsAudited: routeResults.reduce((s, r) => s + (r.counts?.svgs || 0), 0),
      totalButtonsAudited: routeResults.reduce((s, r) => s + (r.counts?.buttons || 0), 0),
      totalLinksAudited: routeResults.reduce((s, r) => s + (r.counts?.links || 0), 0),
      routesWithPageErrors: routeResults.filter((r) => (r.pageErrors || []).length > 0).map((r) => r.route),
      routesWithUnlabeledIconButtons: routeResults
        .filter((r) => (r.unlabeledIconButtons || []).length > 0)
        .map((r) => ({ route: r.route, finalPath: r.finalPath, count: r.unlabeledIconButtons.length, items: r.unlabeledIconButtons })),
      routesWithMissingAlt: routeResults
        .filter((r) => (r.missingAltImgs || []).length > 0)
        .map((r) => ({ route: r.route, imgs: r.missingAltImgs })),
      responsiveOverflows: responsiveResults.filter((r) => (r.overflowPx || 0) > 2),
      routeResults,
      responsiveResults,
    };

    const outJson = path.join(OUT_ROOT, 'phase4b_audit_results.json');
    fs.writeFileSync(outJson, JSON.stringify(summary, null, 2));
    console.log(JSON.stringify({
      totalRoutesAudited: summary.totalRoutesAudited,
      totalResponsiveChecks: summary.totalResponsiveChecks,
      totalIconsAudited: summary.totalIconsAudited,
      totalButtonsAudited: summary.totalButtonsAudited,
      totalLinksAudited: summary.totalLinksAudited,
      routesWithPageErrors: summary.routesWithPageErrors,
      routesWithUnlabeledIconButtonsCount: summary.routesWithUnlabeledIconButtons.length,
      routesWithMissingAltCount: summary.routesWithMissingAlt.length,
      responsiveOverflowsCount: summary.responsiveOverflows.length,
      responsiveOverflowsSample: summary.responsiveOverflows.slice(0, 12),
    }, null, 2));
  } finally {
    srv.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

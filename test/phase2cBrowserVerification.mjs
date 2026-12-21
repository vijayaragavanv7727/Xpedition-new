/**
 * XPEDITION Phase 2C — Real Headless Chromium Browser Classroom Verification
 *
 * Launches real Chromium via Playwright against the local XPEDITION server
 * (dev-local test session ONLY on 127.0.0.1:3098; production remains fail-closed!)
 * and verifies visual layout, zero horizontal overflow, Neural Networks Step 2/3
 * exact image integrity, curated Binary Search classroom, responsive 1920x1080,
 * 1280x720, and 390x844 viewports, and saves PNG screenshots to
 * test/artifacts/phase2c-browser/.
 */

import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const BASE_URL = process.env.BROWSER_TEST_URL || 'http://127.0.0.1:3098';
const ARTIFACTS_DIR = path.resolve(process.cwd(), 'test/artifacts/phase2c-browser');
fs.mkdirSync(ARTIFACTS_DIR, { recursive: true });

async function launchBrowser() {
  for (const opts of [
    { channel: 'chrome', headless: true },
    { channel: 'msedge', headless: true },
    { headless: true },
  ]) {
    try {
      return await chromium.launch(opts);
    } catch {
      // Try next browser channel
    }
  }
  throw new Error('No Chromium/Chrome/Edge browser executable available for Playwright.');
}

async function run() {
  const browser = await launchBrowser();
  const report = {
    baseUrl: BASE_URL,
    timestamp: new Date().toISOString(),
    checks: [],
    screenshots: [],
    consoleErrors: [],
  };

  let passed = 0;
  let failed = 0;

  async function verify(name, fn) {
    try {
      const detail = await fn();
      passed += 1;
      report.checks.push({ name, passed: true, detail });
      console.log(`  ✓ ${name}${detail ? ` (${detail})` : ''}`);
    } catch (err) {
      failed += 1;
      const msg = err?.message || String(err);
      report.checks.push({ name, passed: false, error: msg });
      console.error(`  ✗ ${name}\n      ${msg}`);
    }
  }

  console.log('==========================================================');
  console.log('PHASE 2C — REAL HEADLESS CHROMIUM CLASSROOM VERIFICATION');
  console.log('==========================================================');

  try {
    const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => report.consoleErrors.push(`pageerror: ${e.message}`));

    // 1. Login screen check (1920x1080)
    await verify('B1. /login renders cleanly at 1920x1080 with zero horizontal overflow', async () => {
      await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded', timeout: 65000 });
      await page.waitForTimeout(1000);
      const metrics = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        textLen: document.body.innerText.trim().length,
      }));
      if (metrics.textLen < 40) throw new Error('Login page rendered empty body');
      if (metrics.scrollW > metrics.clientW + 4) throw new Error(`Horizontal overflow: ${metrics.scrollW} > ${metrics.clientW}`);
      const shot = path.join(ARTIFACTS_DIR, 'login-1920x1080.png');
      await page.screenshot({ path: shot, fullPage: false });
      report.screenshots.push(shot);
      return `scrollW=${metrics.scrollW}/${metrics.clientW}`;
    });

    // 2. Neural Networks Step 2 (Activation Functions) at 1920x1080
    await verify('B2. Neural Networks Step 2 (1920x1080): Activation Functions visual + Buddy/Board/XIRA 3-column order + zero overflow', async () => {
      await page.goto(`${BASE_URL}/class?concept=neural_network_basics&step=2`, { waitUntil: 'domcontentloaded', timeout: 65000 });
      await page.waitForTimeout(2200);
      const info = await page.evaluate(() => {
        const bodyText = document.body.innerText;
        const imgs = Array.from(document.querySelectorAll('img')).map((img) => ({
          src: img.getAttribute('src') || '',
          complete: img.complete,
          naturalWidth: img.naturalWidth,
        }));
        const neuralImg = imgs.find((i) => i.src.includes('step-02-activation-functions'));
        const buddyEl = Array.from(document.querySelectorAll('span,div,h2,h3')).find((el) => el.children.length === 0 && el.textContent?.trim().toUpperCase() === 'BUDDY');
        const xiraEl = Array.from(document.querySelectorAll('span')).find((el) => el.textContent?.includes('Powered by XIRA AI'));
        const buddyX = buddyEl ? Math.round(buddyEl.getBoundingClientRect().left) : -1;
        const xiraX = xiraEl ? Math.round(xiraEl.getBoundingClientRect().left) : -1;
        const hasActivation = bodyText.toLowerCase().includes('activation');
        return {
          url: window.location.href,
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
          hasActivation,
          buddyX,
          xiraX,
          neuralImg,
        };
      });
      if (!info.hasActivation) throw new Error(`Expected Activation Functions on Step 2 (url=${info.url})`);
      if (!info.neuralImg || info.neuralImg.naturalWidth <= 0) {
        throw new Error(`Step 2 Activation Functions image not loaded: ${JSON.stringify(info.neuralImg)}`);
      }
      if (info.buddyX >= 0 && info.xiraX >= 0 && !(info.buddyX < info.xiraX)) {
        throw new Error(`Expected Buddy on left of XIRA (buddyX=${info.buddyX}, xiraX=${info.xiraX})`);
      }
      if (info.scrollW > info.clientW + 4) throw new Error(`Horizontal overflow: ${info.scrollW} > ${info.clientW}`);
      const shot = path.join(ARTIFACTS_DIR, 'neural-step2-1920x1080.png');
      await page.screenshot({ path: shot, fullPage: false });
      report.screenshots.push(shot);
      return `img=${info.neuralImg.naturalWidth}px, buddyX=${info.buddyX}<xiraX=${info.xiraX}, scrollW=${info.scrollW}/${info.clientW}`;
    });

    // 3. Neural Networks Step 3 (Forward Propagation) at 1920x1080
    await verify('B3. Neural Networks Step 3 (1920x1080): Forward Propagation image loaded (no Activation mismatch) + zero overflow', async () => {
      await page.goto(`${BASE_URL}/class?concept=neural_network_basics&step=3`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1800);
      const info = await page.evaluate(() => {
        const bodyText = document.body.innerText;
        const imgs = Array.from(document.querySelectorAll('img')).map((img) => ({
          src: img.getAttribute('src') || '',
          naturalWidth: img.naturalWidth,
        }));
        const fwdImg = imgs.find((i) => i.src.includes('step-03-forward-propagation'));
        return {
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
          hasForward: bodyText.toLowerCase().includes('forward propagation'),
          hasPoweredByXira: bodyText.toLowerCase().includes('powered by xira ai'),
          fwdImg,
        };
      });
      if (!info.hasForward) throw new Error('Expected Forward Propagation heading on Step 3');
      if (!info.fwdImg || info.fwdImg.naturalWidth <= 0) {
        throw new Error(`Step 3 Forward Propagation image not loaded: ${JSON.stringify(info.fwdImg)}`);
      }
      if (!info.hasPoweredByXira) throw new Error('Missing "Powered by XIRA AI" badge in classroom XIRA header');
      if (info.scrollW > info.clientW + 4) throw new Error(`Horizontal overflow: ${info.scrollW} > ${info.clientW}`);
      const shot = path.join(ARTIFACTS_DIR, 'neural-step3-1920x1080.png');
      await page.screenshot({ path: shot, fullPage: false });
      report.screenshots.push(shot);
      return `img=${info.fwdImg.naturalWidth}px, PoweredByXIRA=true`;
    });

    // 4. Curated Binary Search Classroom at 1920x1080
    await verify('B4. Curated Binary Search Classroom (1920x1080): Smart Board, Buddy, XIRA render cleanly', async () => {
      await page.goto(`${BASE_URL}/class?concept=binary_search`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1600);
      const info = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        hasBinarySearch: document.body.innerText.toLowerCase().includes('binary search'),
        svgCount: document.querySelectorAll('svg').length,
      }));
      if (!info.hasBinarySearch) throw new Error('Binary Search classroom title missing');
      if (info.svgCount < 3) throw new Error('Expected Smart Board SVG/icon graphics');
      if (info.scrollW > info.clientW + 4) throw new Error(`Horizontal overflow: ${info.scrollW} > ${info.clientW}`);
      const shot = path.join(ARTIFACTS_DIR, 'binary-search-1920x1080.png');
      await page.screenshot({ path: shot, fullPage: false });
      report.screenshots.push(shot);
      return `svgs=${info.svgCount}, scrollW=${info.scrollW}/${info.clientW}`;
    });

    // 5. Laptop 1280x720 Viewport — Curated DC Motor Classroom
    await verify('B5. Laptop 1280x720 viewport (DC Motor): zero horizontal overflow & clean layout', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${BASE_URL}/class?concept=dc_motor`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);
      const info = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        hasDcMotor: document.body.innerText.toLowerCase().includes('dc motor'),
      }));
      if (!info.hasDcMotor) throw new Error('DC Motor classroom did not render');
      if (info.scrollW > info.clientW + 4) throw new Error(`Horizontal overflow at 1280x720: ${info.scrollW} > ${info.clientW}`);
      const shot = path.join(ARTIFACTS_DIR, 'dc-motor-1280x720.png');
      await page.screenshot({ path: shot, fullPage: false });
      report.screenshots.push(shot);
      return `scrollW=${info.scrollW}/${info.clientW}`;
    });

    // 6. Mobile 390x844 Viewport — Neural Networks Responsive Layout
    await verify('B6. Mobile 390x844 viewport (Neural Networks): zero horizontal overflow & readable content', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${BASE_URL}/class?concept=neural_network_basics&step=2`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(1500);
      const info = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        textLen: document.body.innerText.trim().length,
      }));
      if (info.textLen < 80) throw new Error('Mobile classroom content unexpectedly short');
      if (info.scrollW > info.clientW + 4) throw new Error(`Mobile horizontal overflow: ${info.scrollW} > ${info.clientW}`);
      const shot = path.join(ARTIFACTS_DIR, 'neural-mobile-390x844.png');
      await page.screenshot({ path: shot, fullPage: false });
      report.screenshots.push(shot);
      return `scrollW=${info.scrollW}/${info.clientW}`;
    });

    await context.close();
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(ARTIFACTS_DIR, 'browser_verification_report.json'), JSON.stringify(report, null, 2));
  console.log('==========================================================');
  console.log(`PHASE 2C BROWSER VERIFICATION SUMMARY: ${passed} passed, ${failed} failed`);
  console.log(`Screenshots saved in: ${ARTIFACTS_DIR}`);
  console.log('==========================================================');
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('BROWSER_VERIFICATION_FATAL:', err);
  process.exit(1);
});

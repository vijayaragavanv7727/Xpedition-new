/**
 * Captures actual in-game screenshots at every 10-level milestone (1, 10, 20, ..., 100)
 * using the live Developer-Only Level Preview Mode panel, and verifies zero mutation
 * of real player progress in localStorage.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE_URL = process.env.PREVIEW_URL || 'http://127.0.0.1:3000';
const OUT_DIR = path.resolve('test/artifacts/level_preview_milestones');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MILESTONES = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto(`${BASE_URL}/world?levelPreview=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('[data-hud="dev-level-preview"]', { timeout: 45000 });
  await page.waitForTimeout(3500);

  const beforeStorage = await page.evaluate(() => localStorage.getItem('xpedition_world3d_snapshot_v1'));

  const results = [];
  for (const lvl of MILESTONES) {
    const btn = page.locator(`[data-preview-level="${lvl}"]`);
    await btn.click();
    await page.waitForTimeout(1600);
    const fname = `preview_lv${String(lvl).padStart(3, '0')}.png`;
    await page.screenshot({ path: path.join(OUT_DIR, fname) });
    const panelText = await page.locator('[data-hud="dev-level-preview"]').innerText();
    results.push({ level: lvl, file: fname, snippet: panelText.replace(/\s+/g, ' ').slice(0, 120) });
    console.log(`[CAPTURED] Lv.${lvl} -> ${fname}`);
  }

  // Click Exit Preview and confirm real player storage was NEVER mutated
  await page.getByRole('button', { name: /Exit Preview/i }).click();
  await page.waitForTimeout(600);
  const panelStillVisible = await page.locator('[data-hud="dev-level-preview"]').isVisible();
  const afterStorage = await page.evaluate(() => localStorage.getItem('xpedition_world3d_snapshot_v1'));

  await browser.close();

  const summary = {
    url: `${BASE_URL}/world?levelPreview=1`,
    capturedCount: results.length,
    panelHiddenAfterExit: !panelStillVisible,
    realPlayerStorageUnchanged: beforeStorage === afterStorage,
    pageErrors: errors,
    results,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'milestone_preview_summary.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (errors.length > 0 || panelStillVisible || beforeStorage !== afterStorage) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

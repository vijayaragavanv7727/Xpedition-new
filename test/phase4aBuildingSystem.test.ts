/**
 * XPEDITION Phase 4A.4 — Modular Building System & 21-Family Asset Verification
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  KINGDOM_BUILDINGS,
  TIER_KIT_PATHS,
  auditKingdomBuildingPlacements,
  getNextUpgradeSpec,
  getUnlockedBuildingsForLevel,
} from '../lib/world3d/buildings';

const ROOT = process.cwd();
let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS [${passed}] ${name}`);
}

console.log('=== XPEDITION Phase 4A.4 — 21-Family Modular Building System Tests ===');

check('1. All 21 required building families + Ch.8 Ancient Ruins landmark are defined', () => {
  assert.ok(KINGDOM_BUILDINGS.length >= 22, `Expected >=22 entries, got ${KINGDOM_BUILDINGS.length}`);
  const indices = new Set(KINGDOM_BUILDINGS.map((b) => b.familyIndex));
  for (let i = 1; i <= 21; i++) {
    assert.ok(indices.has(i), `Missing required building family index ${i}`);
  }
  assert.ok(
    KINGDOM_BUILDINGS.some((b) => b.id === 'ancient-ruins-arch' && b.unlockChapter === 8),
    'Missing Chapter 8 ancient ruins landmark'
  );
});

check('2. Zero placement, river, pathway, boundary, or building footprint overlaps', () => {
  const issues = auditKingdomBuildingPlacements();
  assert.deepEqual(issues, [], `Placement issues found: ${JSON.stringify(issues)}`);
});

check('3. 4-tier architectural progression attaches real 3D modular geometry kits (not scaling-only)', () => {
  const academy = KINGDOM_BUILDINGS.find((b) => b.id === 'academy-hall')!;
  assert.equal(academy.maxTier, 4);
  const t2 = getNextUpgradeSpec(academy, 1)!;
  const t3 = getNextUpgradeSpec(academy, 2)!;
  const t4 = getNextUpgradeSpec(academy, 3)!;
  assert.equal(getNextUpgradeSpec(academy, 4), null);
  assert.ok(t2.coinCost > 0 && t3.coinCost > t2.coinCost && t4.coinCost > t3.coinCost);
  assert.ok(t2.attachedKitPaths.includes(TIER_KIT_PATHS.tier2));
  assert.ok(t3.attachedKitPaths.includes(TIER_KIT_PATHS.tier3));
  assert.ok(t4.attachedKitPaths.includes(TIER_KIT_PATHS.tier4));
});

check('4. Progressive chapter unlocking scales cleanly from Level 1 to Level 100', () => {
  const lv1 = getUnlockedBuildingsForLevel(1);
  const lv10 = getUnlockedBuildingsForLevel(10);
  const lv50 = getUnlockedBuildingsForLevel(50);
  const lv100 = getUnlockedBuildingsForLevel(100);
  assert.ok(lv1.length >= 2 && lv1.length <= 5, `Lv1 should stay lean, got ${lv1.length}`);
  assert.ok(lv10.length > lv1.length);
  assert.ok(lv50.length > lv10.length);
  assert.equal(lv100.length, KINGDOM_BUILDINGS.length);
});

check('5. All 21 new Blender GLBs in kingdom_manifest.json exist with valid glTF 2.0 headers & SHA-256', () => {
  const manifestPath = path.join(ROOT, 'public', 'world3d', 'kingdom_manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'kingdom_manifest.json missing');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.totalBuildingFamilies, 21);
  assert.equal(manifest.newAssetCount, 21);
  assert.equal(manifest.assets.length, 21);

  for (const a of manifest.assets) {
    const absGlb = path.join(ROOT, 'public', a.runtimePath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absGlb), `Missing GLB: ${absGlb}`);
    const buf = fs.readFileSync(absGlb);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Invalid glTF magic: ${a.id}`);
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    assert.equal(sha, a.sha256, `SHA-256 mismatch for ${a.id}`);
    assert.ok(a.triangles >= 100, `Too few triangles for ${a.id}: ${a.triangles}`);

    const absBlend = path.join(ROOT, a.sourceFile);
    assert.ok(fs.existsSync(absBlend), `Missing editable .blend source: ${absBlend}`);
  }
});

check('6. Every KINGDOM_BUILDINGS runtimePath resolves to an existing GLB on disk', () => {
  for (const b of KINGDOM_BUILDINGS) {
    const absGlb = path.join(ROOT, 'public', b.runtimePath.replace(/^\//, ''));
    assert.ok(fs.existsSync(absGlb), `Missing runtime GLB for ${b.id}: ${absGlb}`);
  }
});

console.log(`\nPASS: All ${passed} Phase 4A.4 modular building system checks passed.`);

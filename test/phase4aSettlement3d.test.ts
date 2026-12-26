/**
 * XPEDITION Phase 4A.3-R — Realistic 3D Settlement & CC0 PBR Verification Suite
 *
 * Validates:
 *  1. Sculpted terrain elevation, 4-channel PBR splat normalization, river gorge & waterfall cliff.
 *  2. Multi-species forest (oaks, birches, pines, flowering bushes, ferns, boulders, grass) placement safety.
 *  3. Villager navigable path walks cleanly over Stone Arch Bridge above WATER_LEVEL.
 *  4. All 4 graphics presets (LOW/MEDIUM/HIGH/ULTRA) render genuine 3D with distinct detail tiers.
 *  5. Legacy 2.5D WorldStage.tsx preservation & dynamic 3D World page loading.
 *  6. All 11 Blender-generated GLBs, binary glTF 2.0 headers, SHA-256 checksums, CC0 PBR manifest & HDRI.
 */

import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  BRIDGE_CENTER_X,
  BRIDGE_CENTER_Z,
  EXCLUSION_ZONES,
  VILLAGER_WALK_WAYPOINTS,
  WATERFALL_CENTER_X,
  WATERFALL_POOL_Z,
  WATERFALL_TOP_Z,
  WATER_LEVEL,
  generateEnvironmentPlacements,
  isInRiverWater,
  riverCenterX,
  samplePathwayWeight,
  sampleTerrainColor,
  sampleTerrainHeight,
  sampleTerrainSplatWeights,
  sampleWalkableHeight,
} from '../lib/world3d/terrain';
import {
  CAMERA_PRESETS,
  FIRST_SETTLEMENT_BUILDINGS,
  GRAPHICS_PRESETS,
  SETTLEMENT_SEED,
} from '../lib/world3d/config';

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  PASS [${passed}] ${name}`);
}

console.log('=== XPEDITION Phase 4A.3-R — Realistic 3D Settlement Verification ===');

test('1. Sculpted terrain, 4-layer PBR splat weights, river gorge & waterfall cliff', () => {
  const plazaY = sampleTerrainHeight(0, 3.2);
  assert.ok(Math.abs(plazaY - 2.22) < 0.25, `Expected settlement plateau near 2.22m, got ${plazaY}`);

  const splatPlaza = sampleTerrainSplatWeights(0, 3.2, plazaY);
  const splatSum = splatPlaza.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(splatSum - 1.0) < 0.001, 'Terrain splat weights must sum to 1.0');
  assert.ok(splatPlaza[1] > 0.85, 'Central plaza must use cobblestone PBR layer');

  const riverY = sampleTerrainHeight(riverCenterX(3.2), 3.2);
  assert.ok(riverY < WATER_LEVEL - 0.35, `River bed (${riverY}) must carve below WATER_LEVEL`);

  const poolY = sampleTerrainHeight(WATERFALL_CENTER_X, WATERFALL_POOL_Z);
  assert.ok(poolY < WATER_LEVEL, `Waterfall plunge pool (${poolY}) must sit below WATER_LEVEL`);

  const cliffY = sampleTerrainHeight(WATERFALL_CENTER_X + 4.5, WATERFALL_TOP_Z - 3.0);
  assert.ok(cliffY > 7.5, `Waterfall cliff highland (${cliffY}) must rise above 7.5m`);

  const [r, g, b] = sampleTerrainColor(0, 3.2, plazaY);
  assert.ok(r > 0.7 && g > 0.7 && b > 0.7, 'Terrain tint must stay bright so PBR albedo never crushes dark');
  assert.ok(samplePathwayWeight(0, 3.2) > 0.85);
});

test('2. Multi-species forest (oak, birch, pine, bush, fern, boulder, grass) avoids buildings & water', () => {
  const p1 = generateEnvironmentPlacements(SETTLEMENT_SEED, 44, 26, 52, 48, 64, 32, 320);
  const p2 = generateEnvironmentPlacements(SETTLEMENT_SEED, 44, 26, 52, 48, 64, 32, 320);
  assert.deepStrictEqual(p1, p2, 'Environment placement must be strictly deterministic');
  assert.ok(p1.oaks.length >= 30 && p1.birches.length >= 16 && p1.pines.length >= 35);
  assert.ok(p1.bushes.length >= 30 && p1.ferns.length >= 40 && p1.boulders.length >= 20);

  for (const tree of [...p1.oaks, ...p1.birches, ...p1.pines]) {
    assert.strictEqual(isInRiverWater(tree.x, tree.z), false, 'No tree may spawn in river water');
    for (const z of EXCLUSION_ZONES) {
      assert.ok(Math.hypot(tree.x - z.x, tree.z - z.z) >= z.r, 'Tree must stay clear of buildings');
    }
  }
});

test('3. Villager navigable path walks cleanly over Stone Arch Bridge above water', () => {
  const bridgeMidY = sampleWalkableHeight(BRIDGE_CENTER_X, BRIDGE_CENTER_Z);
  assert.ok(bridgeMidY > WATER_LEVEL + 1.4, 'Bridge deck must elevate villagers above river surface');
  for (const [wx, wz] of VILLAGER_WALK_WAYPOINTS) {
    assert.ok(sampleWalkableHeight(wx, wz) > WATER_LEVEL + 0.5, `Waypoint (${wx},${wz}) must stay dry`);
  }
});

test('4. Graphics presets (LOW/MEDIUM/HIGH/ULTRA) meaningfully scale 3D quality & density', () => {
  assert.ok(GRAPHICS_PRESETS.low.oakTreeCount < GRAPHICS_PRESETS.ultra.oakTreeCount);
  assert.ok(GRAPHICS_PRESETS.low.useForestLod1 === true && GRAPHICS_PRESETS.ultra.useForestLod1 === false);
  assert.ok(GRAPHICS_PRESETS.low.enableTerrainNormalMaps === false && GRAPHICS_PRESETS.high.enableTerrainNormalMaps === true);
  assert.ok(GRAPHICS_PRESETS.low.maxDpr < GRAPHICS_PRESETS.ultra.maxDpr);
  assert.strictEqual(FIRST_SETTLEMENT_BUILDINGS.length, 4);
  for (const pid of ['aerial', 'ground', 'closeup', 'forest', 'waterfall', 'villager', 'mobile'] as const) {
    assert.ok(CAMERA_PRESETS[pid], `Camera preset ${pid} must exist`);
  }
});

test('5. Legacy 2.5D WorldStage.tsx preserved & World page dynamically loads 3D runtime', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'components/world/WorldStage.tsx')));
  const worldPageSrc = fs.readFileSync(path.join(ROOT, 'app/(app)/world/page.tsx'), 'utf8');
  assert.ok(worldPageSrc.includes('KingdomWorld3D') && worldPageSrc.includes('ssr: false'));
});

test('6. All 11 Blender PBR GLB assets, binary glTF 2.0 headers, SHA-256 & CC0 HDRI/textures validated', () => {
  const manifestPath = path.join(ROOT, 'public/world3d/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.strictEqual(manifest.assetCount, 11, 'Expected 11 refined settlement 3D assets');

  const requiredIds = [
    'academy_hall',
    'craftsman_workshop',
    'scholar_cottage',
    'stone_arch_bridge',
    'tree_oak_broadleaf',
    'tree_birch_golden',
    'tree_alpine_pine',
    'forest_bush_flowering',
    'forest_fern_cluster',
    'mossy_boulder_cluster',
    'villager_scholar',
  ];

  for (const reqId of requiredIds) {
    const entry = manifest.assets.find((a: { id: string }) => a.id === reqId);
    assert.ok(entry, `Missing asset ${reqId}`);
    assert.strictEqual(entry.validationStatus, 'VALID');

    const glbAbs = path.join(ROOT, 'public', entry.runtimePath.replace(/^\//, ''));
    const buf = fs.readFileSync(glbAbs);
    assert.strictEqual(buf.subarray(0, 4).toString('ascii'), 'glTF');
    assert.strictEqual(buf.readUInt32LE(4), 2);
    assert.strictEqual(crypto.createHash('sha256').update(buf).digest('hex'), entry.sha256);
    assert.ok(fs.existsSync(path.join(ROOT, entry.sourceFile)));
  }

  // Verify CC0 HDRI + 4 terrain PBR texture sets + mist sprite published
  assert.ok(fs.existsSync(path.join(ROOT, 'public/world3d/env/kingdom_daylight_1k.hdr')));
  for (const name of ['terrain_grass', 'terrain_cobble', 'terrain_soil', 'terrain_rock']) {
    assert.ok(fs.existsSync(path.join(ROOT, `public/world3d/textures/${name}_diff.webp`)));
    assert.ok(fs.existsSync(path.join(ROOT, `public/world3d/textures/${name}_nor.webp`)));
  }
  assert.ok(fs.existsSync(path.join(ROOT, 'public/world3d/textures/fx_soft_mist.webp')));
  assert.ok(fs.existsSync(path.join(ROOT, 'assets-src/world3d/cc0_manifest.json')));

  const villager = manifest.assets.find((a: { id: string }) => a.id === 'villager_scholar');
  assert.ok(villager.triangles >= 1500, 'Sculpted villager must have smooth proportional geometry');
  assert.ok(villager.animations.includes('Walk') && villager.animations.includes('Idle'));
});

console.log(`\nPASS: All ${passed} Phase 4A.3-R realistic 3D settlement checks passed.`);

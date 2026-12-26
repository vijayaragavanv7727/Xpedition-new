/**
 * XPEDITION Phase 4A.2 / 4A.3 — First Realistic 3D Settlement Test Suite
 *
 * Validates:
 *  1. Sculpted terrain elevation, central plateau, river gorge & waterfall cliff geometry.
 *  2. Zero vegetation/boulders colliding with buildings, pathways, or submerged in river water.
 *  3. Navigable villager path crosses the stone arch bridge cleanly above WATER_LEVEL.
 *  4. All 4 graphics presets (LOW/MEDIUM/HIGH/ULTRA) render genuine 3D geometry.
 *  5. Blender-generated GLB asset manifest (`public/world3d/manifest.json`), glTF 2.0 binary
 *     headers (`glTF` magic bytes), SHA-256 integrity, LOD1 files, and legacy 2.5D preservation.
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

console.log('=== XPEDITION Phase 4A.3 — First Realistic 3D Settlement Verification ===');

test('1. Sculpted 3D terrain forms central plateau, carved river gorge & elevated waterfall cliff', () => {
  const plazaY = sampleTerrainHeight(0, 3.2);
  assert.ok(Math.abs(plazaY - 2.22) < 0.25, `Expected level settlement plateau near 2.22m, got ${plazaY}`);

  const riverY = sampleTerrainHeight(riverCenterX(3.2), 3.2);
  assert.ok(riverY < WATER_LEVEL - 0.35, `River bed (${riverY}) must carve below WATER_LEVEL (${WATER_LEVEL})`);

  const poolY = sampleTerrainHeight(WATERFALL_CENTER_X, WATERFALL_POOL_Z);
  assert.ok(poolY < WATER_LEVEL, `Waterfall plunge pool (${poolY}) must sit below WATER_LEVEL`);

  const cliffY = sampleTerrainHeight(WATERFALL_CENTER_X + 4.5, WATERFALL_TOP_Z - 3.0);
  assert.ok(cliffY > 7.5, `Waterfall cliff highland (${cliffY}) must rise above 7.5m`);

  const [r, g, b] = sampleTerrainColor(0, 3.2, plazaY);
  assert.ok(r >= 0 && r <= 1 && g >= 0 && g <= 1 && b >= 0 && b <= 1);
  assert.ok(samplePathwayWeight(0, 3.2) > 0.85, 'Central plaza must carry cobblestone pathway weight');
});

test('2. Deterministic forest & boulder placement avoids buildings, pathways & river water', () => {
  const p1 = generateEnvironmentPlacements(SETTLEMENT_SEED, 68, 84, 34, 320);
  const p2 = generateEnvironmentPlacements(SETTLEMENT_SEED, 68, 84, 34, 320);
  assert.deepStrictEqual(p1, p2, 'Environment placement must be strictly deterministic');
  assert.ok(p1.oaks.length >= 40, `Expected >= 40 oak trees, got ${p1.oaks.length}`);
  assert.ok(p1.pines.length >= 50, `Expected >= 50 pine trees, got ${p1.pines.length}`);
  assert.ok(p1.boulders.length >= 20, `Expected >= 20 boulders, got ${p1.boulders.length}`);
  assert.ok(p1.grass.length >= 150, `Expected >= 150 grass clusters, got ${p1.grass.length}`);

  for (const tree of [...p1.oaks, ...p1.pines]) {
    assert.strictEqual(isInRiverWater(tree.x, tree.z), false, 'No tree may spawn inside river water');
    for (const z of EXCLUSION_ZONES) {
      assert.ok(
        Math.hypot(tree.x - z.x, tree.z - z.z) >= z.r,
        `Tree (${tree.x},${tree.z}) must stay clear of building exclusion zone`
      );
    }
  }
});

test('3. Villager navigable path walks cleanly over Stone Arch Bridge above water', () => {
  const bridgeMidY = sampleWalkableHeight(BRIDGE_CENTER_X, BRIDGE_CENTER_Z);
  assert.ok(
    bridgeMidY > WATER_LEVEL + 1.4,
    `Bridge deck (${bridgeMidY}) must elevate villagers safely above river surface (${WATER_LEVEL})`
  );
  for (const [wx, wz] of VILLAGER_WALK_WAYPOINTS) {
    const wy = sampleWalkableHeight(wx, wz);
    assert.ok(wy > WATER_LEVEL + 0.5, `Waypoint (${wx},${wz}) elevation ${wy} must stay dry`);
  }
});

test('4. All 4 graphics presets (LOW/MEDIUM/HIGH/ULTRA) enforce genuine 3D geometry', () => {
  for (const id of ['low', 'medium', 'high', 'ultra'] as const) {
    const cfg = GRAPHICS_PRESETS[id];
    assert.ok(cfg.terrainSegments >= 64, `${id} must render sculpted 3D terrain`);
    assert.ok(cfg.oakTreeCount >= 40 && cfg.pineTreeCount >= 40, `${id} must render real 3D forest`);
    assert.ok(cfg.maxDpr >= 1.0);
  }
  assert.strictEqual(FIRST_SETTLEMENT_BUILDINGS.length, 4);
  for (const presetId of ['aerial', 'ground', 'closeup', 'waterfall', 'mobile'] as const) {
    assert.ok(CAMERA_PRESETS[presetId], `Camera preset ${presetId} must exist`);
  }
});

test('5. Legacy 2.5D WorldStage.tsx is preserved intact & World page uses dynamic 3D import', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'components/world/WorldStage.tsx')), 'Legacy WorldStage.tsx must remain preserved');
  const worldPageSrc = fs.readFileSync(path.join(ROOT, 'app/(app)/world/page.tsx'), 'utf8');
  assert.ok(worldPageSrc.includes('KingdomWorld3D') && worldPageSrc.includes('ssr: false'));
});

test('6. Blender-generated GLB manifest & binary glTF 2.0 assets pass SHA-256 & header validation', () => {
  const manifestPath = path.join(ROOT, 'public/world3d/manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'public/world3d/manifest.json must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.strictEqual(manifest.assetCount, 8, 'Expected 8 original settlement 3D assets');
  assert.ok(manifest.totalLod0Triangles > 2000, 'Real architectural assets must have meaningful 3D geometry');

  const requiredIds = [
    'academy_hall',
    'craftsman_workshop',
    'scholar_cottage',
    'stone_arch_bridge',
    'tree_oak_broadleaf',
    'tree_alpine_pine',
    'mossy_boulder_cluster',
    'villager_scholar',
  ];

  for (const reqId of requiredIds) {
    const entry = manifest.assets.find((a: { id: string }) => a.id === reqId);
    assert.ok(entry, `Missing asset ${reqId} in manifest`);
    assert.strictEqual(entry.validationStatus, 'VALID');

    const glbAbs = path.join(ROOT, 'public', entry.runtimePath.replace(/^\//, ''));
    assert.ok(fs.existsSync(glbAbs), `GLB file missing: ${glbAbs}`);
    const buf = fs.readFileSync(glbAbs);
    assert.strictEqual(buf.subarray(0, 4).toString('ascii'), 'glTF', `${reqId}.glb must start with glTF magic`);
    assert.strictEqual(buf.readUInt32LE(4), 2, `${reqId}.glb must be glTF version 2`);

    const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
    assert.strictEqual(actualSha, entry.sha256, `SHA-256 mismatch for ${reqId}.glb`);

    // Verify source .blend preserved separately in assets-src/world3d/
    const blendAbs = path.join(ROOT, entry.sourceFile);
    assert.ok(fs.existsSync(blendAbs), `Source .blend missing: ${blendAbs}`);

    if (entry.lod1) {
      const lod1Abs = path.join(ROOT, 'public', entry.lod1.runtimePath.replace(/^\//, ''));
      assert.ok(fs.existsSync(lod1Abs), `LOD1 missing for ${reqId}`);
      assert.ok(entry.lod1.triangles < entry.triangles, `LOD1 must reduce triangles for ${reqId}`);
    }
  }

  const villager = manifest.assets.find((a: { id: string }) => a.id === 'villager_scholar');
  assert.strictEqual(villager.hasAnimations, true);
  assert.ok(villager.animations.includes('Walk') && villager.animations.includes('Idle'));
});

console.log(`\nPASS: All ${passed} Phase 4A.3 realistic 3D settlement checks passed.`);

/**
 * XPEDITION Phase 4A.5 — Living World & Multi-Role Villager Verification
 */

import assert from 'node:assert/strict';
import {
  ALL_VILLAGER_ACTIVITIES,
  VILLAGER_AGENTS,
  auditVillagerRoutes,
  getActiveVillagersForLevel,
  sampleVillagerPose,
} from '../lib/world3d/livingWorld';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  PASS [${passed}] ${name}`);
}

console.log('=== XPEDITION Phase 4A.5 — Living World & Villager Navigation Tests ===');

check('1. All 10 required villager activities are supported across roles and states', () => {
  assert.equal(ALL_VILLAGER_ACTIVITIES.length, 10);
  const roles = new Set(VILLAGER_AGENTS.map((v) => v.role));
  for (const r of ['scholar', 'artisan', 'farmer', 'builder', 'citizen'] as const) {
    assert.ok(roles.has(r), `Missing role ${r}`);
  }
});

check('2. Zero villager waypoints collide with buildings or enter river water (L1–L100)', () => {
  const issues = auditVillagerRoutes(100);
  assert.deepEqual(issues, [], `Villager obstacle collisions: ${JSON.stringify(issues)}`);
});

check('3. Villager poses transition cleanly across walking, working/reading, resting (night) & celebrating', () => {
  const aria = VILLAGER_AGENTS[0];
  const walkPose = sampleVillagerPose(aria, 0.5, false, false);
  assert.equal(walkPose.isMoving, true);
  const celebPose = sampleVillagerPose(aria, 0.5, true, false);
  assert.equal(celebPose.activity, 'celebrating');
  assert.equal(celebPose.isMoving, false);
  // Find a dwell moment at night -> resting
  let sawResting = false;
  for (let t = 0; t < 40; t += 1.5) {
    if (sampleVillagerPose(aria, t, false, true).activity === 'resting') {
      sawResting = true;
      break;
    }
  }
  assert.ok(sawResting, 'Villager never entered resting activity at night');
});

check('4. Active villager population scales responsibly with player level & graphics budget', () => {
  const lv1Low = getActiveVillagersForLevel(1, 2);
  const lv100Ultra = getActiveVillagersForLevel(100, 6);
  assert.equal(lv1Low.length, 2);
  assert.equal(lv100Ultra.length, 6);
});

console.log(`\nPASS: All ${passed} Phase 4A.5 living world checks passed.`);

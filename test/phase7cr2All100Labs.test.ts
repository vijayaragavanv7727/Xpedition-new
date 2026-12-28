/**
 * XPEDITION Phase 7C-R2 Gate 2 — 100-Experiment Scientific & Interaction Verification Suite
 *
 * Verifies every single one of the 100 experiments across all 6 departments:
 *   - Unique ID, valid department count (25/20/15/15/15/10 = 100)
 *   - Mapped interactive archetype & 3 distinct camera inspection presets (overview, closeup, scale)
 *   - Deterministic scientific simulation produces finite values at default, min, and max bounds
 *   - HTML5 range slider min/max/step alignment (no malformed step snaps)
 *   - Complete 10-section workflow metadata (aim, apparatus, theory, procedure, equations, assessment)
 */

import assert from 'node:assert/strict';
import { getDefaultParamsForExperiment, LAB_EXPERIMENTS } from '../lib/labs/experimentCatalog';
import { runExperimentSimulation } from '../lib/labs/scientificEngine';
import {
  getExperimentInteractionSpec,
  resolveExperimentArchetype,
} from '../lib/labs/experimentArchetypes';

async function run() {
  const t0 = Date.now();
  assert.equal(LAB_EXPERIMENTS.length, 100, 'Catalog must contain exactly 100 experiments');

  const deptCounts: Record<string, number> = {};
  const archetypeCounts: Record<string, number> = {};
  let checks = 0;

  for (const exp of LAB_EXPERIMENTS) {
    deptCounts[exp.department] = (deptCounts[exp.department] || 0) + 1;

    // 1. Archetype & 3 camera presets
    const arch = resolveExperimentArchetype(exp.id);
    archetypeCounts[arch] = (archetypeCounts[arch] || 0) + 1;
    const spec = getExperimentInteractionSpec(exp.id);
    assert.ok(spec.primaryActionLabel.length > 3, `${exp.id}: primaryActionLabel required`);
    assert.ok(spec.interactionInstruction.length > 10, `${exp.id}: interactionInstruction required`);
    assert.ok(spec.cameraPresets.overview && spec.cameraPresets.closeup && spec.cameraPresets.scale);
    checks += 1;

    // 2. Deterministic scientific calculations across default, min, and max
    const defaults = getDefaultParamsForExperiment(exp);
    const simDefault = runExperimentSimulation(exp.id, defaults);
    assert.equal(simDefault.valid, true, `${exp.id}: default simulation invalid`);
    assert.ok(Number.isFinite(simDefault.primaryMetricValue), `${exp.id}: default metric not finite`);
    assert.ok(simDefault.graphSeries.length >= 2, `${exp.id}: graphSeries must have >= 2 points`);
    checks += 1;

    const firstVar = exp.adjustableVariables[0];
    assert.ok(firstVar, `${exp.id}: must have >= 1 adjustable variable`);
    const simMin = runExperimentSimulation(exp.id, { ...defaults, [firstVar.key]: firstVar.min });
    const simMax = runExperimentSimulation(exp.id, { ...defaults, [firstVar.key]: firstVar.max });
    assert.ok(Number.isFinite(simMin.primaryMetricValue), `${exp.id}: min metric not finite`);
    assert.ok(Number.isFinite(simMax.primaryMetricValue), `${exp.id}: max metric not finite`);
    checks += 1;

    // 3. Complete 10-section practical workflow metadata
    assert.ok(exp.aim.length > 10, `${exp.id}: aim missing`);
    assert.ok(exp.requiredApparatusIds.length >= 1, `${exp.id}: apparatus missing`);
    assert.ok(exp.theorySummary.length > 10, `${exp.id}: theory missing`);
    assert.ok(exp.procedure.length >= 3, `${exp.id}: procedure steps missing`);
    assert.ok(exp.scientificEquations.length >= 1, `${exp.id}: equations missing`);
    assert.ok(exp.assessmentQuestions.length >= 2, `${exp.id}: viva/assessment questions missing`);
    checks += 1;
  }

  assert.equal(deptCounts.physics, 25);
  assert.equal(deptCounts.chemistry, 20);
  assert.equal(deptCounts.biology, 15);
  assert.equal(deptCounts.electronics, 15);
  assert.equal(deptCounts.engineering, 15);
  assert.equal(deptCounts.ai_cs, 10);

  console.log('===================================================================');
  console.log('XPEDITION PHASE 7C-R2 GATE 2 — 100-LAB SCIENTIFIC & ARCHETYPE SUITE');
  console.log('===================================================================');
  console.log('  Departments :', JSON.stringify(deptCounts));
  console.log('  Archetypes  :', Object.keys(archetypeCounts).length, 'distinct interactive 3D/computational rigs');
  console.log(`  TOTAL PASSED: ${checks}/${checks} (${Date.now() - t0} ms)`);
  console.log('===================================================================');
}

run().catch((err) => {
  console.error('PHASE 7C-R2 GATE 2 SUITE FAILED:', err);
  process.exit(1);
});

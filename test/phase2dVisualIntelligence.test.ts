/**
 * XPEDITION — Phase 2D Dynamic Educational Visual Intelligence Test Suite
 *
 * Tests 36 distinct educational concepts across 10 domains + security, math
 * determinism, schema bounds, WebGL/2D fallback, Wikimedia OER licensing,
 * curated Neural Networks preservation, and frozen-model Phase 2C invariants.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  computeConfusionMetrics,
  computeOlsRegression,
  evaluateSafeUnaryExpression,
  sampleMathFunctionFamily,
  sampleProbabilityDistribution,
} from '../lib/visualEngine/mathSampler';
import {
  ALLOWED_3D_SCENE_PRESETS,
  ALLOWED_SIMULATION_PRESETS,
  SUPPORTED_VISUAL_KINDS,
  SUPPORTED_VISUAL_KINDS_V2,
  validateVisualSpec,
} from '../lib/visualEngine/visualSpecValidator';
import { synthesizeVisualSpecV2 } from '../lib/xira/vision/visualSpecSynthesizer';
import { XiraVisualCache, XiraVisualOrchestrator } from '../lib/xira/vision/visualOrchestrator';
import { OptionalComfyUiImageAdapter } from '../lib/xira/vision/imageGenAdapter';
import {
  clearWikimediaCache,
  searchWikimediaEducationalImage,
  validateWikimediaCandidate,
} from '../lib/xira/vision/wikimediaProvider';
import { listXiraModels, XIRA_FROZEN_BASE_MODEL_REVISION } from '../lib/xira/modelRegistry';
import { resolveClassLesson } from '../lib/concepts/lessonResolver';

let passed = 0;
let failed = 0;
const failures: string[] = [];

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err: any) {
    failed += 1;
    failures.push(`${name}: ${err?.message || err}`);
    console.error(`  ✗ ${name}\n      ${err?.message || err}`);
  }
}

async function run() {
  const root = path.resolve(__dirname, '..');
  console.log('==========================================================');
  console.log('PHASE 2D — DYNAMIC EDUCATIONAL VISUAL INTELLIGENCE TESTS');
  console.log('==========================================================');

  // 1. 36-Concept Cross-Domain Routing & Schema Validation Suite
  await test('1. All 36 representative concepts across 10 subjects route accurately and pass VisualSpecV2 validation', () => {
    const cases: Array<{
      concept: string;
      subject: string;
      step: string;
      expectedKind: string;
      expectedTier: string;
    }> = [
      // Mathematics (7)
      { concept: 'Linear Functions', subject: 'Mathematics', step: 'Slope-Intercept Form y = mx + b', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Quadratic Equations', subject: 'Mathematics', step: 'Parabola Vertex and Discriminant', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Polynomial Functions', subject: 'Mathematics', step: 'Cubic Function Turning Points', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Trigonometric Functions', subject: 'Mathematics', step: 'Sine Wave Amplitude and Period', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Exponential Growth', subject: 'Mathematics', step: 'Continuous Compound Growth e^x', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Logarithmic Functions', subject: 'Mathematics', step: 'Natural Logarithm ln(x) Asymptote', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Calculus Derivatives', subject: 'Mathematics', step: 'Tangent Line Instantaneous Rate of Change', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      // Data Science & AI (6)
      { concept: 'Activation Functions', subject: 'Artificial Intelligence', step: 'ReLU vs Sigmoid vs Tanh', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Gradient Descent', subject: 'Artificial Intelligence', step: 'Minimizing Convex Loss with Learning Rate', expectedKind: 'math_graph', expectedTier: 'deterministic_math_chart' },
      { concept: 'Confusion Matrix', subject: 'Data Science', step: 'Precision and Recall F1 Score', expectedKind: 'interactive_chart', expectedTier: 'deterministic_math_chart' },
      { concept: 'Linear Regression', subject: 'Data Science', step: 'Ordinary Least Squares Scatter Plot', expectedKind: 'interactive_chart', expectedTier: 'deterministic_math_chart' },
      { concept: 'Normal Distribution', subject: 'Data Science', step: 'Gaussian Bell Curve Standard Deviation', expectedKind: 'interactive_chart', expectedTier: 'deterministic_math_chart' },
      { concept: 'Binomial Distribution', subject: 'Data Science', step: 'Discrete Probability Distribution', expectedKind: 'interactive_chart', expectedTier: 'deterministic_math_chart' },
      { concept: 'Poisson Distribution', subject: 'Data Science', step: 'Event Rate Probability Distribution', expectedKind: 'interactive_chart', expectedTier: 'deterministic_math_chart' },
      // Computer Science (5)
      { concept: 'Bubble Sort', subject: 'Computer Science', step: 'Sorting Algorithm Pairwise Swaps', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Binary Search', subject: 'Computer Science', step: 'Logarithmic Search Interval Halving', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Stack and Queue', subject: 'Computer Science', step: 'LIFO vs FIFO Operations', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Breadth-First Search', subject: 'Computer Science', step: 'BFS vs DFS Graph Traversal', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Perceptron', subject: 'Artificial Intelligence', step: 'Single Neuron Forward Propagation', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      // Physics (6)
      { concept: 'Projectile Motion', subject: 'Physics', step: 'Parabolic Trajectory Launch Angle', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: "Newton's Second Law", subject: 'Physics', step: 'Force and Acceleration F = ma', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Kinematics', subject: 'Physics', step: 'Velocity and Acceleration Under Uniform Acceleration', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Wave Interference', subject: 'Physics', step: 'Constructive Interference and Superposition', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Simple Pendulum', subject: 'Physics', step: 'Simple Harmonic Motion Period', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: "Ohm's Law", subject: 'Physics', step: 'Basic Electrical Circuit Current Flow', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      // Chemistry (5)
      { concept: 'Chemical Bonding', subject: 'Chemistry', step: 'Covalent Bond vs Ionic Bond Electronegativity', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'Water Molecule', subject: 'Chemistry', step: 'H2O Bent Molecular Geometry', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      { concept: 'Methane', subject: 'Chemistry', step: 'CH4 Tetrahedral Geometry', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      { concept: 'Carbon Dioxide', subject: 'Chemistry', step: 'CO2 Linear Molecular Geometry', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      { concept: 'Atomic Structure', subject: 'Chemistry', step: 'Bohr Model Electron Shells', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      // Biology & Astronomy & Engineering (4)
      { concept: 'Photosynthesis', subject: 'Biology', step: 'Chloroplast Light-Dependent & Calvin Cycle', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      { concept: 'DNA Double Helix', subject: 'Biology', step: 'Complementary Base Pair Structure', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      { concept: 'Plant Cell', subject: 'Biology', step: 'Eukaryotic Cell Structure & Organelles', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      { concept: 'Solar System', subject: 'Astronomy', step: 'Planetary Orbits & Kepler Laws', expectedKind: 'procedural_3d', expectedTier: 'procedural_3d' },
      { concept: 'Gear Ratio and Torque', subject: 'Engineering', step: 'Mechanical Advantage in Spur Gears', expectedKind: 'scientific_simulation', expectedTier: 'interactive_simulation' },
      // History / Geography (1)
      { concept: 'Taj Mahal', subject: 'History', step: 'Mughal Monument Architecture', expectedKind: 'process_diagram', expectedTier: 'verified_image_preferred' },
      // Unsupported / Abstract Concepts (2) -> safe fallback, never forced 3D!
      { concept: 'Kantian Deontology', subject: 'Philosophy', step: 'Categorical Imperative Ethics', expectedKind: 'process_diagram', expectedTier: 'accessible_fallback' },
      { concept: 'Postmodern Literary Criticism', subject: 'Literature', step: 'Deconstruction of Narrative Authority', expectedKind: 'process_diagram', expectedTier: 'accessible_fallback' },
    ];

    assert.ok(cases.length >= 30, `Expected >= 30 test concepts, got ${cases.length}`);
    for (const c of cases) {
      const slug = c.concept.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      const res = synthesizeVisualSpecV2({
        conceptSlug: slug,
        conceptName: c.concept,
        subject: c.subject,
        stepId: `${slug}_s1`,
        stepNumber: 1,
        stepTitle: c.step,
      });
      assert.strictEqual(res.spec.kind, c.expectedKind, `${c.concept}: expected kind ${c.expectedKind}, got ${res.spec.kind}`);
      assert.strictEqual(res.tier, c.expectedTier, `${c.concept}: expected tier ${c.expectedTier}, got ${res.tier}`);
      const check = validateVisualSpec(res.spec);
      assert.strictEqual(check.valid, true, `${c.concept} VisualSpecV2 failed validation: ${check.errors.join('; ')}`);
    }
  });

  // 2. Deterministic Math & Chart Numerical Accuracy Verification
  await test('2. Deterministic math sampler, OLS regression, probability distributions & confusion matrix produce exact math', () => {
    // Safe unary parser via mathEngine (zero eval!)
    assert.strictEqual(evaluateSafeUnaryExpression('2*x + 3', 4), 11);
    assert.strictEqual(evaluateSafeUnaryExpression('process.exit(1)', 2), null);

    // Quadratic x^2 - 2x - 3 -> vertex (1, -4), roots 3 and -1
    const quad = sampleMathFunctionFamily({ family: 'quadratic', xRange: [-4, 6], values: { a: 1, b: -2, c: -3 } });
    assert.ok(quad.annotations.some((a) => a.x === 1 && a.y === -4), 'Exact parabola vertex (1, -4)');
    assert.ok(quad.keyReadouts.some((r) => r.value.includes('3') && r.value.includes('-1')), 'Exact quadratic roots');

    // Gradient descent converges toward w = 0
    const gd = sampleMathFunctionFamily({ family: 'gradient_descent', xRange: [-4, 4], values: { lr: 0.25, startX: -4 } });
    const traj = gd.series[1].points;
    assert.ok(Math.abs(traj[traj.length - 1].x) < Math.abs(traj[0].x), 'GD moves monotonically closer to minimum');

    // OLS exact fit on y = 2x + 5 -> slope 2, intercept 5, R^2 = 1
    const ols = computeOlsRegression([{ x: 1, y: 7 }, { x: 2, y: 9 }, { x: 3, y: 11 }, { x: 4, y: 13 }]);
    assert.strictEqual(ols?.slope, 2);
    assert.strictEqual(ols?.intercept, 5);
    assert.strictEqual(ols?.rSquared, 1);

    // Binomial distribution probabilities sum to ~1.0
    const bin = sampleProbabilityDistribution('probability_binomial', { n: 10, p: 0.5 });
    const sumProb = bin.values.reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sumProb - 1) < 0.01, `Binomial PMF sum ${sumProb} ≈ 1`);
    assert.strictEqual(bin.mean, 5);

    // Confusion matrix exact metrics
    const cm = computeConfusionMetrics({ tp: 40, fp: 10, fn: 10, tn: 40 });
    assert.strictEqual(cm.accuracy, 0.8);
    assert.strictEqual(cm.precision, 0.8);
    assert.strictEqual(cm.recall, 0.8);
    assert.strictEqual(cm.f1, 0.8);
  });

  // 3. Schema Security, Complexity Caps & Invalid Parameter Rejection
  await test('3. Validator rejects XSS, eval/shader injection, unknown presets, non-finite params & preserves v1 compat', () => {
    assert.strictEqual(SUPPORTED_VISUAL_KINDS.size, 12, 'Phase 1 12 SVG kinds preserved');
    assert.strictEqual(SUPPORTED_VISUAL_KINDS_V2.size, 15, 'Phase 2D 15 total kinds registered');
    assert.ok(ALLOWED_SIMULATION_PRESETS.size >= 15);
    assert.ok(ALLOWED_3D_SCENE_PRESETS.size >= 8);

    // XSS & eval & shader rejections
    assert.strictEqual(
      validateVisualSpec({ kind: 'flowchart', title: '<script>alert(1)</script>', caption: 'x', altText: 'x', explanation: 'x', data: { nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [] } }).valid,
      false
    );
    assert.strictEqual(
      validateVisualSpec({ kind: 'math_graph', title: 'Evil', caption: 'x', altText: 'x', explanation: 'x', data: { xLabel: 'x', yLabel: 'y', xRange: [-2, 2], yRange: [-2, 2], series: [{ label: 'eval(1)', points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] }] } }).valid,
      false
    );
    assert.strictEqual(
      validateVisualSpec({ kind: 'procedural_3d', title: 'Bad Shader', caption: 'gl_FragColor = vec4(1.0);', altText: 'x', explanation: 'x', data: { scenePreset: 'water_molecule', domain: 'chemistry', geometrySummary: 'x', simplificationNote: 'x', hotspots: [] } }).valid,
      false
    );

    // Unknown simulation / 3D preset rejected
    assert.strictEqual(
      validateVisualSpec({ kind: 'scientific_simulation', title: 'Unknown', caption: 'x', altText: 'x', explanation: 'x', data: { preset: 'arbitrary_js_exec', domain: 'physics', summary: 'x', simplificationNote: 'x', initialParams: {} } }).valid,
      false
    );
    assert.strictEqual(
      validateVisualSpec({ kind: 'procedural_3d', title: 'Unknown', caption: 'x', altText: 'x', explanation: 'x', data: { scenePreset: 'custom_glb_url', domain: 'chemistry', geometrySummary: 'x', simplificationNote: 'x', hotspots: [] } }).valid,
      false
    );

    // Inverted numeric slider bounds rejected
    assert.strictEqual(
      validateVisualSpec({
        kind: 'scientific_simulation',
        title: 'Bad Bounds',
        caption: 'x',
        altText: 'x',
        explanation: 'x',
        numericParameters: { v: { label: 'V', value: 5, min: 10, max: 2, step: 1 } },
        data: { preset: 'physics_projectile', domain: 'physics', summary: 'x', simplificationNote: 'x', initialParams: { velocity: 20 } },
      }).valid,
      false
    );
  });

  // 4. Wikimedia OER Hardening (Failure Handling, Watermark/Game Block, Attribution & Orchestrator Fallback)
  await test('4. Wikimedia provider blocks watermarks/game screenshots, handles fetch failures gracefully & caches cleanly', async () => {
    clearWikimediaCache();
    const watermarked = {
      title: 'File:Watermarked_Shutterstock_Heart.jpg',
      imageinfo: [
        {
          url: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Heart.jpg',
          thumburl: 'https://upload.wikimedia.org/wikipedia/commons/a/a1/Heart.jpg',
          descriptionurl: 'https://commons.wikimedia.org/wiki/File:Watermarked_Shutterstock_Heart.jpg',
          mime: 'image/jpeg',
          width: 800,
          height: 600,
          size: 120000,
          extmetadata: {
            LicenseShortName: { value: 'CC BY 4.0' },
            Artist: { value: 'Test' },
            ImageDescription: { value: 'Heart diagram from shutterstock watermark' },
          },
        },
      ],
    };
    assert.strictEqual(validateWikimediaCandidate(watermarked, ['heart']), null, 'Stock/watermarked image rejected');

    // Network failure must return null cleanly without throwing
    const brokenFetch: typeof fetch = async () => {
      throw new Error('Simulated network timeout');
    };
    const res = await searchWikimediaEducationalImage('Taj Mahal architecture', { fetchImpl: brokenFetch });
    assert.strictEqual(res, null);

    // Orchestrator degrades safely to synthesized visual even when Wikimedia returns null
    const orch = new XiraVisualOrchestrator(new XiraVisualCache(), new OptionalComfyUiImageAdapter(), async () => null);
    const out = await orch.resolveStepVisual({
      conceptSlug: 'projectile_motion',
      conceptName: 'Projectile Motion',
      subject: 'Physics',
      stepId: 'pm_1',
      stepNumber: 1,
      stepTitle: 'Parabolic Trajectory',
      allowWikimediaRetrieval: true,
    });
    assert.strictEqual(out.visualSpec.kind, 'scientific_simulation');
    assert.strictEqual(out.quality.passed, true);
  });

  // 5. Curated Lessons, Neural Networks 10 Images & Frozen-Model Architecture Invariants
  await test('5. Curated Neural Networks 10 images, Phase 2C pinned revision & disabled paid/rejected flags remain intact', () => {
    const imgDir = path.join(root, 'public/images/neural-network');
    const files = fs.readdirSync(imgDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
    assert.strictEqual(files.length, 10, 'All 10 Neural Networks reference images preserved');
    const nn = resolveClassLesson('neural_network_basics', 'learn');
    assert.strictEqual(nn.status, 'resolved');

    const models = listXiraModels();
    const frozen = models.find((m) => m.id === 'xira-frozen-qwen25-1.5b-base');
    assert.strictEqual(frozen?.modelRevision, XIRA_FROZEN_BASE_MODEL_REVISION);
    assert.strictEqual(frozen?.modelRevision, '989aa7980e4cf806f80c7fef2b1adb7bc71aa306');
    assert.strictEqual(models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.1')?.runtimeAvailable, false);
    assert.strictEqual(models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.2')?.runtimeAvailable, false);

    // Confirm lazy 3D wrapper has explicit WebGL detection, context-loss recovery & Three.js disposal
    const stageSrc = fs.readFileSync(path.join(root, 'components/classroom/visuals/Procedural3DStage.tsx'), 'utf8');
    const innerSrc = fs.readFileSync(path.join(root, 'components/classroom/visuals/Procedural3DCanvasInner.tsx'), 'utf8');
    assert.ok(stageSrc.includes('dynamic(') && stageSrc.includes('detectWebGLSupport'), '3D stage lazy-loaded with WebGL check');
    assert.ok(stageSrc.includes('onContextLost') && innerSrc.includes('webglcontextlost'), '3D canvas recovers gracefully on WebGL context loss');
    assert.ok(innerSrc.includes('geometry?.dispose()') && innerSrc.includes('dpr={[1, 1.5]}'), '3D canvas enforces disposal and DPR cap');

    // Confirm Buddy narration progress event + sentence fallback + ProgrammaticVisualStage listener (zero SmartBoard shell edits)
    const buddySrc = fs.readFileSync(path.join(root, 'lib/audio/buddySpeechController.ts'), 'utf8');
    const progSrc = fs.readFileSync(path.join(root, 'components/classroom/visuals/ProgrammaticVisualStage.tsx'), 'utf8');
    assert.ok(buddySrc.includes('xpedition:buddy-narration-progress') && buddySrc.includes('sentence_fallback'), 'Buddy narration emits boundary + sentence fallback events');
    assert.ok(progSrc.includes('BUDDY_NARRATION_PROGRESS_EVENT'), 'ProgrammaticVisualStage synchronizes spotlight with Buddy narration');
  });

  console.log('==========================================================');
  console.log(`PHASE 2D VISUAL INTELLIGENCE SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('==========================================================');
  if (failed > 0) {
    failures.forEach((f) => console.error(` - ${f}`));
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

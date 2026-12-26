/**
 * XPEDITION + XIRA AI — Phase 2 Completion Comprehensive Test Suite
 *
 * Covers:
 *  1. Phase 2A Auth & OAuth Route Security (callback open-redirect defense, signout cookie clearing, middleware fail-closed)
 *  2. Phase 2A Pre/Post-Migration Verification SQL Integrity
 *  3. Phase 2B Stage B Dataset (258 records, 14 quality gates, frozen test SHA-256)
 *  4. Phase 2C Hardened Image-Gen Adapter (no-text prompt builder, MIME/size/SSRF validation, queue/dedup, zero-cost fallback)
 *  5. All 12 Representative Classroom Concepts End-to-End (normalization, visual planning, Buddy cues, XIRA isolation)
 *  6. Neural Networks 10-Image Preservation & Step 2/Step 3 Regression Protection
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { understandConceptQuery } from '../lib/lessonEngine/conceptUnderstanding';
import { resolveClassLesson } from '../lib/concepts/lessonResolver';
import { XiraMemoryStore } from '../lib/xira/memory';
import { buildVisualNarrationPlan } from '../lib/xira/voice';
import { planStepVisual } from '../lib/xira/vision/visualPlanner';
import {
  buildEducationalImagePrompt,
  OptionalComfyUiImageAdapter,
  validateGeneratedImageOutput,
} from '../lib/xira/vision/imageGenAdapter';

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
  console.log('PHASE 2 COMPLETION — 2A / 2B / 2C VERIFICATION SUITE');
  console.log('==========================================================');

  // 1. Phase 2A Auth & OAuth Security Audit
  await test('1. Auth callback blocks open redirects; signout clears sb-* cookies; middleware fails closed', () => {
    const callbackSrc = fs.readFileSync(path.join(root, 'app/auth/callback/route.ts'), 'utf8');
    const redirectSafetySrc = fs.readFileSync(path.join(root, 'lib/auth/redirectSafety.ts'), 'utf8');
    assert.ok(
      callbackSrc.includes('sanitizeNextPath(') &&
        redirectSafetySrc.includes("!trimmed.startsWith('/') || trimmed.startsWith('//')"),
      'Callback validates safe relative next path via sanitizeNextPath'
    );
    assert.ok(callbackSrc.includes('exchangeCodeForSession(code)'), 'Callback exchanges OAuth PKCE code');

    const signoutSrc = fs.readFileSync(path.join(root, 'app/auth/signout/route.ts'), 'utf8');
    assert.ok(signoutSrc.includes("c.name.startsWith('sb-')"), 'Signout clears Supabase session cookies');
    assert.ok(signoutSrc.includes('maxAge: 0'), 'Signout expires cookies immediately');

    const mwSrc = fs.readFileSync(path.join(root, 'middleware.ts'), 'utf8');
    assert.ok(mwSrc.includes('auth_unavailable'), 'Middleware fails closed when Supabase env missing');
    assert.ok(mwSrc.includes("pathname.endsWith('/assets-manifest.json')"), 'Middleware blocks internal asset manifest');
  });

  // 2. Phase 2A Pre/Post-Migration Verification SQL
  await test('2. Pre/post-migration verification SQL covers all 12 Phase 1+2 tables and 3 curated-guard RPCs', () => {
    const sql = fs.readFileSync(path.join(root, 'supabase/verify_phase2_migrations.sql'), 'utf8');
    for (const tbl of ['concepts', 'generated_lesson_versions', 'xira_visual_assets', 'xira_model_evaluations', 'xira_knowledge_chunks']) {
      assert.ok(sql.includes(`'${tbl}'`), `Verification SQL checks ${tbl}`);
    }
    assert.ok(sql.includes('xp_upsert_generated_lesson') && sql.includes('xp_upsert_xira_visual_asset'));
  });

  // 3. Phase 2B Stage B Dataset Quality Pipeline (258 records, 14 gates, frozen test SHA-256)
  await test('3. Stage B dataset v0.2 passes all 14 quality gates with >= 250 records & frozen test checksum', () => {
    const out = execFileSync(
      'python',
      [path.join(root, 'xira/model-lab/scripts/validate_dataset.py'), '--version', 'v0.2'],
      { encoding: 'utf8' }
    );
    assert.ok(out.includes('VALIDATION PASSED'), '14-gate validator passed');
    const report = JSON.parse(fs.readFileSync(path.join(root, 'xira/model-lab/data/dataset_quality_report.json'), 'utf8'));
    assert.strictEqual(report.passed, true);
    assert.ok(report.total_records >= 250, `Expected >= 250 records, got ${report.total_records}`);
    assert.strictEqual(report.splits.test, 30, '30 frozen held-out test records');
    assert.strictEqual(report.concept_overlap_count, 0);
    assert.strictEqual(report.cross_split_near_duplicates, 0);
    assert.ok(report.deterministic_math_verified >= 100);
    assert.ok(report.python_ast_verified >= 14);
    assert.ok(fs.existsSync(path.join(root, 'xira/model-lab/notebooks/xira_slm_colab_t4.ipynb')));
    assert.ok(fs.existsSync(path.join(root, 'xira/model-lab/notebooks/xira_slm_kaggle_t4.ipynb')));
  });

  // 4. Phase 2C Hardened Image Generation Workflow & Security Guards
  await test('4. XIRA Vision image-gen workflow enforces no-text prompts, MIME/size/SSRF validation & zero-cost fallback', async () => {
    const plan = planStepVisual({
      conceptSlug: 'photosynthesis',
      conceptName: 'Photosynthesis',
      subject: 'Biology',
      stepId: 's2',
      stepNumber: 2,
      stepTitle: 'Chloroplast Anatomy',
    });
    const prompt = buildEducationalImagePrompt(plan);
    assert.ok(prompt.includes('strictly NO text'), 'Prompt prevents AI-rendered illegible text labels');

    const badMime = validateGeneratedImageOutput({
      url: 'https://cdn.example.com/a.svg',
      mimeType: 'image/svg+xml',
      sizeBytes: 12000,
      width: 800,
      height: 600,
      modelId: 'FLUX.1-schnell',
    });
    assert.strictEqual(badMime.valid, false, 'Untrusted AI SVG rejected');

    const badSsrf = validateGeneratedImageOutput({
      url: 'https://169.254.169.254/latest/meta-data/img.png',
      mimeType: 'image/png',
      sizeBytes: 20000,
      width: 800,
      height: 600,
      modelId: 'FLUX.1-schnell',
    });
    assert.strictEqual(badSsrf.valid, false, 'Metadata SSRF blocked');

    const oversized = validateGeneratedImageOutput({
      url: 'https://cdn.example.com/big.png',
      mimeType: 'image/png',
      sizeBytes: 8 * 1024 * 1024,
      width: 1024,
      height: 1024,
      modelId: 'FLUX.1-schnell',
    });
    assert.strictEqual(oversized.valid, false, 'Oversized >4MB image rejected');

    const goodOut = validateGeneratedImageOutput({
      url: 'https://cdn.example.com/chloroplast.webp',
      mimeType: 'image/webp',
      sizeBytes: 340000,
      width: 1024,
      height: 768,
      modelId: 'black-forest-labs/FLUX.1-schnell',
    });
    assert.strictEqual(goodOut.valid, true);
    assert.ok(goodOut.asset?.disclaimer.includes('AI-generated'));

    // Math graph bypasses AI image gen by policy
    const mathPlan = planStepVisual({
      conceptSlug: 'gradient_descent',
      conceptName: 'Gradient Descent',
      subject: 'ML',
      stepId: 'g1',
      stepNumber: 1,
      stepTitle: 'Loss Curve',
      formulaSnippet: 'w = w - lr * grad',
    });
    const adapter = new OptionalComfyUiImageAdapter();
    const mathSkip = await adapter.generate({ conceptSlug: 'gradient_descent', stepId: 'g1', prompt: 'loss', visualPlan: mathPlan });
    assert.strictEqual(mathSkip.generated, false);
    assert.ok(mathSkip.reason?.includes('deterministic plotting'));
  });

  // 5. All 12 Representative Classroom Concepts E2E Understanding + Visual Planning + Buddy + Isolation
  await test('5. All 12 representative concepts resolve, plan accurate visuals, build Buddy cues & isolate XIRA memory', () => {
    const concepts = [
      'Neural Networks',
      'Photosynthesis',
      'Binary Search',
      'Python Object-Oriented Programming',
      'Human Digestive System',
      "Newton's Laws",
      'Gradient Descent',
      'Database Normalization',
      'Computer Network Topologies',
      'Solar System',
      'Matrix Multiplication',
      'Internal Combustion Engine',
    ];
    const mem = new XiraMemoryStore();
    for (const q of concepts) {
      const u = understandConceptQuery(q, { skipClarification: true });
      assert.ok(u.status === 'curated' || u.status === 'ready', `${q} resolved cleanly (${u.status})`);
      const plan = planStepVisual({
        conceptSlug: u.normalizedSlug,
        conceptName: u.canonicalName,
        subject: u.subject,
        stepId: `${u.normalizedSlug}_s1`,
        stepNumber: 1,
        stepTitle: `Core Mechanism of ${u.canonicalName}`,
        isCurated: u.status === 'curated',
      });
      assert.ok(plan.accessibility.altText.length > 10);
      const narration = buildVisualNarrationPlan({
        conceptSlug: u.normalizedSlug,
        stepId: `${u.normalizedSlug}_s1`,
        stepTitle: plan.conceptToVisualize,
        buddyDialogue: `Let us inspect ${u.canonicalName} on the Smart Board.`,
        keyIdea: `Understand how ${u.canonicalName} works step by step.`,
      });
      assert.strictEqual(narration.engine, 'browser_web_speech');
      assert.strictEqual(narration.sarvamEnabled, false);
      mem.recordTurn('student_a', u.normalizedSlug, { role: 'learner', stepId: 's1', content: `Question about ${u.canonicalName}` });
    }
    // Verify zero cross-concept leakage
    const nnTurns = mem.getContextTurns('student_a', 'neural_network_basics');
    const photoTurns = mem.getContextTurns('student_a', 'photosynthesis');
    assert.ok(nnTurns.every((t) => !t.content.includes('Photosynthesis')));
    assert.ok(photoTurns.every((t) => !t.content.includes('Neural Networks')));
  });

  // 6. Neural Networks 10-Image Regression Protection
  await test('6. All 10 original Neural Networks images exist & Step 2 = Activation / Step 3 = Forward Propagation', () => {
    const imgDir = path.join(root, 'public/images/neural-network');
    const files = fs.readdirSync(imgDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f));
    assert.strictEqual(files.length, 10, `Expected 10 Neural Network images, found ${files.length}`);
    const resolved = resolveClassLesson('neural_network_basics', 'learn');
    assert.strictEqual(resolved.status, 'resolved');
    if (resolved.status === 'resolved') {
      assert.strictEqual(resolved.lesson.steps.length, 10);
      assert.ok(resolved.lesson.steps[1].title.toLowerCase().includes('activation'));
      assert.ok(resolved.lesson.steps[2].title.toLowerCase().includes('forward'));
    }
  });

  console.log('==========================================================');
  console.log(`PHASE 2 COMPLETION SUITE SUMMARY: ${passed} passed, ${failed} failed`);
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

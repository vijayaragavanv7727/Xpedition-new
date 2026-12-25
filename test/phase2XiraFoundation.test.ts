/**
 * XPEDITION Phase 2 + XIRA AI Foundation — Comprehensive Verification Suite
 *
 * Tests:
 *  1. XIRA Core identity, model registry, capability-based routing & SLM fallback
 *  2. XIRA Vision intelligent planning across all 12 representative concepts
 *  3. XIRA Vision quality validation, visual cache & curated asset overwrite block
 *  4. Wikimedia Commons SSRF protection, open-license enforcement & attribution
 *  5. Optional AI image-generation adapter zero-cost honesty & FLUX license policy
 *  6. XIRA Knowledge BM25 RAG, dedup, private-data rejection & citation allowlist
 *  7. XIRA Reason deterministic arithmetic, algebra, derivative, matrix & physics formulas
 *  8. XIRA Adaptive guidance, lesson-isolated Memory & visual-synchronized Voice narration
 *  9. XIRA Core E2E chat/explain with deterministic math & graceful fallback when LLMs fail
 * 10. Phase 2 SQL migration static RLS/RPC integrity & XIRA Model Lab Python validation
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { AiOrchestrator, type OrchestratorProviderAdapter } from '../lib/ai/orchestrator';
import { computeAdaptiveGuidance } from '../lib/xira/adaptive';
import { XiraCoreEngine } from '../lib/xira/core';
import { XiraKnowledgeEngine } from '../lib/xira/knowledge/ragEngine';
import { XiraMemoryStore } from '../lib/xira/memory';
import { listXiraModels } from '../lib/xira/modelRegistry';
import {
  computeScientificFormula,
  differentiatePolynomial,
  evaluateSafeArithmetic,
  multiplyMatrices,
  reasonAboutQuery,
  solveLinearEquation,
  solveQuadraticEquation,
} from '../lib/xira/reason/mathEngine';
import { validateSlmEndpointUrl, XiraSlmInferenceAdapter } from '../lib/xira/slmAdapter';
import { XIRA_PRODUCT_INFO } from '../lib/xira/types';
import { buildVisualNarrationPlan } from '../lib/xira/voice';
import { OptionalComfyUiImageAdapter, XIRA_IMAGE_MODEL_POLICIES } from '../lib/xira/vision/imageGenAdapter';
import { XiraVisualCache, XiraVisualOrchestrator } from '../lib/xira/vision/visualOrchestrator';
import { planStepVisual, validateVisualQuality } from '../lib/xira/vision/visualPlanner';
import {
  isAcceptableEducationalLicense,
  isAllowedWikimediaUrl,
  searchWikimediaEducationalImage,
  validateWikimediaCandidate,
} from '../lib/xira/vision/wikimediaProvider';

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
  console.log('==========================================================');
  console.log('PHASE 2 — XIRA AI FOUNDATION & MULTIMODAL INTELLIGENCE TESTS');
  console.log('==========================================================');

  // 1. XIRA Core Identity, Model Registry & Capability-Based Routing
  await test('1. XIRA Core exposes honest Developer Preview identity, model registry & capability routing', () => {
    assert.strictEqual(XIRA_PRODUCT_INFO.productName, 'XIRA AI');
    assert.strictEqual(XIRA_PRODUCT_INFO.releaseClassification, 'developer_preview');
    const models = listXiraModels();
    const slm = models.find((m) => m.provider === 'xira_slm');
    assert.ok(slm, 'Frozen base SLM record registered');
    assert.strictEqual(slm?.baseModel, 'Qwen/Qwen2.5-1.5B-Instruct');
    assert.strictEqual(slm?.evaluationStatus, 'experimental_evaluated', 'Honest evaluated frozen base status reported');
    assert.strictEqual(slm?.runtimeAvailable, false, 'Optional local SLM remains disabled by default');
    assert.ok(models.every((m) => m.isPaid === false), 'All default catalog models are zero-cost');

    const core = new XiraCoreEngine();
    const reasonRoute = core.selectRouteForCapability('reason');
    assert.strictEqual(reasonRoute.complexityTier, 'deterministic');
    assert.strictEqual(reasonRoute.requiresDeterministicVerification, true);

    const lessonRoute = core.selectRouteForCapability('lesson');
    assert.strictEqual(lessonRoute.complexityTier, 'deep');
    assert.strictEqual(lessonRoute.useCacheFirst, true);

    const chatRoute = core.selectRouteForCapability('chat', { query: 'Define osmosis' });
    assert.strictEqual(chatRoute.complexityTier, 'lightweight');

    // SLM endpoint SSRF & scheme validation
    assert.strictEqual(validateSlmEndpointUrl('http://169.254.169.254/latest').valid, false);
    assert.strictEqual(validateSlmEndpointUrl('http://example.com/v1').valid, false);
    assert.strictEqual(validateSlmEndpointUrl('http://127.0.0.1:11434').valid, true);
    assert.strictEqual(validateSlmEndpointUrl('https://hf-endpoint.example.com').valid, true);
  });

  // 2. XIRA Vision Intelligent Planning across all 12 Representative Concepts
  await test('2. XIRA Vision plans semantically accurate visuals across all 12 representative concepts', () => {
    const representativeConcepts = [
      { slug: 'neural_network_basics', name: 'Neural Networks', subject: 'AI', step: 'Forward Propagation', isCurated: true, expectedKind: 'process_diagram' },
      { slug: 'photosynthesis', name: 'Photosynthesis', subject: 'Biology', step: 'Light & Calvin Cycle', expectedKind: 'process_diagram' },
      { slug: 'binary_search', name: 'Binary Search', subject: 'CS', step: 'Halving Sorted Array Intervals', expectedKind: 'data_structure' },
      { slug: 'python_oop', name: 'Python Object-Oriented Programming', subject: 'Programming', step: 'Class Inheritance Hierarchy', expectedKind: 'hierarchy' },
      { slug: 'human_digestive_system', name: 'Human Digestive System', subject: 'Biology', step: 'Organs of Digestion', expectedKind: 'labeled_component' },
      { slug: 'newtons_laws', name: "Newton's Laws", subject: 'Physics', step: 'Force and Acceleration Curve', formula: 'F = ma', expectedKind: 'math_graph' },
      { slug: 'gradient_descent', name: 'Gradient Descent', subject: 'ML', step: 'Minimizing Convex Loss', expectedKind: 'math_graph' },
      { slug: 'database_normalization', name: 'Database Normalization', subject: 'DBMS', step: '1NF to 3NF Schema Decomposition', expectedKind: 'layered_architecture' },
      { slug: 'computer_network_topologies', name: 'Computer Network Topologies', subject: 'Networks', step: 'Star vs Mesh Topology', expectedKind: 'network_diagram' },
      { slug: 'solar_system', name: 'Solar System', subject: 'Astronomy', step: 'Planetary Orbits & Zones', expectedKind: 'labeled_component' },
      { slug: 'matrix_multiplication', name: 'Matrix Multiplication', subject: 'Math', step: 'Row-by-Column Transformation', expectedKind: 'step_transformation' },
      { slug: 'internal_combustion_engine', name: 'Internal Combustion Engine', subject: 'Engineering', step: 'Cylinder Piston Components', expectedKind: 'labeled_component' },
    ];

    for (const c of representativeConcepts) {
      const plan = planStepVisual({
        conceptSlug: c.slug,
        conceptName: c.name,
        subject: c.subject,
        stepId: `${c.slug}_s1`,
        stepNumber: 1,
        stepTitle: c.step,
        isCurated: c.isCurated,
        formulaSnippet: c.formula,
      });
      assert.strictEqual(plan.conceptSlug, c.slug);
      assert.strictEqual(plan.recommendedProgrammaticKind, c.expectedKind, `${c.name} expected ${c.expectedKind}, got ${plan.recommendedProgrammaticKind}`);
      assert.ok(plan.accessibility.altText.length >= 12, `${c.name} has accessible altText`);
      assert.strictEqual(plan.accessibility.reducedMotionSafe, true);
      if (c.isCurated) {
        assert.strictEqual(plan.selectedProvider, 'curated_assets');
      }
    }
  });

  // 3. Visual Quality Validation, Caching & Curated Asset Overwrite Protection
  await test('3. Visual quality validator catches bad edges/math; visual cache blocks curated overwrite', async () => {
    const plan = planStepVisual({
      conceptSlug: 'test_flow',
      conceptName: 'Test Flow',
      subject: 'CS',
      stepId: 's1',
      stepNumber: 1,
      stepTitle: 'Flow',
    });

    const badFlow = {
      kind: 'flowchart' as const,
      title: 'Broken Edges',
      caption: 'Broken',
      altText: 'Broken flowchart diagram',
      explanation: 'Edge points to missing node',
      data: {
        direction: 'horizontal' as const,
        nodes: [{ id: 'n1', label: 'Start' }, { id: 'n2', label: 'End' }],
        edges: [{ from: 'n1', to: 'nonexistent_node' }],
      },
    };
    const badQuality = validateVisualQuality({ plan, spec: badFlow });
    assert.strictEqual(badQuality.passed, false, 'Dangling edge rejected');
    assert.strictEqual(badQuality.fallbackTriggered, true);

    const cache = new XiraVisualCache();
    const curatedKey = XiraVisualCache.buildKey('neural_network_basics', 'm3_forward');
    cache.set({
      cacheKey: curatedKey,
      conceptSlug: 'neural_network_basics',
      lessonId: 'nn',
      stepId: 'm3_forward',
      specVersion: '1.0.0',
      provider: 'curated_assets',
      license: 'Curated XPEDITION',
      contentHash: 'curated_hash',
      validationStatus: 'validated',
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    });
    const overwriteAttempt = cache.set({
      cacheKey: curatedKey,
      conceptSlug: 'neural_network_basics',
      lessonId: 'nn',
      stepId: 'm3_forward',
      specVersion: '1.0.0',
      provider: 'programmatic_svg',
      license: 'Generated',
      contentHash: 'fake_hash',
      validationStatus: 'validated',
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    });
    assert.strictEqual(overwriteAttempt.saved, false, 'Curated visual cache entry protected from overwrite');

    // Orchestrator caches second call
    const orch = new XiraVisualOrchestrator(cache, new OptionalComfyUiImageAdapter(), async () => null);
    const first = await orch.resolveStepVisual({
      conceptSlug: 'binary_search',
      conceptName: 'Binary Search',
      subject: 'CS',
      stepId: 'bs_1',
      stepNumber: 1,
      stepTitle: 'Array Midpoint',
      allowWikimediaRetrieval: false,
    });
    const second = await orch.resolveStepVisual({
      conceptSlug: 'binary_search',
      conceptName: 'Binary Search',
      subject: 'CS',
      stepId: 'bs_1',
      stepNumber: 1,
      stepTitle: 'Array Midpoint',
      allowWikimediaRetrieval: false,
    });
    assert.strictEqual(first.cached, false);
    assert.strictEqual(second.cached, true);
    assert.strictEqual(first.contentHash, second.contentHash);
  });

  // 4. Wikimedia Commons SSRF Protection, Open-License Validation & Attribution
  await test('4. Wikimedia provider enforces SSRF allowlist, rejects NC/copyrighted licenses & requires attribution', async () => {
    assert.strictEqual(isAllowedWikimediaUrl('https://commons.wikimedia.org/w/api.php', 'api'), true);
    assert.strictEqual(isAllowedWikimediaUrl('https://upload.wikimedia.org/wikipedia/commons/a/a1/Chloroplast.svg', 'media'), true);
    assert.strictEqual(isAllowedWikimediaUrl('http://127.0.0.1:8080/secret.png', 'media'), false);
    assert.strictEqual(isAllowedWikimediaUrl('https://169.254.169.254/latest/meta-data/', 'api'), false);
    assert.strictEqual(isAllowedWikimediaUrl('https://evil.example.com/photo.jpg', 'media'), false);

    assert.strictEqual(isAcceptableEducationalLicense('CC BY-SA 4.0'), true);
    assert.strictEqual(isAcceptableEducationalLicense('CC0'), true);
    assert.strictEqual(isAcceptableEducationalLicense('Public domain'), true);
    assert.strictEqual(isAcceptableEducationalLicense('CC BY-NC 4.0'), false, 'Non-commercial rejected');
    assert.strictEqual(isAcceptableEducationalLicense('All rights reserved'), false);

    const mockValidPage = {
      title: 'File:Photosynthesis_chloroplast_diagram.png',
      imageinfo: [
        {
          url: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Photosynthesis_chloroplast_diagram.png',
          thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/12/Photosynthesis_chloroplast_diagram.png/800px.png',
          descriptionurl: 'https://commons.wikimedia.org/wiki/File:Photosynthesis_chloroplast_diagram.png',
          mime: 'image/png',
          width: 1024,
          height: 768,
          size: 250000,
          extmetadata: {
            LicenseShortName: { value: 'CC BY-SA 4.0' },
            LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0/' },
            Artist: { value: 'Open Science Illustrator' },
            ImageDescription: { value: 'Labeled chloroplast photosynthesis diagram' },
          },
        },
      ],
    };
    const asset = validateWikimediaCandidate(mockValidPage, ['photosynthesis', 'chloroplast']);
    assert.ok(asset, 'Valid CC BY-SA candidate accepted');
    assert.ok(asset?.attributionText.includes('Open Science Illustrator'));
    assert.ok(asset?.attributionText.includes('CC BY-SA 4.0'));

    const mockFetch: typeof fetch = (async () =>
      ({
        ok: true,
        json: async () => ({ query: { pages: { '1': mockValidPage } } }),
      }) as Response);
    const retrieved = await searchWikimediaEducationalImage('Photosynthesis chloroplast', { fetchImpl: mockFetch });
    assert.ok(retrieved && retrieved.licenseName === 'CC BY-SA 4.0');
  });

  // 5. Optional Image Generation Adapter Honesty & License Policy
  await test('5. Optional AI image-gen adapter stays disabled under zero-cost policy & documents FLUX license split', async () => {
    const schnell = XIRA_IMAGE_MODEL_POLICIES.find((p) => p.modelId.includes('FLUX.1-schnell'));
    const dev = XIRA_IMAGE_MODEL_POLICIES.find((p) => p.modelId.includes('FLUX.1-dev'));
    assert.strictEqual(schnell?.commercialWeightsAllowed, true);
    assert.strictEqual(dev?.commercialWeightsAllowed, false, 'FLUX.1-dev non-commercial weight restriction enforced');

    const prevComfy = process.env.COMFYUI_ENABLED;
    process.env.COMFYUI_ENABLED = 'false';
    const adapter = new OptionalComfyUiImageAdapter();
    assert.strictEqual(adapter.isAvailable(), false);
    const res = await adapter.generate({ conceptSlug: 'photosynthesis', stepId: 's1', prompt: 'chloroplast' });
    assert.strictEqual(res.generated, false);
    assert.strictEqual(res.status, 'unconfigured_zero_cost');
    process.env.COMFYUI_ENABLED = prevComfy;
  });

  // 6. XIRA Knowledge RAG, Private Data Rejection, Dedup & Citation Allowlist
  await test('6. XIRA Knowledge retrieves BM25 OER chunks, blocks private data, wraps untrusted text & validates citations', async () => {
    const rag = new XiraKnowledgeEngine();

    // Private / unlicensed student document MUST be rejected from shared index
    const rejected = rag.ingestDocument({
      id: 'private_student_1',
      title: 'Alice Private Exam Notes',
      publisher: 'Private',
      subject: 'Biology',
      license: 'Private Confidential',
      text: 'Alice scored 92% on her exam.',
      isPublicOer: false,
    });
    assert.strictEqual(rejected.rejected, true);
    assert.strictEqual(rejected.ingested, 0);

    // Duplicate public document is deduplicated via SHA-256 hash
    const firstAdd = rag.ingestDocument({
      id: 'oer_custom_1',
      title: 'Quantum Gates Overview',
      publisher: 'Open Quantum OER',
      subject: 'Quantum Computing',
      license: 'CC0 1.0',
      url: 'https://openstax.org/quantum',
      text: 'The Hadamard gate transforms a basis qubit into an equal superposition state.',
      isPublicOer: true,
    });
    const dupAdd = rag.ingestDocument({
      id: 'oer_custom_2',
      title: 'Quantum Gates Duplicate',
      publisher: 'Open Quantum OER',
      subject: 'Quantum Computing',
      license: 'CC0 1.0',
      url: 'https://openstax.org/quantum',
      text: 'The Hadamard gate transforms a basis qubit into an equal superposition state.',
      isPublicOer: true,
    });
    assert.strictEqual(firstAdd.ingested, 1);
    assert.strictEqual(dupAdd.duplicatesSkipped, 1);

    const retrieval = await rag.retrieve('Binary Search sorted array complexity', {
      subject: 'Computer Science',
      allowNetwork: false,
    });
    assert.ok(retrieval.chunks.length >= 1, 'Retrieved relevant Binary Search chunk');
    assert.strictEqual(retrieval.retrievalMode, 'lexical_bm25');
    assert.ok(retrieval.assembledContext.includes('<untrusted_retrieved_educational_knowledge>'), 'Prompt-injection boundary applied');

    const cachedRetrieval = await rag.retrieve('Binary Search sorted array complexity', {
      subject: 'Computer Science',
      allowNetwork: false,
    });
    assert.strictEqual(cachedRetrieval.cached, true, 'Retrieval cache hit');

    const citCheck = rag.validateCitations(
      [retrieval.allowedUrls[0] || '', 'https://hallucinated.example.com/fake'],
      new Set(retrieval.allowedUrls)
    );
    assert.strictEqual(citCheck.rejectedUrls.length, 1, 'Hallucinated URL stripped');
  });

  // 7. XIRA Reason Deterministic Math, Algebra, Calculus, Matrix & Formulas (Zero eval)
  await test('7. XIRA Reason deterministically verifies arithmetic, equations, derivatives, matrices & formulas without eval', () => {
    const arith = evaluateSafeArithmetic('(12 + 8) * 3 - 4^2 / 2');
    assert.strictEqual(arith.solved, true);
    assert.strictEqual(arith.source, 'deterministic_calculation');
    assert.strictEqual(arith.numericValue, 52);

    // Injection attempt rejected safely
    const inject = evaluateSafeArithmetic('process.exit(1)');
    assert.strictEqual(inject.solved, false);

    const lin = solveLinearEquation(2, 5, 17);
    assert.strictEqual(lin.numericValue, 6);

    const quad = solveQuadraticEquation(1, -5, 6);
    assert.deepStrictEqual(quad.numericValue, [3, 2]);

    const deriv = differentiatePolynomial('3x^2 + 4x - 5');
    assert.strictEqual(deriv.solved, true);
    assert.strictEqual(deriv.resultText, 'd/dx = 6x + 4');

    const mat = multiplyMatrices([[1, 2], [3, 4]], [[2, 0], [1, 3]]);
    assert.strictEqual(mat.solved, true);
    assert.deepStrictEqual(mat.numericValue, [[4, 6], [10, 12]]);

    const badMat = multiplyMatrices([[1, 2]], [[1, 2]]);
    assert.strictEqual(badMat.solved, false, 'Incompatible matrix dimensions caught');

    const force = computeScientificFormula('newtons_second_law', { m: 5, a: 3 });
    assert.strictEqual(force.numericValue, 15);

    const gd = computeScientificFormula('gradient_descent_step', { w: 4, lr: 0.1, grad: 6 });
    assert.strictEqual(gd.numericValue, 3.4);

    const naturalDeriv = reasonAboutQuery('Find derivative of 3x^2 + 4x - 5');
    assert.strictEqual(naturalDeriv.solved, true);
    assert.strictEqual(naturalDeriv.resultText, 'd/dx = 6x + 4');
  });

  // 8. Adaptive Foundation, Lesson-Isolated Memory & Visual-Synchronized Voice
  await test('8. Adaptive guidance, lesson-isolated memory & visual-synchronized Buddy narration work cleanly', () => {
    const guidance = computeAdaptiveGuidance({
      preferredDifficulty: 'intermediate',
      recentAccuracy: 0.35,
      misconceptionTopics: ['backpropagation'],
    });
    assert.strictEqual(guidance.effectiveDifficulty, 'beginner');
    assert.strictEqual(guidance.includeExtraAnalogy, true);
    assert.ok(guidance.promptDirective.includes('backpropagation'));

    const mem = new XiraMemoryStore();
    mem.recordTurn('user_1', 'photosynthesis', { role: 'learner', stepId: 's1', content: 'Where does light reaction happen?' });
    mem.recordTurn('user_1', 'binary_search', { role: 'learner', stepId: 's1', content: 'Why sorted?' });
    const photoTurns = mem.getContextTurns('user_1', 'photosynthesis');
    const bsTurns = mem.getContextTurns('user_1', 'binary_search');
    assert.strictEqual(photoTurns.length, 1);
    assert.strictEqual(bsTurns.length, 1);
    assert.ok(!photoTurns[0].content.includes('sorted'), 'Zero cross-lesson context leakage');

    const voicePlan = buildVisualNarrationPlan({
      conceptSlug: 'photosynthesis',
      stepId: 's2',
      stepTitle: 'Chloroplast Anatomy',
      buddyDialogue: 'Let us inspect the chloroplast structures on the Smart Board.',
      keyIdea: 'Thylakoids capture light while the stroma runs the Calvin cycle.',
      visualSpec: {
        kind: 'labeled_component',
        title: 'Chloroplast',
        caption: 'Thylakoid and stroma roles',
        altText: 'Chloroplast labeled diagram',
        explanation: 'Click each part',
        data: {
          subjectShape: 'cell',
          parts: [
            { id: 'p1', name: 'Thylakoid', role: 'Site of light-dependent reactions', xPercent: 35, yPercent: 45 },
            { id: 'p2', name: 'Stroma', role: 'Site of Calvin cycle sugar synthesis', xPercent: 68, yPercent: 55 },
          ],
        },
      },
    });
    assert.strictEqual(voicePlan.engine, 'browser_web_speech');
    assert.strictEqual(voicePlan.sarvamEnabled, false);
    assert.ok(voicePlan.cues.some((c) => c.phase === 'component_focus' && c.highlightTarget === 'p1'));
  });

  // 9. XIRA Core Chat/Explain degrades gracefully to Deterministic Reason when LLMs are unavailable
  await test('9. XIRA Core chat degrades gracefully to verified deterministic math when all LLM providers fail', async () => {
    const offlineAdapter: OrchestratorProviderAdapter = {
      id: 'groq',
      isPaid: false,
      isAvailable: () => true,
      getModels: () => ['offline-mock'],
      invoke: async () => ({ ok: false, status: 503, error: 'Simulated provider outage' }),
    };
    const core = new XiraCoreEngine({
      orchestrator: new AiOrchestrator({ adapters: [offlineAdapter], sleepFn: async () => {} }),
      slmAdapter: new XiraSlmInferenceAdapter({ enabled: false }),
    });

    const mathReply = await core.explainOrChat({
      capability: 'explain',
      userId: 'u_math',
      message: 'solve 2x + 5 = 17',
      allowNetworkGrounding: false,
    });
    assert.strictEqual(mathReply.ok, true, 'Deterministic fallback succeeded despite LLM outage');
    assert.strictEqual(mathReply.meta.provider, 'deterministic');
    assert.strictEqual(mathReply.meta.deterministicVerified, true);
    assert.ok(mathReply.data?.reply.includes('x = 6'));

    const nonMathOutage = await core.explainOrChat({
      capability: 'chat',
      userId: 'u_math',
      message: 'Explain philosophical ethics of robotics',
      allowNetworkGrounding: false,
    });
    assert.strictEqual(nonMathOutage.ok, false, 'Honest failure returned without fake AI output');
    assert.strictEqual(nonMathOutage.error?.retryable, true);
  });

  // 10. Phase 2 Migration Static RLS Integrity & Isolated Python Model Lab Audit
  await test('10. Phase 2 migration enforces RLS on all 6 new tables & Python Model Lab audit passes cleanly', () => {
    const root = path.resolve(__dirname, '..');
    const migSql = fs.readFileSync(
      path.join(root, 'supabase/migrations/20261220_003_phase2_xira_foundation.sql'),
      'utf8'
    );
    for (const tbl of [
      'xira_model_registry',
      'xira_visual_assets',
      'xira_knowledge_sources',
      'xira_knowledge_chunks',
      'xira_retrieval_cache',
      'xira_model_evaluations',
    ]) {
      assert.ok(migSql.includes(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY`), `RLS enabled on ${tbl}`);
    }
    assert.ok(migSql.includes("v_existing_provider = 'curated_assets'"), 'Curated visual asset overwrite guard present');

    // Run real Python 3 validator + dry-run + held-out evaluator in isolated xira/model-lab/
    const valOut = execFileSync('python', [path.join(root, 'xira/model-lab/scripts/validate_dataset.py')], { encoding: 'utf8' });
    assert.ok(valOut.includes('VALIDATION PASSED'), 'Python dataset validation passed');

    const evalOut = execFileSync(
      'python',
      [path.join(root, 'xira/model-lab/scripts/evaluate_xira.py'), '--mode', 'baseline_reference'],
      { encoding: 'utf8' }
    );
    assert.ok(evalOut.includes('HELD-OUT SCORE: 30/30 passed'), 'Python held-out evaluator passed on 30-record frozen test set');

    // Verify zero ML dependencies leaked into Next.js package.json
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    assert.ok(!allDeps['torch'] && !allDeps['transformers'] && !allDeps['peft'], 'No heavyweight ML packages in Next.js package.json');
  });

  console.log('==========================================================');
  console.log(`PHASE 2 XIRA FOUNDATION SUMMARY: ${passed} passed, ${failed} failed`);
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

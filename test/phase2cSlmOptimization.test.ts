/**
 * XPEDITION — Phase 2C: XIRA SLM Optimization, Evaluation & Integration Test Suite
 *
 * Verifies:
 *  1. XIRA-SLM-0.1 immutable archive integrity & honest rejected_regression catalog status
 *  2. XIRA EDU v0.3 4-way split isolation, 14 quality gates & frozen benchmark SHA-256 locks
 *  3. Hardened evaluator bugfixes (3.689 false-positive caught, refusal fixed, fake URL caught)
 *  4. v0.2 Colab notebook AST validity, sanitized bundle hygiene & .vercelignore protection
 *  5. Phase 2C.7 hardened SLM adapter: release-gate lock, health probe, rate limit, schema & XSS guards, zero-PII telemetry
 *  6. Phase 2C.8 XiraCore feature-flagged routing & automatic fallback to Groq/Gemini when SLM fails or is unapproved
 */

import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { AiOrchestrator, type OrchestratorProviderAdapter } from '../lib/ai/orchestrator';
import { XiraCoreEngine } from '../lib/xira/core';
import { listXiraModels } from '../lib/xira/modelRegistry';
import { validateSlmEndpointUrl, XiraSlmInferenceAdapter } from '../lib/xira/slmAdapter';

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
  console.log('PHASE 2C — XIRA SLM OPTIMIZATION & INFERENCE GATE TESTS');
  console.log('==========================================================');

  // 1. Model Registry honesty: Frozen base pinned + v0.1 & v0.2 both permanently rejected_regression
  await test('1. Model registry pins frozen Qwen base revision (85.7%) and permanently blocks rejected v0.1 & v0.2 adapters', () => {
    const models = listXiraModels();
    const frozenBase = models.find((m) => m.id === 'xira-frozen-qwen25-1.5b-base');
    const v01 = models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.1');
    const v02 = models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.2');

    assert.ok(frozenBase, 'Frozen base model record exists');
    assert.strictEqual(frozenBase?.modelRevision, '989aa7980e4cf806f80c7fef2b1adb7bc71aa306');
    assert.strictEqual(frozenBase?.adapterVersion, 'frozen-base-no-lora');
    assert.strictEqual(frozenBase?.evaluationStatus, 'experimental_evaluated');
    assert.strictEqual(frozenBase?.measuredBenchmark?.basePct, 85.7);
    assert.strictEqual(frozenBase?.runtimeAvailable, false, 'Optional local frozen base stays off by default');

    assert.ok(v01, 'v0.1 archived record exists');
    assert.strictEqual(v01?.evaluationStatus, 'rejected_regression');
    assert.strictEqual(v01?.releaseGatePassed, false);
    assert.strictEqual(v01?.runtimeAvailable, false, 'Regressed v0.1 must NEVER be runtimeAvailable');
    assert.strictEqual(v01?.measuredBenchmark?.deltaPct, -6.7);

    assert.ok(v02, 'v0.2 archived record exists');
    assert.strictEqual(v02?.evaluationStatus, 'rejected_regression');
    assert.strictEqual(v02?.releaseGatePassed, false);
    assert.strictEqual(v02?.runtimeAvailable, false, 'Regressed v0.2 must NEVER be runtimeAvailable');
    assert.strictEqual(v02?.measuredBenchmark?.candidatePct, 64.3);
    assert.strictEqual(v02?.measuredBenchmark?.deltaPct, -21.4);
  });

  // 2. XIRA EDU v0.3 14-gate validator + frozen benchmark SHA-256 locks
  await test('2. XIRA EDU v0.3 passes all 14 quality gates with frozen historical (30) & independent (70) SHA-256 locks', () => {
    const out = execFileSync(
      'python',
      [path.join(root, 'xira/model-lab/scripts/validate_dataset.py'), '--version', 'v0.3'],
      { encoding: 'utf8' }
    );
    assert.ok(out.includes('VALIDATION PASSED'));

    const report = JSON.parse(
      fs.readFileSync(path.join(root, 'xira/model-lab/data/v0.3/dataset_quality_report_v03.json'), 'utf8')
    );
    assert.strictEqual(report.passed, true);
    assert.ok(report.total_records >= 1000, `Expected >= 1000 v0.3 records, got ${report.total_records}`);
    assert.strictEqual(report.splits.train, 944);
    assert.strictEqual(report.splits.val, 120);
    assert.strictEqual(report.splits.test, 70);
    assert.strictEqual(report.splits.historical_30, 30);
    assert.strictEqual(report.concept_overlap_count, 0);
    assert.strictEqual(report.cross_split_near_duplicates, 0);

    // Verify exact frozen SHA-256 checksums on disk
    const histSha = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, 'xira/model-lab/data/v0.3/historical_regression_30.jsonl')))
      .digest('hex');
    const indSha = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, 'xira/model-lab/data/v0.3/test_independent_v03.jsonl')))
      .digest('hex');
    assert.strictEqual(histSha, '4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60');
    assert.strictEqual(indSha, '73c3a4fc1de8683245f2984a8a69ecc3858443679b3de127712ab5597c3c98d5');
  });

  // 3. Hardened evaluator bugfixes verified against real archived v0.1 predictions (if present locally)
  await test('3. Hardened evaluator rejects 3.689 math false-positive, catches fake URL, and accepts honest refusal', () => {
    const rescorePath = path.join(root, 'xira/model-lab/archives/rescore_xira01_hardened.json');
    if (fs.existsSync(rescorePath)) {
      const rescore = JSON.parse(fs.readFileSync(rescorePath, 'utf8'));
      const byId = new Map<string, any>(rescore.results.map((r: any) => [r.record_id, r]));
      assert.strictEqual(byId.get('xira_v2_tst_quad_303')?.checks?.math_accuracy, false, '3.689 no longer falsely matches root 3');
      assert.strictEqual(byId.get('xira_tst_004')?.checks?.no_fabricated_url, false, 'Fabricated URL caught');
      assert.strictEqual(byId.get('xira_tst_006')?.checks?.appropriate_uncertainty, true, 'Honest refusal accepted');
    }
    // Always verify v0.3 gold-reference scorer passes 70/70
    const evalOut = execFileSync(
      'python',
      [
        path.join(root, 'xira/model-lab/scripts/evaluate_xira.py'),
        '--mode',
        'baseline_reference',
        '--test-file',
        path.join(root, 'xira/model-lab/data/v0.3/test_independent_v03.jsonl'),
      ],
      { encoding: 'utf8' }
    );
    assert.ok(evalOut.includes('HELD-OUT SCORE: 70/70 passed'));
  });

  // 4. Deployment & Git hygiene (.vercelignore + .gitignore + v0.2 notebook/configs)
  await test('4. .vercelignore and .gitignore block ML archives/weights; v0.2 notebook & configs are valid', () => {
    const vercelIgnore = fs.readFileSync(path.join(root, '.vercelignore'), 'utf8');
    assert.ok(vercelIgnore.includes('xira/model-lab/'), '.vercelignore excludes model-lab from Vercel bundle');
    assert.ok(vercelIgnore.includes('*.safetensors') && vercelIgnore.includes('*.zip'));

    const gitIgnore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
    assert.ok(gitIgnore.includes('xira/model-lab/archives/'));
    assert.ok(gitIgnore.includes('xira/model-lab/*.zip'));

    const nbPath = path.join(root, 'xira/model-lab/notebooks/xira_slm_v02_colab_t4.ipynb');
    const nb = JSON.parse(fs.readFileSync(nbPath, 'utf8'));
    const codeCells = nb.cells.filter((c: any) => c.cell_type === 'code');
    assert.ok(codeCells.length >= 12, 'v0.2 notebook has >= 12 executable stages');

    // Verify train_lora.py --dry-run and CPU unit test suite pass cleanly
    const dryOut = execFileSync(
      'python',
      [
        path.join(root, 'xira/model-lab/scripts/train_lora.py'),
        '--config',
        path.join(root, 'xira/model-lab/configs/slm_v02_exp1_lr2e5_r8.yaml'),
        '--dry-run',
      ],
      { encoding: 'utf8' }
    );
    assert.ok(dryOut.includes('DRY-RUN PASSED') && dryOut.includes('assistant_completion_only'));

    const cpuUnitOut = execFileSync('python', [path.join(root, 'xira/model-lab/scripts/test_model_lab_cpu.py')], {
      encoding: 'utf8',
    });
    assert.ok(cpuUnitOut.includes('MODEL LAB CPU UNIT TESTS: 4 passed, 0 failed'));
  });

  // 5. Phase 2C.7 Hardened SLM Inference Adapter (gate, rejected adapter hard-block, health, rate limit, XSS/JSON validation, zero-PII telemetry)
  await test('5. SLM adapter enforces release gate, hard-blocks rejected v0.1/v0.2 adapters, SSRF guard, health check, rate limit, XSS/JSON checks & zero-PII telemetry', async () => {
    // Hard-block rejected LoRA adapter EVEN IF enabled + releaseGatePassed=true!
    const rejectedAttempt = new XiraSlmInferenceAdapter({
      enabled: true,
      releaseGatePassed: true,
      endpoint: 'http://127.0.0.1:8080',
      modelName: 'xira-edu-qwen2.5-1.5b-lora-v0.2',
    });
    assert.strictEqual(rejectedAttempt.isAvailable(), false, 'Rejected v0.2 adapter must NEVER be available');
    const rejRes = await rejectedAttempt.invoke({
      model: 'xira-edu-qwen2.5-1.5b-lora-v0.2',
      systemPrompt: 'Tutor',
      userPrompt: 'Explain entropy',
      json: false,
      temperature: 0.2,
      maxTokens: 256,
      timeoutMs: 5000,
    });
    assert.strictEqual(rejRes.ok, false);
    assert.strictEqual(rejectedAttempt.getTelemetrySnapshot().lastErrorCode, 'REJECTED_ADAPTER_BLOCKED');

    // Release gate blocked even when enabled + valid endpoint
    const gatedOut = new XiraSlmInferenceAdapter({
      enabled: true,
      releaseGatePassed: false,
      endpoint: 'http://127.0.0.1:8080',
    });
    assert.strictEqual(gatedOut.isAvailable(), false);
    const blockedRes = await gatedOut.invoke({
      model: 'Qwen/Qwen2.5-1.5B-Instruct',
      systemPrompt: 'Tutor',
      userPrompt: 'Explain entropy',
      json: false,
      temperature: 0.2,
      maxTokens: 256,
      timeoutMs: 5000,
    });
    assert.strictEqual(blockedRes.ok, false);
    assert.strictEqual(gatedOut.getTelemetrySnapshot().lastErrorCode, 'RELEASE_GATE_BLOCKED');

    // SSRF guard rejects IPv6 metadata & non-local HTTP
    assert.strictEqual(validateSlmEndpointUrl('http://[fd00:ec2::254]/v1').valid, false);
    assert.strictEqual(validateSlmEndpointUrl('http://10.0.0.5:8080').valid, false);

    // Health check + valid JSON + malformed JSON + XSS + rate limit
    let callIdx = 0;
    const mockFetch: typeof fetch = (async (url: any) => {
      const u = String(url);
      if (u.endsWith('/v1/models')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: [{ id: 'xira-slm-0.2-q4km' }] }),
        } as Response;
      }
      callIdx += 1;
      if (callIdx === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: '{"kind":"flowchart","title":"OK"}' } }] }),
        } as Response;
      }
      if (callIdx === 2) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ choices: [{ message: { content: 'not valid json {' } }] }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: 'Hello <script>alert(1)</script>' } }] }),
      } as Response;
    });

    const slm = new XiraSlmInferenceAdapter({
      enabled: true,
      releaseGatePassed: true,
      endpoint: 'http://127.0.0.1:8080',
      modelName: 'Qwen/Qwen2.5-1.5B-Instruct',
      adapterVersion: 'frozen-base-no-lora',
      maxRequestsPerMinute: 3,
      fetchImpl: mockFetch,
    });

    const health = await slm.checkHealth({ force: true });
    assert.strictEqual(health.healthy, true);
    assert.strictEqual(health.reportedModel, 'xira-slm-0.2-q4km');

    // Call 1: valid JSON succeeds
    const r1 = await slm.invoke({
      model: 'Qwen/Qwen2.5-1.5B-Instruct',
      systemPrompt: 'Return JSON',
      userPrompt: 'secret-learner-prompt-should-never-appear-in-telemetry',
      json: true,
      temperature: 0.1,
      maxTokens: 256,
      timeoutMs: 5000,
    });
    assert.strictEqual(r1.ok, true);

    // Call 2: malformed JSON rejected
    const r2 = await slm.invoke({
      model: 'Qwen/Qwen2.5-1.5B-Instruct',
      systemPrompt: 'Return JSON',
      userPrompt: 'Make JSON',
      json: true,
      temperature: 0.1,
      maxTokens: 256,
      timeoutMs: 5000,
    });
    assert.strictEqual(r2.ok, false);
    assert.strictEqual(r2.status, 502);

    // Call 3: XSS script rejected
    const r3 = await slm.invoke({
      model: 'Qwen/Qwen2.5-1.5B-Instruct',
      systemPrompt: 'Tutor',
      userPrompt: 'Explain HTML',
      json: false,
      temperature: 0.1,
      maxTokens: 256,
      timeoutMs: 5000,
    });
    assert.strictEqual(r3.ok, false);
    assert.strictEqual(r3.status, 502);

    // Call 4: exceeds maxRequestsPerMinute (3) -> 429 rate limit
    const r4 = await slm.invoke({
      model: 'Qwen/Qwen2.5-1.5B-Instruct',
      systemPrompt: 'Tutor',
      userPrompt: 'Rate limited',
      json: false,
      temperature: 0.1,
      maxTokens: 256,
      timeoutMs: 5000,
    });
    assert.strictEqual(r4.ok, false);
    assert.strictEqual(r4.status, 429);

    // Telemetry must contain zero prompt/PII text
    const tel = slm.getTelemetrySnapshot();
    const telJson = JSON.stringify(tel);
    assert.ok(!telJson.includes('secret-learner-prompt'), 'Telemetry stores zero learner prompt text');
    assert.strictEqual(tel.successCount, 1);
    assert.strictEqual(tel.schemaValidationFailures, 2);
    assert.strictEqual(tel.rateLimitedCount, 1);
  });

  // 6. Phase 2C.8 Feature-flagged XiraCore fallback to Groq when SLM errors
  await test('6. XiraCore automatically falls back to Groq when release-gated SLM fails mid-request', async () => {
    const failingSlm = new XiraSlmInferenceAdapter({
      enabled: true,
      releaseGatePassed: true,
      endpoint: 'http://127.0.0.1:8080',
      fetchImpl: (async () => ({ ok: false, status: 503, text: async () => 'overloaded' }) as Response),
    });
    const healthyGroq: OrchestratorProviderAdapter = {
      id: 'groq',
      isPaid: false,
      isAvailable: () => true,
      getModels: () => ['openai/gpt-oss-20b'],
      invoke: async () => ({
        ok: true,
        status: 200,
        text: 'Osmosis is the net movement of water across a semipermeable membrane toward higher solute concentration.',
      }),
    };
    const core = new XiraCoreEngine({
      orchestrator: new AiOrchestrator({ adapters: [healthyGroq], sleepFn: async () => {} }),
      slmAdapter: failingSlm,
    });

    const out = await core.explainOrChat({
      capability: 'explain',
      userId: 'u_fallback',
      message: 'Explain osmosis simply',
      allowNetworkGrounding: false,
    });
    assert.strictEqual(out.ok, true, 'Fallback to Groq succeeded seamlessly');
    assert.strictEqual(out.meta.provider, 'groq');
    assert.ok(out.data?.reply.includes('semipermeable'));

    const status = core.getStatus();
    assert.strictEqual(status.data?.slmTelemetry.fallbackTriggerCount, 1);
    assert.strictEqual(status.data?.frozenModelPolicy.pinnedBaseRevision, '989aa7980e4cf806f80c7fef2b1adb7bc71aa306');
    assert.deepStrictEqual(status.data?.frozenModelPolicy.defaultProductionProviders, ['groq', 'gemini']);
  });

  console.log('==========================================================');
  console.log(`PHASE 2C TEST SUITE SUMMARY: ${passed} passed, ${failed} failed`);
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

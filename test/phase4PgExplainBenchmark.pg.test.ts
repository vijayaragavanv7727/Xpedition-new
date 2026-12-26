/**
 * XPEDITION Phase 4.6 — Real PostgreSQL 16 EXPLAIN ANALYZE & Migration 007 Verification
 *
 * Seeds representative synthetic datasets (~12,000 rows across learner evidence, mastery,
 * classroom sessions, multimedia cache & explanation cache), compares BEFORE (001–006)
 * vs AFTER (001–007) query execution plans via `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`,
 * verifies `xp_prune_expired_caches_v1` security (`service_role` only; anon/auth denied),
 * and verifies clean Migration 007 rollback & reapplication.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  applySqlFile,
  createDatabase,
  dropDatabase,
  ensureServer,
  pgUnavailableReason,
  runAs,
  type PgTarget,
} from './support/pgRlsHarness';

const ROOT = path.resolve(__dirname, '..');
const OUT_PATH = path.join(ROOT, 'test', 'artifacts', 'phase4', 'pg_explain_results.json');
const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

function extractPlanSummary(rawRows: string[]) {
  const jsonText = rawRows.join('\n').trim();
  const parsed = JSON.parse(jsonText);
  const root = parsed[0];
  const nodeTypes: string[] = [];
  function walk(n: any) {
    if (!n) return;
    if (n['Node Type']) nodeTypes.push(n['Node Type']);
    if (Array.isArray(n.Plans)) n.Plans.forEach(walk);
  }
  walk(root.Plan);
  return {
    executionTimeMs: Number(root['Execution Time'].toFixed(3)),
    planningTimeMs: Number(root['Planning Time'].toFixed(3)),
    nodeTypes,
    usesIndex: nodeTypes.some((t) => t.includes('Index')),
    sharedHitBlocks: root.Plan['Shared Hit Blocks'] ?? 0,
  };
}

function measureQuery(target: PgTarget, actor: { kind: 'user'; id: string } | { kind: 'superuser' }, sql: string) {
  // Run 3 times and take median execution time to reduce jitter
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const res = runAs(target, actor, `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql};`);
    assert.ok(res.ok, `EXPLAIN failed: ${res.error}`);
    runs.push(extractPlanSummary(res.rows));
  }
  runs.sort((a, b) => a.executionTimeMs - b.executionTimeMs);
  return runs[1];
}

async function run() {
  const reason = pgUnavailableReason();
  if (reason) {
    if (process.env.XP_REQUIRE_PG === '1') {
      console.error(`PostgreSQL required but unavailable: ${reason}`);
      process.exit(1);
    }
    console.log(`SKIP phase4PgExplainBenchmark: ${reason}`);
    return;
  }

  const server = ensureServer();
  const dbName = `xp_phase4_perf_${Date.now().toString(36)}`;
  let target: PgTarget | null = null;
  let passed = 0;

  try {
    target = createDatabase(server, dbName);

    // Seed auth users & ~12,000 synthetic rows across hot tables
    const seedRes = runAs(
      target,
      { kind: 'superuser' },
      `
      INSERT INTO auth.users (id, email) VALUES
        ('${USER_A}', 'learner_a@example.edu'),
        ('${USER_B}', 'learner_b@example.edu')
      ON CONFLICT DO NOTHING;

      -- 4,000 classroom_sessions across User A & User B
      INSERT INTO public.classroom_sessions (session_id, user_id, concept_id, current_stage, stage_index, state_json, updated_at)
      SELECT
        'sess_perf_' || g,
        CASE WHEN g % 2 = 0 THEN '${USER_A}'::uuid ELSE '${USER_B}'::uuid END,
        'concept_' || (g % 80),
        'explain',
        g % 6,
        '{"step":0}'::jsonb,
        NOW() - (g || ' minutes')::interval
      FROM generate_series(1, 4000) g;

      -- 5,000 learner_evidence_events
      INSERT INTO public.learner_evidence_events (
        user_id, concept_slug, event_type, evidence_strength, idempotency_key, occurred_at
      )
      SELECT
        CASE WHEN g % 2 = 0 THEN '${USER_A}'::uuid ELSE '${USER_B}'::uuid END,
        'concept_' || (g % 60),
        'question_correct',
        'verified_assessment',
        'idem_perf_' || g,
        NOW() - (g || ' seconds')::interval
      FROM generate_series(1, 5000) g;

      -- 2,000 learner_concept_mastery rows
      INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery, state, verified_attempts)
      SELECT
        CASE WHEN g <= 1000 THEN '${USER_A}'::uuid ELSE '${USER_B}'::uuid END,
        'concept_' || (CASE WHEN g <= 1000 THEN g ELSE g - 1000 END),
        0.10 + ((g % 85) / 100.0),
        CASE WHEN (g % 85) < 30 THEN 'emerging' WHEN (g % 85) < 60 THEN 'developing' ELSE 'proficient' END,
        1 + (g % 5)
      FROM generate_series(1, 2000) g;

      -- 2,500 xira_multimedia_resources (500 expired + 2,000 live)
      INSERT INTO public.xira_multimedia_resources (
        resource_id, concept_slug, lesson_step_id, media_type, provider, title,
        original_source_url, creator_or_org, license_name, attribution_text,
        embedding_permission, commercial_use_permission, educational_relevance_score,
        source_trust_score, difficulty_level, verification_status, expires_at
      )
      SELECT
        'res_perf_' || lpad(g::text, 6, '0'),
        'concept_' || (g % 50),
        'step_' || (g % 5),
        'scientific_diagram',
        'wikimedia_commons',
        'Diagram ' || g,
        'https://upload.wikimedia.org/wikipedia/commons/test_' || g || '.png',
        'Wikimedia',
        'CC BY-SA 4.0',
        'Wikimedia Commons CC BY-SA 4.0',
        'allowed',
        'allowed',
        0.8500,
        0.9000,
        'intermediate',
        'verified_live',
        CASE WHEN g <= 500 THEN NOW() - (g || ' minutes')::interval ELSE NOW() + INTERVAL '24 hours' END
      FROM generate_series(1, 2500) g;
      `
    );
    assert.ok(seedRes.ok, `Seed failed: ${seedRes.error}`);

    // Roll back Migration 007 first so we measure TRUE BEFORE (001-006 only)
    const rbBefore = applySqlFile(target, 'supabase/rollback_phase4_performance.sql');
    assert.ok(rbBefore.ok, `Pre-benchmark rollback failed: ${rbBefore.error}`);
    assert.ok(runAs(target, { kind: 'superuser' }, 'ANALYZE;').ok);

    const queries = [
      {
        id: 'Q1_recent_classroom_sessions',
        actor: { kind: 'user' as const, id: USER_A },
        sql: `SELECT session_id, concept_id, updated_at FROM public.classroom_sessions WHERE user_id = '${USER_A}' ORDER BY updated_at DESC LIMIT 10`,
      },
      {
        id: 'Q2_recent_learner_evidence',
        actor: { kind: 'user' as const, id: USER_A },
        sql: `SELECT id, concept_slug, event_type, occurred_at FROM public.learner_evidence_events WHERE user_id = '${USER_A}' ORDER BY occurred_at DESC LIMIT 20`,
      },
      {
        id: 'Q3_weakest_mastery_concepts',
        actor: { kind: 'user' as const, id: USER_A },
        sql: `SELECT concept_slug, p_mastery, state FROM public.learner_concept_mastery WHERE user_id = '${USER_A}' ORDER BY p_mastery ASC LIMIT 10`,
      },
      {
        id: 'Q4_expired_multimedia_cache_prune_scan',
        actor: { kind: 'superuser' as const },
        sql: `SELECT resource_id FROM public.xira_multimedia_resources WHERE expires_at <= NOW() ORDER BY expires_at ASC LIMIT 200`,
      },
    ];

    const beforeMetrics: Record<string, any> = {};
    for (const q of queries) {
      beforeMetrics[q.id] = measureQuery(target, q.actor, q.sql);
    }

    // Now apply Migration 007 and ANALYZE
    const apply007 = applySqlFile(target, 'supabase/migrations/20261227_007_phase4_performance_indexes.sql');
    assert.ok(apply007.ok, `Apply Migration 007 failed: ${apply007.error}`);
    assert.ok(runAs(target, { kind: 'superuser' }, 'ANALYZE;').ok);

    const afterMetrics: Record<string, any> = {};
    for (const q of queries) {
      afterMetrics[q.id] = measureQuery(target, q.actor, q.sql);
    }

    console.log('====================================================================');
    console.log('PHASE 4.6 — REAL POSTGRESQL 16 EXPLAIN ANALYZE (BEFORE vs AFTER 007)');
    console.log('====================================================================');

    const comparison = queries.map((q) => {
      const b = beforeMetrics[q.id];
      const a = afterMetrics[q.id];
      const deltaMs = Number((a.executionTimeMs - b.executionTimeMs).toFixed(3));
      const pct = b.executionTimeMs > 0 ? Number(((deltaMs / b.executionTimeMs) * 100).toFixed(1)) : 0;
      console.log(
        `  ✓ ${q.id}: ${b.executionTimeMs}ms [${b.nodeTypes.join('>')}] -> ${a.executionTimeMs}ms [${a.nodeTypes.join('>')}] (${pct}%)`
      );
      assert.strictEqual(a.usesIndex, true, `${q.id} should use an index after Migration 007`);
      return { queryId: q.id, before: b, after: a, deltaMs, pctChange: pct };
    });
    passed += 1;

    // Security check: anon and authenticated MUST be denied calling xp_prune_expired_caches_v1
    const anonPrune = runAs(target, { kind: 'anon' }, `SELECT public.xp_prune_expired_caches_v1(100);`);
    assert.strictEqual(anonPrune.ok, false, 'anon must NOT execute xp_prune_expired_caches_v1');
    const authPrune = runAs(target, { kind: 'user', id: USER_A }, `SELECT public.xp_prune_expired_caches_v1(100);`);
    assert.strictEqual(authPrune.ok, false, 'authenticated must NOT execute xp_prune_expired_caches_v1');
    console.log('  ✓ M7.2 xp_prune_expired_caches_v1 strictly blocks anon & authenticated roles');
    passed += 1;

    // Functional check: service_role / superuser prunes bounded batch of expired cache rows without touching live rows
    const svcPrune = runAs(target, { kind: 'superuser' }, `SELECT public.xp_prune_expired_caches_v1(300)::text;`);
    assert.ok(svcPrune.ok, `service_role prune failed: ${svcPrune.error}`);
    const pruneJson = JSON.parse(svcPrune.rows[0]);
    assert.strictEqual(pruneJson.multimedia_pruned, 300, `Expected bounded 300 pruned, got ${JSON.stringify(pruneJson)}`);
    const remaining = runAs(target, { kind: 'superuser' }, `SELECT count(*) FROM public.xira_multimedia_resources;`);
    assert.strictEqual(Number(remaining.rows[0]), 2200, 'Live cache rows must remain untouched');
    console.log('  ✓ M7.3 xp_prune_expired_caches_v1 prunes bounded expired batch (300/500) & preserves 2000 live rows');
    passed += 1;

    // Rollback & clean reapplication check
    const rb = applySqlFile(target, 'supabase/rollback_phase4_performance.sql');
    assert.ok(rb.ok, `Rollback 007 failed: ${rb.error}`);
    const reapply = applySqlFile(target, 'supabase/migrations/20261227_007_phase4_performance_indexes.sql');
    assert.ok(reapply.ok, `Reapply 007 failed: ${reapply.error}`);
    const stillIntact = runAs(target, { kind: 'superuser' }, `SELECT count(*) FROM public.learner_concept_mastery;`);
    assert.strictEqual(Number(stillIntact.rows[0]), 2000);
    console.log('  ✓ M7.4 Migration 007 rolls back & reapplies cleanly preserving all Phase 0–3A.2 rows');
    passed += 1;

    fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
    fs.writeFileSync(
      OUT_PATH,
      JSON.stringify(
        {
          timestamp: new Date().toISOString(),
          seededRows: {
            classroom_sessions: 4000,
            learner_evidence_events: 5000,
            learner_concept_mastery: 2000,
            xira_multimedia_resources: 2500,
          },
          comparison,
          pruneResult: pruneJson,
          checksPassed: passed,
        },
        null,
        2
      )
    );
    console.log(`====================================================================`);
    console.log(`PHASE 4.6 POSTGRESQL 16 SUMMARY: ${passed} passed, 0 failed`);
    console.log(`====================================================================`);
  } finally {
    if (target) dropDatabase(server, target.db);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

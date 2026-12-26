/**
 * XPEDITION Phase 3 — Real PostgreSQL 16 Verification Suite (Migration 004 + Rollback)
 *
 * Executes migrations 001–004 against an isolated PostgreSQL 16 instance with the
 * Supabase-compatible auth shim (`anon`, `authenticated`, `service_role`, `auth.uid()`).
 *
 * Verifies:
 *   P3.1 Schema objects: 6 tables, indexes, CHECK/FK/UNIQUE constraints, triggers, RPCs, RLS
 *   P3.2 Recursive CTE prerequisite cycle-prevention trigger (self, 2-node, transitive)
 *   P3.3 Authenticated two-user isolation (User A vs User B vs anon) across all 6 tables
 *   P3.4 Unauthorized mastery manipulation & forged assessment evidence rejection
 *   P3.5 Duplicate idempotency events & true parallel concurrent submissions
 *   P3.6 Transactional consistency (rollback on error, server-side assessment write, CASCADE)
 *   P3.7 Migration 004 rollback (preserving Phase 0–2 data) & clean reapplication
 *
 * Run:
 *   XP_PG_SOCKET_DIR=127.0.0.1 XP_PG_PORT=54396 XP_REQUIRE_PG=1 npx tsx test/phase3AdaptiveRls.pg.test.ts
 */

import assert from 'assert';
import {
  applySqlFile,
  createDatabase,
  dropDatabase,
  ensureServer,
  pgUnavailableReason,
  runAs,
  runAsAsync,
  type Actor,
  type PgTarget,
} from './support/pgRlsHarness';

const A = '1000000a-0000-4000-8000-00000000000a';
const B = '1000000b-0000-4000-8000-00000000000b';
const C_TEMP = '1000000c-0000-4000-8000-00000000000c';
const asA: Actor = { kind: 'user', id: A };
const asB: Actor = { kind: 'user', id: B };
const anon: Actor = { kind: 'anon' };
const su: Actor = { kind: 'superuser' };

let passed = 0;
let failed = 0;
const failures: string[] = [];

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    const msg = err instanceof Error ? err.message : String(err);
    failures.push(`${name}: ${msg}`);
    console.log(`  ✗ ${name}\n      ${msg}`);
  }
}

function ok(db: PgTarget, actor: Actor, sql: string): string[] {
  const r = runAs(db, actor, sql);
  assert.ok(r.ok, `expected success, got SQLSTATE=${r.sqlstate} error=${r.error}`);
  return r.rows;
}

function denied(db: PgTarget, actor: Actor, sql: string, codes = ['42501']) {
  const r = runAs(db, actor, sql);
  assert.ok(!r.ok, `expected database rejection for: ${sql}`);
  assert.ok(codes.includes(r.sqlstate || ''), `expected SQLSTATE ${codes.join('/')} got ${r.sqlstate} (${r.error})`);
}

function count(db: PgTarget, actor: Actor, sql: string): number {
  const rows = ok(db, actor, sql);
  return Number(rows[rows.length - 1]);
}

async function main() {
  console.log('====================================================================');
  console.log('PHASE 3 — REAL POSTGRESQL 16 VERIFICATION (Migrations 001–004)');
  console.log('====================================================================');

  const reason = pgUnavailableReason();
  if (reason) {
    console.log(`BLOCKED: real PostgreSQL unavailable (${reason}).`);
    if (process.env.XP_REQUIRE_PG === '1') process.exit(1);
    return;
  }

  const server = ensureServer();
  const dbName = `xp_phase3_pg_${process.pid}`;
  const db = createDatabase(server, dbName);

  try {
    const pgVer = ok(db, su, `SELECT version();`)[0];
    console.log(`Engine: ${pgVer}`);

    ok(
      db,
      su,
      `INSERT INTO auth.users (id, email) VALUES
        ('${A}', 'learner_a@test.invalid'),
        ('${B}', 'learner_b@test.invalid'),
        ('${C_TEMP}', 'learner_temp@test.invalid');`
    );

    // ------------------------------------------------------------------------
    // P3.1 Schema objects, indexes, constraints, triggers, RPCs & RLS posture
    // ------------------------------------------------------------------------
    console.log('\nP3.1 Schema Objects, Indexes, Constraints, Triggers & RPC Security');
    await test('P3.1.1 all 6 Phase 3 tables exist with RLS enabled', () => {
      const expected = [
        'concept_prerequisites',
        'learner_concept_mastery',
        'learner_evidence_events',
        'learner_misconceptions',
        'learner_recommendations',
        'learner_revision_schedules',
      ];
      const rows = ok(
        db,
        su,
        `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity = true
           AND relname IN (${expected.map((t) => `'${t}'`).join(',')})
         ORDER BY relname;`
      );
      assert.deepStrictEqual(rows, expected);
    });

    await test('P3.1.2 all 6 expected Phase 3 indexes exist', () => {
      const expected = [
        'idx_concept_prereqs_prereq',
        'idx_learner_evidence_user_concept',
        'idx_learner_mastery_user_state',
        'idx_learner_misconceptions_active',
        'idx_learner_recommendations_user',
        'idx_learner_revision_due',
      ];
      const rows = ok(
        db,
        su,
        `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'
           AND indexname IN (${expected.map((i) => `'${i}'`).join(',')})
         ORDER BY indexname;`
      );
      assert.deepStrictEqual(rows, expected);
    });

    await test('P3.1.3 RPC xp_record_engagement_evidence_v1 is SECURITY DEFINER with pinned search_path & strict grants', () => {
      const meta = ok(
        db,
        su,
        `SELECT prosecdef::text || '|' || array_to_string(proconfig, ',')
         FROM pg_proc WHERE proname = 'xp_record_engagement_evidence_v1' AND pronamespace = 'public'::regnamespace;`
      )[0];
      assert.ok(meta.startsWith('true|') && meta.includes('search_path=public'), `unexpected RPC meta: ${meta}`);

      const grants = ok(
        db,
        su,
        `SELECT has_function_privilege('authenticated', 'public.xp_record_engagement_evidence_v1(text,text,text,smallint,jsonb)', 'EXECUTE')::text
                || '|' ||
                has_function_privilege('anon', 'public.xp_record_engagement_evidence_v1(text,text,text,smallint,jsonb)', 'EXECUTE')::text;`
      )[0];
      assert.strictEqual(grants, 'true|false', `expected authenticated=true, anon=false, got ${grants}`);
    });

    await test('P3.1.4 CHECK constraints enforce numeric bounds, valid slugs & valid enums', () => {
      denied(
        db,
        su,
        `INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery) VALUES ('${A}', 'python_variables', 1.05);`,
        ['23514']
      );
      denied(
        db,
        su,
        `INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery) VALUES ('${A}', 'python_variables', 0.001);`,
        ['23514']
      );
      denied(
        db,
        su,
        `INSERT INTO public.learner_concept_mastery (user_id, concept_slug, state) VALUES ('${A}', 'python_variables', 'super_genius');`,
        ['23514']
      );
      denied(
        db,
        su,
        `INSERT INTO public.learner_revision_schedules (user_id, concept_slug, stability_days) VALUES ('${A}', 'python_variables', 999);`,
        ['23514']
      );
      denied(
        db,
        su,
        `INSERT INTO public.learner_revision_schedules (user_id, concept_slug, difficulty_factor) VALUES ('${A}', 'python_variables', 15.0);`,
        ['23514']
      );
      denied(
        db,
        su,
        `INSERT INTO public.learner_evidence_events (user_id, concept_slug, event_type, evidence_strength, idempotency_key)
         VALUES ('${A}', 'INVALID SLUG!', 'lesson_started', 'weak_engagement', 'chk_bad_slug_01');`,
        ['23514']
      );
    });

    // ------------------------------------------------------------------------
    // P3.2 Cycle-Prevention Trigger
    // ------------------------------------------------------------------------
    console.log('\nP3.2 Prerequisite DAG Cycle-Prevention Trigger');
    await test('P3.2.1 valid prerequisite chain inserts cleanly; self, 2-node & 4-node cycles rejected (23514)', () => {
      ok(
        db,
        su,
        `INSERT INTO public.concept_prerequisites (concept_slug, prerequisite_slug, subject) VALUES
          ('functions_basics', 'algebra_basics', 'Mathematics'),
          ('quadratic_equation', 'functions_basics', 'Mathematics'),
          ('calculus_derivatives', 'quadratic_equation', 'Mathematics');`
      );
      // Self cycle
      denied(
        db,
        su,
        `INSERT INTO public.concept_prerequisites (concept_slug, prerequisite_slug) VALUES ('algebra_basics', 'algebra_basics');`,
        ['23514']
      );
      // 2-node cycle: algebra_basics -> functions_basics -> algebra_basics
      denied(
        db,
        su,
        `INSERT INTO public.concept_prerequisites (concept_slug, prerequisite_slug) VALUES ('algebra_basics', 'functions_basics');`,
        ['23514']
      );
      // 4-node transitive cycle: algebra_basics -> calculus_derivatives -> quadratic_equation -> functions_basics -> algebra_basics
      denied(
        db,
        su,
        `INSERT INTO public.concept_prerequisites (concept_slug, prerequisite_slug) VALUES ('algebra_basics', 'calculus_derivatives');`,
        ['23514']
      );
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.concept_prerequisites;`), 3);
    });

    // ------------------------------------------------------------------------
    // P3.3 Authenticated Two-User Isolation Across All 6 Tables
    // ------------------------------------------------------------------------
    console.log('\nP3.3 Authenticated Two-User Isolation (User A vs User B vs Anon)');
    await test('P3.3.1 User A & B see only their own rows; anon sees 0 rows across all 6 tables', () => {
      // Seed realistic server-authoritative rows for A and B
      ok(
        db,
        su,
        `INSERT INTO public.learner_evidence_events (user_id, concept_slug, event_type, evidence_strength, idempotency_key, server_graded)
         VALUES
           ('${A}', 'quadratic_equation', 'question_correct', 'verified_assessment', 'iso_ev_a1', true),
           ('${B}', 'quadratic_equation', 'question_incorrect', 'verified_assessment', 'iso_ev_b1', true);
         INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery, state, verified_attempts, verified_correct)
         VALUES
           ('${A}', 'quadratic_equation', 0.72000, 'proficient', 3, 3),
           ('${B}', 'quadratic_equation', 0.22000, 'emerging', 1, 0);
         INSERT INTO public.learner_revision_schedules (user_id, concept_slug, stability_days, difficulty_factor, repetitions)
         VALUES
           ('${A}', 'quadratic_equation', 6.50, 4.10, 2),
           ('${B}', 'quadratic_equation', 1.00, 6.50, 0);
         INSERT INTO public.learner_misconceptions (user_id, concept_slug, misconception_code, description, remediation_strategy, status)
         VALUES
           ('${A}', 'kinematics_motion', 'velocity_acceleration_confusion', 'Desc A', 'Fix A', 'active'),
           ('${B}', 'python_variables', 'python_assignment_vs_equality', 'Desc B', 'Fix B', 'suspected');
         INSERT INTO public.learner_recommendations (user_id, concept_slug, action_type, recommended_difficulty, priority_score, reason_code, explanation)
         VALUES
           ('${A}', 'calculus_derivatives', 'advance_next', 'intermediate', 75.00, 'goal_aligned_next', 'Rec for A'),
           ('${B}', 'algebra_basics', 'learn_prerequisite', 'beginner', 95.00, 'missing_prerequisite', 'Rec for B');`
      );

      const learnerTables = [
        'learner_evidence_events',
        'learner_concept_mastery',
        'learner_revision_schedules',
        'learner_misconceptions',
        'learner_recommendations',
      ];
      for (const tbl of learnerTables) {
        assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.${tbl};`), 1, `A sees 1 on ${tbl}`);
        assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.${tbl} WHERE user_id = '${B}';`), 0, `A sees 0 of B on ${tbl}`);
        assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.${tbl};`), 1, `B sees 1 on ${tbl}`);
        assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.${tbl} WHERE user_id = '${A}';`), 0, `B sees 0 of A on ${tbl}`);
        assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.${tbl};`), 0, `anon sees 0 on ${tbl}`);
      }

      // concept_prerequisites: readable by authenticated A & B, blocked for anon
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.concept_prerequisites;`), 3);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.concept_prerequisites;`), 3);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.concept_prerequisites;`), 0);
    });

    await test('P3.3.2 learner_recommendations: B cannot DELETE A\'s recommendation; A can DELETE own', () => {
      const bDel = ok(db, asB, `DELETE FROM public.learner_recommendations WHERE user_id = '${A}' RETURNING id;`);
      assert.deepStrictEqual(bDel, []);
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.learner_recommendations WHERE user_id = '${A}';`), 1);

      const aDel = ok(db, asA, `DELETE FROM public.learner_recommendations WHERE user_id = '${A}' RETURNING id;`);
      assert.strictEqual(aDel.length, 1);
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.learner_recommendations WHERE user_id = '${A}';`), 0);
    });

    // ------------------------------------------------------------------------
    // P3.4 Unauthorized Mastery Manipulation & Forged Assessment Evidence
    // ------------------------------------------------------------------------
    console.log('\nP3.4 Unauthorized Mastery Manipulation & Forged Assessment Evidence');
    await test('P3.4.1 authenticated learners CANNOT directly INSERT/UPDATE/DELETE mastery, schedules, misconceptions, evidence or prereqs', () => {
      // Direct INSERT into learner_concept_mastery to self-certify mastery -> REJECTED (42501)
      denied(
        db,
        asA,
        `INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery, state)
         VALUES ('${A}', 'backpropagation', 0.99000, 'mastered');`
      );
      // Direct UPDATE of own mastery row -> 0 rows affected & value unchanged!
      assert.deepStrictEqual(
        ok(db, asA, `UPDATE public.learner_concept_mastery SET p_mastery = 0.99000, state = 'mastered' WHERE concept_slug = 'quadratic_equation' RETURNING concept_slug;`),
        []
      );
      assert.strictEqual(
        ok(db, su, `SELECT p_mastery::text FROM public.learner_concept_mastery WHERE user_id = '${A}' AND concept_slug = 'quadratic_equation';`)[0],
        '0.72000'
      );
      // Direct DELETE of own mastery row -> 0 rows affected
      assert.deepStrictEqual(
        ok(db, asA, `DELETE FROM public.learner_concept_mastery WHERE concept_slug = 'quadratic_equation' RETURNING concept_slug;`),
        []
      );

      // Direct INSERT/UPDATE on learner_revision_schedules -> blocked
      denied(
        db,
        asA,
        `INSERT INTO public.learner_revision_schedules (user_id, concept_slug, stability_days) VALUES ('${A}', 'binary_search', 180.0);`
      );
      assert.deepStrictEqual(
        ok(db, asA, `UPDATE public.learner_revision_schedules SET stability_days = 180.0 RETURNING concept_slug;`),
        []
      );

      // Direct INSERT/UPDATE on learner_misconceptions -> blocked
      denied(
        db,
        asA,
        `INSERT INTO public.learner_misconceptions (user_id, concept_slug, misconception_code, description, remediation_strategy)
         VALUES ('${A}', 'hash_tables', 'hash_table_always_o1', 'x', 'y');`
      );
      assert.deepStrictEqual(
        ok(db, asA, `UPDATE public.learner_misconceptions SET status = 'resolved' RETURNING id;`),
        []
      );

      // Direct INSERT of forged server_graded=true evidence -> blocked
      denied(
        db,
        asA,
        `INSERT INTO public.learner_evidence_events (user_id, concept_slug, event_type, evidence_strength, idempotency_key, server_graded)
         VALUES ('${A}', 'backpropagation', 'question_correct', 'verified_assessment', 'forged_direct_01', true);`
      );

      // Direct INSERT into concept_prerequisites -> blocked
      denied(
        db,
        asA,
        `INSERT INTO public.concept_prerequisites (concept_slug, prerequisite_slug) VALUES ('binary_search', 'algebra_basics');`
      );
    });

    await test('P3.4.2 RPC xp_record_engagement_evidence_v1 rejects anon, forged assessment events & invalid slugs', () => {
      denied(db, anon, `SELECT public.xp_record_engagement_evidence_v1('python_variables', 'lesson_started', 'anon_key_001');`);
      for (const forgedType of ['question_correct', 'question_incorrect', 'assessment_completed', 'concept_revised', 'misconception_identified', 'mastery_reassessed']) {
        denied(
          db,
          asA,
          `SELECT public.xp_record_engagement_evidence_v1('python_variables', '${forgedType}', 'forge_${forgedType}_01');`
        );
      }
      denied(
        db,
        asA,
        `SELECT public.xp_record_engagement_evidence_v1('INVALID SLUG!', 'lesson_started', 'bad_slug_rpc_01');`,
        ['22023']
      );
    });

    await test('P3.4.3 valid RPC engagement records weak_engagement only and never inflates mastery above emerging/0.15', () => {
      const id1 = ok(
        db,
        asA,
        `SELECT public.xp_record_engagement_evidence_v1('python_variables', 'lesson_started', 'eng_py_001', 0::smallint, '{"step":1}'::jsonb);`
      )[0];
      const id2 = ok(
        db,
        asA,
        `SELECT public.xp_record_engagement_evidence_v1('python_variables', 'lesson_completed', 'eng_py_002', 1::smallint, '{"step":5}'::jsonb);`
      )[0];
      assert.notStrictEqual(id1, id2);
      const row = ok(
        db,
        su,
        `SELECT p_mastery::text || '|' || state || '|' || weak_engagement_count || '|' || hint_count || '|' || verified_attempts
         FROM public.learner_concept_mastery WHERE user_id = '${A}' AND concept_slug = 'python_variables';`
      )[0];
      assert.strictEqual(row, '0.15000|emerging|2|1|0');
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM public.learner_evidence_events WHERE user_id = '${A}' AND concept_slug = 'python_variables' AND server_graded = false AND evidence_strength = 'weak_engagement';`),
        2
      );
    });

    // ------------------------------------------------------------------------
    // P3.5 Duplicate Idempotency & True Concurrent Submissions
    // ------------------------------------------------------------------------
    console.log('\nP3.5 Duplicate Events & True Parallel Concurrent Submissions');
    await test('P3.5.1 sequential duplicate idempotency_key returns existing UUID with 0 extra rows or count increments', () => {
      const firstId = ok(
        db,
        asA,
        `SELECT public.xp_record_engagement_evidence_v1('binary_search', 'lesson_started', 'seq_dup_key_01');`
      )[0];
      const secondId = ok(
        db,
        asA,
        `SELECT public.xp_record_engagement_evidence_v1('binary_search', 'lesson_started', 'seq_dup_key_01');`
      )[0];
      assert.strictEqual(secondId, firstId);
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM public.learner_evidence_events WHERE user_id = '${A}' AND idempotency_key = 'seq_dup_key_01';`),
        1
      );
      assert.strictEqual(
        count(db, su, `SELECT weak_engagement_count FROM public.learner_concept_mastery WHERE user_id = '${A}' AND concept_slug = 'binary_search';`),
        1
      );
    });

    await test('P3.5.2 8 concurrent identical idempotency_key RPC calls produce exactly 1 row & 1 increment (zero 23505 race)', async () => {
      const results = await Promise.all(
        Array.from({ length: 8 }, () =>
          runAsAsync(
            db,
            asA,
            `SELECT public.xp_record_engagement_evidence_v1('hash_tables', 'lesson_completed', 'concurrent_same_key_01');`
          )
        )
      );
      for (const r of results) {
        assert.ok(r.ok, `concurrent duplicate call failed: SQLSTATE=${r.sqlstate} error=${r.error}`);
      }
      const returnedIds = new Set(results.map((r) => r.rows[0]));
      assert.strictEqual(returnedIds.size, 1, `expected single deduplicated UUID, got ${Array.from(returnedIds).join(', ')}`);
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM public.learner_evidence_events WHERE user_id = '${A}' AND idempotency_key = 'concurrent_same_key_01';`),
        1
      );
      assert.strictEqual(
        count(db, su, `SELECT weak_engagement_count FROM public.learner_concept_mastery WHERE user_id = '${A}' AND concept_slug = 'hash_tables';`),
        1
      );
    });

    await test('P3.5.3 6 concurrent distinct idempotency_key RPC calls persist all 6 events & exact count=6 (zero lost updates)', async () => {
      const results = await Promise.all(
        Array.from({ length: 6 }, (_, i) =>
          runAsAsync(
            db,
            asB,
            `SELECT public.xp_record_engagement_evidence_v1('sorting_algorithms', 'question_attempted', 'concurrent_distinct_${i}_key');`
          )
        )
      );
      for (const r of results) {
        assert.ok(r.ok, `concurrent distinct call failed: SQLSTATE=${r.sqlstate} error=${r.error}`);
      }
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM public.learner_evidence_events WHERE user_id = '${B}' AND concept_slug = 'sorting_algorithms';`),
        6
      );
      assert.strictEqual(
        count(db, su, `SELECT weak_engagement_count FROM public.learner_concept_mastery WHERE user_id = '${B}' AND concept_slug = 'sorting_algorithms';`),
        6
      );
    });

    // ------------------------------------------------------------------------
    // P3.6 Transactional Consistency, Server-Side Assessment & ON DELETE CASCADE
    // ------------------------------------------------------------------------
    console.log('\nP3.6 Transactional Consistency, Server-Side Assessment & CASCADE');
    await test('P3.6.1 atomic rollback leaves zero partial evidence rows when mastery update violates constraint', () => {
      const failedTx = runAs(
        db,
        su,
        `INSERT INTO public.learner_evidence_events (user_id, concept_slug, event_type, evidence_strength, idempotency_key, server_graded)
         VALUES ('${A}', 'photosynthesis', 'question_correct', 'verified_assessment', 'tx_rollback_key_01', true);
         INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery, state)
         VALUES ('${A}', 'photosynthesis', 1.50000, 'mastered');`
      );
      assert.strictEqual(failedTx.ok, false);
      assert.strictEqual(failedTx.sqlstate, '23514');
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM public.learner_evidence_events WHERE idempotency_key = 'tx_rollback_key_01';`),
        0
      );
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM public.learner_concept_mastery WHERE user_id = '${A}' AND concept_slug = 'photosynthesis';`),
        0
      );
    });

    await test('P3.6.2 server-side service_role assessment write commits evidence + mastery + revision atomically', () => {
      ok(
        db,
        su,
        `SET LOCAL ROLE service_role;
         INSERT INTO public.learner_evidence_events (user_id, concept_slug, event_type, evidence_strength, idempotency_key, question_id, server_graded)
         VALUES ('${B}', 'binary_search', 'question_correct', 'verified_assessment', 'srv_grade_b1', 'cs_bsearch_b1', true);
         INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery, state, evidence_confidence, verified_attempts, verified_correct, unique_correct_question_ids, last_verified_at)
         VALUES ('${B}', 'binary_search', 0.52000, 'developing', 0.4200, 1, 1, ARRAY['cs_bsearch_b1'], NOW())
         ON CONFLICT (user_id, concept_slug) DO UPDATE SET
           p_mastery = EXCLUDED.p_mastery, state = EXCLUDED.state, verified_attempts = EXCLUDED.verified_attempts;
         INSERT INTO public.learner_revision_schedules (user_id, concept_slug, stability_days, difficulty_factor, repetitions, last_reviewed_at, next_review_at, last_rewarded_date_utc)
         VALUES ('${B}', 'binary_search', 3.00, 4.50, 1, NOW(), NOW() + INTERVAL '3 days', CURRENT_DATE);`
      );
      assert.strictEqual(
        ok(db, asB, `SELECT state || '|' || verified_attempts FROM public.learner_concept_mastery WHERE concept_slug = 'binary_search';`)[0],
        'developing|1'
      );
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.learner_concept_mastery WHERE user_id = '${B}';`), 0);
    });

    await test('P3.6.3 deleting a user from auth.users cascades cleanly across all 5 Phase 3 learner tables', () => {
      ok(
        db,
        su,
        `INSERT INTO public.learner_evidence_events (user_id, concept_slug, event_type, evidence_strength, idempotency_key) VALUES ('${C_TEMP}', 'algebra_basics', 'lesson_started', 'weak_engagement', 'casc_ev_01');
         INSERT INTO public.learner_concept_mastery (user_id, concept_slug) VALUES ('${C_TEMP}', 'algebra_basics');
         INSERT INTO public.learner_revision_schedules (user_id, concept_slug) VALUES ('${C_TEMP}', 'algebra_basics');
         INSERT INTO public.learner_misconceptions (user_id, concept_slug, misconception_code, description, remediation_strategy) VALUES ('${C_TEMP}', 'algebra_basics', 'sample_code', 'd', 'r');
         INSERT INTO public.learner_recommendations (user_id, concept_slug, action_type, recommended_difficulty, priority_score, reason_code, explanation) VALUES ('${C_TEMP}', 'algebra_basics', 'advance_next', 'beginner', 50, 'cold_start_onboarding', 'e');`
      );
      ok(db, su, `DELETE FROM auth.users WHERE id = '${C_TEMP}';`);
      for (const tbl of [
        'learner_evidence_events',
        'learner_concept_mastery',
        'learner_revision_schedules',
        'learner_misconceptions',
        'learner_recommendations',
      ]) {
        assert.strictEqual(count(db, su, `SELECT count(*) FROM public.${tbl} WHERE user_id = '${C_TEMP}';`), 0, `orphan left in ${tbl}`);
      }
    });

    // ------------------------------------------------------------------------
    // P3.7 Migration 004 Rollback & Clean Reapplication
    // ------------------------------------------------------------------------
    console.log('\nP3.7 Migration 004 Rollback & Clean Reapplication');
    await test('P3.7.1 rollback drops all 6 Phase 3 tables, trigger & RPC while preserving Phase 0–2 tables & data', () => {
      // Seed a Phase 1 concept + Phase 2 visual asset row to verify zero collateral damage
      ok(
        db,
        su,
        `INSERT INTO public.concepts (slug, canonical_name, subject, content_origin)
         VALUES ('neural_network_basics', 'Neural Networks', 'Artificial Intelligence', 'curated')
         ON CONFLICT (slug) DO NOTHING;`
      );
      ok(
        db,
        su,
        `INSERT INTO public.xira_visual_assets (cache_key, concept_slug, lesson_id, step_id, provider, license, content_hash, validation_status)
         VALUES ('rb_keep_vis_1', 'neural_network_basics', 'nn_1', 's1', 'curated_assets', 'Curated', 'h1', 'validated');`
      );

      const rb = applySqlFile(db, 'supabase/rollback_phase3_adaptive.sql');
      assert.ok(rb.ok, `rollback failed: ${rb.error}`);

      // All 6 Phase 3 tables & RPC gone
      assert.strictEqual(
        count(
          db,
          su,
          `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND relname IN (
             'concept_prerequisites','learner_evidence_events','learner_concept_mastery',
             'learner_revision_schedules','learner_misconceptions','learner_recommendations'
           );`
        ),
        0
      );
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM pg_proc WHERE proname IN ('xp_record_engagement_evidence_v1', 'xp_prevent_prerequisite_cycle') AND pronamespace = 'public'::regnamespace;`),
        0
      );

      // Phase 0–2 data preserved 100%
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.concepts WHERE slug = 'neural_network_basics';`), 1);
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.xira_visual_assets WHERE cache_key = 'rb_keep_vis_1';`), 1);
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.profiles;`), 2);
    });

    await test('P3.7.2 Migration 004 reapplies cleanly after rollback and restores RLS, cycle trigger & RPC', () => {
      const reapply = applySqlFile(db, 'supabase/migrations/20261226_004_phase3_adaptive_mastery.sql');
      assert.ok(reapply.ok, `reapply failed: ${reapply.error}`);

      // Verify idempotent second run too!
      const reapply2 = applySqlFile(db, 'supabase/migrations/20261226_004_phase3_adaptive_mastery.sql');
      assert.ok(reapply2.ok, `idempotent reapply failed: ${reapply2.error}`);

      // Confirm RLS, RPC & cycle trigger work immediately after reapplication
      const id = ok(db, asA, `SELECT public.xp_record_engagement_evidence_v1('python_variables', 'lesson_started', 'post_reapply_01');`)[0];
      assert.ok(id && id.length > 10);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.learner_evidence_events;`), 0);
      denied(db, asA, `INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery) VALUES ('${A}', 'python_variables', 0.99);`);
      denied(db, su, `INSERT INTO public.concept_prerequisites (concept_slug, prerequisite_slug) VALUES ('x_node', 'x_node');`, ['23514']);
    });
  } finally {
    dropDatabase(server, dbName);
  }

  console.log('\n====================================================================');
  console.log(`PHASE 3 POSTGRESQL 16 SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('====================================================================');
  if (failed > 0) {
    failures.forEach((f) => console.log(` - ${f}`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * PHASE 4 — DATABASE-LEVEL RLS VERIFICATION (real PostgreSQL 16)
 *
 * Loads the real supabase/schema.sql into a real PostgreSQL server with a
 * Supabase-compatible auth shim and runs every statement AS learner A, learner B
 * or anon — the way PostgREST does (request role + JWT claims). Application code
 * is not involved: these tests prove that the DATABASE rejects cross-learner
 * access, not that the app merely hides it.
 *
 * Scope honesty: this is real PostgreSQL + the real schema, NOT hosted Supabase
 * (no GoTrue, no PostgREST, no Storage). The hosted two-user test is
 * test/phase4SupabaseLive.test.ts and needs real credentials.
 *
 * Run: npx tsx test/phase4Rls.pg.test.ts
 */

import assert from 'assert';
import {
  createDatabase,
  dropDatabase,
  ensureServer,
  pgUnavailableReason,
  runAs,
  type Actor,
  type PgTarget,
} from './support/pgRlsHarness';

const A = '0000000a-0000-4000-8000-00000000000a';
const B = '0000000b-0000-4000-8000-00000000000b';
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
  assert.ok(r.ok, `expected success, got ${r.error}`);
  return r.rows;
}

/** The statement must be REJECTED by the database (RLS / privilege), not silently succeed. */
function denied(db: PgTarget, actor: Actor, sql: string, codes = ['42501']) {
  const r = runAs(db, actor, sql);
  assert.ok(!r.ok, `expected the database to reject: ${sql}`);
  assert.ok(codes.includes(r.sqlstate || ''), `expected SQLSTATE ${codes.join('/')} got ${r.sqlstate} (${r.error})`);
}

function count(db: PgTarget, actor: Actor, sql: string): number {
  const rows = ok(db, actor, sql);
  return Number(rows[rows.length - 1]);
}

async function main() {
  console.log('==========================================================');
  console.log('PHASE 4 — REAL POSTGRESQL RLS (schema.sql + Supabase auth shim)');
  console.log('==========================================================');

  const reason = pgUnavailableReason();
  if (reason) {
    const msg = `BLOCKED: real PostgreSQL unavailable (${reason}). No RLS result is claimed.`;
    console.log(msg);
    if (process.env.XP_REQUIRE_PG === '1') process.exit(1);
    console.log('PHASE 4 RLS SUMMARY: 0 passed, 0 failed (BLOCKED)');
    return;
  }

  const server = ensureServer();
  const dbName = `xp_rls_${process.pid}`;
  const db = createDatabase(server, dbName);

  try {
    ok(db, su, `INSERT INTO auth.users (id, email) VALUES ('${A}', 'a@test.invalid'), ('${B}', 'b@test.invalid');`);

    console.log('\nR0. Schema posture');
    await test('R0.1 every public table has RLS enabled', () => {
      const rows = ok(db, su, `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity;`);
      assert.deepStrictEqual(rows, []);
    });
    await test('R0.2 learner tables have no USING(true)/WITH CHECK(true) policies (only curriculum modules SELECT)', () => {
      const rows = ok(db, su, `SELECT tablename || ':' || cmd FROM pg_policies WHERE schemaname = 'public'
        AND (qual = 'true' OR with_check = 'true') ORDER BY 1;`);
      assert.deepStrictEqual(rows, ['modules:SELECT']);
    });

    console.log('\nR1. Class sessions (classroom_sessions)');
    await test('R1.1 A can INSERT own session; INSERT attributed to B is rejected', () => {
      ok(db, asA, `INSERT INTO public.classroom_sessions (session_id, user_id, concept_id, current_stage, state_json)
        VALUES ('sess_A1', '${A}', 'periodic_table', 'INTRO', '{"ownerId":"${A}"}');`);
      denied(db, asA, `INSERT INTO public.classroom_sessions (session_id, user_id, concept_id, current_stage, state_json)
        VALUES ('sess_forged', '${B}', 'periodic_table', 'INTRO', '{}');`);
    });
    await test('R1.2 B cannot SELECT A\'s session (by id or by listing)', () => {
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.classroom_sessions WHERE session_id = 'sess_A1';`), 0);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.classroom_sessions;`), 0);
    });
    await test('R1.3 B cannot UPDATE or DELETE A\'s session (0 rows affected; row unchanged)', () => {
      assert.deepStrictEqual(ok(db, asB, `UPDATE public.classroom_sessions SET current_stage = 'PWNED' WHERE session_id = 'sess_A1' RETURNING session_id;`), []);
      assert.deepStrictEqual(ok(db, asB, `DELETE FROM public.classroom_sessions WHERE session_id = 'sess_A1' RETURNING session_id;`), []);
      assert.deepStrictEqual(ok(db, su, `SELECT current_stage FROM public.classroom_sessions WHERE session_id = 'sess_A1';`), ['INTRO']);
    });
    await test('R1.4 B cannot take over A\'s session id via upsert (ON CONFLICT) or re-assign ownership', () => {
      denied(db, asB, `INSERT INTO public.classroom_sessions (session_id, user_id, concept_id, current_stage, state_json)
        VALUES ('sess_A1', '${B}', 'periodic_table', 'INTRO', '{}')
        ON CONFLICT (session_id) DO UPDATE SET user_id = EXCLUDED.user_id, state_json = EXCLUDED.state_json;`);
      denied(db, asA, `UPDATE public.classroom_sessions SET user_id = '${B}' WHERE session_id = 'sess_A1';`);
      assert.deepStrictEqual(ok(db, su, `SELECT user_id FROM public.classroom_sessions WHERE session_id = 'sess_A1';`), [A]);
    });
    await test('R1.5 A can SELECT, UPDATE and DELETE own session; anon sees nothing', () => {
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.classroom_sessions;`), 0);
      assert.deepStrictEqual(ok(db, asA, `UPDATE public.classroom_sessions SET current_stage = 'EXPLAIN' WHERE session_id = 'sess_A1' RETURNING current_stage;`), ['EXPLAIN']);
      ok(db, asA, `INSERT INTO public.classroom_sessions (session_id, user_id, concept_id, current_stage, state_json)
        VALUES ('sess_A2', '${A}', 'calculus_derivatives', 'INTRO', '{}');`);
      assert.deepStrictEqual(ok(db, asA, `DELETE FROM public.classroom_sessions WHERE session_id = 'sess_A2' RETURNING session_id;`), ['sess_A2']);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.classroom_sessions;`), 1);
    });
    await test('R1.6 B\'s own session works for B and is invisible to A', () => {
      ok(db, asB, `INSERT INTO public.classroom_sessions (session_id, user_id, concept_id, current_stage, state_json)
        VALUES ('sess_B1', '${B}', 'polymorphism', 'INTRO', '{}');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.classroom_sessions;`), 1);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.classroom_sessions WHERE session_id = 'sess_B1';`), 0);
    });

    console.log('\nR2. Attempts (attempts, quest_attempts)');
    await test('R2.1 attempts: B cannot read A\'s; B cannot create an attempt as A', () => {
      ok(db, asA, `INSERT INTO public.attempts (user_id, correct) VALUES ('${A}', true);`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.attempts;`), 0);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.attempts;`), 1);
      denied(db, asB, `INSERT INTO public.attempts (user_id, correct) VALUES ('${A}', false);`);
      assert.deepStrictEqual(ok(db, asB, `UPDATE public.attempts SET correct = false RETURNING id;`), []);
    });
    await test('R2.2 quest_attempts: B cannot read, forge or modify A\'s', () => {
      ok(db, asA, `INSERT INTO public.quest_attempts (id, user_id, concept_id, is_correct) VALUES ('qa_A1', '${A}', 'periodic_table', true);`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.quest_attempts;`), 0);
      denied(db, asB, `INSERT INTO public.quest_attempts (id, user_id, concept_id, is_correct) VALUES ('qa_forged', '${A}', 'periodic_table', true);`);
      assert.deepStrictEqual(ok(db, asB, `UPDATE public.quest_attempts SET is_correct = false WHERE id = 'qa_A1' RETURNING id;`), []);
      assert.deepStrictEqual(ok(db, asB, `DELETE FROM public.quest_attempts WHERE id = 'qa_A1' RETURNING id;`), []);
    });

    console.log('\nR3. Notes / Xira memory, feedback, Passport, learner state');
    await test('R3.1 xira_memories (server-side learner notes/memory): owner-only', () => {
      ok(db, asA, `INSERT INTO public.xira_memories (id, user_id, concept_id, concept_name, category) VALUES ('m_A1', '${A}', 'periodic_table', 'Periodic Table', 'recurring_error');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_memories;`), 0);
      denied(db, asB, `INSERT INTO public.xira_memories (id, user_id, concept_id, concept_name, category) VALUES ('m_forged', '${A}', 'x', 'x', 'recurring_error');`);
    });
    await test('R3.2 feedback: insert-only; nobody (A, B or anon) can read anyone\'s feedback', () => {
      ok(db, asA, `INSERT INTO public.feedback (rating, body) VALUES (5, 'A private feedback');`);
      for (const actor of [asA, asB, anon]) assert.strictEqual(count(db, actor, `SELECT count(*) FROM public.feedback;`), 0);
    });
    await test('R3.3 passport_snapshots (Passport/evidence): no public read; B and anon cannot read A\'s', () => {
      ok(db, asA, `INSERT INTO public.passport_snapshots (user_id, share_id, goal_title, skills_json, overall_readiness, signature)
        VALUES ('${A}', gen_random_uuid(), 'A goal', '[]', 0.4, 'none');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.passport_snapshots;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.passport_snapshots;`), 0);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.passport_snapshots;`), 1);
    });
    await test('R3.4 learner state (profiles, learner_profile, game_state, mastery): owner-only', () => {
      // handle_new_user() already created A's and B's profile rows at sign-up.
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.profiles;`), 1);
      assert.deepStrictEqual(ok(db, asB, `UPDATE public.profiles SET display_name = 'pwned' WHERE id = '${A}' RETURNING id;`), []);
      ok(db, asA, `INSERT INTO public.game_state (user_id, xp) VALUES ('${A}', 120);`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.profiles WHERE id = '${A}';`), 0);
      assert.deepStrictEqual(ok(db, asB, `SELECT id FROM public.profiles;`), [B], 'B sees only B');
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.game_state;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.profiles;`), 0);
      denied(db, asB, `INSERT INTO public.game_state (user_id, xp) VALUES ('${A}', 999999) ON CONFLICT (user_id) DO UPDATE SET xp = EXCLUDED.xp;`);
      assert.deepStrictEqual(ok(db, su, `SELECT xp FROM public.game_state WHERE user_id = '${A}';`), ['120']);
    });
    await test('R3.5 goal skills are learner data: B and anon cannot read A\'s (public-read policy removed)', () => {
      const goal = ok(db, asA, `INSERT INTO public.goals (user_id, goal_text, title) VALUES ('${A}', 'learn chemistry', 'Chem') RETURNING id;`)[0];
      ok(db, asA, `INSERT INTO public.skills (goal_id, name) VALUES ('${goal}', 'Periodic trends');`);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.skills;`), 1);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.skills;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.skills;`), 0);
      denied(db, asB, `INSERT INTO public.skills (goal_id, name) VALUES ('${goal}', 'injected');`);
    });

    console.log('\nR4. Visual-generation jobs and telemetry');
    await test('R4.1 generation_jobs: B cannot read A\'s job or create one as A; nobody can update jobs', () => {
      const cols = ok(db, su, `SELECT string_agg(column_name, ',' ORDER BY ordinal_position) FROM information_schema.columns WHERE table_schema='public' AND table_name='generation_jobs';`)[0];
      assert.ok(cols.includes('user_id'), `generation_jobs has user_id (${cols})`);
      ok(db, asA, `INSERT INTO public.generation_jobs (job_id, user_id, concept_id, status) VALUES ('job_A1', '${A}', 'periodic_table', 'completed');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.generation_jobs;`), 0);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.generation_jobs;`), 1);
      denied(db, asB, `INSERT INTO public.generation_jobs (job_id, user_id, concept_id, status) VALUES ('job_forged', '${A}', 'x', 'queued');`);
      assert.deepStrictEqual(ok(db, asA, `UPDATE public.generation_jobs SET status = 'x' RETURNING job_id;`), []);
    });
    await test('R4.2 classroom_telemetry: a learner can no longer write telemetry attributed to another learner', () => {
      ok(db, asA, `INSERT INTO public.classroom_telemetry (session_id, user_id, event_type, concept_id, stage, timestamp) VALUES ('sess_A1', '${A}', 'x', 'periodic_table', 'INTRO', 1);`);
      denied(db, asB, `INSERT INTO public.classroom_telemetry (session_id, user_id, event_type, concept_id, stage, timestamp) VALUES ('sess_A1', '${A}', 'x', 'periodic_table', 'INTRO', 1);`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.classroom_telemetry;`), 0);
    });

    console.log('\nR5. Shared per-learner rate limit (xp_rate_limit_hit)');
    await test('R5.1 anon cannot use the limiter; learners cannot read/write the hits table directly', () => {
      denied(db, anon, `SELECT * FROM public.xp_rate_limit_hit('classroom-session', 60, 3);`);
      denied(db, asA, `SELECT count(*) FROM public.rate_limit_hits;`);
      denied(db, asA, `INSERT INTO public.rate_limit_hits (user_id, bucket) VALUES ('${B}', 'classroom-session');`);
    });
    await test('R5.2 counts are shared across connections (instances) and keyed by auth.uid()', () => {
      const hit = (actor: Actor) => ok(db, actor, `SELECT allowed FROM public.xp_rate_limit_hit('classroom-session', 60, 3);`)[0];
      // Each runAs is a separate psql process/connection, i.e. a separate "instance".
      assert.deepStrictEqual([hit(asA), hit(asA), hit(asA), hit(asA)], ['t', 't', 't', 'f']);
      assert.strictEqual(hit(asB), 't', 'B has an independent bucket; A cannot exhaust B');
      denied(db, asA, `SELECT * FROM public.xp_rate_limit_hit('bad bucket!', 60, 3);`, ['22023']);
      // Phase 0: daily (86400s) free-tier quota window is supported
      assert.strictEqual(ok(db, asA, `SELECT allowed FROM public.xp_rate_limit_hit('ai-daily-test', 86400, 2);`)[0], 't');
    });

    console.log('\nR6. Phase 0 RLS hardening (6 audit gaps)');
    await test('R6.1 handle_new_user() pins search_path = public, pg_temp', () => {
      const cfg = ok(db, su, `SELECT array_to_string(proconfig, ',') FROM pg_proc WHERE proname = 'handle_new_user' AND pronamespace = 'public'::regnamespace;`)[0];
      assert.ok(cfg && cfg.includes('search_path=public, pg_temp'), `expected pinned search_path, got: ${cfg}`);
    });
    await test('R6.2 peer_quests: authors cannot self-approve on INSERT or UPDATE; anon cannot read', () => {
      denied(db, asA, `INSERT INTO public.peer_quests (author_user_id, skill_name, prompt, options, correct_index, approved)
        VALUES ('${A}', 'AI', 'Forged?', '["A","B"]', 0, true);`);
      const qid = ok(db, asA, `INSERT INTO public.peer_quests (author_user_id, skill_name, prompt, options, correct_index, approved)
        VALUES ('${A}', 'AI', 'Draft?', '["A","B"]', 0, false) RETURNING id;`)[0];
      denied(db, asA, `UPDATE public.peer_quests SET approved = true WHERE id = '${qid}';`);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.peer_quests;`), 0);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.peer_quests;`), 0);
    });
    await test('R6.3 guild_members: non-members cannot enumerate another guild\'s roster; co-members can', () => {
      const g1 = ok(db, asA, `INSERT INTO public.guilds (name, code) VALUES ('Alpha', 'ALPHA1') RETURNING id;`)[0];
      ok(db, asA, `INSERT INTO public.guild_members (guild_id, user_id) VALUES ('${g1}', '${A}');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.guild_members WHERE guild_id = '${g1}';`), 0);
      ok(db, asB, `INSERT INTO public.guild_members (guild_id, user_id) VALUES ('${g1}', '${B}');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.guild_members WHERE guild_id = '${g1}';`), 2);
    });
    await test('R6.4 raid_sessions: cannot target unqueued victim player2_id or reassign participants', () => {
      denied(db, asA, `INSERT INTO public.raid_sessions (player1_id, player1_name, player2_id, player2_name, is_ai_partner)
        VALUES ('${A}', 'A', '${B}', 'B', false);`);
      const raidId = ok(db, asA, `INSERT INTO public.raid_sessions (player1_id, player1_name, player2_id, player2_name, is_ai_partner)
        VALUES ('${A}', 'A', '${A}', 'AI Bot', true) RETURNING id;`)[0];
      denied(db, asA, `UPDATE public.raid_sessions SET player2_id = '${B}' WHERE id = '${raidId}';`);
      assert.deepStrictEqual(ok(db, asB, `DELETE FROM public.raid_sessions WHERE id = '${raidId}' RETURNING id;`), []);
    });
    await test('R6.5 feedback: anon insert denied; oversized/invalid rating rejected; authenticated bounded insert allowed', () => {
      denied(db, anon, `INSERT INTO public.feedback (rating, body) VALUES (5, 'anon spam');`);
      denied(db, asA, `INSERT INTO public.feedback (rating, body) VALUES (99, 'bad rating');`, ['42501', '23514']);
      denied(db, asA, `INSERT INTO public.feedback (rating, body) VALUES (5, '   ');`, ['42501', '23514']);
      ok(db, asA, `INSERT INTO public.feedback (rating, body, route) VALUES (5, 'Valid authenticated feedback', '/class');`);
    });
    await test('R6.6 classroom_telemetry & generation_jobs: owner can DELETE own rows, B cannot delete A\'s', () => {
      assert.deepStrictEqual(ok(db, asB, `DELETE FROM public.classroom_telemetry WHERE user_id = '${A}' RETURNING id;`), []);
      assert.deepStrictEqual(ok(db, asB, `DELETE FROM public.generation_jobs WHERE job_id = 'job_A1' RETURNING job_id;`), []);
      assert.strictEqual(ok(db, asA, `DELETE FROM public.classroom_telemetry WHERE user_id = '${A}' RETURNING id;`).length, 1);
      assert.deepStrictEqual(ok(db, asA, `DELETE FROM public.generation_jobs WHERE job_id = 'job_A1' RETURNING job_id;`), ['job_A1']);
    });

    console.log('\nR7. Phase 1 Universal Lesson Engine RLS & Caching');
    await test('R7.1 shared generated lessons are reusable across authenticated learners; anon sees nothing', () => {
      const vid = ok(
        db,
        asA,
        `SELECT public.xp_upsert_generated_lesson(
          'photosynthesis', 'Photosynthesis', 'Biology', 'Life Sciences', 'intermediate', 'english',
          '1.0.0', 'photosynthesis:intermediate:english:1.0.0', 6,
          '{"modules":6}'::jsonb, '{"conceptSlug":"photosynthesis"}'::jsonb, '[]'::jsonb, '[]'::jsonb, '{"provider":"groq"}'::jsonb,
          ARRAY['photosynthesis', 'plant photosynthesis']
        );`
      )[0];
      assert.ok(vid && vid.length > 10, 'lesson version id created');
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.generated_lesson_versions WHERE cache_key = 'photosynthesis:intermediate:english:1.0.0';`), 1);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.generated_lesson_versions;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.concepts;`), 0);
      denied(db, anon, `SELECT public.xp_upsert_generated_lesson('x_anon','X','S','D','beginner','english','1.0.0','k',5,'{}','{}','[]','[]','{}');`);
    });
    await test('R7.2 curated concepts cannot be overwritten by generated lessons', () => {
      ok(db, su, `INSERT INTO public.concepts (slug, canonical_name, subject, content_origin) VALUES ('neural_network_basics', 'Neural Networks', 'Artificial Intelligence', 'curated') ON CONFLICT (slug) DO NOTHING;`);
      denied(
        db,
        asA,
        `SELECT public.xp_upsert_generated_lesson(
          'neural_network_basics', 'Fake NN', 'AI', 'AI', 'beginner', 'english',
          '1.0.0', 'neural_network_basics:beginner:english:1.0.0', 5,
          '{}'::jsonb, '{}'::jsonb, '[]'::jsonb, '[]'::jsonb, '{}'::jsonb
        );`
      );
    });
    await test('R7.3 private learner_lesson_progress is strictly isolated per auth.uid()', () => {
      ok(db, asA, `INSERT INTO public.learner_lesson_progress (user_id, concept_slug, current_step_index, mastery_score, notes_text) VALUES ('${A}', 'photosynthesis', 2, 65, 'A private notes');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.learner_lesson_progress;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.learner_lesson_progress;`), 0);
      denied(db, asB, `INSERT INTO public.learner_lesson_progress (user_id, concept_slug) VALUES ('${A}', 'operating_systems');`);
      assert.deepStrictEqual(ok(db, asB, `UPDATE public.learner_lesson_progress SET mastery_score = 0 WHERE concept_slug = 'photosynthesis' RETURNING id;`), []);
    });
    await test('R7.4 lesson_generation_runs enforces owner RLS and single-flight active dedup', () => {
      ok(db, asA, `INSERT INTO public.lesson_generation_runs (run_id, cache_key, concept_slug, requested_query, user_id, stage, status) VALUES ('run_A1', 'quantum_computing:intermediate:english:1.0.0', 'quantum_computing', 'Quantum Computing', '${A}', 'curriculum', 'running');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.lesson_generation_runs;`), 0);
      // Concurrent active run for same cache_key must be rejected by unique index (23505)
      denied(
        db,
        asB,
        `INSERT INTO public.lesson_generation_runs (run_id, cache_key, concept_slug, requested_query, user_id, stage, status) VALUES ('run_B1', 'quantum_computing:intermediate:english:1.0.0', 'quantum_computing', 'Quantum Computing', '${B}', 'understanding', 'running');`,
        ['23505']
      );
    });
    await test('R7.5 shared xira_explanation_cache is readable by authenticated learners and blocked for anon', () => {
      ok(db, asA, `SELECT public.xp_cache_xira_explanation('photosynthesis:step_1:why:english', 'photosynthesis', 'step_1', 'why', 'english', 'Chlorophyll absorbs red and blue wavelengths.', 'groq');`);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_explanation_cache WHERE cache_key = 'photosynthesis:step_1:why:english';`), 1);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.xira_explanation_cache;`), 0);
    });

    console.log('\nR8. Phase 2 XIRA AI Foundation RLS & Visual/Evaluation Isolation');
    await test('R8.1 xira_visual_assets: shared read for validated assets; curated_assets cannot be overwritten', () => {
      ok(db, su, `INSERT INTO public.xira_visual_assets (cache_key, concept_slug, lesson_id, step_id, provider, license, content_hash, validation_status) VALUES ('vis::neural_network_basics::m3_forward::v1', 'neural_network_basics', 'nn_1', 'm3_forward', 'curated_assets', 'Curated XPEDITION', 'hash_curated_1', 'validated');`);
      denied(
        db,
        asA,
        `SELECT public.xp_upsert_xira_visual_asset('vis::neural_network_basics::m3_forward::v1', 'neural_network_basics', 'nn_1', 'm3_forward', 'programmatic_svg', 'Generated', 'hash_fake', 'validated');`
      );
      ok(
        db,
        asA,
        `SELECT public.xp_upsert_xira_visual_asset('vis::binary_search::step_1::v1', 'binary_search', 'bs_1', 'step_1', 'programmatic_svg', 'Programmatic XIRA', 'hash_bs_1', 'validated');`
      );
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_visual_assets WHERE cache_key = 'vis::binary_search::step_1::v1';`), 1);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.xira_visual_assets;`), 0);
    });
    await test('R8.2 xira_model_evaluations: strictly isolated per evaluated_by auth.uid()', () => {
      ok(db, asA, `INSERT INTO public.xira_model_evaluations (model_id, dataset_version, split_name, metrics_json, evaluated_by) VALUES ('xira-slm-v0.1', '0.1.0', 'test', '{"score":0.83}'::jsonb, '${A}');`);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_model_evaluations;`), 1);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_model_evaluations;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.xira_model_evaluations;`), 0);
      denied(db, asB, `INSERT INTO public.xira_model_evaluations (model_id, dataset_version, split_name, metrics_json, evaluated_by) VALUES ('xira-slm-v0.1', '0.1.0', 'test', '{}'::jsonb, '${A}');`);
    });
    await test('R8.3 xira_knowledge_sources & chunks: direct writes blocked for users, anon sees 0, public OER readable by authenticated', () => {
      denied(db, asA, `INSERT INTO public.xira_knowledge_sources (id, title, publisher, subject, license) VALUES ('bad_src', 'Injected', 'User', 'CS', 'CC0');`);
      ok(db, su, `INSERT INTO public.xira_knowledge_sources (id, title, publisher, subject, license, is_public_oer) VALUES ('oer_1', 'Binary Search', 'MIT OCW', 'CS', 'CC BY-SA 4.0', true);`);
      ok(db, su, `INSERT INTO public.xira_knowledge_chunks (chunk_id, source_id, subject, content, content_hash, license) VALUES ('c1', 'oer_1', 'CS', 'Binary search halves a sorted array.', 'hash_c1', 'CC BY-SA 4.0');`);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_knowledge_chunks;`), 1);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.xira_knowledge_chunks;`), 0);
    });
  } finally {
    dropDatabase(server, dbName);
  }

  console.log('\n==========================================================');
  console.log(`PHASE 4 RLS SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('==========================================================');
  if (failed > 0) {
    failures.forEach((f) => console.log(` - ${f}`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

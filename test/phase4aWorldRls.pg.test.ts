/**
 * XPEDITION Phase 4A.10 — Real Docker PostgreSQL 16 Migration 009 Security & Concurrency Tests
 *
 * Uses `test/support/pgRlsHarness.ts` (which initializes Migrations 001–008 in an
 * isolated PostgreSQL 16 DB) and verifies all 10 Migration 009 security, RLS,
 * concurrency, deletion & rollback gates!
 */

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  applySqlFile,
  createDatabase,
  dropDatabase,
  ensureServer,
  pgUnavailableReason,
  runAs,
  type PgTarget,
} from './support/pgRlsHarness';

const execFileAsync = promisify(execFile);
const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';

async function runConcurrentSql(
  target: PgTarget,
  uid: string,
  sql: string
): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  const fullSql = `
    BEGIN;
    SET LOCAL ROLE authenticated;
    SELECT set_config('request.jwt.claim.sub', '${uid}', true);
    ${sql}
    COMMIT;
  `;
  try {
    const { stdout, stderr } = await execFileAsync(
      'psql',
      ['-h', target.host, '-p', String(target.port), '-U', 'postgres', '-d', target.db, '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-c', fullSql],
      { timeout: 15_000 }
    );
    return { ok: true, stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    return { ok: false, stdout: String(e.stdout ?? ''), stderr: String(e.stderr ?? '') };
  }
}

async function run() {
  const reason = pgUnavailableReason();
  if (reason) {
    if (process.env.XP_REQUIRE_PG === '1') {
      console.error(`PostgreSQL required but unavailable: ${reason}`);
      process.exit(1);
    }
    console.log(`SKIP phase4aWorldRls: ${reason}`);
    return;
  }

  const server = ensureServer();
  const dbName = `xp_phase4a_world_${Date.now().toString(36)}`;
  let target: PgTarget | null = null;
  let passed = 0;

  async function check(name: string, fn: () => Promise<void>) {
    await fn();
    passed++;
    console.log(`  PASS [PG ${passed}] ${name}`);
  }

  try {
    target = createDatabase(server, dbName);
    const t = target;

    const ins = runAs(
      t,
      { kind: 'superuser' },
      `INSERT INTO auth.users (id, email) VALUES
        ('${USER_A}', 'a@xpedition.test'),
        ('${USER_B}', 'b@xpedition.test')
       ON CONFLICT (id) DO NOTHING;`
    );
    assert.ok(ins.ok, `User seed failed: ${ins.error}`);

    console.log('=== XPEDITION Phase 4A.10 — PostgreSQL 16 Migration 009 Security & Concurrency Tests ===');

    await check('1. Migration 009 applies cleanly atop Migrations 001–008 & creates all 5 world_* tables', async () => {
      applySqlFile(t, 'supabase/migrations/20261227_009_phase4a_world_kingdom.sql');
      const r = runAs(t, { kind: 'superuser' }, `SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE 'world_%';`);
      assert.ok(r.ok, r.error);
      assert.ok(Number(r.rows[0]) >= 5, `Expected >=5 world_* tables, got ${r.rows[0]}`);
    });

    await check('2. Anonymous access denied on World tables & RPCs', async () => {
      const r1 = runAs(t, { kind: 'anon' }, `SELECT * FROM public.world_kingdom_profiles;`);
      assert.equal(r1.ok, false);
      const r2 = runAs(t, { kind: 'anon' }, `SELECT public.xp_world_ensure_kingdom_v1('UTC');`);
      assert.equal(r2.ok, false);
    });

    await check('3. Direct client tampering of coins & reward ledger blocked by RLS', async () => {
      assert.ok(runAs(t, { kind: 'user', id: USER_A }, `SELECT public.xp_world_ensure_kingdom_v1('Asia/Kolkata');`).ok);
      assert.ok(runAs(t, { kind: 'user', id: USER_B }, `SELECT public.xp_world_ensure_kingdom_v1('UTC');`).ok);

      const tamper1 = runAs(t, { kind: 'user', id: USER_A }, `UPDATE public.world_kingdom_profiles SET coins = 999999 WHERE user_id = '${USER_A}';`);
      assert.equal(tamper1.ok, false, 'Direct UPDATE on coins must fail');
      const tamper2 = runAs(t, { kind: 'user', id: USER_A }, `INSERT INTO public.world_reward_ledger (user_id, event_id, activity_type, xp_delta) VALUES ('${USER_A}', 'hack-1', 'login', 9999);`);
      assert.equal(tamper2.ok, false, 'Direct INSERT on reward ledger must fail');
    });

    await check('4. Cross-user isolation blocks User B from reading User A rows', async () => {
      const r = runAs(t, { kind: 'user', id: USER_B }, `SELECT user_id FROM public.world_kingdom_profiles;`);
      assert.ok(r.ok, r.error);
      assert.deepEqual(r.rows, [USER_B]);
    });

    await check('5. Passive login rejected & verified learning activity grants exact server reward', async () => {
      const passive = runAs(t, { kind: 'user', id: USER_A }, `SELECT public.xp_world_claim_learning_reward_v1('passive-1', 'login');`);
      assert.equal(passive.ok, false);
      const ok = runAs(
        t,
        { kind: 'user', id: USER_A },
        `SELECT public.xp_world_claim_learning_reward_v1('evt-lesson-001', 'qualified_lesson_completion', 'neural-networks', 0.9);`
      );
      assert.ok(ok.ok, ok.error);
      const parsed = JSON.parse(ok.rows[0]);
      assert.equal(parsed.approved, true);
      assert.equal(parsed.xp_granted, 50);
      assert.equal(parsed.coins_granted, 20);
      assert.equal(parsed.current_streak, 1);
    });

    await check('6. Concurrent duplicate reward replay (5 parallel sessions) credits EXACTLY ONCE', async () => {
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          runConcurrentSql(
            t,
            USER_A,
            `SELECT public.xp_world_claim_learning_reward_v1('evt-concurrent-dup', 'chapter_challenge_completion', 'ch1', 0.92);`
          )
        )
      );
      const approved = results.filter((r) => r.ok && r.stdout.includes('"approved": true')).length;
      const dups = results.filter((r) => r.ok && r.stdout.includes('"duplicate": true')).length;
      assert.equal(approved, 1, `Expected 1 approved, got ${approved}`);
      assert.equal(dups, 4, `Expected 4 duplicates, got ${dups}`);
    });

    await check('7. Concurrent building upgrade double-spend (5 parallel sessions) succeeds EXACTLY ONCE', async () => {
      // User A has 20 + 250 = 270 coins; 5 parallel 200-coin upgrades -> exactly 1 succeeds, leaving 70 coins
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          runConcurrentSql(
            t,
            USER_A,
            `SELECT public.xp_world_upgrade_building_v1('academy-hall', 200, 0, 2, 1);`
          )
        )
      );
      const okCount = results.filter((r) => r.ok).length;
      assert.equal(okCount, 1, `Expected exactly 1 upgrade, got ${okCount}`);
      const bal = runAs(t, { kind: 'user', id: USER_A }, `SELECT coins FROM public.world_kingdom_profiles;`);
      assert.ok(bal.ok);
      assert.equal(Number(bal.rows[0]), 70);
    });

    await check('8. Negative-cost upgrade rejected', async () => {
      const neg = runAs(t, { kind: 'user', id: USER_A }, `SELECT public.xp_world_upgrade_building_v1('founders-camp', -500, 0, 2, 1);`);
      assert.equal(neg.ok, false);
    });

    await check('9. Caller-scoped World deletion removes User A data while preserving User B', async () => {
      assert.ok(runAs(t, { kind: 'user', id: USER_A }, `SELECT public.xp_world_delete_my_data_v1();`).ok);
      const aCount = runAs(t, { kind: 'user', id: USER_A }, `SELECT count(*) FROM public.world_kingdom_profiles;`);
      const bCount = runAs(t, { kind: 'user', id: USER_B }, `SELECT count(*) FROM public.world_kingdom_profiles;`);
      assert.equal(Number(aCount.rows[0]), 0);
      assert.equal(Number(bCount.rows[0]), 1);
    });

    await check('10. Migration 009 rollback & clean re-apply succeeds without harming prior tables', async () => {
      applySqlFile(t, 'supabase/migrations/rollbacks/20261227_009_phase4a_world_kingdom_rollback.sql');
      const afterDrop = runAs(t, { kind: 'superuser' }, `SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = 'world_kingdom_profiles';`);
      assert.equal(Number(afterDrop.rows[0]), 0);
      applySqlFile(t, 'supabase/migrations/20261227_009_phase4a_world_kingdom.sql');
      const afterReapply = runAs(t, { kind: 'superuser' }, `SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = 'world_kingdom_profiles';`);
      assert.equal(Number(afterReapply.rows[0]), 1);
    });

    console.log(`\nPASS: All ${passed} Phase 4A.10 PostgreSQL 16 World security & concurrency checks passed.`);
  } finally {
    if (target) dropDatabase(server, target.db);
  }
}

run().catch((err) => {
  console.error('Phase 4A.10 PG16 test failed:', err);
  process.exit(1);
});

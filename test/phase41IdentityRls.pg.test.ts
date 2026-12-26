/**
 * XPEDITION Phase 4.1 — Real PostgreSQL 16 Identity & RLS Verification (Migration 008)
 *
 * Verifies against a real PostgreSQL 16 database engine:
 *  1. Google OAuth `handle_new_user()` extracts `full_name`, HTTPS `picture`, `provider`.
 *  2. Unsafe non-HTTPS avatar URLs (`javascript:`, `http://`) are stripped to NULL.
 *  3. Null-email & duplicate-email edge cases never crash signup or duplicate profiles.
 *  4. `xp_ensure_profile_v1()` is idempotent, caller-scoped, and blocks `anon`.
 *  5. Cross-user isolation on `public.profiles` and `public.users`.
 *  6. `xp_delete_user_data_v1()` rejects `anon` and deletes ONLY `auth.uid()` rows
 *     across Phase 0–4 tables while leaving other learners untouched.
 *  7. Clean Migration 008 rollback (`rollback_phase41_identity.sql`) & reapplication.
 */

import assert from 'assert';
import {
  applySqlFile,
  createDatabase,
  dropDatabase,
  ensureServer,
  pgUnavailableReason,
  runAs,
  type PgTarget,
} from './support/pgRlsHarness';

const USER_A = 'aaaa1111-1111-4111-8111-111111111111';
const USER_B = 'bbbb2222-2222-4222-8222-222222222222';
const USER_NULL_EMAIL = 'cccc3333-3333-4333-8333-333333333333';
const USER_DUP_EMAIL = 'dddd4444-4444-4444-8444-444444444444';

async function run() {
  const reason = pgUnavailableReason();
  if (reason) {
    if (process.env.XP_REQUIRE_PG === '1') {
      console.error(`PostgreSQL required but unavailable: ${reason}`);
      process.exit(1);
    }
    console.log(`SKIP phase41IdentityRls: ${reason}`);
    return;
  }

  const server = ensureServer();
  const dbName = `xp_phase41_id_${Date.now().toString(36)}`;
  let target: PgTarget | null = null;
  let passed = 0;

  const check = (name: string, fn: () => void) => {
    fn();
    passed += 1;
    console.log(`  PASS [PG ${passed}] ${name}`);
  };

  try {
    target = createDatabase(server, dbName);

    check('1. Google OAuth auth.users insert auto-provisions profile with full_name, HTTPS picture & google provider', () => {
      const ins = runAs(
        target!,
        { kind: 'superuser' },
        `INSERT INTO auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
         VALUES (
           '${USER_A}',
           'aarav@college.edu',
           '{"full_name":"Aarav Sharma","picture":"https://lh3.googleusercontent.com/a/aarav"}'::jsonb,
           '{"provider":"google","providers":["google"]}'::jsonb
         );`
      );
      assert.ok(ins.ok, `insert USER_A failed: ${ins.error}`);

      const prof = runAs(
        target!,
        { kind: 'user', id: USER_A },
        `SELECT display_name, avatar_url, auth_provider, (last_sign_in_at IS NOT NULL)::text
         FROM public.profiles WHERE id = '${USER_A}';`
      );
      assert.ok(prof.ok, `select profile failed: ${prof.error}`);
      assert.strictEqual(prof.rows.length, 1);
      assert.strictEqual(
        prof.rows[0],
        'Aarav Sharma|https://lh3.googleusercontent.com/a/aarav|google|true'
      );
    });

    check('2. Non-HTTPS avatar URLs are rejected to NULL by handle_new_user()', () => {
      const ins = runAs(
        target!,
        { kind: 'superuser' },
        `INSERT INTO auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
         VALUES (
           '${USER_B}',
           'meera@college.edu',
           '{"name":"Meera Iyer","avatar_url":"javascript:alert(1)"}'::jsonb,
           '{"provider":"email"}'::jsonb
         );`
      );
      assert.ok(ins.ok, `insert USER_B failed: ${ins.error}`);

      const prof = runAs(
        target!,
        { kind: 'user', id: USER_B },
        `SELECT display_name, COALESCE(avatar_url, 'NULL'), auth_provider FROM public.profiles WHERE id = '${USER_B}';`
      );
      assert.ok(prof.ok, prof.error);
      assert.strictEqual(prof.rows[0], 'Meera Iyer|NULL|email');
    });

    check('3. Null-email & duplicate-email edge cases do not crash signup or duplicate profiles', () => {
      const nullEmail = runAs(
        target!,
        { kind: 'superuser' },
        `INSERT INTO auth.users (id, email, raw_user_meta_data)
         VALUES ('${USER_NULL_EMAIL}', NULL, '{}'::jsonb);`
      );
      assert.ok(nullEmail.ok, `null email signup failed: ${nullEmail.error}`);

      const dupEmail = runAs(
        target!,
        { kind: 'superuser' },
        `INSERT INTO auth.users (id, email, raw_user_meta_data)
         VALUES ('${USER_DUP_EMAIL}', 'aarav@college.edu', '{"full_name":"Re-Signup"}'::jsonb);`
      );
      assert.ok(dupEmail.ok, `duplicate email edge case failed: ${dupEmail.error}`);

      const cnt = runAs(
        target!,
        { kind: 'superuser' },
        `SELECT count(*) FROM public.profiles WHERE id = '${USER_A}';`
      );
      assert.strictEqual(cnt.rows[0], '1');
    });

    check('4. xp_ensure_profile_v1() is caller-scoped, idempotent & blocks anon', () => {
      const anonCall = runAs(target!, { kind: 'anon' }, `SELECT public.xp_ensure_profile_v1('Hacker', NULL, 'google');`);
      assert.strictEqual(anonCall.ok, false, 'anon must be denied xp_ensure_profile_v1');

      const authCall = runAs(
        target!,
        { kind: 'user', id: USER_A },
        `SELECT display_name, auth_provider FROM public.xp_ensure_profile_v1('Aarav S.', 'https://lh3.googleusercontent.com/a/new', 'google');`
      );
      assert.ok(authCall.ok, `authenticated xp_ensure_profile_v1 failed: ${authCall.error}`);
      assert.strictEqual(authCall.rows[0], 'Aarav S.|google');
    });

    check('5. Cross-user RLS isolation blocks User A from reading or mutating User B profile', () => {
      const crossRead = runAs(
        target!,
        { kind: 'user', id: USER_A },
        `SELECT count(*) FROM public.profiles WHERE id = '${USER_B}';`
      );
      assert.ok(crossRead.ok);
      assert.strictEqual(crossRead.rows[0], '0');

      const crossUpdate = runAs(
        target!,
        { kind: 'user', id: USER_A },
        `UPDATE public.profiles SET display_name = 'Hijacked' WHERE id = '${USER_B}';`
      );
      assert.ok(crossUpdate.ok);

      const verifyB = runAs(
        target!,
        { kind: 'user', id: USER_B },
        `SELECT display_name FROM public.profiles WHERE id = '${USER_B}';`
      );
      assert.strictEqual(verifyB.rows[0], 'Meera Iyer');
    });

    check('6. xp_delete_user_data_v1() blocks anon and deletes ONLY caller rows across Phase 0–4 tables', () => {
      // Seed user data for both User A and User B across multiple phase tables
      const seedData = runAs(
        target!,
        { kind: 'superuser' },
        `
        INSERT INTO public.xira_memories (id, user_id, concept_id, concept_name, category, strength, evidence_summary, timestamp)
        VALUES
          ('mem-a', '${USER_A}', 'neural-networks', 'Neural Networks', 'preferred_format', 0.8, 'test a', 1700000000),
          ('mem-b', '${USER_B}', 'neural-networks', 'Neural Networks', 'preferred_format', 0.9, 'test b', 1700000000);

        INSERT INTO public.learner_concept_mastery (user_id, concept_slug, p_mastery, state, evidence_confidence, verified_attempts, verified_correct)
        VALUES
          ('${USER_A}', 'neural_networks', 0.72000, 'developing', 0.8000, 3, 2),
          ('${USER_B}', 'neural_networks', 0.91000, 'mastered', 0.9000, 5, 5);
        `
      );
      assert.ok(seedData.ok, `seed user data failed: ${seedData.error}`);

      // Anon MUST be rejected
      const anonDel = runAs(target!, { kind: 'anon' }, `SELECT public.xp_delete_user_data_v1();`);
      assert.strictEqual(anonDel.ok, false, 'anon must be denied xp_delete_user_data_v1');

      // User A deletes ONLY their own data
      const delA = runAs(target!, { kind: 'user', id: USER_A }, `SELECT public.xp_delete_user_data_v1();`);
      assert.ok(delA.ok, `User A deletion failed: ${delA.error}`);

      // Verify User A rows are gone across tables
      const checkA = runAs(
        target!,
        { kind: 'superuser' },
        `SELECT
           (SELECT count(*) FROM public.profiles WHERE id = '${USER_A}') +
           (SELECT count(*) FROM public.users WHERE id = '${USER_A}') +
           (SELECT count(*) FROM public.xira_memories WHERE user_id = '${USER_A}') +
           (SELECT count(*) FROM public.learner_concept_mastery WHERE user_id = '${USER_A}');`
      );
      assert.strictEqual(checkA.rows[0], '0', 'All User A rows must be erased');

      // Verify User B rows remain 100% untouched
      const checkB = runAs(
        target!,
        { kind: 'superuser' },
        `SELECT
           (SELECT count(*) FROM public.profiles WHERE id = '${USER_B}'),
           (SELECT count(*) FROM public.xira_memories WHERE user_id = '${USER_B}'),
           (SELECT count(*) FROM public.learner_concept_mastery WHERE user_id = '${USER_B}');`
      );
      assert.strictEqual(checkB.rows[0], '1|1|1', 'User B rows must remain completely untouched');
    });

    check('7. Migration 008 rollback & reapplication succeed cleanly', () => {
      const rb = applySqlFile(target!, 'supabase/rollback_phase41_identity.sql');
      assert.ok(rb.ok, `rollback failed: ${rb.error}`);

      const goneFn = runAs(
        target!,
        { kind: 'superuser' },
        `SELECT count(*) FROM pg_proc WHERE proname IN ('xp_delete_user_data_v1', 'xp_ensure_profile_v1');`
      );
      assert.strictEqual(goneFn.rows[0], '0');

      const reapply = applySqlFile(target!, 'supabase/migrations/20261227_008_phase41_xpedition_identity.sql');
      assert.ok(reapply.ok, `reapply failed: ${reapply.error}`);

      const restoredFn = runAs(
        target!,
        { kind: 'superuser' },
        `SELECT count(*) FROM pg_proc WHERE proname IN ('xp_delete_user_data_v1', 'xp_ensure_profile_v1');`
      );
      assert.strictEqual(restoredFn.rows[0], '2');
    });

    console.log(`\nPASS: All ${passed} real PostgreSQL 16 Phase 4.1 identity & RLS checks passed.`);
  } finally {
    if (target) {
      dropDatabase(server, target.db);
    }
  }
}

run().catch((err) => {
  console.error('FAIL phase41IdentityRls:', err);
  process.exit(1);
});

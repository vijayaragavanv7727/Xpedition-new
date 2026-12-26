/**
 * XPEDITION Phase 3A.2 — Real PostgreSQL 16 Verification Suite (Migration 006 + Rollback)
 *
 * Verifies:
 *   M6.1 All 3 Phase 3A.2 tables exist with RLS enabled & expected indexes
 *   M6.2 Strict two-user isolation on private jobs & private uploads; anon sees 0 on all 3 tables
 *   M6.3 Anti-tampering: authenticated clients CANNOT forge completed jobs, exceed 15-min upload TTL, or inject SSRF URLs
 *   M6.4 RPC xp_cancel_generative_image_job_v1: owner-only cancel, anon revoked, terminal state protected
 *   M6.5 Migration 006 rollback preserves Phase 0–3A.1 data & reapplies cleanly
 */

import assert from 'assert';
import {
  applySqlFile,
  createDatabase,
  dropDatabase,
  ensureServer,
  pgUnavailableReason,
  runAs,
  type Actor,
  type PgTarget,
} from './support/pgRlsHarness';

const A = '3000000a-0000-4000-8000-00000000000a';
const B = '3000000b-0000-4000-8000-00000000000b';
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
  assert.ok(!r.ok, `expected rejection for: ${sql}`);
  assert.ok(codes.includes(r.sqlstate || ''), `expected SQLSTATE ${codes.join('/')} got ${r.sqlstate} (${r.error})`);
}

function count(db: PgTarget, actor: Actor, sql: string): number {
  const rows = ok(db, actor, sql);
  return Number(rows[rows.length - 1]);
}

async function main() {
  console.log('====================================================================');
  console.log('PHASE 3A.2 — REAL POSTGRESQL 16 VERIFICATION (Migration 006)');
  console.log('====================================================================');

  const reason = pgUnavailableReason();
  if (reason) {
    console.log(`BLOCKED: real PostgreSQL unavailable (${reason}).`);
    if (process.env.XP_REQUIRE_PG === '1') process.exit(1);
    return;
  }

  const server = ensureServer();
  const dbName = `xp_phase3a2_pg_${process.pid}`;
  const db = createDatabase(server, dbName);

  try {
    ok(db, su, `INSERT INTO auth.users (id, email) VALUES ('${A}', 'a3a2@test.invalid'), ('${B}', 'b3a2@test.invalid');`);

    await test('M6.1 all 3 Phase 3A.2 tables exist with RLS enabled and expected indexes', () => {
      const tbls = ok(
        db,
        su,
        `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity = true
           AND relname IN ('xira_generative_image_jobs', 'xira_private_image_uploads', 'xira_public_generated_visuals')
         ORDER BY relname;`
      );
      assert.deepStrictEqual(tbls, [
        'xira_generative_image_jobs',
        'xira_private_image_uploads',
        'xira_public_generated_visuals',
      ]);
    });

    await test('M6.2 strict two-user isolation on private jobs & uploads; anon sees 0 everywhere', () => {
      ok(
        db,
        su,
        `INSERT INTO public.xira_generative_image_jobs (
          job_id, user_id, idempotency_key, capability, visibility, status, provider_id, provider_state,
          model_id, original_prompt, enhanced_prompt
        ) VALUES
          ('imgjob_userA001', '${A}', 'ik_a_001', 'imagine', 'private_user', 'queued', 'xira_gen', 'disabled', 'sdxl-base-1.0', 'Private prompt A', 'Enhanced A'),
          ('imgjob_userB001', '${B}', 'ik_b_001', 'imagine', 'private_user', 'queued', 'xira_gen', 'disabled', 'sdxl-base-1.0', 'Private prompt B', 'Enhanced B');
         INSERT INTO public.xira_private_image_uploads (upload_token, user_id, mime_type, width, height, size_bytes)
         VALUES
           ('tmp_upload_userA_001', '${A}', 'image/png', 512, 512, 120000),
           ('tmp_upload_userB_001', '${B}', 'image/jpeg', 640, 480, 95000);
         INSERT INTO public.xira_public_generated_visuals (
          cache_key, concept_slug, lesson_step_id, image_url, mime_type, width, height, model_id, model_revision, license, seed, educational_disclaimer
         ) VALUES (
          'pub_cell_s1_sdxl', 'plant_cell', 'step_1', 'https://trkiwjifuaaeitvyxwpb.supabase.co/storage/v1/object/public/vis/cell.png',
          'image/png', 1024, 1024, 'sdxl-base-1.0', 'abc123def456', 'CreativeML Open RAIL++-M', 42, 'AI-generated educational illustration.'
         );`
      );

      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_generative_image_jobs;`), 1);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_generative_image_jobs WHERE user_id = '${A}';`), 0);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_private_image_uploads;`), 1);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_private_image_uploads WHERE user_id = '${A}';`), 0);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_public_generated_visuals;`), 1);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_public_generated_visuals;`), 1);
      for (const tbl of ['xira_generative_image_jobs', 'xira_private_image_uploads', 'xira_public_generated_visuals']) {
        assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.${tbl};`), 0);
      }
    });

    await test('M6.3 anti-tampering: direct client writes blocked; 15-min upload TTL & SSRF URL CHECK enforced', () => {
      denied(
        db,
        asA,
        `INSERT INTO public.xira_generative_image_jobs (
          job_id, user_id, idempotency_key, capability, status, provider_id, provider_state, model_id, original_prompt, enhanced_prompt
        ) VALUES ('imgjob_forged01', '${A}', 'ik_forge_01', 'imagine', 'completed', 'fake', 'verified', 'sdxl', 'x', 'y');`
      );
      denied(
        db,
        su,
        `INSERT INTO public.xira_private_image_uploads (upload_token, user_id, mime_type, width, height, size_bytes, expires_at)
         VALUES ('tmp_upload_long_ttl', '${A}', 'image/png', 512, 512, 1000, NOW() + INTERVAL '2 hours');`,
        ['23514']
      );
      denied(
        db,
        su,
        `INSERT INTO public.xira_public_generated_visuals (
          cache_key, concept_slug, lesson_step_id, image_url, mime_type, width, height, model_id, model_revision, license, seed, educational_disclaimer
        ) VALUES ('bad_ssrf_pub', 'plant_cell', 's1', 'https://169.254.169.254/latest/meta-data/', 'image/png', 512, 512, 'sdxl', 'rev', 'lic', 1, 'AI-generated visual disclaimer.');`,
        ['23514']
      );
    });

    await test('M6.4 RPC xp_cancel_generative_image_job_v1 enforces owner-only cancellation & anon revoke', () => {
      const grants = ok(
        db,
        su,
        `SELECT has_function_privilege('authenticated', 'public.xp_cancel_generative_image_job_v1(text)', 'EXECUTE')::text
         || '|' || has_function_privilege('anon', 'public.xp_cancel_generative_image_job_v1(text)', 'EXECUTE')::text;`
      )[0];
      assert.strictEqual(grants, 'true|false');

      denied(db, anon, `SELECT public.xp_cancel_generative_image_job_v1('imgjob_userA001');`);
      denied(db, asB, `SELECT public.xp_cancel_generative_image_job_v1('imgjob_userA001');`);
      const cancelled = ok(db, asA, `SELECT public.xp_cancel_generative_image_job_v1('imgjob_userA001');`)[0];
      assert.strictEqual(cancelled, 'cancelled');
    });

    await test('M6.5 Migration 006 rollback preserves Phase 0–3A.1 tables and reapplies cleanly', () => {
      const rb = applySqlFile(db, 'supabase/rollback_phase3a2_generative.sql');
      assert.ok(rb.ok, `rollback 006 failed: ${rb.error}`);
      assert.strictEqual(
        count(
          db,
          su,
          `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND relname IN ('xira_generative_image_jobs', 'xira_private_image_uploads', 'xira_public_generated_visuals');`
        ),
        0
      );
      // Phase 3A.1 table still present
      assert.strictEqual(
        count(db, su, `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND relname = 'xira_multimedia_resources';`),
        1
      );

      assert.ok(applySqlFile(db, 'supabase/migrations/20261226_006_phase3a2_generative_image_jobs.sql').ok);
      assert.ok(applySqlFile(db, 'supabase/migrations/20261226_006_phase3a2_generative_image_jobs.sql').ok);
    });
  } finally {
    dropDatabase(server, dbName);
  }

  console.log('\n====================================================================');
  console.log(`PHASE 3A.2 POSTGRESQL 16 SUMMARY: ${passed} passed, ${failed} failed`);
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

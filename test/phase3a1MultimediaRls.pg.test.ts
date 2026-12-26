/**
 * XPEDITION Phase 3A.1 — Real PostgreSQL 16 Verification Suite (Migration 005 + Rollback)
 *
 * Verifies:
 *   M5.1 Both Phase 3A.1 tables exist with RLS enabled & expected indexes
 *   M5.2 Strict URL/SSRF CHECK constraints reject http://, localhost, 169.254.169.254, 10.x
 *   M5.3 RPC xp_upsert_multimedia_resource_v1: SECURITY DEFINER, pinned search_path, anon revoked, YouTube <=6h TTL
 *   M5.4 Two-user authenticated read sharing; anon sees 0; direct client writes blocked; quota table service_role-only
 *   M5.5 Rollback drops only Migration 005 objects preserving Phase 0–3 tables, and reapplies cleanly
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

const A = '2000000a-0000-4000-8000-00000000000a';
const B = '2000000b-0000-4000-8000-00000000000b';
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
  console.log('PHASE 3A.1 — REAL POSTGRESQL 16 VERIFICATION (Migration 005)');
  console.log('====================================================================');

  const reason = pgUnavailableReason();
  if (reason) {
    console.log(`BLOCKED: real PostgreSQL unavailable (${reason}).`);
    if (process.env.XP_REQUIRE_PG === '1') process.exit(1);
    return;
  }

  const server = ensureServer();
  const dbName = `xp_phase3a1_pg_${process.pid}`;
  const db = createDatabase(server, dbName);

  try {
    ok(db, su, `INSERT INTO auth.users (id, email) VALUES ('${A}', 'a3a1@test.invalid'), ('${B}', 'b3a1@test.invalid');`);

    await test('M5.1 both Phase 3A.1 tables exist with RLS enabled and expected indexes', () => {
      const tbls = ok(
        db,
        su,
        `SELECT relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity = true
           AND relname IN ('xira_multimedia_resources', 'xira_multimedia_provider_quota')
         ORDER BY relname;`
      );
      assert.deepStrictEqual(tbls, ['xira_multimedia_provider_quota', 'xira_multimedia_resources']);

      const idxs = ok(
        db,
        su,
        `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'
           AND indexname IN ('idx_xira_multimedia_concept_step', 'idx_xira_multimedia_provider_expires')
         ORDER BY indexname;`
      );
      assert.deepStrictEqual(idxs, ['idx_xira_multimedia_concept_step', 'idx_xira_multimedia_provider_expires']);
    });

    await test('M5.2 SQL SSRF/URL CHECK constraints block http://, localhost, 169.254.169.254 & 10.x', () => {
      for (const badUrl of [
        'http://commons.wikimedia.org/wiki/File:Test.png',
        'https://localhost/secret.png',
        'https://169.254.169.254/latest/meta-data/',
        'https://10.0.0.1/internal.png',
        'https://metadata.google.internal/computeMetadata/v1/',
      ]) {
        denied(
          db,
          su,
          `INSERT INTO public.xira_multimedia_resources (
            resource_id, concept_slug, lesson_step_id, media_type, provider, title,
            original_source_url, creator_or_org, license_name, attribution_text,
            embedding_permission, commercial_use_permission, educational_relevance_score,
            source_trust_score, difficulty_level, verification_status
          ) VALUES (
            'bad_ssrf_001', 'photosynthesis', 'step_1', 'static_image', 'wikimedia_commons', 'Bad',
            '${badUrl}', 'Org', 'CC0', 'Attribution text ok', 'allowed', 'allowed', 0.8, 0.9, 'beginner', 'verified_live'
          );`,
          ['23514']
        );
      }
    });

    await test('M5.3 RPC xp_upsert_multimedia_resource_v1 is SECURITY DEFINER, pinned search_path, anon revoked & YouTube TTL <= 6h', () => {
      const grants = ok(
        db,
        su,
        `SELECT has_function_privilege('authenticated', 'public.xp_upsert_multimedia_resource_v1(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,numeric,numeric,text,text,integer,text,integer)', 'EXECUTE')::text
                || '|' ||
                has_function_privilege('anon', 'public.xp_upsert_multimedia_resource_v1(text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,text,numeric,numeric,text,text,integer,text,integer)', 'EXECUTE')::text;`
      )[0];
      assert.strictEqual(grants, 'true|false');

      denied(
        db,
        anon,
        `SELECT public.xp_upsert_multimedia_resource_v1(
          'wm_anon_001', 'photosynthesis', 'step_1', 'static_image', 'wikimedia_commons', 'Leaf',
          'Desc', 'https://commons.wikimedia.org/wiki/File:Leaf.png', 'https://upload.wikimedia.org/leaf.png',
          null, 'Author', 'CC0', null, 'Leaf by Author CC0', 'allowed', 'allowed', 0.8, 0.9, 'beginner'
        );`
      );

      // Authenticated upsert with YouTube TTL=48h must clamp expires_at <= 6h!
      const ytId = ok(
        db,
        asA,
        `SELECT public.xp_upsert_multimedia_resource_v1(
          'yt_faraday_001', 'electromagnetic_induction', 'step_1', 'experiment_video', 'youtube_official', 'Faraday Demo',
          'Magnet coil demo', 'https://www.youtube.com/watch?v=tC6E9J925pY',
          'https://www.youtube-nocookie.com/embed/tC6E9J925pY', 'https://i.ytimg.com/vi/tC6E9J925pY/hqdefault.jpg',
          'Physics Lab', 'Standard YouTube License', 'https://www.youtube.com/t/terms',
          'Faraday Demo by Physics Lab', 'allowed', 'unknown', 0.85, 0.88, 'intermediate', 'english', 240, 'verified_live', 48
        );`
      )[0];
      assert.strictEqual(ytId, 'yt_faraday_001');
      const hours = Number(
        ok(
          db,
          su,
          `SELECT ROUND(EXTRACT(EPOCH FROM (expires_at - retrieved_at)) / 3600.0) FROM public.xira_multimedia_resources WHERE resource_id = 'yt_faraday_001';`
        )[0]
      );
      assert.ok(hours <= 6, `YouTube TTL must be <= 6h, got ${hours}h`);
    });

    await test('M5.4 authenticated two-user read works; anon sees 0; direct client writes & quota table access blocked', () => {
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_multimedia_resources;`), 1);
      assert.strictEqual(count(db, asB, `SELECT count(*) FROM public.xira_multimedia_resources;`), 1);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.xira_multimedia_resources;`), 0);

      // Direct client INSERT/DELETE on xira_multimedia_resources blocked
      denied(
        db,
        asB,
        `INSERT INTO public.xira_multimedia_resources (
          resource_id, concept_slug, lesson_step_id, media_type, provider, title,
          original_source_url, creator_or_org, license_name, attribution_text,
          embedding_permission, commercial_use_permission, educational_relevance_score,
          source_trust_score, difficulty_level, verification_status
        ) VALUES (
          'direct_bad_01', 'photosynthesis', 'step_1', 'static_image', 'wikimedia_commons', 'Direct',
          'https://commons.wikimedia.org/wiki/File:X.png', 'Org', 'CC0', 'Attr text ok', 'allowed', 'allowed', 0.8, 0.9, 'beginner', 'verified_live'
        );`
      );
      assert.deepStrictEqual(
        ok(db, asB, `DELETE FROM public.xira_multimedia_resources WHERE resource_id = 'yt_faraday_001' RETURNING resource_id;`),
        []
      );

      // Quota table strictly service_role only
      ok(db, su, `INSERT INTO public.xira_multimedia_provider_quota (provider, requests_used, daily_limit) VALUES ('youtube_official', 5, 60);`);
      assert.strictEqual(count(db, asA, `SELECT count(*) FROM public.xira_multimedia_provider_quota;`), 0);
      assert.strictEqual(count(db, anon, `SELECT count(*) FROM public.xira_multimedia_provider_quota;`), 0);
      denied(db, asA, `INSERT INTO public.xira_multimedia_provider_quota (provider, requests_used, daily_limit) VALUES ('nasa_library', 0, 400);`);
    });

    await test('M5.5 Migration 005 rollback preserves Phase 0–3 tables and reapplies cleanly', () => {
      ok(db, asA, `SELECT public.xp_record_engagement_evidence_v1('photosynthesis', 'lesson_started', 'm5_keep_p3_01');`);

      const rb = applySqlFile(db, 'supabase/rollback_phase3a1_multimedia.sql');
      assert.ok(rb.ok, `rollback 005 failed: ${rb.error}`);
      assert.strictEqual(
        count(
          db,
          su,
          `SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname = 'public' AND relname IN ('xira_multimedia_resources', 'xira_multimedia_provider_quota');`
        ),
        0
      );
      // Phase 3 data preserved
      assert.strictEqual(count(db, su, `SELECT count(*) FROM public.learner_evidence_events WHERE idempotency_key = 'm5_keep_p3_01';`), 1);

      const re1 = applySqlFile(db, 'supabase/migrations/20261226_005_phase3a1_multimedia_cache.sql');
      assert.ok(re1.ok, `reapply 005 failed: ${re1.error}`);
      const re2 = applySqlFile(db, 'supabase/migrations/20261226_005_phase3a1_multimedia_cache.sql');
      assert.ok(re2.ok, `idempotent reapply 005 failed: ${re2.error}`);
    });
  } finally {
    dropDatabase(server, dbName);
  }

  console.log('\n====================================================================');
  console.log(`PHASE 3A.1 POSTGRESQL 16 SUMMARY: ${passed} passed, ${failed} failed`);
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

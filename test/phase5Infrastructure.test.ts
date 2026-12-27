import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('Phase 5 — Infrastructure, Security, Health & DR Verification', () => {
  it('Migration 007 guards optional legacy classroom_sessions index creation with to_regclass', () => {
    const sql = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/20261227_007_phase4_performance_indexes.sql'),
      'utf8'
    );
    assert.match(sql, /to_regclass\('public\.classroom_sessions'\)/i);
  });

  it('Migration 011 blocks direct anon table enumeration and exposes hardened exact-token RPC', () => {
    const upSql = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/011_passport_public_sharing.sql'),
      'utf8'
    );
    const downSql = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/011_passport_public_sharing_rollback.sql'),
      'utf8'
    );
    assert.match(upSql, /REVOKE ALL ON public\.passport_public_shares FROM anon/i);
    assert.match(upSql, /CREATE OR REPLACE FUNCTION public\.get_public_passport_by_token/i);
    assert.match(upSql, /SET search_path = public/i);
    assert.match(upSql, /GRANT EXECUTE ON FUNCTION public\.get_public_passport_by_token\(TEXT\) TO anon, authenticated/i);
    assert.match(downSql, /DROP FUNCTION IF EXISTS public\.get_public_passport_by_token/i);
  });

  it('/api/passport/public enforces no-store cache headers, noindex, and RPC lookup', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/api/passport/public/route.ts'), 'utf8');
    assert.match(src, /no-store/);
    assert.match(src, /noindex, nofollow/);
    assert.match(src, /get_public_passport_by_token/);
    assert.ok(!src.includes('public, max-age='), 'Must not cache public passport responses across revocations');
  });

  it('/api/health separates liveness and readiness without exposing secrets or calling paid APIs', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app/api/health/route.ts'), 'utf8');
    assert.match(src, /liveness:\s*'ok'/);
    assert.match(src, /readiness:\s*overallStatus/);
    assert.match(src, /services\.costGuardrails/);
    assert.match(src, /services\.aiProviders/);
    assert.ok(!src.includes('api.groq.com'), 'Health check must never make quota-consuming AI requests');
  });

  it('Phase 5 Capacity Model & Disaster Recovery Runbook exists and covers 100–10,000 students', () => {
    const doc = fs.readFileSync(path.join(ROOT, 'docs/PHASE_5_INFRASTRUCTURE_AND_DR_PLAN.md'), 'utf8');
    assert.match(doc, /100/);
    assert.match(doc, /10,000/);
    assert.match(doc, /pg_dump/);
    assert.match(doc, /Vercel Hobby/);
  });
});

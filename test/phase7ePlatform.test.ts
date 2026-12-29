/**
 * XPEDITION Phase 7E — Non-Course Platform Hardening Verification Suite
 *
 * Verifies:
 *   1. Genuine SQLite3 WASM (`sql.js`) DDL/DML/JOIN/GROUP BY & DB reset
 *   2. Pyodide WASM worker bridge security blocklist & honest runtime label
 *   3. Adaptive Classroom topic router edge cases (DBMS & SQL, DSA, C++, C#, Unicode, XSS/SQLi)
 *   4. Server-authoritative Premium Entitlements (Free/Grant/Expiry/Idempotency/Revoke/paymentsEnabled=false)
 *   5. Campus Ambassador course-completion eligibility prerequisite preservation
 *   6. User-scoped Cloud Sync queue idempotency & zero-leak logout purge
 */

import assert from 'node:assert/strict';
import {
  resetSqliteDatabase,
  runPyodideWasm,
  runSqliteWasm,
} from '../lib/codelab/wasmRuntimes';
import { resolveTopicRoute } from '../lib/concepts/topicRouter';
import {
  createAuthorizedGrant,
  resolveUserEntitlements,
  revokeEntitlementGrant,
  type EntitlementGrantRecord,
} from '../lib/entitlements/entitlementEngine';
import {
  evaluateAmbassadorEligibility,
  getAmbassadorEligibilityConfig,
} from '../lib/ambassadors/ambassadorEngine';
import {
  enqueueUserSyncItem,
  getSyncQueueKey,
  purgeAllUserScopedLocalData,
} from '../lib/persistence/syncHealth';

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error('       ', err instanceof Error ? err.message : err);
  }
}

async function main() {
  console.log('\n=== XPEDITION Phase 7E Platform Verification Suite ===\n');

  // 1. Genuine SQLite3 WASM JOIN + GROUP BY + DDL + Reset
  await runTest('SQLite3 WASM (sql.js): executes genuine JOIN, GROUP BY, CREATE TABLE & reset', async () => {
    resetSqliteDatabase();
    const joinRes = await runSqliteWasm(`
      SELECT s.name, COUNT(e.course_id) AS course_count
      FROM students s
      JOIN enrollments e ON s.id = e.student_id
      GROUP BY s.name
      ORDER BY course_count DESC, s.name ASC;
    `);
    assert.equal(joinRes.ok, true, joinRes.stderr || '');
    assert.equal(joinRes.runtimeLabel, 'SQLite3 WASM (sql.js)');
    assert.ok(joinRes.sqlRows && joinRes.sqlRows.length >= 3, 'Expected joined aggregate rows');

    const ddlRes = await runSqliteWasm(`
      CREATE TABLE temp_scores (id INTEGER PRIMARY KEY, val INTEGER);
      INSERT INTO temp_scores VALUES (1, 99);
      SELECT val FROM temp_scores WHERE id = 1;
    `);
    assert.equal(ddlRes.ok, true, ddlRes.stderr || '');
    assert.equal(ddlRes.sqlRows?.[0]?.val, 99);

    resetSqliteDatabase();
    const afterReset = await runSqliteWasm('SELECT * FROM temp_scores;');
    assert.equal(afterReset.ok, false, 'Reset should cleanly discard temporary tables');
  });

  // 2. Pyodide WASM bridge security blocklist & honest runtime label
  await runTest('Pyodide WASM bridge: blocks browser DOM bridge & reports honest runtime label', async () => {
    const blocked = await runPyodideWasm('import js\njs.window.alert(1)');
    assert.equal(blocked.ok, false);
    assert.match(blocked.stderr || '', /blocked|sandbox/i);

    const ok = await runPyodideWasm('print(6 * 7)');
    assert.equal(ok.ok, true, ok.stderr || '');
    assert.equal(ok.stdout.join('\n').trim(), '42');
    assert.ok(ok.runtimeLabel.length > 0);
  });

  // 3. Universal Classroom Topic Router Edge Cases
  await runTest('Classroom Topic Router: supports DBMS & SQL, DSA, C++, C#, Unicode & rejects XSS/SQLi', () => {
    const validTopics = [
      'DBMS & SQL',
      'Data Structures & Algorithms',
      'C++',
      'C#',
      'Neural Networks (Backpropagation)',
      'Photosynthesis — Light Reactions',
    ];
    for (const topic of validTopics) {
      const r = resolveTopicRoute(topic);
      assert.equal(r.valid, true, `Expected valid route for "${topic}"`);
    }

    const unsafeTopics = ['<script>alert(1)</script>', 'foo; DROP TABLE users;', '../../etc/passwd', ''];
    for (const bad of unsafeTopics) {
      const r = resolveTopicRoute(bad);
      assert.equal(r.valid, false, `Expected rejected route for "${bad}"`);
    }
  });

  // 4. Server-Authoritative Premium Entitlements (Zero Real Payments)
  await runTest('Premium Entitlements: Free default, grant, idempotency, expiry, revoke, paymentsEnabled=false', () => {
    const grants: EntitlementGrantRecord[] = [];
    const freeRes = resolveUserEntitlements('u1', grants);
    assert.equal(freeRes.activeTier, 'free');
    assert.equal(freeRes.isPremiumActive, false);
    assert.equal(freeRes.paymentsEnabled, false);
    assert.equal(freeRes.features.code_lab_wasm, true);
    assert.equal(freeRes.features.xira_extended_context, false);

    const g1 = createAuthorizedGrant({
      userId: 'u1',
      tier: 'ambassador_reward',
      source: 'ambassador_milestone',
      grantedBy: 'admin@xpedition.edu',
      reason: 'Verified Campus Ambassador reward',
      durationDays: 30,
      idempotencyKey: 'amb-reward-u1-2026',
      existingGrants: grants,
    });
    assert.equal(g1.ok, true);
    if (!g1.ok) return;
    grants.push(g1.grant);

    // Replay returns deduplicated grant
    const dup = createAuthorizedGrant({
      userId: 'u1',
      tier: 'ambassador_reward',
      source: 'ambassador_milestone',
      grantedBy: 'admin@xpedition.edu',
      reason: 'Duplicate attempt',
      durationDays: 30,
      idempotencyKey: 'amb-reward-u1-2026',
      existingGrants: grants,
    });
    assert.equal(dup.ok, true);
    if (dup.ok) assert.equal(dup.deduplicated, true);

    const active = resolveUserEntitlements('u1', grants);
    assert.equal(active.isPremiumActive, true);
    assert.equal(active.features.xira_extended_context, true);
    assert.equal(active.paymentsEnabled, false);

    // Expiration check (31 days in the future)
    const futureMs = Date.now() + 31 * 86400_000;
    const expired = resolveUserEntitlements('u1', grants, futureMs);
    assert.equal(expired.isPremiumActive, false);

    // Revocation check
    const revoked = revokeEntitlementGrant(g1.grant, 'Audit revocation');
    const afterRevoke = resolveUserEntitlements('u1', [revoked]);
    assert.equal(afterRevoke.isPremiumActive, false);
  });

  // 5. Campus Ambassador Eligibility Prerequisite Preservation
  await runTest('Campus Ambassador Eligibility: preserves planned course-completion prerequisite', () => {
    const cfg = getAmbassadorEligibilityConfig();
    assert.equal(cfg.requireCourseCompletion, true);

    // Even with 5 referrals, missing course completion keeps activation ineligible
    const blocked = evaluateAmbassadorEligibility({ completedCourseCount: 0, verifiedReferralCount: 5 });
    assert.equal(blocked.eligibleForActivation, false);
    assert.ok(blocked.unmetRequirements.some((r) => /course/i.test(r)));

    // Isolated fixture meeting both criteria
    const eligible = evaluateAmbassadorEligibility({ completedCourseCount: 1, verifiedReferralCount: 5 });
    assert.equal(eligible.eligibleForActivation, true);
  });

  // 6. User-Scoped Cloud Sync Queue & Zero-Leak Logout Purge
  await runTest('Cloud Sync Hygiene: deduplicates by idempotencyKey & purges all user keys on logout', () => {
    const mem = new Map<string, string>();
    const mockStorage = {
      get length() {
        return mem.size;
      },
      key: (i: number) => Array.from(mem.keys())[i] ?? null,
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    };

    enqueueUserSyncItem(mockStorage, {
      id: 's1',
      userId: 'userA',
      domain: 'classroom',
      endpoint: '/api/user/state',
      payload: { progress: 50 },
      idempotencyKey: 'class-nn-step2',
    });
    enqueueUserSyncItem(mockStorage, {
      id: 's2',
      userId: 'userA',
      domain: 'classroom',
      endpoint: '/api/user/state',
      payload: { progress: 60 },
      idempotencyKey: 'class-nn-step2',
    });
    const stored = JSON.parse(mockStorage.getItem(getSyncQueueKey('userA')) || '[]');
    assert.equal(stored.length, 1, 'Duplicate idempotencyKey should deduplicate');
    assert.equal(stored[0].payload.progress, 60);

    mockStorage.setItem('xp_cert_123', '{}');
    mockStorage.setItem('non_user_theme_pref', 'nature');
    const removed = purgeAllUserScopedLocalData(mockStorage);
    assert.equal(removed, 2);
    assert.equal(mockStorage.getItem('non_user_theme_pref'), 'nature');
    assert.equal(mockStorage.getItem(getSyncQueueKey('userA')), null);
  });

  console.log(`\nPhase 7E Suite Result: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

main();

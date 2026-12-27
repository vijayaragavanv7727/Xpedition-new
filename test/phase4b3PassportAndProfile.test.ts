import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { derivePublicXpeditionId } from '../lib/identity/studentProfileStore';
import { buildPassport2Data, deriveExplorerRank } from '../lib/passport/passport2Model';
import { generateQrMatrix } from '../lib/passport/qrSvgGenerator';
import { passportFixture } from './fixtures/passportLearner';
import type { UserStoreData } from '../lib/store';

const ROOT = process.cwd();
const NOW = Date.now();

describe('Phase 4B.3 — Unified Identity & XPEDITION ID', () => {
  it('derives deterministic public XPEDITION ID that never exposes raw UUID', () => {
    const rawUuid = '550e8400-e29b-41d4-a716-446655440000';
    const idA = derivePublicXpeditionId(rawUuid);
    const idB = derivePublicXpeditionId(rawUuid);

    assert.equal(idA, idB, 'XPEDITION ID must be deterministic');
    assert.match(idA, /^XP\d{6}$/, 'XPEDITION ID must match XP###### format');
    assert.ok(!idA.includes('550e8400'), 'XPEDITION ID must never expose raw UUID');
  });

  it('derives honest explorer rank tiers from real level and mastery', () => {
    assert.equal(deriveExplorerRank(1, 0), 'Initiate Explorer');
    assert.equal(deriveExplorerRank(2, 1), 'Explorer');
    assert.equal(deriveExplorerRank(5, 4), 'Voyager');
    assert.equal(deriveExplorerRank(10, 8), 'Pathfinder');
    assert.equal(deriveExplorerRank(15, 12), 'Grand Scholar');
  });
});

describe('Phase 4B.3 — Passport 2.0 Model Integrity (No Fabricated Progress)', () => {
  it('renders honest zero state for a brand-new student', () => {
    const emptyStore = passportFixture(NOW, false) as unknown as UserStoreData;
    const data = buildPassport2Data(emptyStore, '2026-12-27T00:00:00.000Z', NOW);

    assert.equal(data.base.xp, 0);
    assert.equal(data.base.level, 1);
    assert.equal(data.masteredCount, 0);
    assert.equal(data.inProgressCount, 0);
    assert.equal(data.visas.filter((v) => v.status === 'earned').length, 0);
    assert.equal(data.earnedAchievementCount, 0);
    assert.equal(data.base.streak, 0);
    assert.equal(data.visas.length, 8);
    assert.equal(data.passportSkillDna.length, 6);
    assert.equal(data.profileSkillDna.length, 6);
    for (const axis of data.passportSkillDna) {
      assert.equal(axis.value, 0, `Brand-new student ${axis.axis} must be 0%`);
    }
    assert.ok(
      data.timeline.length >= 1 && data.timeline.every((ev) => ev.kind === 'joined'),
      'New student timeline should only show genuine joined milestone'
    );
  });

  it('reflects real earned progress, visas, XP, and achievements for an active student', () => {
    const fullStore = passportFixture(NOW, true) as unknown as UserStoreData;
    const data = buildPassport2Data(fullStore, '2026-12-01T00:00:00.000Z', NOW);

    assert.ok(data.base.xp > 0, 'Active student should have real computed XP');
    assert.ok(data.masteredCount >= 1, 'Active student should have mastered concepts');
    assert.ok(
      data.visas.some((v) => v.status === 'earned' || v.status === 'in_progress'),
      'Active student should have at least 1 earned or in-progress visa'
    );
    assert.ok(
      data.earnedAchievementCount >= 1,
      'Active student should have earned genuine achievements'
    );
    assert.ok(
      data.passportSkillDna.some((a) => a.value > 0),
      'Active student Skill DNA should reflect real mastery'
    );
  });
});

describe('Phase 4B.3 — ISO/IEC 18004 Scannable QR Generator', () => {
  it('generates a valid square QR matrix with intact 7x7 finder patterns', () => {
    const url = 'https://xpedition-new.vercel.app/passport/xp_pub_0123456789abcdef01234567';
    const modules = generateQrMatrix(url);
    const size = modules.length;

    assert.ok(size >= 21 && (size - 21) % 4 === 0, 'QR size must be 21 + 4*(v-1)');
    assert.equal(modules[0].length, size);

    // Top-left 7x7 finder outer border must be dark (true)
    for (let i = 0; i < 7; i++) {
      assert.equal(modules[0][i], true);
      assert.equal(modules[6][i], true);
      assert.equal(modules[i][0], true);
      assert.equal(modules[i][6], true);
    }
    // Center 3x3 of top-left finder must be dark
    assert.equal(modules[3][3], true);
    // Inner white ring at (1,1)
    assert.equal(modules[1][1], false);
  });
});

describe('Phase 4B.3 — Security, Privacy & Migration 011 Verification', () => {
  it('Migration 011 enforces RLS, owner-only writes, active-only public reads, and xp_pub_ token constraint', () => {
    const upPath = path.join(ROOT, 'supabase/migrations/011_passport_public_sharing.sql');
    const downPath = path.join(ROOT, 'supabase/migrations/011_passport_public_sharing_rollback.sql');

    assert.ok(fs.existsSync(upPath), 'Migration 011 SQL must exist');
    assert.ok(fs.existsSync(downPath), 'Migration 011 rollback SQL must exist');

    const upSql = fs.readFileSync(upPath, 'utf8');
    const downSql = fs.readFileSync(downPath, 'utf8');

    assert.match(upSql, /ENABLE ROW LEVEL SECURITY/i);
    assert.match(upSql, /auth\.uid\(\)\s*=\s*user_id/i);
    assert.match(upSql, /REVOKE ALL ON public\.passport_public_shares FROM anon/i);
    assert.match(upSql, /get_public_passport_by_token/i);
    assert.match(upSql, /xp_pub_/i);
    assert.match(downSql, /DROP TABLE IF EXISTS public\.passport_public_shares/i);
  });

  it('Public passport API route enforces fail-closed auth on POST and strips sensitive fields', () => {
    const routePath = path.join(ROOT, 'app/api/passport/public/route.ts');
    assert.ok(fs.existsSync(routePath), 'Public passport API route must exist');

    const src = fs.readFileSync(routePath, 'utf8');
    assert.match(src, /requireServerAuth/, 'POST must enforce fail-closed server auth');
    assert.match(src, /xp_pub_/, 'Token validation must require xp_pub_ prefix');
    assert.match(src, /status:\s*404/, 'Private or invalid tokens must return 404');
    assert.ok(!src.includes('email:'), 'Public snapshot must not include email field');
    assert.ok(!src.includes('notes:'), 'Public snapshot must not include private notes');
  });
});

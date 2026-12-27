import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolveEffectiveGlassQuality,
  GLASS_QUALITY_STORAGE_KEY,
} from '../lib/ui/glassQuality';

const ROOT = process.cwd();

describe('Phase 4B.4 — Global Mirror-Glass Design System & Adaptive Degradation', () => {
  it('defines all 5 standardized glass surface variants and accessibility fallbacks in globals.css', () => {
    const css = fs.readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8');

    for (const cls of [
      '.xp-glass-clear',
      '.xp-glass-frosted',
      '.xp-glass-dense',
      '.xp-glass-elevated',
      '.xp-glass-solid',
      '.xp-glass-nav',
      '.xp-glass-input',
      '.xp-glass-btn',
      '.xp-glass-world-hud',
    ]) {
      assert.ok(css.includes(cls), `Missing glass utility class: ${cls}`);
    }

    assert.match(css, /data-glass-quality='reduced'/, 'Must support reduced glass quality mode');
    assert.match(css, /data-glass-quality='solid'/, 'Must support solid glass quality fallback');
    assert.match(css, /@supports not/, 'Must include @supports fallback for unsupported backdrop-filter');
    assert.match(css, /prefers-reduced-transparency:\s*reduce/, 'Must respect prefers-reduced-transparency');
  });

  it('resolves explicit solid preference safely in non-browser environment', () => {
    assert.equal(GLASS_QUALITY_STORAGE_KEY, 'xp_glass_quality_pref_v1');
    assert.equal(resolveEffectiveGlassQuality('solid'), 'solid');
    assert.equal(resolveEffectiveGlassQuality('auto'), 'full');
  });

  it('keeps 3D World HUD free of GPU-heavy backdrop-blur over the WebGL canvas', () => {
    const worldHud = fs.readFileSync(path.join(ROOT, 'components/world3d/WorldHudPanels.tsx'), 'utf8');
    assert.ok(
      !worldHud.includes('backdrop-blur-md'),
      'WorldHudPanels must not apply GPU-heavy backdrop-blur-md over the 3D WebGL canvas'
    );
  });

  it('mounts GlassQualityInitializer in RootLayout for global coverage', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'app/layout.tsx'), 'utf8');
    assert.match(layout, /GlassQualityInitializer/);
  });
});

describe('Phase 4B.5 — XIRA Streaming Reliability & Timeout Budget', () => {
  it('enforces bounded 28s total provider deadline and early auth-error exit in /api/xira/workspace/chat', () => {
    const route = fs.readFileSync(path.join(ROOT, 'app/api/xira/workspace/chat/route.ts'), 'utf8');
    assert.match(route, /providerDeadlineMs\s*=\s*Date\.now\(\)\s*\+\s*28000/);
    assert.match(route, /res\.status === 401 \|\| res\.status === 403/);
    assert.match(route, /Math\.min\(9000,/);
  });

  it('implements offline guard, bounded timeout, and single automatic retry in XiraUnifiedWorkspace', () => {
    const ui = fs.readFileSync(path.join(ROOT, 'components/xira/XiraUnifiedWorkspace.tsx'), 'utf8');
    assert.match(ui, /navigator\.onLine === false/);
    assert.match(ui, /36000/);
    assert.match(ui, /executeRequest\(\)/);
  });
});

describe('Phase 4B.5 — Complete Database Migration Inventory (001–011)', () => {
  it('verifies all 11 sequential migrations and required rollback scripts exist locally', () => {
    const migDir = path.join(ROOT, 'supabase/migrations');
    const files = fs.readdirSync(migDir);

    const required = [
      '20261220_001_phase0_rls_hardening.sql',
      '20261220_002_phase1_universal_lessons.sql',
      '20261220_003_phase2_xira_foundation.sql',
      '20261226_004_phase3_adaptive_mastery.sql',
      '20261226_005_phase3a1_multimedia_cache.sql',
      '20261226_006_phase3a2_generative_image_jobs.sql',
      '20261227_007_phase4_performance_indexes.sql',
      '20261227_008_phase41_xpedition_identity.sql',
      '20261227_009_phase4a_world_kingdom.sql',
      '20261227_010_phase4b1_xira_workspace.sql',
      '20261227_010_phase4b1_xira_workspace.rollback.sql',
      '011_passport_public_sharing.sql',
      '011_passport_public_sharing_rollback.sql',
    ];

    for (const f of required) {
      assert.ok(files.includes(f), `Expected migration file missing: ${f}`);
    }
  });
});

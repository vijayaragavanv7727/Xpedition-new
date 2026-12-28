import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APPEARANCE_THEME_OPTIONS,
  APPEARANCE_THEME_INIT_SCRIPT,
  isValidAppearanceTheme,
  resolveEffectiveAppearanceTheme,
} from '../lib/ui/appearanceTheme';
import { deriveConversationTitle } from '../lib/xira/workspace/conversationStore';

const ROOT = process.cwd();

describe('Phase 5 Final — 5 Appearance Themes & Zero-FOUC Initialization', () => {
  it('supports all 5 required themes and validates safely', () => {
    const ids = APPEARANCE_THEME_OPTIONS.map((o) => o.id);
    assert.deepEqual(ids, ['nature', 'midnight', 'ocean', 'amoled', 'system']);
    assert.equal(isValidAppearanceTheme('nature'), true);
    assert.equal(isValidAppearanceTheme('midnight'), true);
    assert.equal(isValidAppearanceTheme('ocean'), true);
    assert.equal(isValidAppearanceTheme('amoled'), true);
    assert.equal(isValidAppearanceTheme('system'), true);
    assert.equal(isValidAppearanceTheme('neon-invalid'), false);
    assert.equal(resolveEffectiveAppearanceTheme('amoled'), 'amoled');
    assert.equal(resolveEffectiveAppearanceTheme('ocean'), 'ocean');
  });

  it('embeds synchronous zero-FOUC theme script in RootLayout and defines CSS rules for all themes', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'app/layout.tsx'), 'utf8');
    const css = fs.readFileSync(path.join(ROOT, 'app/globals.css'), 'utf8');
    assert.match(layout, /APPEARANCE_THEME_INIT_SCRIPT/);
    assert.match(APPEARANCE_THEME_INIT_SCRIPT, /data-theme/);
    assert.match(css, /html\[data-theme='ocean'\]/);
    assert.match(css, /html\[data-theme='midnight'\]/);
    assert.match(css, /html\[data-theme='amoled'\]/);
    assert.match(css, /\[data-testid='oer-verified-image'\]/, 'Must keep scientific diagrams readable on white canvas in dark modes');
  });
});

describe('Phase 5 Final — XIRA Conversation Management & Cross-User Isolation', () => {
  it('derives clean automatic conversation titles', () => {
    assert.equal(deriveConversationTitle('   '), 'New Chat');
    assert.equal(deriveConversationTitle('Explain backpropagation'), 'Explain backpropagation');
    assert.ok(deriveConversationTitle('A'.repeat(60)).endsWith('…'));
  });

  it('/api/xira/workspace/conversations enforces fail-closed auth, owner scoping, and explicit DELETE_ALL confirmation', () => {
    const route = fs.readFileSync(path.join(ROOT, 'app/api/xira/workspace/conversations/route.ts'), 'utf8');
    assert.match(route, /requireServerAuth/);
    assert.match(route, /\.eq\('user_id',\s*user\.id\)/);
    assert.match(route, /confirm !== 'DELETE_ALL'/);
    assert.ok(!route.includes("from('xira_documents').delete"), 'Deleting conversations must never delete uploaded documents');
  });
});

describe('Phase 5 Final — Classroom Exit Confirmation, Cleanup & Resume', () => {
  it('implements Exit Classroom modal with Continue Learning, Save & Exit, Buddy stop, and resume persistence', () => {
    const layout = fs.readFileSync(path.join(ROOT, 'components/classroom/ClassroomLayout.tsx'), 'utf8');
    const route = fs.readFileSync(path.join(ROOT, 'components/classroom/ClassRoute.tsx'), 'utf8');
    assert.match(layout, /data-testid="classroom-exit-btn"/);
    assert.match(layout, /data-testid="classroom-exit-modal"/);
    assert.match(layout, /Continue Learning/);
    assert.match(layout, /Save & Exit/);
    assert.match(layout, /stopBuddySpeech\(\)/);
    assert.match(layout, /xp_classroom_resume_v1:/);
    assert.match(route, /xp_classroom_resume_v1:/);
  });
});

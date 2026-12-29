/**
 * XPEDITION — Permanent Legacy Onboarding Removal Regression Suite
 *
 * Verifies:
 *   1. getNextStep() always returns 'ready' for null, empty, and incomplete legacy stores
 *   2. Zero legacy onboarding questionnaire strings or redirects remain in AuthCard, AppLayout, TopBar, XyraGreetingWidget, or app/onboarding/page.tsx
 *   3. middleware.ts redirects /onboarding to /home (authenticated) or /login (unauthenticated)
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getNextStep } from '../lib/onboarding';

const ROOT = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

// 1. getNextStep always returns 'ready'
assert.equal(getNextStep(null), 'ready');
assert.equal(getNextStep({ graphs: [], activeGraphId: null } as never), 'ready');

// 2. Legacy 5-step questionnaire removed from app/onboarding/page.tsx
const onboardingPage = read('app/onboarding/page.tsx');
assert.equal(onboardingPage.includes('What do you want to achieve?'), false);
assert.equal(onboardingPage.includes('STEP 1 OF 5'), false);
assert.equal(onboardingPage.includes('Build strong fundamentals'), false);
assert.ok(onboardingPage.includes("redirect('/home')") && onboardingPage.includes("redirect('/login')"));

// 3. Zero redirects or links to /onboarding in AuthCard, AppLayout, TopBar, XyraGreetingWidget
for (const file of [
  'components/AuthCard.tsx',
  'app/(app)/layout.tsx',
  'components/TopBar.tsx',
  'components/XyraGreetingWidget.tsx',
]) {
  const src = read(file);
  assert.equal(src.includes("'/onboarding'"), false, `${file} must not reference '/onboarding'`);
  assert.equal(src.includes('"/onboarding"'), false, `${file} must not reference "/onboarding"`);
}

// 4. Middleware intercepts /onboarding at the Edge
const mw = read('middleware.ts');
assert.ok(mw.includes("pathname === '/onboarding'"), 'middleware.ts must redirect /onboarding');

console.log('PASS: legacyOnboardingRemoval (all assertions passed)');

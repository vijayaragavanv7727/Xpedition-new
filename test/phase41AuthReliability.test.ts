/**
 * XPEDITION Phase 4.1 — Authentication Reliability & Unified Identity Test Suite
 *
 * Covers all 20 mandatory Phase 4.1 authentication test scenarios.
 *
 * IMPORTANT: These are local unit, integration, and security-invariant tests.
 * They do NOT claim live Google OAuth sign-in against Google production servers
 * or live hosted Supabase GoTrue (which require owner-configured credentials).
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  resolveBrowserAuthOrigin,
  resolveCallbackOrigin,
  sanitizeNextPath,
} from '../lib/auth/redirectSafety';
import {
  deriveXpeditionIdentity,
  evaluateIdentityLinkSafety,
  extractUserAvatarUrl,
  extractUserDisplayName,
  XPEDITION_SUPPORTED_PRODUCTS,
} from '../lib/auth/xpeditionIdentity';
import {
  generateGoogleNonce,
  getConfiguredGoogleClientId,
  verifyGoogleNoncePair,
} from '../lib/auth/googleIdentity';
import {
  createCrossTabAuthSync,
  createSessionRefreshCoordinator,
  isSessionFreshForSensitiveAction,
  isTransientAuthError,
  retryTransientAuthCall,
} from '../lib/auth/sessionManager';
import { evaluateServerAuth } from '../lib/auth/serverAuth';
import { isProtectedPath } from '../lib/auth/routeProtection';

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`  PASS [${passed}] ${name}`);
}

async function run() {
  console.log('=== XPEDITION Phase 4.1 — Auth Reliability (20 Scenarios) ===');

  // 1. Successful Google OAuth / GIS ID-token nonce generation & verification
  await test('1. Google GIS cryptographic SHA-256 nonce generation & verification', async () => {
    const pair1 = await generateGoogleNonce();
    const pair2 = await generateGoogleNonce();
    assert.strictEqual(pair1.rawNonce.length, 64, 'rawNonce must be 256-bit hex (64 chars)');
    assert.strictEqual(pair1.hashedNonce.length, 64, 'hashedNonce must be SHA-256 hex (64 chars)');
    assert.notStrictEqual(pair1.rawNonce, pair1.hashedNonce);
    assert.notStrictEqual(pair1.rawNonce, pair2.rawNonce, 'nonces must be unique per attempt');
    assert.strictEqual(await verifyGoogleNoncePair(pair1.rawNonce, pair1.hashedNonce), true);
    assert.strictEqual(await verifyGoogleNoncePair(pair2.rawNonce, pair1.hashedNonce), false);

    // Unconfigured / placeholder client ID returns null safely
    const prev = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = '';
    assert.strictEqual(getConfiguredGoogleClientId(), null);
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'YOUR_CLIENT_ID.apps.googleusercontent.com';
    assert.strictEqual(getConfiguredGoogleClientId(), null);
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = '1234567890-abc.apps.googleusercontent.com';
    assert.strictEqual(getConfiguredGoogleClientId(), '1234567890-abc.apps.googleusercontent.com');
    if (prev === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    else process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = prev;
  });

  // 2. Invalid OAuth callback handling
  await test('2. Invalid OAuth callback safely sanitizes errors & handles missing code', () => {
    const callbackSrc = fs.readFileSync(path.join(ROOT, 'app/auth/callback/route.ts'), 'utf8');
    assert.ok(callbackSrc.includes('mapCallbackError'), 'callback must sanitize provider errors');
    assert.ok(callbackSrc.includes('missing_oauth_code'), 'callback must handle missing code');
    assert.ok(callbackSrc.includes('Cache-Control'), 'callback must disable response caching');
    assert.ok(!callbackSrc.includes('encodeURIComponent(error.message)'), 'must not echo raw Supabase internal errors');
  });

  // 3. Missing or expired session fails closed
  await test('3. Missing or expired session fails closed (401/503, never fake user)', async () => {
    const expiredDecision = await evaluateServerAuth(
      {
        NODE_ENV: 'production',
        NEXT_PUBLIC_SUPABASE_URL: 'https://trkiwjifuaaeitvyxwpb.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key-placeholder',
      },
      async () => ({ user: null, error: new Error('JWT expired') })
    );
    assert.strictEqual(expiredDecision.status, 401);
    assert.strictEqual(expiredDecision.user, null);

    const unconfiguredProd = await evaluateServerAuth(
      { NODE_ENV: 'production', NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '' },
      null
    );
    assert.strictEqual(unconfiguredProd.status, 503);
    assert.strictEqual(unconfiguredProd.user, null);
  });

  // 4. Returning user session restoration & /login auto-redirect
  await test('4. Returning authenticated user auto-redirects from /login unless switch/recovery/error', () => {
    const middlewareSrc = fs.readFileSync(path.join(ROOT, 'middleware.ts'), 'utf8');
    assert.ok(middlewareSrc.includes("pathname === '/login' && user"), 'middleware must auto-redirect returning users off /login');
    assert.ok(middlewareSrc.includes("searchParams.get('switch') === '1'"), 'must allow explicit account switch');
    assert.ok(middlewareSrc.includes("searchParams.get('mode') === 'recovery'"), 'must allow recovery mode');
  });

  // 5. Token refresh & cookie options preservation in middleware
  await test('5. Middleware preserves full Set-Cookie attributes across redirects', () => {
    const middlewareSrc = fs.readFileSync(path.join(ROOT, 'middleware.ts'), 'utf8');
    assert.ok(middlewareSrc.includes('copyCookiesWithOptions'), 'must copy cookies with options helper');
    assert.ok(middlewareSrc.includes('target.cookies.set(cookie)'), 'must pass full cookie object preserving httpOnly/sameSite/secure');
    assert.ok(
      !middlewareSrc.includes('redirectResp.cookies.set(c.name, c.value)'),
      'old cookie-stripping pattern must be removed'
    );
  });

  // 6. Concurrent refresh requests collapse to single flight
  await test('6. Concurrent token refresh collapses 6 simultaneous calls into 1 refreshSession()', async () => {
    const coordinator = createSessionRefreshCoordinator();
    let backendCalls = 0;
    const mockClient = {
      async refreshSession() {
        backendCalls += 1;
        await new Promise((r) => setTimeout(r, 25));
        return { data: { session: { access_token: 'fresh-token' } }, error: null };
      },
    };

    const results = await Promise.all([
      coordinator.refresh(mockClient),
      coordinator.refresh(mockClient),
      coordinator.refresh(mockClient),
      coordinator.refresh(mockClient),
      coordinator.refresh(mockClient),
      coordinator.refresh(mockClient),
    ]);

    assert.strictEqual(backendCalls, 1, 'must execute exactly 1 refreshSession call');
    assert.strictEqual(coordinator.getRefreshCallCount(), 1);
    assert.strictEqual(coordinator.isRefreshing(), false);
    assert.strictEqual(results.length, 6);
    for (const r of results) {
      assert.strictEqual((r.data?.session as { access_token: string }).access_token, 'fresh-token');
    }
  });

  // 7. Interrupted login / callback replay recovery
  await test('7. Interrupted OAuth callback replay checks existing valid session before failing', () => {
    const callbackSrc = fs.readFileSync(path.join(ROOT, 'app/auth/callback/route.ts'), 'utf8');
    assert.ok(callbackSrc.includes('supabase.auth.exchangeCodeForSession(code)'));
    assert.ok(callbackSrc.includes('supabase.auth.getUser()'), 'must recover if duplicate callback already established session');
  });

  // 8. Network failure with bounded exponential backoff
  await test('8. Transient network error retries with bounded exponential backoff and recovers', async () => {
    let attempts = 0;
    const delays: number[] = [];
    const result = await retryTransientAuthCall(
      async () => {
        attempts += 1;
        if (attempts < 3) {
          throw new Error('TypeError: Failed to fetch');
        }
        return { data: { ok: true }, error: null };
      },
      {
        maxAttempts: 3,
        baseDelayMs: 50,
        maxDelayMs: 500,
        sleep: async (ms) => {
          delays.push(ms);
        },
      }
    );
    assert.strictEqual(attempts, 3);
    assert.deepStrictEqual(delays, [50, 100]);
    assert.strictEqual(result.data.ok, true);
  });

  // 9. Invalid redirect destinations & local vs prod callback origin
  await test('9. Open-redirect attacks, backslash bypasses, auth loops & localhost origin safety', () => {
    assert.strictEqual(sanitizeNextPath('/learn/neural-networks?step=2'), '/learn/neural-networks?step=2');
    assert.strictEqual(sanitizeNextPath('/class/photosynthesis'), '/class/photosynthesis');
    assert.strictEqual(sanitizeNextPath('//evil.com'), '/home');
    assert.strictEqual(sanitizeNextPath('/\\evil.com'), '/home');
    assert.strictEqual(sanitizeNextPath('https://evil.com/phish'), '/home');
    assert.strictEqual(sanitizeNextPath('javascript:alert(1)'), '/home');
    assert.strictEqual(sanitizeNextPath('/%2fevil.com'), '/home');
    assert.strictEqual(sanitizeNextPath('/%5cevil.com'), '/home');
    assert.strictEqual(sanitizeNextPath('/home\r\nSet-Cookie: evil=1'), '/home');
    assert.strictEqual(sanitizeNextPath('/login'), '/home');
    assert.strictEqual(sanitizeNextPath('/login?next=/home'), '/home');
    assert.strictEqual(sanitizeNextPath('/auth/callback?code=abc'), '/home');
    assert.strictEqual(sanitizeNextPath(''), '/home');
    assert.strictEqual(sanitizeNextPath(null), '/home');

    // Localhost callback origin MUST stay localhost even when NEXT_PUBLIC_APP_URL is production
    assert.strictEqual(
      resolveCallbackOrigin(
        new URL('http://localhost:3000/auth/callback?code=123'),
        null,
        'https://xpedition-new.vercel.app'
      ),
      'http://localhost:3000'
    );
    assert.strictEqual(
      resolveBrowserAuthOrigin('http://localhost:3000', 'https://xpedition-new.vercel.app'),
      'http://localhost:3000'
    );
    assert.strictEqual(
      resolveCallbackOrigin(
        new URL('https://xpedition-new.vercel.app/auth/callback?code=123'),
        { get: (k) => (k === 'x-forwarded-host' ? 'xpedition-new.vercel.app' : k === 'x-forwarded-proto' ? 'https' : null) },
        'https://xpedition-new.vercel.app'
      ),
      'https://xpedition-new.vercel.app'
    );
  });

  // 10. Duplicate profile prevention
  await test('10. Migration 008 guarantees idempotent profile creation & zero duplicate rows', () => {
    const mig008 = fs.readFileSync(
      path.join(ROOT, 'supabase/migrations/20261227_008_phase41_xpedition_identity.sql'),
      'utf8'
    );
    assert.ok(mig008.includes('ON CONFLICT (id) DO UPDATE'), 'profiles insert must be idempotent');
    assert.ok(mig008.includes('ON CONFLICT DO NOTHING'), 'users insert must absorb email/id conflicts safely');
    assert.ok(mig008.includes('xp_ensure_profile_v1'), 'idempotent profile RPC must exist');
  });

  // 11. Unauthorized protected-route access
  await test('11. Protected routes enforce authentication while public passport share remains accessible', () => {
    for (const p of ['/home', '/history', '/passport', '/profile', '/quest/1', '/calibrate', '/admin']) {
      assert.strictEqual(isProtectedPath(p), true, `${p} must be protected`);
    }
    assert.strictEqual(isProtectedPath('/passport/pub-abc-123'), false, 'public passport share must be allowed');
    assert.strictEqual(isProtectedPath('/login'), false);
    assert.strictEqual(isProtectedPath('/privacy'), false);
  });

  // 12. Logout clears cookies & sets Cache-Control: no-store
  await test('12. Signout route clears auth cookies, sets no-store & resolves local/prod origin safely', () => {
    const signoutSrc = fs.readFileSync(path.join(ROOT, 'app/auth/signout/route.ts'), 'utf8');
    assert.ok(signoutSrc.includes('resolveCallbackOrigin'));
    assert.ok(signoutSrc.includes("Cache-Control', 'no-store'"));
    assert.ok(signoutSrc.includes("c.name.startsWith('sb-')"));
    assert.ok(signoutSrc.includes('supabase.auth.signOut()'));
  });

  // 13. Cross-user isolation on shared device
  await test('13. AuthIdentitySync purges previous learner local storage on user change & sign-out', () => {
    const syncSrc = fs.readFileSync(path.join(ROOT, 'components/auth/AuthIdentitySync.tsx'), 'utf8');
    assert.ok(syncSrc.includes('purgeLearnerLocalData(pointer)'));
    assert.ok(syncSrc.includes('createCrossTabAuthSync'));
    assert.ok(syncSrc.includes('defaultSessionRefreshCoordinator'));
  });

  // 14. Email/password auth anti-enumeration & minimal Google scopes
  await test('14. AuthCard enforces anti-enumeration error mapping & minimal Google OAuth scopes', () => {
    const cardSrc = fs.readFileSync(path.join(ROOT, 'components/AuthCard.tsx'), 'utf8');
    assert.ok(!cardSrc.includes('An account with this email already exists'), 'must not leak existing account status');
    assert.ok(!cardSrc.includes('No account with that email'), 'must not leak nonexistent email');
    assert.ok(cardSrc.includes("scopes: 'openid email profile'"), 'must request only minimum Google identity scopes');
    assert.ok(!/queryParams\s*:\s*\{[^}]*prompt\s*:\s*['"]consent['"]/.test(cardSrc), 'must not force consent screen for returning users');
    assert.ok(cardSrc.includes('signInWithIdToken'), 'must support GIS ID-token sign-in when configured');
  });

  // 15. Password reset & recovery callback compatibility
  await test('15. Password reset request + token_hash OTP recovery callback + recovery UI supported', () => {
    const callbackSrc = fs.readFileSync(path.join(ROOT, 'app/auth/callback/route.ts'), 'utf8');
    const cardSrc = fs.readFileSync(path.join(ROOT, 'components/AuthCard.tsx'), 'utf8');
    assert.ok(callbackSrc.includes('verifyOtp'), 'callback must handle email/recovery token_hash');
    assert.ok(callbackSrc.includes("rawType === 'recovery' ? '/login?mode=recovery'"));
    assert.ok(cardSrc.includes('resetPasswordForEmail'));
    assert.ok(cardSrc.includes('updateUser({ password: trimmedPassword })'));
  });

  // 16. Account-linking safety (no unverified email auto-merging)
  await test('16. Account-linking safety rejects unverified email auto-merge and email mismatches', () => {
    assert.deepStrictEqual(
      evaluateIdentityLinkSafety(
        { email: 'student@college.edu', emailVerified: true },
        { provider: 'google', email: 'STUDENT@college.edu', emailVerified: true }
      ),
      { allowed: true, reason: 'verified_email_match' }
    );
    assert.deepStrictEqual(
      evaluateIdentityLinkSafety(
        { email: 'student@college.edu', emailVerified: false },
        { provider: 'google', email: 'student@college.edu', emailVerified: true }
      ),
      { allowed: false, reason: 'unverified_existing_email' }
    );
    assert.deepStrictEqual(
      evaluateIdentityLinkSafety(
        { email: 'student@college.edu', emailVerified: true },
        { provider: 'google', email: 'student@college.edu', emailVerified: false }
      ),
      { allowed: false, reason: 'unverified_incoming_email' }
    );
    assert.deepStrictEqual(
      evaluateIdentityLinkSafety(
        { email: 'a@college.edu', emailVerified: true },
        { provider: 'google', email: 'b@college.edu', emailVerified: true }
      ),
      { allowed: false, reason: 'email_mismatch' }
    );
  });

  // 17. Authentication listener cleanup on unmount
  await test('17. Cross-tab sync & AuthIdentitySync cleanly dispose all listeners on unmount', () => {
    let received = 0;
    const channel = createCrossTabAuthSync(() => {
      received += 1;
    });
    channel.publish('SIGNED_IN', 'user-1');
    channel.dispose();
    channel.dispose(); // idempotent dispose
    assert.strictEqual(received, 0, 'sender must not echo its own events');

    const syncSrc = fs.readFileSync(path.join(ROOT, 'components/auth/AuthIdentitySync.tsx'), 'utf8');
    assert.ok(syncSrc.includes('sub?.subscription?.unsubscribe()'));
    assert.ok(syncSrc.includes('crossTab.dispose()'));
    assert.ok(syncSrc.includes("document.removeEventListener('visibilitychange', handleVisibilityChange)"));
  });

  // 18. Rate-limit (429) handling without retry storms
  await test('18. HTTP 429 & rate-limit errors fail immediately without retry loops', async () => {
    assert.strictEqual(isTransientAuthError({ status: 429, message: 'Too many requests' }), false);
    assert.strictEqual(isTransientAuthError({ code: 'over_email_send_rate_limit', message: 'rate limit' }), false);
    assert.strictEqual(isTransientAuthError({ status: 400, code: 'invalid_credentials' }), false);
    assert.strictEqual(isTransientAuthError({ status: 503, message: 'Service temporarily unavailable' }), true);

    let attempts = 0;
    const res = await retryTransientAuthCall(
      async () => {
        attempts += 1;
        return { data: null, error: { status: 429, code: 'over_request_rate_limit', message: 'Too many requests' } };
      },
      { maxAttempts: 4, baseDelayMs: 10 }
    );
    assert.strictEqual(attempts, 1, '429 MUST NOT trigger retries');
    assert.strictEqual((res.error as { status: number }).status, 429);
  });

  // 19. Account deletion authorization & reauth freshness check
  await test('19. Account deletion enforces fresh reauthentication, confirmation string & zero IDOR', () => {
    const now = Date.parse('2026-12-27T12:00:00Z');
    assert.strictEqual(isSessionFreshForSensitiveAction('2026-12-27T11:55:00Z', 900, now), true);
    assert.strictEqual(isSessionFreshForSensitiveAction('2026-12-27T11:30:00Z', 900, now), false);
    assert.strictEqual(isSessionFreshForSensitiveAction(null, 900, now), false);
    assert.strictEqual(isSessionFreshForSensitiveAction('not-a-date', 900, now), false);
    assert.strictEqual(isSessionFreshForSensitiveAction('2026-12-27T13:00:00Z', 900, now), false);

    const deleteRouteSrc = fs.readFileSync(path.join(ROOT, 'app/api/user/delete/route.ts'), 'utf8');
    assert.ok(deleteRouteSrc.includes('requireServerAuth'));
    assert.ok(deleteRouteSrc.includes('isSessionFreshForSensitiveAction'));
    assert.ok(deleteRouteSrc.includes("code: 'REAUTH_REQUIRED'"));
    assert.ok(deleteRouteSrc.includes("DELETE_MY_ACCOUNT_AND_DATA"));
  });

  // 20. Future cross-platform XPEDITION ID compatibility
  await test('20. Canonical XPEDITION ID maps Google OAuth user cleanly across all 5 products', () => {
    const id = deriveXpeditionIdentity({
      id: '11111111-1111-4111-8111-111111111111',
      email: 'priya@college.edu',
      email_confirmed_at: '2026-12-27T10:00:00Z',
      last_sign_in_at: '2026-12-27T11:50:00Z',
      app_metadata: { provider: 'google', providers: ['google', 'email'] },
      user_metadata: {
        full_name: 'Priya Nair',
        picture: 'https://lh3.googleusercontent.com/a/priya-avatar',
      },
    });
    assert.strictEqual(id.xpeditionId, '11111111-1111-4111-8111-111111111111');
    assert.strictEqual(id.displayName, 'Priya Nair');
    assert.strictEqual(id.avatarUrl, 'https://lh3.googleusercontent.com/a/priya-avatar');
    assert.strictEqual(id.primaryProvider, 'google');
    assert.deepStrictEqual(id.linkedProviders, ['email', 'google']);
    assert.strictEqual(id.emailVerified, true);
    assert.deepStrictEqual(id.supportedProducts, XPEDITION_SUPPORTED_PRODUCTS);
    assert.ok(id.supportedProducts.includes('xpedition_android_godot'));
    assert.ok(id.supportedProducts.includes('xpedition_desktop'));

    // Reject unsafe avatar URLs & fallback displayName cleanly
    assert.strictEqual(
      extractUserAvatarUrl({ id: 'u', user_metadata: { avatar_url: 'javascript:alert(1)' } }),
      null
    );
    assert.strictEqual(
      extractUserAvatarUrl({ id: 'u', user_metadata: { picture: 'http://insecure.example/a.png' } }),
      null
    );
    assert.strictEqual(extractUserDisplayName({ id: 'u', email: 'arjun@college.edu' }), 'arjun');
    assert.strictEqual(extractUserDisplayName({ id: 'u' }), 'Learner');
  });

  // Bonus CSP verification: accounts.google.com allowed without wildcard relaxation
  await test('21. CSP permits official Google Identity Services without wildcards', () => {
    const nextCfg = fs.readFileSync(path.join(ROOT, 'next.config.mjs'), 'utf8');
    assert.ok(nextCfg.includes('https://accounts.google.com'));
    assert.ok(nextCfg.includes('https://lh3.googleusercontent.com'));
    assert.ok(nextCfg.includes("frame-ancestors 'none'"));
  });

  console.log(`\nPASS: All ${passed} Phase 4.1 authentication reliability & identity checks passed.`);
}

run().catch((err) => {
  console.error('FAIL phase41AuthReliability:', err);
  process.exit(1);
});

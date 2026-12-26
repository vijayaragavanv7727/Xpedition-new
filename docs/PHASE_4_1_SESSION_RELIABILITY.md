# XPEDITION Phase 4.1 — Session Reliability & Auth Resilience

## 1. Middleware Cookie Preservation (`middleware.ts`)

### Previous Defect
`middleware.ts` copied refreshed Supabase cookies onto redirect responses using:
```ts
response.cookies.getAll().forEach((c) => redirectResp.cookies.set(c.name, c.value));
```
That dropped `httpOnly`, `secure`, `sameSite`, `path`, `maxAge`, and `expires`, breaking returning-user session persistence across redirects.

### Phase 4.1 Fix
Introduced `copyCookiesWithOptions(response, redirectResp)` calling `target.cookies.set(cookie)` with the full `ResponseCookie` object on every redirect path (`/`, `/login` returning-user auto-redirect, and protected-route redirects).

---

## 2. Returning-User Seamless Restoration

- Authenticated learners hitting `/` are routed directly to `/home` with preserved session cookies.
- Authenticated learners hitting `/login` are automatically redirected to their sanitized `?next=` target (default `/home`) unless explicitly requesting `?switch=1`, `?mode=recovery`, or viewing an `?error=` notice.
- `AuthCard.tsx` verifies active sessions via `supabase.auth.getUser()` rather than relying purely on unverified local `getSession()`.

---

## 3. Single-Flight Token Refresh & Cross-Tab Synchronization

Implemented in [`lib/auth/sessionManager.ts`](../lib/auth/sessionManager.ts) and wired into [`components/auth/AuthIdentitySync.tsx`](../components/auth/AuthIdentitySync.tsx):

- **Single-flight refresh lock (`createSessionRefreshCoordinator`):** Collapses simultaneous `refreshSession()` calls into a single in-flight promise, preventing Supabase refresh-token reuse revocation when multiple components or visibility handlers trigger together.
- **Throttled visibility re-check:** When a learner returns to an inactive tab after `>= 60s` and their JWT is within `120s` of expiry, refreshes cleanly through the single-flight coordinator.
- **Cross-tab sync (`createCrossTabAuthSync`):** Broadcasts `SIGNED_IN`, `SIGNED_OUT`, `SESSION_REFRESHED`, and `ACCOUNT_DELETED` via `BroadcastChannel('xpedition_auth_sync_v1')` with `localStorage` fallback.
- **Zero listener leaks:** `AuthIdentitySync` unsubscribes `onAuthStateChange`, calls `crossTab.dispose()`, and removes the `visibilitychange` listener on unmount.
- **429-safe bounded retry (`retryTransientAuthCall`):** Retries ONLY transient network / 5xx errors with bounded exponential backoff (`maxAttempts: 3`). Immediately returns without retry on HTTP `429`, `over_email_send_rate_limit`, `invalid_credentials`, and all `4xx` responses.

---

## 4. Callback, Redirect & Origin Reliability

Implemented in [`lib/auth/redirectSafety.ts`](../lib/auth/redirectSafety.ts) and [`app/auth/callback/route.ts`](../app/auth/callback/route.ts):

- **PKCE + Email OTP Support:** Handles both `?code=` (`exchangeCodeForSession`) and `?token_hash=&type=` (`verifyOtp` for `signup`, `recovery`, `email`, `magiclink`, `invite`, `email_change`).
- **Replay & Interrupted-Tab Recovery:** If a duplicate callback hit causes `exchangeCodeForSession` to fail after the first hit already established a session, checks `supabase.auth.getUser()` and completes the redirect cleanly instead of stranding the learner.
- **Local vs. Production Origin Safety:** `resolveCallbackOrigin` and `resolveBrowserAuthOrigin` ALWAYS preserve `http://localhost:3000` / `127.0.0.1` in local dev even if `NEXT_PUBLIC_APP_URL` is configured to production.
- **Open-Redirect Hardening (`sanitizeNextPath`):** Rejects `//evil.com`, `/\evil.com`, `https://evil.com`, `javascript:`, `/%2f`, `/%5c`, CRLF/control characters, and auth loops (`/login`, `/auth/*`).
- **No-Cache Headers:** Both `/auth/callback` and `/auth/signout` set `Cache-Control: no-store`.

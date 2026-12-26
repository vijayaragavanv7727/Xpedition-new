/**
 * XPEDITION Phase 4.1 — Redirect & Origin Safety Utilities
 *
 * Pure, dependency-free validation helpers for post-auth `?next=` redirect targets
 * and OAuth/email callback origin resolution.
 *
 * Security invariants:
 * - Only relative same-origin paths starting with a single `/` are accepted.
 * - Rejects protocol-relative URLs (`//evil.com`), backslash open-redirects
 *   (`/\evil.com`), URL schemes (`https:`, `javascript:`), control characters,
 *   and percent-encoded prefix bypasses (`/%2f`, `/%5c`).
 * - Prevents auth redirect loops back into `/login` or `/auth/*`.
 */

const AUTH_LOOP_PATHS = ['/login', '/auth/callback', '/auth/signout'];
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const VALID_HOST_REGEX = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/;

/**
 * Validates and normalizes a post-authentication `next` redirect path.
 * Always returns a safe relative path starting with `/` (defaults to `/home`).
 */
export function sanitizeNextPath(
  rawNext: string | null | undefined,
  fallback = '/home'
): string {
  const safeFallback =
    typeof fallback === 'string' && fallback.startsWith('/') && !fallback.startsWith('//')
      ? fallback
      : '/home';

  if (typeof rawNext !== 'string') return safeFallback;
  const trimmed = rawNext.trim();
  if (!trimmed) return safeFallback;

  // Reject control characters, whitespace injection, and backslashes anywhere
  if (CONTROL_CHAR_REGEX.test(trimmed) || trimmed.includes('\\')) {
    return safeFallback;
  }

  // Must start with a single `/` and NOT `//`
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return safeFallback;
  }

  // Reject encoded slash/backslash tricks right after the leading `/`
  const lowerPrefix = trimmed.slice(0, 6).toLowerCase();
  if (lowerPrefix.startsWith('/%2f') || lowerPrefix.startsWith('/%5c')) {
    return safeFallback;
  }

  // Parse against a fixed synthetic origin to verify the resolved host cannot escape
  try {
    const parsed = new URL(trimmed, 'https://xpedition.invalid');
    if (parsed.origin !== 'https://xpedition.invalid') {
      return safeFallback;
    }

    const normalizedPath = parsed.pathname;
    if (
      !normalizedPath.startsWith('/') ||
      normalizedPath.startsWith('//') ||
      normalizedPath.includes('\\')
    ) {
      return safeFallback;
    }

    // Prevent redirect loops back into auth entrypoints
    const isAuthLoop =
      AUTH_LOOP_PATHS.some(
        (prefix) =>
          normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
      ) || normalizedPath.startsWith('/auth/');

    if (isAuthLoop) {
      return safeFallback;
    }

    return `${normalizedPath}${parsed.search}${parsed.hash}`;
  } catch {
    return safeFallback;
  }
}

/**
 * Resolves the safe callback origin for OAuth / email verification redirects.
 *
 * - For localhost / 127.0.0.1 development requests, ALWAYS preserves the local
 *   request origin so `NEXT_PUBLIC_APP_URL` pointing to production never breaks
 *   local OAuth callbacks.
 * - Behind reverse proxies (e.g. Vercel), prefers validated `x-forwarded-host`
 *   and `x-forwarded-proto` when present, falling back to `requestUrl.origin`.
 */
export function resolveCallbackOrigin(
  requestUrl: URL,
  headers?: { get(name: string): string | null } | null,
  configuredAppUrl?: string | null
): string {
  const hostname = requestUrl.hostname.toLowerCase();
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]';

  if (isLocal) {
    return requestUrl.origin;
  }

  const forwardedHost = headers?.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = headers?.get('x-forwarded-proto')?.split(',')[0]?.trim();

  if (forwardedHost && VALID_HOST_REGEX.test(forwardedHost)) {
    const proto = forwardedProto === 'http' ? 'http' : 'https';
    return `${proto}://${forwardedHost}`;
  }

  if (configuredAppUrl) {
    try {
      const configured = new URL(configuredAppUrl);
      if (configured.protocol === 'https:' || configured.protocol === 'http:') {
        return configured.origin;
      }
    } catch {
      // Fall through to requestUrl.origin
    }
  }

  return requestUrl.origin;
}

/**
 * Resolves the browser-side origin for Supabase `redirectTo` options.
 * Never overrides localhost with a production `NEXT_PUBLIC_APP_URL`.
 */
export function resolveBrowserAuthOrigin(
  windowOrigin: string,
  configuredAppUrl?: string | null
): string {
  try {
    const parsed = new URL(windowOrigin);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
      return parsed.origin;
    }
    if (configuredAppUrl) {
      const configured = new URL(configuredAppUrl);
      if (configured.origin === parsed.origin) {
        return configured.origin;
      }
    }
    return parsed.origin;
  } catch {
    return windowOrigin;
  }
}

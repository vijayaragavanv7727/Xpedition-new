/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.11: Strict Multimedia URL, Host Allowlist & SSRF Security Guard
 *
 * Prevents SSRF, private-network probing, cloud metadata access, open redirects,
 * XSS/javascript: URIs, and unauthorized iframe embeds across all multimedia providers.
 */

import type { MultimediaProviderId } from './multimediaTypes';

const PRIVATE_IPV4_RE =
  /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

const BLOCKED_HOSTS = new Set([
  'localhost',
  '0.0.0.0',
  '::1',
  '[::1]',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
  'instance-data',
]);

export const PROVIDER_API_HOST_ALLOWLIST: Readonly<Record<MultimediaProviderId, readonly string[]>> = Object.freeze({
  wikimedia_commons: ['commons.wikimedia.org'],
  youtube_official: ['www.googleapis.com'],
  nasa_library: ['images-api.nasa.gov', 'images-assets.nasa.gov'],
  openverse: ['api.openverse.org'],
  oer_curated: ['phet.colorado.edu', 'openstax.org', 'ocw.mit.edu'],
  xpedition_deterministic: [],
});

export const PROVIDER_MEDIA_HOST_ALLOWLIST: Readonly<Record<MultimediaProviderId, readonly string[]>> = Object.freeze({
  wikimedia_commons: ['upload.wikimedia.org', 'commons.wikimedia.org'],
  youtube_official: ['www.youtube-nocookie.com', 'www.youtube.com', 'youtu.be', 'i.ytimg.com'],
  nasa_library: ['images-assets.nasa.gov', 'images.nasa.gov'],
  openverse: [
    'api.openverse.org',
    'upload.wikimedia.org',
    'live.staticflickr.com',
    'images-assets.nasa.gov',
    'cdn.stocksnap.io',
    'openverse.org',
  ],
  oer_curated: ['phet.colorado.edu', 'openstax.org', 'ocw.mit.edu'],
  xpedition_deterministic: [],
});

export const AUTHORIZED_IFRAME_EMBED_HOSTS: ReadonlySet<string> = new Set([
  'www.youtube-nocookie.com',
  'www.youtube.com',
  'phet.colorado.edu',
]);

export const MAX_PROVIDER_JSON_BYTES = 2 * 1024 * 1024; // 2 MB

export function isPrivateOrMetadataHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase();
  if (!h) return true;
  if (BLOCKED_HOSTS.has(h)) return true;
  if (h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost')) return true;
  if (PRIVATE_IPV4_RE.test(h)) return true;
  // Block IPv6 loopback / link-local / unique-local
  if (h.startsWith('[') && (h.includes('::1') || /^\[f[cd]/i.test(h) || /^\[fe[89ab]/i.test(h))) return true;
  if (/^\d+$/.test(h)) return true; // Decimal IP obfuscation (e.g., 2130706433)
  return false;
}

export function isSafeHttpsUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || rawUrl.length > 2048) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\s<>"'`\\]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isPrivateOrMetadataHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isAllowedProviderApiUrl(provider: MultimediaProviderId, rawUrl: string): boolean {
  if (!isSafeHttpsUrl(rawUrl)) return false;
  const host = new URL(rawUrl).hostname.toLowerCase();
  return PROVIDER_API_HOST_ALLOWLIST[provider].includes(host);
}

export function isAllowedProviderMediaUrl(provider: MultimediaProviderId, rawUrl: string): boolean {
  if (!isSafeHttpsUrl(rawUrl)) return false;
  const host = new URL(rawUrl).hostname.toLowerCase();
  if (provider === 'openverse') {
    // Openverse indexes many legitimate OER domains; allow safe public HTTPS while still
    // blocking all private/metadata/non-HTTPS hosts and unsafe characters.
    return !isPrivateOrMetadataHost(host);
  }
  return PROVIDER_MEDIA_HOST_ALLOWLIST[provider].includes(host);
}

export function isAuthorizedEmbedUrl(rawUrl: string): boolean {
  if (!isSafeHttpsUrl(rawUrl)) return false;
  const parsed = new URL(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (!AUTHORIZED_IFRAME_EMBED_HOSTS.has(host)) return false;
  if (host === 'www.youtube-nocookie.com' || host === 'www.youtube.com') {
    return /^\/embed\/[A-Za-z0-9_-]{11}$/.test(parsed.pathname);
  }
  if (host === 'phet.colorado.edu') {
    return parsed.pathname.startsWith('/sims/html/');
  }
  return false;
}

/**
 * Safe bounded HTTPS JSON fetch with SSRF validation, manual redirect validation,
 * response-size cap (<= 2 MB), and explicit timeout.
 */
export async function safeProviderJsonFetch<T = unknown>(params: {
  provider: MultimediaProviderId;
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  if (!isAllowedProviderApiUrl(params.provider, params.url)) {
    return { ok: false, status: 0, error: `Blocked disallowed API URL for provider ${params.provider}` };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 4500);
  const fetcher = params.fetchImpl ?? fetch;

  try {
    const res = await fetcher(params.url, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'XIRA-Vision/0.1 (https://xpedition-new.vercel.app; educational-oer-retrieval)',
        ...(params.headers || {}),
      },
      signal: controller.signal,
    });

    // Reject unverified cross-host redirects (SSRF redirect protection)
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers?.get?.('location') || '';
      if (!loc || !isAllowedProviderApiUrl(params.provider, loc)) {
        return { ok: false, status: res.status, error: 'Blocked unsafe or cross-host redirect.' };
      }
      const res2 = await fetcher(loc, {
        method: 'GET',
        redirect: 'error',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'XIRA-Vision/0.1 (https://xpedition-new.vercel.app; educational-oer-retrieval)',
          ...(params.headers || {}),
        },
        signal: controller.signal,
      });
      if (!res2.ok) return { ok: false, status: res2.status, error: `HTTP ${res2.status}` };
      const text2 = await res2.text();
      if (Buffer.byteLength(text2, 'utf8') > MAX_PROVIDER_JSON_BYTES) {
        return { ok: false, status: 413, error: 'Provider response exceeded 2 MB safety limit.' };
      }
      return { ok: true, status: res2.status, data: JSON.parse(text2) as T };
    }

    if (!res.ok) {
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    }

    const contentLength = Number(res.headers?.get?.('content-length') || 0);
    if (contentLength > MAX_PROVIDER_JSON_BYTES) {
      return { ok: false, status: 413, error: 'Provider response Content-Length exceeded 2 MB limit.' };
    }

    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > MAX_PROVIDER_JSON_BYTES) {
      return { ok: false, status: 413, error: 'Provider response exceeded 2 MB safety limit.' };
    }

    return { ok: true, status: res.status, data: JSON.parse(text) as T };
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    const rawMsg = isAbort ? 'timeout' : String(err?.message || 'network_error');
    const safeMsg = rawMsg.replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]');
    return { ok: false, status: 0, error: safeMsg };
  } finally {
    clearTimeout(timer);
  }
}

export function sanitizePlainText(input: unknown, maxLen = 280): string {
  return String(input ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/javascript:/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

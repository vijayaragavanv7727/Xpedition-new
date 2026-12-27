/**
 * Client-safe URL allowlist & proxy URL builder for XIRA Educational Image Processing.
 * Zero Node.js or Sharp imports so it can be safely bundled in browser components.
 */

import { isSafeHttpsUrl } from './multimedia/securityUrlGuard';

export const ALLOWED_IMAGE_PROXY_HOSTS = new Set([
  'upload.wikimedia.org',
  'images-assets.nasa.gov',
  'images.nasa.gov',
  'live.staticflickr.com',
  'api.openverse.org',
  'cdn.stocksnap.io',
]);

export function isAllowedProxyImageUrl(rawUrl: string): boolean {
  if (!isSafeHttpsUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_IMAGE_PROXY_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function buildEducationalImageProxyUrl(
  rawUrl: string,
  licenseName?: string,
  maxWidth = 960
): string {
  if (!isAllowedProxyImageUrl(rawUrl)) return rawUrl;
  const params = new URLSearchParams({
    url: rawUrl,
    w: String(maxWidth),
  });
  if (licenseName) params.set('lic', licenseName.slice(0, 64));
  return `/api/xira/v1/image-proxy?${params.toString()}`;
}

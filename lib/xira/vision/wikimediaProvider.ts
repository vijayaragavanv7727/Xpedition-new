/**
 * XIRA Vision — SSRF-Safe Licensed Wikimedia Commons Educational Image Provider
 *
 * Retrieves verified open-licensed educational reference imagery ONLY from
 * official Wikimedia Commons APIs, strictly enforcing:
 *   1. Host allowlist (commons.wikimedia.org + upload.wikimedia.org ONLY; SSRF-safe)
 *   2. Commercial/educational open-license allowlist (CC0, Public Domain, CC BY, CC BY-SA)
 *   3. Mandatory attribution extraction (author, license name, license deed URL, page URL)
 *   4. MIME type, minimum resolution, and maximum file size validation
 *   5. Descriptive Wikimedia User-Agent policy & bounded 4s timeout
 */

import type { WikimediaImageAsset } from './types';

const ALLOWED_API_HOST = 'commons.wikimedia.org';
const ALLOWED_IMAGE_HOST = 'upload.wikimedia.org';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MIN_DIMENSION_PX = 320;

const ALLOWED_LICENSE_PATTERNS = [
  /^cc0(\s|$)/i,
  /^public\s+domain/i,
  /^pd\b/i,
  /^cc[\s-]by(\s|\-|$)/i,
  /^cc[\s-]by[\s-]sa(\s|\-|$)/i,
];

const REJECTED_LICENSE_PATTERNS = [
  /nc/i, // Non-commercial excluded
  /nd/i, // No-derivatives excluded
  /copyrighted/i,
  /fair\s+use/i,
  /all\s+rights\s+reserved/i,
];

const REJECTED_CONTENT_PATTERNS = [
  /shutterstock|getty\s*images|dreamstime|istockphoto|alamy|watermark/i,
  /video\s*game\s*screenshot|fan\s*art|clash\s+of\s+clans|minecraft\s+screenshot/i,
];

const WIKIMEDIA_CACHE = new Map<string, { asset: WikimediaImageAsset | null; expiresAt: number }>();
const WIKIMEDIA_CACHE_TTL_MS = 10 * 60 * 1000;
const WIKIMEDIA_CACHE_MAX = 100;

export function clearWikimediaCache(): void {
  WIKIMEDIA_CACHE.clear();
}

export function isAllowedWikimediaUrl(rawUrl: string, kind: 'api' | 'media'): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    // Explicitly prevent SSRF to loopback/private/metadata addresses
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.startsWith('172.')
    ) {
      return false;
    }
    return kind === 'api' ? host === ALLOWED_API_HOST : host === ALLOWED_IMAGE_HOST;
  } catch {
    return false;
  }
}

export function isAcceptableEducationalLicense(licenseShortName: string): boolean {
  const clean = (licenseShortName || '').trim();
  if (!clean) return false;
  if (REJECTED_LICENSE_PATTERNS.some((re) => re.test(clean))) return false;
  return ALLOWED_LICENSE_PATTERNS.some((re) => re.test(clean));
}

function stripHtmlTags(input: string): string {
  return String(input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateWikimediaCandidate(rawPage: any, queryTokens: string[]): WikimediaImageAsset | null {
  const info = Array.isArray(rawPage?.imageinfo) ? rawPage.imageinfo[0] : null;
  if (!info) return null;

  const imageUrl = String(info.url || '');
  const thumbUrl = String(info.thumburl || imageUrl);
  const sourcePageUrl = String(info.descriptionurl || '');
  const mimeType = String(info.mime || '').toLowerCase();
  const width = Number(info.width || 0);
  const height = Number(info.height || 0);
  const sizeBytes = Number(info.size || 0);

  if (!isAllowedWikimediaUrl(imageUrl, 'media')) return null;
  if (!isAllowedWikimediaUrl(thumbUrl, 'media')) return null;
  if (!sourcePageUrl.startsWith('https://commons.wikimedia.org/')) return null;
  if (!ALLOWED_MIME_TYPES.has(mimeType)) return null;
  if (width < MIN_DIMENSION_PX || height < MIN_DIMENSION_PX) return null;
  if (sizeBytes <= 0 || sizeBytes > MAX_IMAGE_BYTES) return null;

  const ext = info.extmetadata || {};
  const licenseName = stripHtmlTags(ext.LicenseShortName?.value || '');
  if (!isAcceptableEducationalLicense(licenseName)) return null;

  const licenseUrl = String(ext.LicenseUrl?.value || '').trim();
  const safeLicenseUrl = /^https:\/\/(creativecommons\.org|commons\.wikimedia\.org)\//i.test(licenseUrl)
    ? licenseUrl
    : 'https://commons.wikimedia.org/wiki/Commons:Licensing';

  const author = stripHtmlTags(ext.Artist?.value || ext.Credit?.value || 'Wikimedia Commons Contributor').slice(0, 120);
  const title = stripHtmlTags(String(rawPage.title || '').replace(/^File:/i, '')).slice(0, 140);
  const description = stripHtmlTags(ext.ImageDescription?.value || '').toLowerCase();
  const haystack = `${title.toLowerCase()} ${description}`;
  if (REJECTED_CONTENT_PATTERNS.some((re) => re.test(haystack))) return null;

  // Require real topical relevance so unrelated stock photos are never attached
  const matchedTokens = queryTokens.filter((t) => t.length >= 3 && haystack.includes(t));
  const relevanceScore = queryTokens.length > 0 ? matchedTokens.length / queryTokens.length : 0;
  if (matchedTokens.length === 0) return null;

  const attributionText = `${title} — ${author}, licensed under ${licenseName} via Wikimedia Commons.`;

  return {
    provider: 'wikimedia_commons',
    title,
    imageUrl,
    thumbUrl,
    sourcePageUrl,
    author,
    licenseName,
    licenseUrl: safeLicenseUrl,
    attributionText,
    mimeType,
    width,
    height,
    sizeBytes,
    relevanceScore: Math.round(relevanceScore * 100) / 100,
    educationalDisclaimer: 'Open-licensed educational reference image from Wikimedia Commons (verify labels with diagram).',
  };
}

export async function searchWikimediaEducationalImage(
  query: string,
  options?: { allowNetwork?: boolean; fetchImpl?: typeof fetch; timeoutMs?: number; bypassCache?: boolean }
): Promise<WikimediaImageAsset | null> {
  if (options?.allowNetwork === false) return null;
  const cleanQuery = query.replace(/[^a-zA-Z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (cleanQuery.length < 3) return null;

  const cacheKey = cleanQuery.toLowerCase();
  if (!options?.bypassCache && !options?.fetchImpl) {
    const cached = WIKIMEDIA_CACHE.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.asset;
    }
  }

  const queryTokens = cleanQuery
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !['the', 'and', 'for', 'with', 'diagram', 'image'].includes(t));

  const apiUrl =
    `https://${ALLOWED_API_HOST}/w/api.php?` +
    new URLSearchParams({
      action: 'query',
      format: 'json',
      generator: 'search',
      gsrnamespace: '6', // File namespace
      gsrlimit: '6',
      gsrsearch: `${cleanQuery} filetype:bitmap|drawing`,
      prop: 'imageinfo',
      iiprop: 'url|mime|size|extmetadata',
      iiurlwidth: '960',
    }).toString();

  if (!isAllowedWikimediaUrl(apiUrl, 'api')) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 4000);
  const fetcher = options?.fetchImpl ?? fetch;

  try {
    const res = await fetcher(apiUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'XIRA-Vision/0.1 (https://xpedition-new.vercel.app; educational-oer-retrieval)',
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    const pages = Object.values(json?.query?.pages || {});
    const candidates: WikimediaImageAsset[] = [];
    for (const page of pages) {
      const validated = validateWikimediaCandidate(page, queryTokens);
      if (validated) candidates.push(validated);
    }
    candidates.sort((a, b) => b.relevanceScore - a.relevanceScore);
    const chosen = candidates[0] || null;
    if (!options?.fetchImpl) {
      WIKIMEDIA_CACHE.set(cacheKey, { asset: chosen, expiresAt: Date.now() + WIKIMEDIA_CACHE_TTL_MS });
      if (WIKIMEDIA_CACHE.size > WIKIMEDIA_CACHE_MAX) {
        const oldest = WIKIMEDIA_CACHE.keys().next().value;
        if (oldest) WIKIMEDIA_CACHE.delete(oldest);
      }
    }
    return chosen;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * XIRA Vision — Safe Conventional Educational Image Processing Pipeline (Phase 4B.2-R4)
 *
 * Uses `sharp` (already installed) to safely optimize open-licensed educational images:
 *   - Strict SSRF host allowlist & HTTPS-only validation
 *   - Manual redirect check (blocks cross-host redirects)
 *   - Max 8 MB download cap & 25 MP decompression-bomb cap
 *   - License derivative-rights check (ONLY modifies CC0 / Public Domain / CC BY / CC BY-SA)
 *   - Aspect-ratio-preserving resize, WebP conversion, mild readability sharpening
 *   - NEVER crops labels/legends, NEVER removes watermarks or attribution
 *   - Bounded in-memory LRU cache to protect RAM and free-tier bandwidth
 */

import {
  buildEducationalImageProxyUrl,
  isAllowedProxyImageUrl,
} from './imageProxyUrl';

export { buildEducationalImageProxyUrl, isAllowedProxyImageUrl };

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const DERIVATIVE_ALLOWED_LICENSE_RE = /^(cc0|public\s+domain|pd\b|cc[\s-]by(\s|$|-)|cc[\s-]by[\s-]sa)/i;
const DERIVATIVE_FORBIDDEN_RE = /\b(nd|no[\s-]?deriv|nc|non[\s-]?commercial|copyright|all\s+rights|unknown)\b/i;

const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_INPUT_PIXELS = 25_000_000; // Decompression bomb protection
const CACHE_MAX_ENTRIES = 36;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export interface ProcessedImageResult {
  ok: boolean;
  buffer?: Buffer;
  contentType: string;
  processed: boolean;
  operations: string[];
  originalBytes: number;
  optimizedBytes: number;
  latencyMs: number;
  cached: boolean;
  error?: string;
}

interface CacheEntry {
  buffer: Buffer;
  contentType: string;
  processed: boolean;
  operations: string[];
  originalBytes: number;
  expiresAt: number;
}

const IMAGE_CACHE = new Map<string, CacheEntry>();

export function isDerivativeProcessingPermitted(licenseName: string | null | undefined): boolean {
  const clean = String(licenseName || '').trim();
  if (!clean) return false;
  if (DERIVATIVE_FORBIDDEN_RE.test(clean)) return false;
  return DERIVATIVE_ALLOWED_LICENSE_RE.test(clean);
}

export function getImageProcessingCacheStats() {
  let totalBytes = 0;
  for (const v of IMAGE_CACHE.values()) totalBytes += v.buffer.length;
  return { entries: IMAGE_CACHE.size, totalBytes };
}

function setCache(key: string, entry: CacheEntry) {
  if (IMAGE_CACHE.size >= CACHE_MAX_ENTRIES) {
    const oldest = IMAGE_CACHE.keys().next().value;
    if (oldest) IMAGE_CACHE.delete(oldest);
  }
  IMAGE_CACHE.set(key, entry);
}

export async function fetchAndProcessEducationalImage(params: {
  url: string;
  maxWidth?: number;
  licenseName?: string;
  enhanceClarity?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<ProcessedImageResult> {
  const t0 = Date.now();
  const maxWidth = Math.max(240, Math.min(1280, Math.round(params.maxWidth ?? 960)));
  const enhanceClarity = params.enhanceClarity !== false;

  if (!isAllowedProxyImageUrl(params.url)) {
    return {
      ok: false,
      contentType: 'text/plain',
      processed: false,
      operations: [],
      originalBytes: 0,
      optimizedBytes: 0,
      latencyMs: Date.now() - t0,
      cached: false,
      error: 'Disallowed or unsafe image host.',
    };
  }

  const canModify = isDerivativeProcessingPermitted(params.licenseName);
  const cacheKey = `${params.url}|w=${maxWidth}|mod=${canModify ? 1 : 0}`;
  const hit = IMAGE_CACHE.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) {
    return {
      ok: true,
      buffer: hit.buffer,
      contentType: hit.contentType,
      processed: hit.processed,
      operations: hit.operations,
      originalBytes: hit.originalBytes,
      optimizedBytes: hit.buffer.length,
      latencyMs: Date.now() - t0,
      cached: true,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  const fetcher = params.fetchImpl ?? fetch;

  try {
    let res = await fetcher(params.url, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'XIRA-Vision/0.1 (https://xpedition-new.vercel.app; educational-oer-retrieval)',
        Accept: 'image/webp,image/png,image/jpeg,image/gif,*/*;q=0.8',
      },
      signal: controller.signal,
    });

    // Allow at most 1 SSRF-validated redirect strictly within the authorized media host allowlist
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location') || '';
      if (!loc || !isAllowedProxyImageUrl(loc)) {
        return {
          ok: false,
          contentType: 'text/plain',
          processed: false,
          operations: [],
          originalBytes: 0,
          optimizedBytes: 0,
          latencyMs: Date.now() - t0,
          cached: false,
          error: 'Blocked image redirect outside authorized allowlist.',
        };
      }
      res = await fetcher(loc, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'XIRA-Vision/0.1 (https://xpedition-new.vercel.app; educational-oer-retrieval)',
          Accept: 'image/webp,image/png,image/jpeg,image/gif,*/*;q=0.8',
        },
        signal: controller.signal,
      });
    }

    if (!res.ok) {
      return {
        ok: false,
        contentType: 'text/plain',
        processed: false,
        operations: [],
        originalBytes: 0,
        optimizedBytes: 0,
        latencyMs: Date.now() - t0,
        cached: false,
        error: `Upstream returned HTTP ${res.status}`,
      };
    }

    const rawMime = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(rawMime)) {
      return {
        ok: false,
        contentType: 'text/plain',
        processed: false,
        operations: [],
        originalBytes: 0,
        optimizedBytes: 0,
        latencyMs: Date.now() - t0,
        cached: false,
        error: `Unsupported image MIME type: ${rawMime || 'unknown'}`,
      };
    }

    const declaredLen = Number(res.headers.get('content-length') || 0);
    if (declaredLen > MAX_DOWNLOAD_BYTES) {
      return {
        ok: false,
        contentType: 'text/plain',
        processed: false,
        operations: [],
        originalBytes: declaredLen,
        optimizedBytes: 0,
        latencyMs: Date.now() - t0,
        cached: false,
        error: 'Image exceeds 8 MB safety limit.',
      };
    }

    const arrayBuf = await res.arrayBuffer();
    const inputBuf = Buffer.from(arrayBuf);
    if (inputBuf.length === 0 || inputBuf.length > MAX_DOWNLOAD_BYTES) {
      return {
        ok: false,
        contentType: 'text/plain',
        processed: false,
        operations: [],
        originalBytes: inputBuf.length,
        optimizedBytes: 0,
        latencyMs: Date.now() - t0,
        cached: false,
        error: 'Image payload empty or exceeds 8 MB safety limit.',
      };
    }

    // Preserve animated GIFs and non-derivative licenses unmodified
    if (!canModify || rawMime === 'image/gif') {
      const ops = rawMime === 'image/gif' ? ['gif_passthrough'] : ['license_passthrough_unmodified'];
      setCache(cacheKey, {
        buffer: inputBuf,
        contentType: rawMime,
        processed: false,
        operations: ops,
        originalBytes: inputBuf.length,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      return {
        ok: true,
        buffer: inputBuf,
        contentType: rawMime,
        processed: false,
        operations: ops,
        originalBytes: inputBuf.length,
        optimizedBytes: inputBuf.length,
        latencyMs: Date.now() - t0,
        cached: false,
      };
    }

    // Conventional processing via Sharp: aspect-preserving resize, gentle label-safe sharpen, WebP encode
    try {
      const sharpMod = await import('sharp');
      const sharpFn = sharpMod.default;
      const operations = [`resize_max_w_${maxWidth}`, 'preserve_aspect_ratio', 'webp_encode'];

      let pipeline = sharpFn(inputBuf, { limitInputPixels: MAX_INPUT_PIXELS })
        .rotate()
        .resize({ width: maxWidth, withoutEnlargement: true, fit: 'inside' });

      if (enhanceClarity) {
        pipeline = pipeline.sharpen({ sigma: 0.7 });
        operations.push('mild_clarity_sharpen');
      }

      const outBuf = await pipeline.webp({ quality: 84, effort: 3 }).toBuffer();
      setCache(cacheKey, {
        buffer: outBuf,
        contentType: 'image/webp',
        processed: true,
        operations,
        originalBytes: inputBuf.length,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      return {
        ok: true,
        buffer: outBuf,
        contentType: 'image/webp',
        processed: true,
        operations,
        originalBytes: inputBuf.length,
        optimizedBytes: outBuf.length,
        latencyMs: Date.now() - t0,
        cached: false,
      };
    } catch {
      // Safe fallback to original verified bytes if sharp native binary is unavailable
      setCache(cacheKey, {
        buffer: inputBuf,
        contentType: rawMime,
        processed: false,
        operations: ['passthrough_fallback'],
        originalBytes: inputBuf.length,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      return {
        ok: true,
        buffer: inputBuf,
        contentType: rawMime,
        processed: false,
        operations: ['passthrough_fallback'],
        originalBytes: inputBuf.length,
        optimizedBytes: inputBuf.length,
        latencyMs: Date.now() - t0,
        cached: false,
      };
    }
  } catch (err: any) {
    return {
      ok: false,
      contentType: 'text/plain',
      processed: false,
      operations: [],
      originalBytes: 0,
      optimizedBytes: 0,
      latencyMs: Date.now() - t0,
      cached: false,
      error: err?.name === 'AbortError' ? 'Upstream image fetch timed out.' : String(err?.message || 'Image fetch failed'),
    };
  } finally {
    clearTimeout(timer);
  }
}

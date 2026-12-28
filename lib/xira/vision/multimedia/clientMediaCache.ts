'use client';

/**
 * Client-Side Multimedia & Educational Image Prefetch Cache (Phase 5 Finalization)
 *
 * - Bounded LRU cache (max 40 step bundles) preventing duplicate /api/xira/v1/multimedia calls.
 * - Single-flight request deduplication (inFlight map).
 * - Network-aware prefetching: skips background prefetch on Save-Data or slow 2G connections.
 * - Browser image warming via `new Image()` using the authorized WebP image-proxy URL.
 */

import type { StepMultimediaBundle, MultimediaResourceV1 } from './multimediaTypes';
import { buildEducationalImageProxyUrl } from '../imageProxyUrl';

const MAX_CACHE_ENTRIES = 40;
const BUNDLE_CACHE = new Map<string, StepMultimediaBundle>();
const IN_FLIGHT = new Map<string, Promise<StepMultimediaBundle | null>>();
const WARMED_IMAGES = new Set<string>();

export interface MediaFetchInput {
  conceptSlug: string;
  conceptName: string;
  subject: string;
  stepId: string;
  stepTitle: string;
  learningObjective?: string;
  conciseTheory?: string;
}

export function buildMediaCacheKey(conceptSlug: string, stepId: string): string {
  return `${conceptSlug}::${stepId}`;
}

export function getCachedStepMultimedia(conceptSlug: string, stepId: string): StepMultimediaBundle | null {
  return BUNDLE_CACHE.get(buildMediaCacheKey(conceptSlug, stepId)) ?? null;
}

export function primeStepMultimediaCache(conceptSlug: string, stepId: string, bundle: StepMultimediaBundle): void {
  const key = buildMediaCacheKey(conceptSlug, stepId);
  if (BUNDLE_CACHE.size >= MAX_CACHE_ENTRIES && !BUNDLE_CACHE.has(key)) {
    const oldest = BUNDLE_CACHE.keys().next().value;
    if (oldest) BUNDLE_CACHE.delete(oldest);
  }
  BUNDLE_CACHE.set(key, bundle);
}

export function shouldAllowBackgroundPrefetch(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData) return false;
  if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return false;
  return true;
}

export function extractFirstEducationalImage(bundle: StepMultimediaBundle | null): MultimediaResourceV1 | null {
  if (!bundle) return null;
  const all = [
    ...(bundle.primaryResource ? [bundle.primaryResource] : []),
    ...(bundle.secondaryResources || []),
  ];
  return (
    all.find(
      (r) =>
        r &&
        r.provider !== 'xpedition_deterministic' &&
        (r.mediaType === 'static_image' || r.mediaType === 'educational_illustration' || r.mediaType === 'scientific_diagram') &&
        Boolean(r.thumbnailUrl || r.authorizedEmbedUrl)
    ) || null
  );
}

/**
 * Warms the browser HTTP cache for a single educational image via the authorized Sharp WebP proxy.
 */
export function warmEducationalImage(resource: MultimediaResourceV1 | null, maxWidth = 800): void {
  if (typeof window === 'undefined' || !resource) return;
  const rawImgUrl = resource.thumbnailUrl || resource.authorizedEmbedUrl || '';
  if (!rawImgUrl) return;
  const proxyUrl = buildEducationalImageProxyUrl(rawImgUrl, resource.licenseName, maxWidth);
  const target = proxyUrl || rawImgUrl;
  if (WARMED_IMAGES.has(target)) return;
  if (WARMED_IMAGES.size > 60) {
    const first = WARMED_IMAGES.values().next().value;
    if (first) WARMED_IMAGES.delete(first);
  }
  WARMED_IMAGES.add(target);
  const img = new window.Image();
  img.decoding = 'async';
  img.src = target;
}

/**
 * Single-flight, cache-first multimedia fetcher with optional AbortSignal.
 */
export async function fetchStepMultimediaCached(
  input: MediaFetchInput,
  signal?: AbortSignal
): Promise<{ bundle: StepMultimediaBundle | null; cached: boolean; authRequired?: boolean }> {
  const key = buildMediaCacheKey(input.conceptSlug, input.stepId);
  const existing = BUNDLE_CACHE.get(key);
  if (existing) {
    return { bundle: existing, cached: true };
  }

  let flight = IN_FLIGHT.get(key);
  let authRequired = false;

  if (!flight) {
    flight = (async () => {
      try {
        const res = await fetch('/api/xira/v1/multimedia', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify(input),
        });
        if (!res.ok) {
          if (res.status === 401) authRequired = true;
          return null;
        }
        const json = await res.json();
        const raw = json?.data?.stepId
          ? json.data
          : json?.bundle?.stepId
            ? json.bundle
            : json?.data?.bundle?.stepId
              ? json.data.bundle
              : null;
        if (raw) {
          primeStepMultimediaCache(input.conceptSlug, input.stepId, raw as StepMultimediaBundle);
          // Immediately warm the browser cache for the lead educational image
          warmEducationalImage(extractFirstEducationalImage(raw as StepMultimediaBundle), 800);
          return raw as StepMultimediaBundle;
        }
        return null;
      } catch {
        return null;
      } finally {
        IN_FLIGHT.delete(key);
      }
    })();
    IN_FLIGHT.set(key, flight);
  }

  const bundle = await flight;
  return { bundle, cached: false, authRequired };
}

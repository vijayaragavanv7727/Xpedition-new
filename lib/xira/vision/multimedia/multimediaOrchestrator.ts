/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.6: Universal Step-Level Multimedia Orchestrator
 *
 * Pipeline:
 *   MultimediaIntentInput (with optional Phase 3 adaptive mastery/misconception context)
 *   -> Multimedia Intent Classification
 *   -> PII-Free Semantic Query Generation
 *   -> Quota-Aware Cached Provider Router (Wikimedia, NASA, Openverse, OER, Optional YouTube, Local Deterministic)
 *   -> 12-Signal Transparent Ranking & Rejection Gates
 *   -> Step-Level Deduplicated Resource Attachment with Guaranteed Local Deterministic Fallback
 */

import { classifyMultimediaIntent } from './multimediaRouter';
import {
  buildLocalDeterministicResource,
  searchCuratedOer,
  searchNasaLibrary,
  searchOpenverseImages,
  searchWikimediaMultimedia,
  searchYouTubeOfficial,
  type ProviderSearchOutput,
} from './providers';
import { planStepMultimediaQueries } from './queryPlanner';
import {
  defaultMultimediaQuotaCache,
  MultimediaQuotaCache,
  PROVIDER_POLICIES,
} from './quotaCache';
import { rankMultimediaCandidates } from './relevanceRanker';
import type {
  MultimediaIntentInput,
  MultimediaProviderId,
  MultimediaResourceV1,
  StepMultimediaBundle,
} from './multimediaTypes';

export interface ResolveStepMultimediaOptions {
  allowNetwork?: boolean;
  useYouTubeFixture?: boolean;
  bypassCache?: boolean;
  excludeUrls?: Set<string>;
  fetchImpl?: typeof fetch;
  cache?: MultimediaQuotaCache;
  maxExternalProviders?: number;
}

export class XiraMultimediaOrchestrator {
  constructor(private readonly defaultCache: MultimediaQuotaCache = defaultMultimediaQuotaCache) {}

  async resolveStepMultimedia(
    input: MultimediaIntentInput,
    options?: ResolveStepMultimediaOptions
  ): Promise<StepMultimediaBundle> {
    const t0 = Date.now();
    const cache = options?.cache ?? this.defaultCache;
    const allowNetwork = options?.allowNetwork !== false;

    // 1. Classify educational multimedia intent (including Phase 3 adaptive context)
    const intent = classifyMultimediaIntent(input);

    // 2. Generate bounded PII-scrubbed educational queries (max 3)
    const planned = planStepMultimediaQueries(input, intent);

    // 3. Always prepare guaranteed local deterministic resource (0 network cost, 0 failure risk)
    const localResource = buildLocalDeterministicResource(input, intent);
    const allCandidates: MultimediaResourceV1[] = [localResource];
    const providerStats: StepMultimediaBundle['providerStats'] = [
      {
        provider: 'xpedition_deterministic',
        status: 'ok',
        candidatesFound: 1,
        latencyMs: 0,
      },
    ];

    let anyCached = false;

    // Skip external media calls for abstract/philosophy topics where external video/photos add noise
    const externalProviders = intent.isAbstractOrLowVisual
      ? []
      : intent.preferredProviders
          .filter((p) => p !== 'xpedition_deterministic')
          .slice(0, options?.maxExternalProviders ?? 4);

    for (const provider of externalProviders) {
      const p0 = Date.now();
      const query = planned.primaryQuery;
      const cacheKey = MultimediaQuotaCache.buildKey(provider, query);

      // Shared public metadata cache check (NEVER keyed by userId!)
      if (!options?.bypassCache && !options?.fetchImpl && provider !== 'oer_curated') {
        const hit = cache.get(cacheKey);
        if (hit.hit) {
          anyCached = true;
          const rebound = hit.resources.map((r) => ({ ...r, conceptId: input.conceptSlug, lessonStepId: input.stepId }));
          allCandidates.push(...rebound);
          providerStats.push({
            provider,
            status: hit.negative ? 'empty' : 'ok',
            candidatesFound: rebound.length,
            latencyMs: Date.now() - p0,
          });
          continue;
        }
      }

      // Circuit breaker & daily free-tier quota enforcement
      if (provider !== 'oer_curated') {
        if (cache.isCircuitOpen(provider)) {
          providerStats.push({ provider, status: 'circuit_open', candidatesFound: 0, latencyMs: Date.now() - p0 });
          continue;
        }
        if (!cache.consumeQuota(provider)) {
          providerStats.push({ provider, status: 'quota_exceeded', candidatesFound: 0, latencyMs: Date.now() - p0 });
          continue;
        }
      }

      const executeProvider = async (): Promise<ProviderSearchOutput> => {
        const searchCtx = {
          query,
          queryTokens: planned.queryTokens,
          conceptId: input.conceptSlug,
          stepId: input.stepId,
          intent,
          allowNetwork,
          useYouTubeFixture: options?.useYouTubeFixture,
          fetchImpl: options?.fetchImpl,
        };

        switch (provider) {
          case 'wikimedia_commons':
            return searchWikimediaMultimedia(searchCtx);
          case 'youtube_official':
            return searchYouTubeOfficial(searchCtx);
          case 'nasa_library':
            return searchNasaLibrary(searchCtx);
          case 'openverse':
            return searchOpenverseImages(searchCtx);
          case 'oer_curated':
            return searchCuratedOer(searchCtx);
          default:
            return { provider, status: 'empty', resources: [] };
        }
      };

      // Concurrent request coalescing + bounded retry (maxRetries from PROVIDER_POLICIES)
      const maxRetries = PROVIDER_POLICIES[provider].maxRetries;
      let result: ProviderSearchOutput = { provider, status: 'empty', resources: [] };

      const coalesced = await cache.coalesce(cacheKey, async () => {
        let lastOut: ProviderSearchOutput = { provider, status: 'empty', resources: [] };
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          lastOut = await executeProvider();
          if (lastOut.status === 'ok' || lastOut.status === 'empty' || lastOut.status === 'unconfigured' || lastOut.status === 'fixture') {
            break;
          }
        }
        result = lastOut;
        return lastOut.resources;
      });

      if (coalesced.coalesced) {
        result = { provider, status: coalesced.resources.length > 0 ? 'ok' : 'empty', resources: coalesced.resources };
      }

      if (result.status === 'error' || result.status === 'timeout') {
        cache.recordFailure(provider);
        // Stale-while-error recovery if stale cached metadata exists
        const staleCheck = cache.get(cacheKey);
        if (staleCheck.stale) {
          allCandidates.push(...staleCheck.resources);
          providerStats.push({ provider, status: 'ok', candidatesFound: staleCheck.resources.length, latencyMs: Date.now() - p0 });
          continue;
        }
      } else if (result.status === 'ok' || result.status === 'empty') {
        cache.recordSuccess(provider);
        if (!options?.fetchImpl && provider !== 'oer_curated') {
          cache.set(provider, cacheKey, result.resources);
        }
      }

      allCandidates.push(...result.resources);
      providerStats.push({
        provider,
        status: result.status,
        candidatesFound: result.resources.length,
        latencyMs: Date.now() - p0,
      });
    }

    // 4. Rank all candidates transparently across 12 educational signals
    const ranked = rankMultimediaCandidates({
      candidates: allCandidates,
      queryTokens: planned.queryTokens,
      stepTitle: input.stepTitle,
      intent,
      excludeUrls: options?.excludeUrls,
    });

    const embeddable = ranked.filter((r) => r.resource.embeddingPermission === 'allowed').map((r) => r.resource);
    const linkOnly = ranked.filter((r) => r.resource.embeddingPermission === 'external_link_only').map((r) => r.resource);

    // Choose primary resource respecting mathematical accuracy and adaptive intent
    let primaryResource: MultimediaResourceV1 | null = embeddable[0] || localResource;
    const secondaryResources = embeddable.filter((r) => r.resourceId !== primaryResource?.resourceId).slice(0, 5);

    // Track chosen external URL in excludeUrls if caller wants lesson-wide step deduplication
    if (options?.excludeUrls) {
      if (primaryResource && primaryResource.provider !== 'xpedition_deterministic') {
        options.excludeUrls.add(primaryResource.originalSourceUrl);
      }
      for (const sec of secondaryResources) {
        if (sec.provider !== 'xpedition_deterministic') {
          options.excludeUrls.add(sec.originalSourceUrl);
        }
      }
    }

    const externalLinks = linkOnly.slice(0, 3).map((r) => ({
      title: r.title,
      provider: r.provider,
      url: r.originalSourceUrl,
      licenseName: r.licenseName,
      attributionText: r.attributionText,
      reason: 'External educational reference (embedding restricted or uncertain under provider license).',
    }));

    const hasVerifiedExternal =
      (primaryResource !== null && primaryResource.provider !== 'xpedition_deterministic') ||
      secondaryResources.some((r) => r.provider !== 'xpedition_deterministic') ||
      externalLinks.length > 0;

    return {
      stepId: input.stepId,
      conceptId: input.conceptSlug,
      intent,
      primaryResource,
      secondaryResources,
      externalLinks,
      queriesExecuted: planned.queries,
      cached: anyCached,
      degradedToLocalDeterministic: !hasVerifiedExternal,
      retrievalLatencyMs: Date.now() - t0,
      providerStats,
    };
  }

  /**
   * Maps distinct, objective-aligned multimedia bundles across all steps of a lesson
   * without duplicating the same external resource across consecutive steps.
   */
  async resolveLessonMultimedia(
    steps: MultimediaIntentInput[],
    options?: Omit<ResolveStepMultimediaOptions, 'excludeUrls'>
  ): Promise<StepMultimediaBundle[]> {
    const excludeUrls = new Set<string>();
    const bundles: StepMultimediaBundle[] = [];
    for (const step of steps) {
      const b = await this.resolveStepMultimedia(step, { ...options, excludeUrls });
      bundles.push(b);
    }
    return bundles;
  }
}

export const defaultXiraMultimediaOrchestrator = new XiraMultimediaOrchestrator();

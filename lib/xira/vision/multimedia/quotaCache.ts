/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.10: Quota-Aware Multimedia Metadata Cache,
 * Request Coalescing & Circuit Breaker
 *
 * Strictly stores ONLY public educational multimedia metadata — NEVER private
 * student identifiers, NEVER copyrighted video binaries.
 */

import type { MultimediaProviderId, MultimediaResourceV1 } from './multimediaTypes';

export interface ProviderPolicy {
  ttlHours: number;
  negativeTtlMs: number;
  dailyQuotaLimit: number;
  timeoutMs: number;
  maxRetries: number;
  circuitFailureThreshold: number;
  circuitCooldownMs: number;
}

/**
 * Provider-specific caching & free-tier quota guardrails verified against official TOS:
 * - YouTube Data API v3: free quota is 10,000 units/day (`search.list` = 100 units,
 *   `videos.list` = 1 unit -> cap conservative daily searches at 60 to stay well within free tier;
 *   short 6h metadata TTL respecting API Services Terms).
 * - Wikimedia Commons / NASA / Openverse: open metadata caching with 12-24h TTL and polite daily caps.
 */
export const PROVIDER_POLICIES: Readonly<Record<MultimediaProviderId, ProviderPolicy>> = Object.freeze({
  wikimedia_commons: {
    ttlHours: 24,
    negativeTtlMs: 5 * 60 * 1000,
    dailyQuotaLimit: 500,
    timeoutMs: 4500,
    maxRetries: 1,
    circuitFailureThreshold: 3,
    circuitCooldownMs: 60_000,
  },
  youtube_official: {
    ttlHours: 6,
    negativeTtlMs: 10 * 60 * 1000,
    dailyQuotaLimit: 60,
    timeoutMs: 4500,
    maxRetries: 0, // Never burn 100-unit YouTube search quota on blind retries
    circuitFailureThreshold: 3,
    circuitCooldownMs: 120_000,
  },
  nasa_library: {
    ttlHours: 24,
    negativeTtlMs: 5 * 60 * 1000,
    dailyQuotaLimit: 400,
    timeoutMs: 4500,
    maxRetries: 1,
    circuitFailureThreshold: 3,
    circuitCooldownMs: 60_000,
  },
  openverse: {
    ttlHours: 12,
    negativeTtlMs: 10 * 60 * 1000,
    dailyQuotaLimit: 80, // Anonymous Openverse limit is ~100 req/day -> keep safely under 80
    timeoutMs: 4500,
    maxRetries: 0,
    circuitFailureThreshold: 3,
    circuitCooldownMs: 90_000,
  },
  oer_curated: {
    ttlHours: 168, // 7 days
    negativeTtlMs: 60_000,
    dailyQuotaLimit: 10_000,
    timeoutMs: 1000,
    maxRetries: 0,
    circuitFailureThreshold: 5,
    circuitCooldownMs: 10_000,
  },
  xpedition_deterministic: {
    ttlHours: 168,
    negativeTtlMs: 10_000,
    dailyQuotaLimit: 100_000,
    timeoutMs: 1000,
    maxRetries: 0,
    circuitFailureThreshold: 5,
    circuitCooldownMs: 10_000,
  },
});

interface CacheEntry {
  resources: MultimediaResourceV1[];
  negative: boolean;
  cachedAt: number;
  expiresAt: number;
}

interface CircuitState {
  consecutiveFailures: number;
  openUntil: number;
}

export class MultimediaQuotaCache {
  private entries = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<MultimediaResourceV1[]>>();
  private circuits = new Map<MultimediaProviderId, CircuitState>();
  private dailyQuotaUsed = new Map<string, number>(); // `${provider}::${YYYY-MM-DD}`
  private readonly maxEntries = 400;

  static buildKey(provider: MultimediaProviderId, query: string): string {
    return `${provider}::${query.trim().toLowerCase()}`;
  }

  private quotaKey(provider: MultimediaProviderId, nowMs = Date.now()): string {
    return `${provider}::${new Date(nowMs).toISOString().slice(0, 10)}`;
  }

  getQuotaSnapshot(provider: MultimediaProviderId, nowMs = Date.now()): { used: number; limit: number; remaining: number } {
    const limit = PROVIDER_POLICIES[provider].dailyQuotaLimit;
    const used = this.dailyQuotaUsed.get(this.quotaKey(provider, nowMs)) ?? 0;
    return { used, limit, remaining: Math.max(0, limit - used) };
  }

  consumeQuota(provider: MultimediaProviderId, nowMs = Date.now()): boolean {
    const snap = this.getQuotaSnapshot(provider, nowMs);
    if (snap.remaining <= 0) return false;
    this.dailyQuotaUsed.set(this.quotaKey(provider, nowMs), snap.used + 1);
    return true;
  }

  isCircuitOpen(provider: MultimediaProviderId, nowMs = Date.now()): boolean {
    const st = this.circuits.get(provider);
    if (!st) return false;
    if (nowMs < st.openUntil) return true;
    return false;
  }

  recordSuccess(provider: MultimediaProviderId): void {
    this.circuits.set(provider, { consecutiveFailures: 0, openUntil: 0 });
  }

  recordFailure(provider: MultimediaProviderId, nowMs = Date.now()): void {
    const pol = PROVIDER_POLICIES[provider];
    const cur = this.circuits.get(provider) ?? { consecutiveFailures: 0, openUntil: 0 };
    const nextFail = cur.consecutiveFailures + 1;
    const openUntil = nextFail >= pol.circuitFailureThreshold ? nowMs + pol.circuitCooldownMs : 0;
    this.circuits.set(provider, { consecutiveFailures: nextFail, openUntil });
  }

  get(key: string, nowMs = Date.now()): { hit: boolean; stale: boolean; negative: boolean; resources: MultimediaResourceV1[] } {
    const entry = this.entries.get(key);
    if (!entry) return { hit: false, stale: false, negative: false, resources: [] };
    if (nowMs <= entry.expiresAt) {
      return { hit: true, stale: false, negative: entry.negative, resources: entry.resources };
    }
    // Stale entry kept briefly for stale-on-error recovery
    return { hit: false, stale: !entry.negative && entry.resources.length > 0, negative: entry.negative, resources: entry.resources };
  }

  set(provider: MultimediaProviderId, key: string, resources: MultimediaResourceV1[], nowMs = Date.now()): void {
    const pol = PROVIDER_POLICIES[provider];
    const negative = resources.length === 0;
    const ttlMs = negative ? pol.negativeTtlMs : pol.ttlHours * 3600 * 1000;
    this.entries.set(key, {
      resources,
      negative,
      cachedAt: nowMs,
      expiresAt: nowMs + ttlMs,
    });
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest) this.entries.delete(oldest);
    }
  }

  async coalesce<T extends MultimediaResourceV1[]>(key: string, work: () => Promise<T>): Promise<{ resources: T; coalesced: boolean }> {
    const existing = this.inFlight.get(key);
    if (existing) {
      return { resources: (await existing) as T, coalesced: true };
    }
    const promise = work();
    this.inFlight.set(key, promise);
    try {
      return { resources: await promise, coalesced: false };
    } finally {
      this.inFlight.delete(key);
    }
  }

  clear(): void {
    this.entries.clear();
    this.inFlight.clear();
    this.circuits.clear();
    this.dailyQuotaUsed.clear();
  }
}

export const defaultMultimediaQuotaCache = new MultimediaQuotaCache();

/**
 * XPEDITION Phase 1 — Unified Free-First AI Provider Orchestrator
 *
 * Consolidates Groq (free-tier primary), Google Gemini (free-tier secondary),
 * and deterministic local test providers behind a single hardened boundary:
 *  - Configurable models & timeouts
 *  - Bounded retries with exponential backoff
 *  - HTTP 429 rate-limit detection & circuit breaking
 *  - Automatic provider failover (never infinite loops)
 *  - Single-flight request deduplication
 *  - Configurable daily token & request budget guardrails
 *  - Mandatory PII scrubbing before any outbound network call
 *  - Strict zero-paid-AI enforcement (PAID_AI_ENABLED=false by default)
 *  - Honest temporary-unavailability failure (never masquerades mock data as AI)
 */

import crypto from 'crypto';
import { scrubPii } from '../security/piiScrubber';

export type OrchestratorProviderId = 'groq' | 'gemini' | 'xira_slm' | 'mock_test';

export interface OrchestratorRequest {
  systemPrompt: string;
  userPrompt: string;
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  dedupKey?: string;
  route?: string;
  preferredProviders?: OrchestratorProviderId[];
  maxRetriesPerProvider?: number;
}

export interface OrchestratorUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface OrchestratorResponse<T = unknown> {
  ok: boolean;
  provider: OrchestratorProviderId | 'none';
  modelUsed?: string;
  text: string;
  data: T | null;
  latencyMs: number;
  usage: OrchestratorUsage;
  attempts: number;
  fallbackUsed: boolean;
  deduplicated?: boolean;
  errorCode?:
    | 'ALL_PROVIDERS_UNAVAILABLE'
    | 'QUOTA_EXCEEDED'
    | 'RATE_LIMITED'
    | 'TIMEOUT'
    | 'MALFORMED_JSON'
    | 'MISSING_CREDENTIALS';
  errorMessage?: string;
}

export interface OrchestratorProviderAdapter {
  readonly id: OrchestratorProviderId;
  readonly isPaid: boolean;
  isAvailable(): boolean;
  getModels(): string[];
  invoke(params: {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    json: boolean;
    temperature: number;
    maxTokens: number;
    timeoutMs: number;
  }): Promise<{
    ok: boolean;
    status?: number;
    text?: string;
    usage?: Partial<OrchestratorUsage>;
    error?: string;
  }>;
}

interface CircuitState {
  consecutiveFailures: number;
  openedAt: number | null;
}

export interface DailyBudgetConfig {
  maxDailyRequests: number;
  maxDailyTokens: number;
}

export interface OrchestratorHealthSnapshot {
  providers: Array<{
    id: OrchestratorProviderId;
    available: boolean;
    circuitOpen: boolean;
    consecutiveFailures: number;
    models: string[];
  }>;
  dailyUsage: {
    dayKey: string;
    requests: number;
    tokens: number;
    maxDailyRequests: number;
    maxDailyTokens: number;
  };
}

const DEFAULT_TIMEOUT_MS = 22_000;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_COOLDOWN_MS = 45_000;
const BASE_BACKOFF_MS = 350;

function stripCodeFences(raw: string): string {
  let cleaned = (raw || '').trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function utcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export class GroqOrchestratorAdapter implements OrchestratorProviderAdapter {
  readonly id: OrchestratorProviderId = 'groq';
  readonly isPaid = false;

  isAvailable(): boolean {
    if (process.env.GROQ_ENABLED === 'false' || process.env.GROQ_ENABLED === '0') return false;
    return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
  }

  getModels(): string[] {
    const configured = process.env.GROQ_MODEL?.trim();
    return Array.from(
      new Set([
        ...(configured ? [configured] : []),
        'openai/gpt-oss-120b',
        'openai/gpt-oss-20b',
        'groq/compound',
      ])
    );
  }

  async invoke(params: {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    json: boolean;
    temperature: number;
    maxTokens: number;
    timeoutMs: number;
  }) {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) return { ok: false, status: 401, error: 'GROQ_API_KEY missing' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const payload: Record<string, unknown> = {
        model: params.model,
        temperature: params.temperature,
        max_tokens: params.maxTokens,
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: params.userPrompt },
        ],
      };
      if (params.json) {
        payload.response_format = { type: 'json_object' };
      }

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const bodySnippet = await res.text().catch(() => '');
        return {
          ok: false,
          status: res.status,
          error: `Groq HTTP ${res.status}: ${bodySnippet.slice(0, 140)}`,
        };
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text || typeof text !== 'string') {
        return { ok: false, status: 502, error: 'Groq returned empty content' };
      }
      return {
        ok: true,
        status: 200,
        text,
        usage: {
          promptTokens: data?.usage?.prompt_tokens ?? estimateTokens(params.systemPrompt + params.userPrompt),
          completionTokens: data?.usage?.completion_tokens ?? estimateTokens(text),
          totalTokens: data?.usage?.total_tokens ?? estimateTokens(params.systemPrompt + params.userPrompt + text),
        },
      };
    } catch (err: any) {
      const isTimeout = err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort');
      return {
        ok: false,
        status: isTimeout ? 408 : 503,
        error: isTimeout ? `Groq timeout after ${params.timeoutMs}ms` : String(err?.message || 'Groq network error'),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export class GeminiFreeOrchestratorAdapter implements OrchestratorProviderAdapter {
  readonly id: OrchestratorProviderId = 'gemini';
  readonly isPaid = false;

  isAvailable(): boolean {
    if (process.env.GEMINI_ENABLED === 'false' || process.env.GEMINI_ENABLED === '0') return false;
    return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  }

  getModels(): string[] {
    const configured = process.env.GEMINI_MODEL?.trim();
    return Array.from(
      new Set([
        ...(configured ? [configured] : []),
        'gemini-3.5-flash-lite',
        'gemini-2.5-flash-lite',
        'gemini-flash-latest',
      ])
    );
  }

  async invoke(params: {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    json: boolean;
    temperature: number;
    maxTokens: number;
    timeoutMs: number;
  }) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return { ok: false, status: 401, error: 'GEMINI_API_KEY missing' };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), params.timeoutMs);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;
      const isGemini25 = params.model.includes('2.5');
      const payload: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: params.systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
        generationConfig: {
          temperature: params.temperature,
          maxOutputTokens: params.maxTokens,
          ...(params.json ? { responseMimeType: 'application/json' } : {}),
          ...(isGemini25 ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const bodySnippet = await res.text().catch(() => '');
        return {
          ok: false,
          status: res.status,
          error: `Gemini HTTP ${res.status}: ${bodySnippet.slice(0, 140)}`,
        };
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text || typeof text !== 'string') {
        return { ok: false, status: 502, error: 'Gemini returned empty content' };
      }

      const promptTokens = data?.usageMetadata?.promptTokenCount ?? estimateTokens(params.systemPrompt + params.userPrompt);
      const completionTokens = data?.usageMetadata?.candidatesTokenCount ?? estimateTokens(text);
      return {
        ok: true,
        status: 200,
        text,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: data?.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens,
        },
      };
    } catch (err: any) {
      const isTimeout = err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort');
      return {
        ok: false,
        status: isTimeout ? 408 : 503,
        error: isTimeout ? `Gemini timeout after ${params.timeoutMs}ms` : String(err?.message || 'Gemini network error'),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

export class AiOrchestrator {
  private adapters = new Map<OrchestratorProviderId, OrchestratorProviderAdapter>();
  private circuits = new Map<OrchestratorProviderId, CircuitState>();
  private inFlight = new Map<string, Promise<OrchestratorResponse<any>>>();
  private usageDayKey = utcDayKey();
  private dailyRequests = 0;
  private dailyTokens = 0;
  private budget: DailyBudgetConfig;
  private sleepFn: (ms: number) => Promise<void>;

  constructor(options?: {
    adapters?: OrchestratorProviderAdapter[];
    budget?: Partial<DailyBudgetConfig>;
    sleepFn?: (ms: number) => Promise<void>;
  }) {
    const initial = options?.adapters ?? [new GroqOrchestratorAdapter(), new GeminiFreeOrchestratorAdapter()];
    for (const adapter of initial) {
      this.registerAdapter(adapter);
    }
    this.budget = {
      maxDailyRequests: options?.budget?.maxDailyRequests ?? (Number(process.env.XPEDITION_AI_MAX_DAILY_REQUESTS) || 350),
      maxDailyTokens: options?.budget?.maxDailyTokens ?? (Number(process.env.XPEDITION_AI_MAX_DAILY_TOKENS) || 320_000),
    };
    this.sleepFn = options?.sleepFn ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  registerAdapter(adapter: OrchestratorProviderAdapter) {
    this.adapters.set(adapter.id, adapter);
    if (!this.circuits.has(adapter.id)) {
      this.circuits.set(adapter.id, { consecutiveFailures: 0, openedAt: null });
    }
  }

  private refreshDayIfNeeded() {
    const today = utcDayKey();
    if (today !== this.usageDayKey) {
      this.usageDayKey = today;
      this.dailyRequests = 0;
      this.dailyTokens = 0;
    }
  }

  private isCircuitOpen(id: OrchestratorProviderId): boolean {
    const state = this.circuits.get(id);
    if (!state || state.openedAt === null) return false;
    if (Date.now() - state.openedAt >= CIRCUIT_COOLDOWN_MS) {
      state.openedAt = null;
      state.consecutiveFailures = 0;
      return false;
    }
    return true;
  }

  private recordSuccess(id: OrchestratorProviderId, tokens: number) {
    this.refreshDayIfNeeded();
    this.dailyRequests += 1;
    this.dailyTokens += Math.max(0, tokens);
    this.circuits.set(id, { consecutiveFailures: 0, openedAt: null });
  }

  private recordFailure(id: OrchestratorProviderId) {
    const current = this.circuits.get(id) ?? { consecutiveFailures: 0, openedAt: null };
    const nextFailures = current.consecutiveFailures + 1;
    this.circuits.set(id, {
      consecutiveFailures: nextFailures,
      openedAt: nextFailures >= CIRCUIT_FAILURE_THRESHOLD ? Date.now() : current.openedAt,
    });
  }

  resetUsageAndCircuits() {
    this.usageDayKey = utcDayKey();
    this.dailyRequests = 0;
    this.dailyTokens = 0;
    this.circuits.forEach((_, key) => {
      this.circuits.set(key, { consecutiveFailures: 0, openedAt: null });
    });
  }

  getHealth(): OrchestratorHealthSnapshot {
    this.refreshDayIfNeeded();
    const providers = Array.from(this.adapters.values()).map((a) => ({
      id: a.id,
      available: a.isAvailable(),
      circuitOpen: this.isCircuitOpen(a.id),
      consecutiveFailures: this.circuits.get(a.id)?.consecutiveFailures ?? 0,
      models: a.getModels(),
    }));
    return {
      providers,
      dailyUsage: {
        dayKey: this.usageDayKey,
        requests: this.dailyRequests,
        tokens: this.dailyTokens,
        maxDailyRequests: this.budget.maxDailyRequests,
        maxDailyTokens: this.budget.maxDailyTokens,
      },
    };
  }

  async generate<T = unknown>(req: OrchestratorRequest): Promise<OrchestratorResponse<T>> {
    const startTime = Date.now();
    this.refreshDayIfNeeded();

    const scrubbedSystem = scrubPii(req.systemPrompt, 10_000);
    const scrubbedUser = scrubPii(req.userPrompt, 10_000);
    const maxTokens = Math.max(64, Math.min(4000, Number(req.maxTokens) || 2400));
    const timeoutMs = Math.max(1000, Math.min(45_000, Number(req.timeoutMs) || DEFAULT_TIMEOUT_MS));
    const jsonMode = Boolean(req.json);
    const temperature = req.temperature ?? 0.3;
    const maxRetries = Math.max(0, Math.min(2, req.maxRetriesPerProvider ?? 1));

    // 1. Free-tier daily budget guardrail (prevents uncontrolled quota exhaustion)
    const projectedTokens = estimateTokens(scrubbedSystem + scrubbedUser) + Math.min(maxTokens, 1500);
    if (
      this.dailyRequests >= this.budget.maxDailyRequests ||
      this.dailyTokens + projectedTokens > this.budget.maxDailyTokens
    ) {
      return {
        ok: false,
        provider: 'none',
        text: '',
        data: null,
        latencyMs: Date.now() - startTime,
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        attempts: 0,
        fallbackUsed: false,
        errorCode: 'QUOTA_EXCEEDED',
        errorMessage: 'Free-tier daily AI usage limit reached. Please try again later or explore curated lessons.',
      };
    }

    // 2. Single-flight deduplication for identical concurrent requests
    const dedupKey =
      req.dedupKey ||
      crypto.createHash('sha256').update(`${req.route || 'orch'}:${jsonMode}:${scrubbedSystem}:${scrubbedUser}`).digest('hex');

    const existing = this.inFlight.get(dedupKey);
    if (existing) {
      const shared = await existing;
      return { ...shared, deduplicated: true } as OrchestratorResponse<T>;
    }

    const workPromise = this.executeWithFallback<T>({
      startTime,
      systemPrompt: scrubbedSystem,
      userPrompt: scrubbedUser,
      json: jsonMode,
      temperature,
      maxTokens,
      timeoutMs,
      maxRetries,
      preferredProviders: req.preferredProviders,
    });

    this.inFlight.set(dedupKey, workPromise);
    try {
      return await workPromise;
    } finally {
      this.inFlight.delete(dedupKey);
    }
  }

  private async executeWithFallback<T>(params: {
    startTime: number;
    systemPrompt: string;
    userPrompt: string;
    json: boolean;
    temperature: number;
    maxTokens: number;
    timeoutMs: number;
    maxRetries: number;
    preferredProviders?: OrchestratorProviderId[];
  }): Promise<OrchestratorResponse<T>> {
    const paidAllowed = process.env.PAID_AI_ENABLED === 'true' || process.env.PAID_AI_ENABLED === '1';
    const order = params.preferredProviders ?? Array.from(this.adapters.keys());

    const eligible: OrchestratorProviderAdapter[] = [];
    let anyConfigured = false;

    for (const id of order) {
      const adapter = this.adapters.get(id);
      if (!adapter) continue;
      if (adapter.isPaid && !paidAllowed) continue;
      if (!adapter.isAvailable()) continue;
      anyConfigured = true;
      if (this.isCircuitOpen(id)) continue;
      eligible.push(adapter);
    }

    if (!anyConfigured) {
      return {
        ok: false,
        provider: 'none',
        text: '',
        data: null,
        latencyMs: Date.now() - params.startTime,
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        attempts: 0,
        fallbackUsed: false,
        errorCode: 'MISSING_CREDENTIALS',
        errorMessage: 'No free-tier AI provider credentials are configured on this server.',
      };
    }

    if (eligible.length === 0) {
      return {
        ok: false,
        provider: 'none',
        text: '',
        data: null,
        latencyMs: Date.now() - params.startTime,
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        attempts: 0,
        fallbackUsed: false,
        errorCode: 'ALL_PROVIDERS_UNAVAILABLE',
        errorMessage: 'All AI providers are temporarily cooling down after repeated failures. Please retry shortly.',
      };
    }

    let totalAttempts = 0;
    let sawRateLimit = false;
    let sawTimeout = false;
    let sawMalformedJson = false;
    let lastError = 'All configured AI providers failed.';

    for (let providerIdx = 0; providerIdx < eligible.length; providerIdx++) {
      const adapter = eligible[providerIdx];
      const models = adapter.getModels().slice(0, 3);

      for (const model of models) {
        for (let retry = 0; retry <= params.maxRetries; retry++) {
          totalAttempts += 1;
          const res = await adapter.invoke({
            model,
            systemPrompt: params.systemPrompt,
            userPrompt: params.userPrompt,
            json: params.json,
            temperature: params.temperature,
            maxTokens: params.maxTokens,
            timeoutMs: params.timeoutMs,
          });

          if (res.ok && res.text) {
            const cleaned = params.json ? stripCodeFences(res.text) : res.text.trim();
            let parsed: T | null = null;
            if (params.json) {
              try {
                parsed = JSON.parse(cleaned) as T;
              } catch {
                sawMalformedJson = true;
                lastError = `${adapter.id}/${model} returned malformed JSON`;
                if (retry < params.maxRetries) {
                  await this.sleepFn(BASE_BACKOFF_MS * Math.pow(2, retry));
                  continue;
                }
                break;
              }
            }

            const usage: OrchestratorUsage = {
              promptTokens: res.usage?.promptTokens ?? estimateTokens(params.systemPrompt + params.userPrompt),
              completionTokens: res.usage?.completionTokens ?? estimateTokens(cleaned),
              totalTokens: res.usage?.totalTokens ?? estimateTokens(params.systemPrompt + params.userPrompt + cleaned),
            };
            this.recordSuccess(adapter.id, usage.totalTokens);
            return {
              ok: true,
              provider: adapter.id,
              modelUsed: model,
              text: cleaned,
              data: parsed,
              latencyMs: Date.now() - params.startTime,
              usage,
              attempts: totalAttempts,
              fallbackUsed: providerIdx > 0,
            };
          }

          lastError = res.error || `${adapter.id}/${model} failed`;
          if (res.status === 429) {
            sawRateLimit = true;
            // On 429, fail over quickly to the next model/provider rather than hammering the same bucket
            break;
          }
          if (res.status === 408) {
            sawTimeout = true;
          }
          if (res.status === 401 || res.status === 403) {
            break;
          }
          if (retry < params.maxRetries) {
            await this.sleepFn(BASE_BACKOFF_MS * Math.pow(2, retry));
          }
        }
      }

      this.recordFailure(adapter.id);
    }

    const errorCode = sawRateLimit
      ? 'RATE_LIMITED'
      : sawTimeout
      ? 'TIMEOUT'
      : sawMalformedJson
      ? 'MALFORMED_JSON'
      : 'ALL_PROVIDERS_UNAVAILABLE';

    return {
      ok: false,
      provider: 'none',
      text: '',
      data: null,
      latencyMs: Date.now() - params.startTime,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      attempts: totalAttempts,
      fallbackUsed: eligible.length > 1,
      errorCode,
      errorMessage: lastError,
    };
  }
}

export const defaultAiOrchestrator = new AiOrchestrator();

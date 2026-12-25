/**
 * XIRA AI — Hardened Optional SLM / Local Compatible Inference Adapter (Phase 2C.7)
 *
 * Implements the Phase 1 OrchestratorProviderAdapter contract for an optional
 * base or LoRA-adapted XIRA SLM (e.g., Qwen2.5-1.5B-Instruct or verified
 * XIRA-SLM-0.2 served via llama.cpp server, Ollama, vLLM, or an OpenAI-compatible
 * endpoint).
 *
 * Safeguards:
 *  - Feature-flagged OFF by default (`XIRA_SLM_ENABLED=false`) AND release-gate
 *    locked (`XIRA_SLM_RELEASE_GATE_PASSED=false`) so unverified or regressed
 *    adapters (such as XIRA-SLM-0.1) can NEVER silently replace Groq/Gemini.
 *  - SSRF endpoint validation (blocks cloud metadata IPs and non-localhost HTTP).
 *  - Request validation (prompt length, clamped max_tokens, non-empty input).
 *  - Built-in sliding-window rate limiter (default 30 RPM) triggering clean fallback.
 *  - Cached `/health` & `/v1/models` health checks with bounded timeouts.
 *  - Output safety (XSS script rejection) & JSON schema validation when json=true.
 *  - Privacy-preserving telemetry: aggregate numeric counters ONLY — zero prompts,
 *    zero responses, zero user IDs or PII stored.
 */

import type { OrchestratorProviderAdapter, OrchestratorProviderId } from '../ai/orchestrator';

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  '100.100.100.200',
  'fd00:ec2::254',
]);

const MAX_PROMPT_CHARS = 16000;
const MAX_OUTPUT_TOKENS = 2048;
const HEALTH_CACHE_TTL_MS = 30_000;
const UNSAFE_HTML_RE = /<\s*script\b|javascript\s*:|on(?:error|load)\s*=/i;

export const XIRA_PINNED_BASE_MODEL = 'Qwen/Qwen2.5-1.5B-Instruct';
export const XIRA_PINNED_BASE_REVISION = '989aa7980e4cf806f80c7fef2b1adb7bc71aa306';

/** Rejected LoRA adapters that failed release gates and are permanently blocked. */
const REJECTED_ADAPTER_PATTERN =
  /(xira[-_]?edu[-_]?qwen2\.5[-_]?1\.5b[-_]?lora[-_]?v0\.[12]|xira[-_]?slm[-_]?0\.[12]|exp1[-_]?lr2e5|exp2[-_]?lr5e5|rejected)/i;

export function isRejectedSlmAdapter(modelOrVersion: string | undefined): boolean {
  if (!modelOrVersion) return false;
  return REJECTED_ADAPTER_PATTERN.test(modelOrVersion.trim());
}

export interface SlmHealthStatus {
  healthy: boolean;
  checkedAt: number;
  latencyMs: number;
  endpointConfigured: boolean;
  releaseGatePassed: boolean;
  reportedModel?: string;
  error?: string;
}

export interface SlmPrivacyTelemetry {
  activeModel: string;
  baseModel: string;
  baseModelRevision: string;
  adapterVersion: string;
  releaseGatePassed: boolean;
  rejectedAdapterBlocked: boolean;
  totalRequests: number;
  successCount: number;
  fallbackTriggerCount: number;
  rateLimitedCount: number;
  timeoutCount: number;
  schemaValidationFailures: number;
  avgLatencyMs: number;
  lastErrorCode?: string;
}

export function validateSlmEndpointUrl(rawUrl: string | undefined): {
  valid: boolean;
  normalized?: string;
  reason?: string;
} {
  if (!rawUrl || !rawUrl.trim()) {
    return { valid: false, reason: 'XIRA_SLM_ENDPOINT is not configured.' };
  }
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, reason: 'Only http/https SLM endpoints are permitted.' };
    }
    const host = parsed.hostname.toLowerCase();
    if (BLOCKED_METADATA_HOSTS.has(host)) {
      return { valid: false, reason: 'Cloud metadata host blocked by SSRF policy.' };
    }
    if (parsed.protocol === 'http:' && host !== '127.0.0.1' && host !== 'localhost') {
      return { valid: false, reason: 'Non-localhost SLM endpoints must use HTTPS.' };
    }
    return { valid: true, normalized: parsed.toString().replace(/\/+$/, '') };
  } catch {
    return { valid: false, reason: 'Invalid XIRA_SLM_ENDPOINT URL.' };
  }
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export interface XiraSlmAdapterOptions {
  endpoint?: string;
  modelName?: string;
  baseModel?: string;
  baseModelRevision?: string;
  adapterVersion?: string;
  enabled?: boolean;
  releaseGatePassed?: boolean;
  maxRequestsPerMinute?: number;
  fetchImpl?: typeof fetch;
}

export class XiraSlmInferenceAdapter implements OrchestratorProviderAdapter {
  readonly id: OrchestratorProviderId = 'xira_slm';
  readonly isPaid = false;

  private readonly requestTimestamps: number[] = [];
  private cachedHealth: SlmHealthStatus | null = null;
  private totalRequests = 0;
  private successCount = 0;
  private fallbackTriggerCount = 0;
  private rateLimitedCount = 0;
  private timeoutCount = 0;
  private schemaValidationFailures = 0;
  private cumulativeLatencyMs = 0;
  private lastErrorCode?: string;

  constructor(private readonly options?: XiraSlmAdapterOptions) {}

  getBaseModel(): string {
    return this.options?.baseModel || process.env.XIRA_SLM_BASE_MODEL || XIRA_PINNED_BASE_MODEL;
  }

  getBaseModelRevision(): string {
    return this.options?.baseModelRevision || process.env.XIRA_SLM_BASE_REVISION || XIRA_PINNED_BASE_REVISION;
  }

  getAdapterVersion(): string {
    return this.options?.adapterVersion || process.env.XIRA_SLM_ADAPTER_VERSION || 'frozen-base-no-lora';
  }

  hasRejectedAdapterConfigured(): boolean {
    const model = this.options?.modelName || process.env.XIRA_SLM_MODEL;
    const adapter = this.getAdapterVersion();
    return isRejectedSlmAdapter(model) || isRejectedSlmAdapter(adapter);
  }

  isReleaseGatePassed(): boolean {
    if (this.hasRejectedAdapterConfigured()) return false;
    if (typeof this.options?.releaseGatePassed === 'boolean') {
      return this.options.releaseGatePassed;
    }
    return process.env.XIRA_SLM_RELEASE_GATE_PASSED === 'true';
  }

  private getEndpoint(): string | undefined {
    const enabled = this.options?.enabled ?? process.env.XIRA_SLM_ENABLED === 'true';
    if (!enabled) return undefined;
    if (this.hasRejectedAdapterConfigured()) return undefined;
    if (!this.isReleaseGatePassed()) return undefined;
    const raw = this.options?.endpoint ?? process.env.XIRA_SLM_ENDPOINT;
    const check = validateSlmEndpointUrl(raw);
    return check.valid ? check.normalized : undefined;
  }

  isAvailable(): boolean {
    if (!this.getEndpoint()) return false;
    // If a recent health check failed within TTL, fail fast to Groq/Gemini fallback
    if (
      this.cachedHealth &&
      !this.cachedHealth.healthy &&
      Date.now() - this.cachedHealth.checkedAt < HEALTH_CACHE_TTL_MS
    ) {
      return false;
    }
    return true;
  }

  getModels(): string[] {
    const configured =
      this.options?.modelName ||
      process.env.XIRA_SLM_MODEL ||
      XIRA_PINNED_BASE_MODEL;
    return [configured];
  }

  private getMaxRpm(): number {
    const envVal = Number(process.env.XIRA_SLM_MAX_RPM || '30');
    const chosen = this.options?.maxRequestsPerMinute ?? (Number.isFinite(envVal) ? envVal : 30);
    return Math.max(1, Math.min(chosen, 300));
  }

  private consumeRateLimitSlot(now: number): boolean {
    const windowStart = now - 60_000;
    while (this.requestTimestamps.length > 0 && this.requestTimestamps[0] < windowStart) {
      this.requestTimestamps.shift();
    }
    if (this.requestTimestamps.length >= this.getMaxRpm()) {
      return false;
    }
    this.requestTimestamps.push(now);
    return true;
  }

  /**
   * Privacy-preserving operational telemetry snapshot (strictly aggregate metrics;
   * never stores prompts, learner queries, responses, or PII).
   */
  getTelemetrySnapshot(): SlmPrivacyTelemetry {
    return {
      activeModel: this.getModels()[0],
      baseModel: this.getBaseModel(),
      baseModelRevision: this.getBaseModelRevision(),
      adapterVersion: this.getAdapterVersion(),
      releaseGatePassed: this.isReleaseGatePassed(),
      rejectedAdapterBlocked: this.hasRejectedAdapterConfigured(),
      totalRequests: this.totalRequests,
      successCount: this.successCount,
      fallbackTriggerCount: this.fallbackTriggerCount,
      rateLimitedCount: this.rateLimitedCount,
      timeoutCount: this.timeoutCount,
      schemaValidationFailures: this.schemaValidationFailures,
      avgLatencyMs: this.totalRequests > 0 ? Math.round(this.cumulativeLatencyMs / this.totalRequests) : 0,
      lastErrorCode: this.lastErrorCode,
    };
  }

  async checkHealth(options?: { force?: boolean; timeoutMs?: number }): Promise<SlmHealthStatus> {
    const now = Date.now();
    if (!options?.force && this.cachedHealth && now - this.cachedHealth.checkedAt < HEALTH_CACHE_TTL_MS) {
      return this.cachedHealth;
    }

    if (this.hasRejectedAdapterConfigured()) {
      const status: SlmHealthStatus = {
        healthy: false,
        checkedAt: now,
        latencyMs: 0,
        endpointConfigured: Boolean((this.options?.endpoint ?? process.env.XIRA_SLM_ENDPOINT)?.trim()),
        releaseGatePassed: false,
        error: 'Configured XIRA LoRA adapter failed release gates and is permanently blocked.',
      };
      this.cachedHealth = status;
      return status;
    }

    const endpoint = this.getEndpoint();
    if (!endpoint) {
      const status: SlmHealthStatus = {
        healthy: false,
        checkedAt: now,
        latencyMs: 0,
        endpointConfigured: Boolean((this.options?.endpoint ?? process.env.XIRA_SLM_ENDPOINT)?.trim()),
        releaseGatePassed: this.isReleaseGatePassed(),
        error: this.isReleaseGatePassed()
          ? 'XIRA SLM adapter is disabled or endpoint invalid.'
          : 'XIRA SLM blocked by release gate (XIRA_SLM_RELEASE_GATE_PASSED != true).',
      };
      this.cachedHealth = status;
      return status;
    }

    const fetcher = this.options?.fetchImpl ?? fetch;
    const timeoutMs = Math.min(Math.max(options?.timeoutMs ?? 3000, 500), 10_000);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const t0 = Date.now();

    try {
      const baseOrigin = endpoint.replace(/\/v1\/chat\/completions$/, '');
      const headers: Record<string, string> = {};
      const token = process.env.XIRA_SLM_API_KEY?.trim();
      if (token) headers.Authorization = `Bearer ${token}`;

      // Probe OpenAI-compatible /v1/models first, then /health
      let res = await fetcher(`${baseOrigin}/v1/models`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      }).catch(() => null);

      if (!res || !res.ok) {
        res = await fetcher(`${baseOrigin}/health`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });
      }

      const latencyMs = Date.now() - t0;
      if (!res.ok) {
        this.cachedHealth = {
          healthy: false,
          checkedAt: Date.now(),
          latencyMs,
          endpointConfigured: true,
          releaseGatePassed: true,
          error: `Health probe HTTP ${res.status}`,
        };
        return this.cachedHealth;
      }

      let reportedModel: string | undefined;
      try {
        const body = await res.json();
        reportedModel = body?.data?.[0]?.id || body?.model || undefined;
      } catch {
        // Plain-text OK from /health is acceptable
      }

      this.cachedHealth = {
        healthy: true,
        checkedAt: Date.now(),
        latencyMs,
        endpointConfigured: true,
        releaseGatePassed: true,
        reportedModel,
      };
      return this.cachedHealth;
    } catch (err: any) {
      this.cachedHealth = {
        healthy: false,
        checkedAt: Date.now(),
        latencyMs: Date.now() - t0,
        endpointConfigured: true,
        releaseGatePassed: true,
        error: err?.name === 'AbortError' ? `Health probe timed out (${timeoutMs}ms)` : String(err?.message || 'SLM unreachable'),
      };
      return this.cachedHealth;
    } finally {
      clearTimeout(timer);
    }
  }

  async invoke(params: {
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
    usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
    error?: string;
  }> {
    const t0 = Date.now();
    this.totalRequests += 1;

    if (this.hasRejectedAdapterConfigured() || isRejectedSlmAdapter(params.model)) {
      this.fallbackTriggerCount += 1;
      this.lastErrorCode = 'REJECTED_ADAPTER_BLOCKED';
      return {
        ok: false,
        status: 503,
        error: 'Requested XIRA LoRA adapter failed release gates and is permanently blocked; falling back to Groq/Gemini',
      };
    }

    const endpoint = this.getEndpoint();
    if (!endpoint) {
      this.fallbackTriggerCount += 1;
      this.lastErrorCode = this.isReleaseGatePassed() ? 'SLM_DISABLED' : 'RELEASE_GATE_BLOCKED';
      return {
        ok: false,
        status: 503,
        error: this.isReleaseGatePassed()
          ? 'XIRA SLM adapter is disabled or unconfigured'
          : 'XIRA SLM routing blocked until release gate passes (XIRA_SLM_RELEASE_GATE_PASSED=true)',
      };
    }

    // Request validation
    const totalChars = (params.systemPrompt?.length || 0) + (params.userPrompt?.length || 0);
    if (!params.userPrompt?.trim() || totalChars > MAX_PROMPT_CHARS) {
      this.fallbackTriggerCount += 1;
      this.lastErrorCode = 'INVALID_REQUEST';
      return {
        ok: false,
        status: 400,
        error: `XIRA SLM request validation failed (prompt chars=${totalChars}, max=${MAX_PROMPT_CHARS})`,
      };
    }

    // Sliding-window rate limit
    if (!this.consumeRateLimitSlot(Date.now())) {
      this.rateLimitedCount += 1;
      this.fallbackTriggerCount += 1;
      this.lastErrorCode = 'RATE_LIMITED';
      return {
        ok: false,
        status: 429,
        error: `XIRA SLM local rate limit exceeded (${this.getMaxRpm()} RPM); falling back to primary provider`,
      };
    }

    const boundedTokens = Math.max(16, Math.min(Math.floor(params.maxTokens || 512), MAX_OUTPUT_TOKENS));
    const boundedTimeout = Math.max(1000, Math.min(params.timeoutMs || 15000, 20000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), boundedTimeout);
    const fetcher = this.options?.fetchImpl ?? fetch;

    try {
      const url = endpoint.endsWith('/chat/completions') ? endpoint : `${endpoint}/v1/chat/completions`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Xira-Adapter-Version': this.getAdapterVersion(),
      };
      const token = process.env.XIRA_SLM_API_KEY?.trim();
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetcher(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: params.model,
          temperature: Math.max(0, Math.min(params.temperature, 1)),
          max_tokens: boundedTokens,
          ...(params.json ? { response_format: { type: 'json_object' } } : {}),
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      this.cumulativeLatencyMs += Date.now() - t0;

      if (!res.ok) {
        const snippet = await res.text().catch(() => '');
        this.fallbackTriggerCount += 1;
        this.lastErrorCode = `HTTP_${res.status}`;
        return { ok: false, status: res.status, error: `XIRA SLM HTTP ${res.status}: ${snippet.slice(0, 120)}` };
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text || typeof text !== 'string' || !text.trim()) {
        this.schemaValidationFailures += 1;
        this.fallbackTriggerCount += 1;
        this.lastErrorCode = 'EMPTY_OUTPUT';
        return { ok: false, status: 502, error: 'XIRA SLM returned empty content' };
      }

      // Output safety & structured JSON schema validation
      if (UNSAFE_HTML_RE.test(text)) {
        this.schemaValidationFailures += 1;
        this.fallbackTriggerCount += 1;
        this.lastErrorCode = 'UNSAFE_OUTPUT_BLOCKED';
        return { ok: false, status: 502, error: 'XIRA SLM output rejected by XSS/HTML safety guard' };
      }

      if (params.json) {
        try {
          const parsed = JSON.parse(stripJsonFences(text));
          if (!parsed || typeof parsed !== 'object') {
            throw new Error('JSON root must be object or array');
          }
        } catch {
          this.schemaValidationFailures += 1;
          this.fallbackTriggerCount += 1;
          this.lastErrorCode = 'INVALID_JSON_OUTPUT';
          return { ok: false, status: 502, error: 'XIRA SLM returned malformed JSON; triggering fallback' };
        }
      }

      const promptTokens =
        data?.usage?.prompt_tokens ?? Math.ceil((params.systemPrompt.length + params.userPrompt.length) / 4);
      const completionTokens = data?.usage?.completion_tokens ?? Math.ceil(text.length / 4);
      this.successCount += 1;
      return {
        ok: true,
        status: 200,
        text,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: data?.usage?.total_tokens ?? promptTokens + completionTokens,
        },
      };
    } catch (err: any) {
      this.cumulativeLatencyMs += Date.now() - t0;
      const isTimeout = err?.name === 'AbortError';
      if (isTimeout) this.timeoutCount += 1;
      this.fallbackTriggerCount += 1;
      this.lastErrorCode = isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR';
      return {
        ok: false,
        status: isTimeout ? 408 : 503,
        error: isTimeout ? `XIRA SLM timeout after ${boundedTimeout}ms` : String(err?.message || 'XIRA SLM unreachable'),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

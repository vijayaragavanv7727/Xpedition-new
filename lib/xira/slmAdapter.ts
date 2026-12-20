/**
 * XIRA AI — Optional Experimental SLM / Local Compatible Inference Adapter
 *
 * Implements the Phase 1 OrchestratorProviderAdapter contract so an optional
 * quantized XIRA SLM (e.g., Qwen2.5-1.5B-Instruct LoRA served via llama.cpp,
 * Ollama, vLLM, or a Hugging Face OpenAI-compatible endpoint) can be plugged in
 * via XIRA_SLM_ENABLED=true + XIRA_SLM_ENDPOINT without affecting XPEDITION
 * production when unavailable.
 *
 * Security: Strictly validates endpoint scheme/host (blocks cloud metadata IPs)
 * and enforces bounded timeouts. Never required for XPEDITION to function.
 */

import type { OrchestratorProviderAdapter, OrchestratorProviderId } from '../ai/orchestrator';

const BLOCKED_METADATA_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  '100.100.100.200',
]);

export function validateSlmEndpointUrl(rawUrl: string | undefined): { valid: boolean; normalized?: string; reason?: string } {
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

export class XiraSlmInferenceAdapter implements OrchestratorProviderAdapter {
  readonly id: OrchestratorProviderId = 'xira_slm';
  readonly isPaid = false;

  constructor(
    private readonly options?: {
      endpoint?: string;
      modelName?: string;
      enabled?: boolean;
      fetchImpl?: typeof fetch;
    }
  ) {}

  private getEndpoint(): string | undefined {
    const enabled = this.options?.enabled ?? process.env.XIRA_SLM_ENABLED === 'true';
    if (!enabled) return undefined;
    const raw = this.options?.endpoint ?? process.env.XIRA_SLM_ENDPOINT;
    const check = validateSlmEndpointUrl(raw);
    return check.valid ? check.normalized : undefined;
  }

  isAvailable(): boolean {
    return Boolean(this.getEndpoint());
  }

  getModels(): string[] {
    const configured = this.options?.modelName || process.env.XIRA_SLM_MODEL || 'xira-edu-qwen2.5-1.5b-lora-v0.1';
    return [configured];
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
    const endpoint = this.getEndpoint();
    if (!endpoint) {
      return { ok: false, status: 503, error: 'XIRA SLM adapter is disabled or unconfigured' };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(params.timeoutMs, 20000));
    const fetcher = this.options?.fetchImpl ?? fetch;

    try {
      const url = endpoint.endsWith('/chat/completions') ? endpoint : `${endpoint}/v1/chat/completions`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const token = process.env.XIRA_SLM_API_KEY?.trim();
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetcher(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: params.model,
          temperature: params.temperature,
          max_tokens: params.maxTokens,
          ...(params.json ? { response_format: { type: 'json_object' } } : {}),
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const snippet = await res.text().catch(() => '');
        return { ok: false, status: res.status, error: `XIRA SLM HTTP ${res.status}: ${snippet.slice(0, 120)}` };
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text || typeof text !== 'string') {
        return { ok: false, status: 502, error: 'XIRA SLM returned empty content' };
      }

      const promptTokens = data?.usage?.prompt_tokens ?? Math.ceil((params.systemPrompt.length + params.userPrompt.length) / 4);
      const completionTokens = data?.usage?.completion_tokens ?? Math.ceil(text.length / 4);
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
      const isTimeout = err?.name === 'AbortError';
      return {
        ok: false,
        status: isTimeout ? 408 : 503,
        error: isTimeout ? `XIRA SLM timeout after ${params.timeoutMs}ms` : String(err?.message || 'XIRA SLM unreachable'),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

import crypto from 'crypto';
import { scrubPii } from './security/piiScrubber';

export interface AiCallOptions {
  systemPrompt: string;
  userPrompt: string;
  json?: boolean;
  temperature?: number;
  maxTokens?: number;
  bypassCache?: boolean;
  cacheKey?: string;
  route?: string;
}

export interface AiCallResult<T = any> {
  data: T | null;
  text: string;
  provider: 'groq' | 'gemini' | 'cache' | 'fallback';
  latencyMs: number;
  cached: boolean;
  error?: string;
}

// Bounded in-memory LRU cache with TTL for local repeat requests (prevents unbounded RAM growth)
const MAX_CACHE_ENTRIES = 250;
const CACHE_TTL_MS = 30 * 60 * 1000;
const memoryCache = new Map<string, { data: any; text: string; hitCount: number; cachedAt: number }>();

function setBoundedCache(key: string, value: { data: any; text: string; hitCount: number; cachedAt: number }) {
  if (memoryCache.has(key)) memoryCache.delete(key);
  memoryCache.set(key, value);
  while (memoryCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) memoryCache.delete(oldestKey);
    else break;
  }
}

function generateHash(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function stripMarkdownFences(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  return cleaned.trim();
}

export async function callAi<T = any>(options: AiCallOptions): Promise<AiCallResult<T>> {
  const startTime = Date.now();
  const {
    systemPrompt: rawSystemPrompt,
    userPrompt: rawUserPrompt,
    json = false,
    temperature = 0.4,
    maxTokens: requestedMaxTokens = 3000,
    bypassCache = false,
    cacheKey,
    route = '/api/ai',
  } = options;

  // Phase 0: Strip student PII / credentials before any outbound AI call and bound token budget.
  const systemPrompt = scrubPii(rawSystemPrompt, 8000);
  const userPrompt = scrubPii(rawUserPrompt, 8000);
  const maxTokens = Math.max(64, Math.min(4000, Number(requestedMaxTokens) || 2000));

  const finalCacheKey = cacheKey || generateHash(`${route}:${json}:${systemPrompt}:${userPrompt}`);

  // 1. CHECK CACHE (Unless bypassed)
  if (!bypassCache) {
    const memHit = memoryCache.get(finalCacheKey);
    if (memHit && Date.now() - memHit.cachedAt < CACHE_TTL_MS) {
      memHit.hitCount++;
      const latencyMs = Date.now() - startTime;
      console.log(`[AI Layer] Served by CACHE (memory) in ${latencyMs}ms | Key: ${finalCacheKey.slice(0, 12)} | Hits: ${memHit.hitCount}`);
      return {
        data: memHit.data as T,
        text: memHit.text,
        provider: 'cache',
        latencyMs,
        cached: true,
      };
    } else if (memHit) {
      memoryCache.delete(finalCacheKey);
    }
  }

  const groqApiKey = process.env.GROQ_API_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const geminiEnabled = process.env.GEMINI_ENABLED !== 'false' && process.env.GEMINI_ENABLED !== '0';

  let rawResultText = '';
  let providerUsed: 'groq' | 'gemini' | 'fallback' = 'fallback';

  // 2. TRY GROQ PRIMARY (Free-first primary)
  if (groqApiKey) {
    const configuredGroq = process.env.GROQ_MODEL?.trim();
    const groqModels = Array.from(
      new Set([
        ...(configuredGroq ? [configuredGroq] : []),
        'openai/gpt-oss-120b',
        'openai/gpt-oss-20b',
        'groq/compound',
      ])
    );

    for (const model of groqModels) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000); // 20s timeout limit

      try {
        const bodyPayload: any = {
          model,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        };

        if (json) {
          bodyPayload.response_format = { type: 'json_object' };
        }

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(bodyPayload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            rawResultText = content;
            providerUsed = 'groq';
            break;
          }
        } else {
          console.warn(`[AI Layer] Groq (${model}) status ${res.status}. Trying next model...`);
        }
      } catch (err: any) {
        clearTimeout(timeoutId);
        console.warn(`[AI Layer] Groq (${model}) failed/timed out:`, err?.message || err);
      }
    }
  }

  // 3. TRY GEMINI FREE-TIER FALLBACK (Non-PII scrubbed prompts only)
  if (!rawResultText && geminiApiKey && geminiEnabled) {
    const configuredGemini = process.env.GEMINI_MODEL?.trim();
    const geminiModels = Array.from(
      new Set([
        ...(configuredGemini ? [configuredGemini] : []),
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-flash-latest',
      ])
    );

    for (const model of geminiModels) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);

      try {
        const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`;

        const geminiPayload: any = {
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
            },
          ],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          },
        };

        if (json) {
          geminiPayload.generationConfig.responseMimeType = 'application/json';
        }

        const res = await fetch(geminiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(geminiPayload),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (content) {
            rawResultText = content;
            providerUsed = 'gemini';
            break;
          }
        } else {
          const errTxt = await res.text();
          console.warn(`[AI Layer] Gemini (${model}) status ${res.status}:`, errTxt.slice(0, 150));
        }
      } catch (err: any) {
        clearTimeout(timeoutId);
        console.warn(`[AI Layer] Gemini (${model}) fallback error:`, err?.message || err);
      }
    }
  }

  const latencyMs = Date.now() - startTime;

  // 4. PROCESS RESULT
  if (!rawResultText) {
    console.error(`[AI Layer] All AI providers failed in ${latencyMs}ms.`);
    return {
      data: null,
      text: '',
      provider: 'fallback',
      latencyMs,
      cached: false,
      error: 'ai_unavailable',
    };
  }

  let parsedData: T | null = null;
  const cleanedText = json ? stripMarkdownFences(rawResultText) : rawResultText.trim();

  if (json) {
    try {
      parsedData = JSON.parse(cleanedText);
    } catch (parseErr) {
      console.error('[AI Layer] JSON Parse Error:', parseErr, 'Raw:', cleanedText.slice(0, 200));
    }
  }

  // Store in bounded memory cache for immediate repeat requests
  if (!bypassCache) {
    setBoundedCache(finalCacheKey, {
      data: parsedData,
      text: cleanedText,
      hitCount: 1,
      cachedAt: Date.now(),
    });
  }

  console.log(`[AI Layer] Served by ${providerUsed.toUpperCase()} in ${latencyMs}ms | Route: ${route}`);

  return {
    data: parsedData,
    text: cleanedText,
    provider: providerUsed,
    latencyMs,
    cached: false,
  };
}

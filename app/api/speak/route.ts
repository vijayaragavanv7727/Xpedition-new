import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';

export const runtime = 'nodejs';
export const maxDuration = 30;

// Bounded server-side audio cache (prevents unbounded RAM growth)
const MAX_AUDIO_CACHE_ENTRIES = 50;
const MAX_TTS_CHARS = 800; // Single-chunk cap: prevents WAV header corruption and controls cost
const SARVAM_TIMEOUT_MS = 15000;
const audioMemoryCache = new Map<string, { audioBase64: string; charLength: number }>();
let totalCharactersConsumed = 0;

function setBoundedAudioCache(key: string, val: { audioBase64: string; charLength: number }) {
  if (audioMemoryCache.has(key)) audioMemoryCache.delete(key);
  audioMemoryCache.set(key, val);
  while (audioMemoryCache.size > MAX_AUDIO_CACHE_ENTRIES) {
    const oldest = audioMemoryCache.keys().next().value;
    if (oldest !== undefined) audioMemoryCache.delete(oldest);
    else break;
  }
}

function hashKey(text: string, language: string, speaker: string): string {
  return crypto
    .createHash('sha256')
    .update(`${text.trim()}:${language.toLowerCase().trim()}:${speaker.toLowerCase().trim()}`)
    .digest('hex');
}

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.ttsSpeak);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    // Phase 0 Zero-Cost Policy: Browser Web Speech API is default; Sarvam AI is
    // disabled by default unless explicitly opted in via SARVAM_TTS_ENABLED=true.
    const sarvamEnabled = process.env.SARVAM_TTS_ENABLED === 'true' || process.env.SARVAM_TTS_ENABLED === '1';
    if (!sarvamEnabled) {
      return NextResponse.json(
        { error: true, fallbackBrowserTts: true, reason: 'sarvam_disabled_by_default' },
        { status: 503 }
      );
    }

    const parsedBody = await readJsonBodyWithLimit(request, 8 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: true, message: parsedBody.error, fallbackBrowserTts: true }, { status: parsedBody.status });
    }
    const body = (parsedBody.value && typeof parsedBody.value === 'object' ? parsedBody.value : {}) as Record<string, any>;
    const { text = '', language = 'english', speaker = 'ratan' } = body;

    const trimmedText = String(text).trim().slice(0, MAX_TTS_CHARS);
    if (!trimmedText) {
      return NextResponse.json({ error: true, message: 'Text required' }, { status: 400 });
    }

    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: true, fallbackBrowserTts: true }, { status: 503 });
    }

    // 1. Language & speaker allowlisting
    const normLang = String(language).toLowerCase().trim();
    const targetLanguageCode = normLang === 'tamil' ? 'ta-IN' : 'en-IN';
    const safeSpeaker = /^[a-z0-9_-]{1,32}$/i.test(String(speaker)) ? String(speaker) : 'ratan';

    // 2. Cache Lookup (Text + Language + Speaker)
    const cacheHash = hashKey(trimmedText, targetLanguageCode, safeSpeaker);
    if (audioMemoryCache.has(cacheHash)) {
      const cached = audioMemoryCache.get(cacheHash)!;
      return NextResponse.json({
        audioBase64: cached.audioBase64,
        cached: true,
        charLength: cached.charLength,
      });
    }

    // 3. Single bounded call with strict AbortController timeout (no corrupted WAV concat)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': apiKey,
        },
        body: JSON.stringify({
          text: trimmedText,
          target_language_code: targetLanguageCode,
          speaker: safeSpeaker,
          model: 'bulbul:v3',
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!res.ok) {
      console.error(`[Sarvam TTS Error] HTTP ${res.status} ${res.statusText}`);
      return NextResponse.json({ error: true, fallbackBrowserTts: true }, { status: res.status });
    }

    const data = await res.json();
    const finalAudioBase64 = data?.audios && Array.isArray(data.audios) ? data.audios[0] : null;
    if (!finalAudioBase64 || typeof finalAudioBase64 !== 'string') {
      return NextResponse.json({ error: true, fallbackBrowserTts: true }, { status: 502 });
    }

    const consumed = trimmedText.length;
    totalCharactersConsumed += consumed;
    setBoundedAudioCache(cacheHash, {
      audioBase64: finalAudioBase64,
      charLength: consumed,
    });

    return NextResponse.json({
      audioBase64: finalAudioBase64,
      cached: false,
      charLength: consumed,
      totalCharactersConsumed,
    });
  } catch (err: any) {
    console.error('[Sarvam TTS Route Exception]:', err?.message || err);
    return NextResponse.json({ error: true, fallbackBrowserTts: true }, { status: 500 });
  }
}

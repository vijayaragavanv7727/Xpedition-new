/**
 * XPEDITION Phase 1 + Phase 2D — Browser Web Speech API Buddy Narration Controller
 *
 * Free-first narration engine (zero paid TTS required) with:
 *  - Play, Pause, Resume, Stop
 *  - Voice & browser availability detection
 *  - Clean speech cancellation on step change / unmount
 *  - Graceful no-crash fallback when speechSynthesis is unavailable
 *  - Non-visual narration progress events (`xpedition:buddy-narration-progress`)
 *    driven by browser SpeechSynthesis `onboundary` where supported, with an
 *    explicit sentence/stage fallback timer when boundary events are unavailable.
 */

export type BuddyPlaybackStatus = 'idle' | 'playing' | 'paused' | 'unavailable';

export interface BuddyNarrationProgressDetail {
  ratio: number; // 0..1
  charIndex: number;
  totalChars: number;
  source: 'speech_boundary' | 'sentence_fallback';
  speaking: boolean;
}

export const BUDDY_NARRATION_PROGRESS_EVENT = 'xpedition:buddy-narration-progress';
export const BUDDY_MULTIMEDIA_EVENT = 'xpedition:multimedia-playback-state';

export interface BuddyMultimediaPlaybackDetail {
  state: 'playing' | 'paused' | 'ended' | 'error' | 'closed';
  resourceId: string;
  provider: string;
  hasAudio: boolean;
}

let buddyPausedByMultimedia = false;

/**
 * Coordinates Buddy narration with Smart Board multimedia playback:
 *   - Automatically pauses Buddy narration when a video with audio starts playing
 *     (prevents overlapping audio tracks).
 *   - Emits `xpedition:multimedia-playback-state` using actual player lifecycle events.
 *   - Resumes Buddy ONLY if Buddy was actively paused by multimedia playback when media ends.
 */
export function notifyMultimediaPlaybackState(
  detail: BuddyMultimediaPlaybackDetail,
  onBuddyStatusChange?: (status: BuddyPlaybackStatus) => void
): { buddyPaused: boolean; buddyResumed: boolean } {
  let buddyPaused = false;
  let buddyResumed = false;

  if (detail.state === 'playing' && detail.hasAudio) {
    if (pauseBuddySpeech(onBuddyStatusChange)) {
      buddyPausedByMultimedia = true;
      buddyPaused = true;
    }
  } else if (detail.state === 'ended' || detail.state === 'error' || detail.state === 'closed') {
    if (buddyPausedByMultimedia && detail.state === 'ended') {
      buddyPausedByMultimedia = false;
      buddyResumed = resumeBuddySpeech(onBuddyStatusChange);
    } else {
      buddyPausedByMultimedia = false;
    }
  }

  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent<BuddyMultimediaPlaybackDetail>(BUDDY_MULTIMEDIA_EVENT, { detail }));
    } catch {
      // ignore
    }
  }

  return { buddyPaused, buddyResumed };
}

export interface BuddySpeakOptions {
  text: string;
  lang?: 'english' | 'tanglish' | 'tamil';
  rate?: number;
  pitch?: number;
  onStatusChange?: (status: BuddyPlaybackStatus) => void;
  onProgress?: (detail: BuddyNarrationProgressDetail) => void;
}

let activeFallbackTimer: ReturnType<typeof setInterval> | null = null;

function clearFallbackTimer(): void {
  if (activeFallbackTimer !== null) {
    clearInterval(activeFallbackTimer);
    activeFallbackTimer = null;
  }
}

function emitNarrationProgress(
  detail: BuddyNarrationProgressDetail,
  onProgress?: (d: BuddyNarrationProgressDetail) => void
): void {
  onProgress?.(detail);
  if (typeof window !== 'undefined' && typeof CustomEvent !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent<BuddyNarrationProgressDetail>(BUDDY_NARRATION_PROGRESS_EVENT, { detail }));
    } catch {
      // ignore
    }
  }
}

export function isBrowserSpeechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function resolveBcp47Lang(lang?: string): string {
  if (lang === 'tamil') return 'ta-IN';
  return 'en-IN';
}

function pickBestVoice(targetLang: string): SpeechSynthesisVoice | null {
  if (!isBrowserSpeechAvailable()) return null;
  try {
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const exact = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
    if (exact) return exact;
    const prefix = targetLang.split('-')[0].toLowerCase();
    const byPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    return byPrefix || voices[0] || null;
  } catch {
    return null;
  }
}

export function stopBuddySpeech(onStatusChange?: (status: BuddyPlaybackStatus) => void): void {
  clearFallbackTimer();
  buddyPausedByMultimedia = false;
  if (isBrowserSpeechAvailable()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  emitNarrationProgress({ ratio: 0, charIndex: 0, totalChars: 0, source: 'sentence_fallback', speaking: false });
  onStatusChange?.(isBrowserSpeechAvailable() ? 'idle' : 'unavailable');
}

export function pauseBuddySpeech(onStatusChange?: (status: BuddyPlaybackStatus) => void): boolean {
  clearFallbackTimer();
  if (!isBrowserSpeechAvailable()) {
    onStatusChange?.('unavailable');
    return false;
  }
  try {
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      onStatusChange?.('paused');
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function resumeBuddySpeech(onStatusChange?: (status: BuddyPlaybackStatus) => void): boolean {
  if (!isBrowserSpeechAvailable()) {
    onStatusChange?.('unavailable');
    return false;
  }
  try {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      onStatusChange?.('playing');
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function speakBuddyText(options: BuddySpeakOptions): boolean {
  const { text, lang = 'english', rate = 1.0, pitch = 1.04, onStatusChange, onProgress } = options;
  clearFallbackTimer();
  if (!isBrowserSpeechAvailable()) {
    onStatusChange?.('unavailable');
    return false;
  }
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    onStatusChange?.('idle');
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(trimmed);
    const bcp47 = resolveBcp47Lang(lang);
    const safeRate = Math.max(0.7, Math.min(1.5, rate));
    utterance.lang = bcp47;
    utterance.rate = safeRate;
    utterance.pitch = Math.max(0.8, Math.min(1.3, pitch));
    const voice = pickBestVoice(bcp47);
    if (voice) utterance.voice = voice;

    let boundarySeen = false;
    const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
    const totalSentences = Math.max(1, sentences.length);
    const estimatedMs = Math.max(1800, Math.round((trimmed.split(/\s+/).length / (2.5 * safeRate)) * 1000));
    let fallbackStep = 0;

    utterance.onboundary = (ev: SpeechSynthesisEvent) => {
      boundarySeen = true;
      clearFallbackTimer();
      const ci = Math.max(0, Math.min(trimmed.length, Number(ev?.charIndex) || 0));
      emitNarrationProgress(
        {
          ratio: trimmed.length > 0 ? ci / trimmed.length : 0,
          charIndex: ci,
          totalChars: trimmed.length,
          source: 'speech_boundary',
          speaking: true,
        },
        onProgress
      );
    };

    utterance.onstart = () => {
      onStatusChange?.('playing');
      emitNarrationProgress(
        { ratio: 0, charIndex: 0, totalChars: trimmed.length, source: 'sentence_fallback', speaking: true },
        onProgress
      );
      // Sentence/stage-based fallback ONLY when browser does not emit onboundary events
      const intervalMs = Math.max(900, Math.round(estimatedMs / totalSentences));
      activeFallbackTimer = setInterval(() => {
        if (boundarySeen) {
          clearFallbackTimer();
          return;
        }
        fallbackStep = Math.min(totalSentences - 1, fallbackStep + 1);
        const ratio = totalSentences > 1 ? fallbackStep / totalSentences : 0.5;
        emitNarrationProgress(
          {
            ratio,
            charIndex: Math.round(ratio * trimmed.length),
            totalChars: trimmed.length,
            source: 'sentence_fallback',
            speaking: true,
          },
          onProgress
        );
      }, intervalMs);
    };
    utterance.onpause = () => {
      clearFallbackTimer();
      onStatusChange?.('paused');
    };
    utterance.onresume = () => onStatusChange?.('playing');
    utterance.onend = () => {
      clearFallbackTimer();
      emitNarrationProgress(
        { ratio: 1, charIndex: trimmed.length, totalChars: trimmed.length, source: boundarySeen ? 'speech_boundary' : 'sentence_fallback', speaking: false },
        onProgress
      );
      onStatusChange?.('idle');
    };
    utterance.onerror = () => {
      clearFallbackTimer();
      onStatusChange?.('idle');
    };

    onStatusChange?.('playing');
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    clearFallbackTimer();
    onStatusChange?.('idle');
    return false;
  }
}

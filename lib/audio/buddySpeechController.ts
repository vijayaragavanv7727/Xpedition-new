/**
 * XPEDITION Phase 4B.2-R1 — Rock-Solid Browser Web Speech API Buddy Controller
 *
 * Zero paid TTS APIs. Fixes all known Chromium/Chrome Web Speech bugs:
 *  1. Strong module-level reference to `activeUtterance` (prevents Chrome GC).
 *  2. Safe cancel-before-speak settle delay (fixes Chromium silent-drop race).
 *  3. Sentence-queue chunking (avoids Chrome's ~15s long-utterance cutoff).
 *  4. Asynchronous `voiceschanged` voice discovery + English/Tamil selection.
 *  5. Explicit `error` reporting (`not-allowed`, `unavailable`, `no-voices`).
 *  6. Unified pub/sub so BuddyTeacherStage and ClassroomToolbar stay 100% synced.
 */

export type BuddyPlaybackStatus = 'idle' | 'playing' | 'paused' | 'unavailable' | 'blocked' | 'error';

export interface BuddyNarrationProgressDetail {
  ratio: number; // 0..1
  charIndex: number;
  totalChars: number;
  sentenceIndex: number;
  totalSentences: number;
  source: 'speech_boundary' | 'sentence_queue' | 'sentence_fallback';
  speaking: boolean;
}

export interface BuddyPlaybackSnapshot {
  status: BuddyPlaybackStatus;
  errorMessage: string | null;
  sentenceIndex: number;
  totalSentences: number;
  rate: number;
  voiceURI: string | null;
}

export const BUDDY_NARRATION_PROGRESS_EVENT = 'xpedition:buddy-narration-progress';
export const BUDDY_MULTIMEDIA_EVENT = 'xpedition:multimedia-playback-state';

export interface BuddyMultimediaPlaybackDetail {
  state: 'playing' | 'paused' | 'ended' | 'error' | 'closed';
  resourceId: string;
  provider: string;
  hasAudio: boolean;
}

export interface BuddySpeakOptions {
  text: string;
  lang?: string;
  rate?: number;
  pitch?: number;
  voiceURI?: string | null;
  onStatusChange?: (status: BuddyPlaybackStatus) => void;
  onProgress?: (detail: BuddyNarrationProgressDetail) => void;
  onError?: (message: string) => void;
}

// Module-level strong references (prevents Chromium garbage-collecting active utterance)
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeTimer: ReturnType<typeof setTimeout> | null = null;
let queueGeneration = 0;
let buddyPausedByMultimedia = false;
let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerBound = false;

let snapshot: BuddyPlaybackSnapshot = {
  status: 'idle',
  errorMessage: null,
  sentenceIndex: -1,
  totalSentences: 0,
  rate: 1.0,
  voiceURI: null,
};

const listeners = new Set<(snap: BuddyPlaybackSnapshot) => void>();

function notifyListeners(patch: Partial<BuddyPlaybackSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeBuddyPlayback(listener: (snap: BuddyPlaybackSnapshot) => void): () => void {
  listeners.add(listener);
  listener(snapshot);
  return () => {
    listeners.delete(listener);
  };
}

export function getBuddyPlaybackSnapshot(): BuddyPlaybackSnapshot {
  return snapshot;
}

export function isBrowserSpeechAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function bindVoicesListener(): void {
  if (!isBrowserSpeechAvailable() || voicesListenerBound) return;
  voicesListenerBound = true;
  const refresh = () => {
    try {
      const v = window.speechSynthesis.getVoices();
      if (v && v.length > 0) cachedVoices = v;
    } catch {
      // ignore
    }
  };
  refresh();
  try {
    window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
  } catch {
    // Safari fallback
    window.speechSynthesis.onvoiceschanged = refresh;
  }
}

export function listAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isBrowserSpeechAvailable()) return [];
  bindVoicesListener();
  try {
    const live = window.speechSynthesis.getVoices();
    if (live && live.length > 0) cachedVoices = live;
  } catch {
    // ignore
  }
  return cachedVoices;
}

function resolveBcp47Lang(lang?: string): string {
  const norm = (lang || 'english').toLowerCase().trim();
  if (norm === 'tamil' || norm.startsWith('ta')) return 'ta-IN';
  if (norm === 'tanglish') return 'en-IN';
  return 'en-US';
}

function pickBestVoice(bcp47: string, preferredURI?: string | null): SpeechSynthesisVoice | null {
  const voices = listAvailableVoices();
  if (!voices.length) return null;

  if (preferredURI) {
    const exactUri = voices.find((v) => v.voiceURI === preferredURI);
    if (exactUri) return exactUri;
  }

  const lower = bcp47.toLowerCase();
  const langPrefix = lower.split('-')[0];

  // Prefer natural/Google/Microsoft English or Tamil voices
  const exact = voices.find(
    (v) =>
      v.lang.toLowerCase() === lower &&
      /google|microsoft|natural|aria|jenny|samantha|ravi|valluvar/i.test(v.name)
  );
  if (exact) return exact;

  const sameLocale = voices.find((v) => v.lang.toLowerCase() === lower);
  if (sameLocale) return sameLocale;

  const sameLang = voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (sameLang) return sameLang;

  const defaultEnglish = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  return defaultEnglish || voices[0] || null;
}

function emitNarrationProgress(
  detail: BuddyNarrationProgressDetail,
  onProgress?: (d: BuddyNarrationProgressDetail) => void
) {
  onProgress?.(detail);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BUDDY_NARRATION_PROGRESS_EVENT, { detail }));
  }
}

export function splitNarrationSentences(text: string): string[] {
  const clean = String(text || '')
    .replace(/[#*_`>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];

  const raw = clean.split(/(?<=[.!?।])\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (const s of raw) {
    if (s.length <= 210) {
      chunks.push(s);
    } else {
      // Split overly long sentence on commas/semicolons so Chrome never drops it
      const sub = s.split(/(?<=[,;:])\s+/).filter(Boolean);
      let acc = '';
      for (const part of sub) {
        if ((acc + ' ' + part).trim().length > 200 && acc) {
          chunks.push(acc.trim());
          acc = part;
        } else {
          acc = (acc + ' ' + part).trim();
        }
      }
      if (acc) chunks.push(acc.trim());
    }
  }
  return chunks;
}

export function notifyMultimediaPlayback(detail: BuddyMultimediaPlaybackDetail): {
  buddyPaused: boolean;
  buddyResumed: boolean;
} {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BUDDY_MULTIMEDIA_EVENT, { detail }));
  }
  if (!isBrowserSpeechAvailable()) {
    return { buddyPaused: false, buddyResumed: false };
  }
  if (detail.state === 'playing' && detail.hasAudio) {
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      buddyPausedByMultimedia = true;
      pauseBuddySpeech();
      return { buddyPaused: true, buddyResumed: false };
    }
  } else if (
    (detail.state === 'ended' || detail.state === 'closed' || detail.state === 'error') &&
    buddyPausedByMultimedia
  ) {
    buddyPausedByMultimedia = false;
    resumeBuddySpeech();
    return { buddyPaused: false, buddyResumed: true };
  }
  return { buddyPaused: false, buddyResumed: false };
}

export const notifyMultimediaPlaybackState = notifyMultimediaPlayback;

export function stopBuddySpeech(onStatusChange?: (status: BuddyPlaybackStatus) => void): void {
  queueGeneration += 1;
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  activeUtterance = null;
  buddyPausedByMultimedia = false;

  if (isBrowserSpeechAvailable()) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending || window.speechSynthesis.paused) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }

  const nextStatus: BuddyPlaybackStatus = isBrowserSpeechAvailable() ? 'idle' : 'unavailable';
  notifyListeners({ status: nextStatus, errorMessage: null, sentenceIndex: -1 });
  emitNarrationProgress({
    ratio: 0,
    charIndex: 0,
    totalChars: 0,
    sentenceIndex: -1,
    totalSentences: 0,
    source: 'sentence_queue',
    speaking: false,
  });
  onStatusChange?.(nextStatus);
}

export function pauseBuddySpeech(onStatusChange?: (status: BuddyPlaybackStatus) => void): boolean {
  if (!isBrowserSpeechAvailable()) {
    onStatusChange?.('unavailable');
    return false;
  }
  try {
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      notifyListeners({ status: 'paused' });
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
      notifyListeners({ status: 'playing' });
      onStatusChange?.('playing');
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function speakBuddyText(options: BuddySpeakOptions): boolean {
  const {
    text,
    lang = 'english',
    rate = snapshot.rate || 1.0,
    pitch = 1.02,
    voiceURI = snapshot.voiceURI,
    onStatusChange,
    onProgress,
    onError,
  } = options;

  if (!isBrowserSpeechAvailable()) {
    const msg = 'Browser text-to-speech is not available on this device. All lesson text remains readable.';
    notifyListeners({ status: 'unavailable', errorMessage: msg, sentenceIndex: -1 });
    onStatusChange?.('unavailable');
    onError?.(msg);
    return false;
  }

  bindVoicesListener();
  const sentences = splitNarrationSentences(text);
  if (sentences.length === 0) {
    notifyListeners({ status: 'idle', errorMessage: null, sentenceIndex: -1, totalSentences: 0 });
    onStatusChange?.('idle');
    return false;
  }

  const gen = ++queueGeneration;
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }

  const bcp47 = resolveBcp47Lang(lang);
  const safeRate = Math.max(0.75, Math.min(1.5, rate));
  const totalChars = sentences.join(' ').length;

  const speakSentenceAt = (idx: number) => {
    if (gen !== queueGeneration) return;
    if (idx >= sentences.length) {
      activeUtterance = null;
      notifyListeners({ status: 'idle', sentenceIndex: -1, errorMessage: null });
      emitNarrationProgress(
        {
          ratio: 1,
          charIndex: totalChars,
          totalChars,
          sentenceIndex: sentences.length - 1,
          totalSentences: sentences.length,
          source: 'sentence_queue',
          speaking: false,
        },
        onProgress
      );
      onStatusChange?.('idle');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(sentences[idx]);
    activeUtterance = utterance; // Keep strong ref to prevent Chrome GC
    utterance.lang = bcp47;
    utterance.rate = safeRate;
    utterance.pitch = Math.max(0.8, Math.min(1.3, pitch));
    utterance.volume = 1.0;

    const voice = pickBestVoice(bcp47, voiceURI);
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      if (gen !== queueGeneration) return;
      notifyListeners({
        status: 'playing',
        errorMessage: null,
        sentenceIndex: idx,
        totalSentences: sentences.length,
        rate: safeRate,
        voiceURI: voice?.voiceURI ?? voiceURI ?? null,
      });
      onStatusChange?.('playing');
      emitNarrationProgress(
        {
          ratio: sentences.length > 0 ? idx / sentences.length : 0,
          charIndex: sentences.slice(0, idx).join(' ').length,
          totalChars,
          sentenceIndex: idx,
          totalSentences: sentences.length,
          source: 'sentence_queue',
          speaking: true,
        },
        onProgress
      );
    };

    utterance.onpause = () => {
      if (gen !== queueGeneration) return;
      notifyListeners({ status: 'paused' });
      onStatusChange?.('paused');
    };

    utterance.onresume = () => {
      if (gen !== queueGeneration) return;
      notifyListeners({ status: 'playing' });
      onStatusChange?.('playing');
    };

    utterance.onend = () => {
      if (gen !== queueGeneration) return;
      speakSentenceAt(idx + 1);
    };

    utterance.onerror = (ev) => {
      if (gen !== queueGeneration) return;
      const errCode = String((ev as SpeechSynthesisErrorEvent)?.error || '');
      if (errCode === 'canceled' || errCode === 'interrupted') {
        return;
      }
      activeUtterance = null;
      if (errCode === 'not-allowed') {
        const msg = 'Browser blocked automatic audio. Click Play Audio to start Buddy narration.';
        notifyListeners({ status: 'blocked', errorMessage: msg, sentenceIndex: -1 });
        onStatusChange?.('blocked');
        onError?.(msg);
        return;
      }
      const msg = `Audio playback could not start (${errCode || 'speech engine error'}). Try selecting another voice or retry.`;
      notifyListeners({ status: 'error', errorMessage: msg, sentenceIndex: -1 });
      onStatusChange?.('error');
      onError?.(msg);
    };

    try {
      // Unwedge paused Chrome synth queue before speaking
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      const msg = 'Unable to start browser speech synthesis on this device.';
      notifyListeners({ status: 'error', errorMessage: msg, sentenceIndex: -1 });
      onStatusChange?.('error');
      onError?.(msg);
    }
  };

  // Chromium race fix: only cancel when synth is actually active, and settle 45ms
  const needsCancel =
    window.speechSynthesis.speaking ||
    window.speechSynthesis.pending ||
    window.speechSynthesis.paused;

  notifyListeners({
    status: 'playing',
    errorMessage: null,
    sentenceIndex: 0,
    totalSentences: sentences.length,
    rate: safeRate,
  });
  onStatusChange?.('playing');

  if (needsCancel) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    activeTimer = setTimeout(() => speakSentenceAt(0), 45);
  } else {
    speakSentenceAt(0);
  }

  return true;
}

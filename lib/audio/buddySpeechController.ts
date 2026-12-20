/**
 * XPEDITION Phase 1 — Browser Web Speech API Buddy Narration Controller
 *
 * Free-first narration engine (zero paid TTS required) with:
 *  - Play, Pause, Resume, Stop
 *  - Voice & browser availability detection
 *  - Clean speech cancellation on step change / unmount
 *  - Graceful no-crash fallback when speechSynthesis is unavailable
 */

export type BuddyPlaybackStatus = 'idle' | 'playing' | 'paused' | 'unavailable';

export interface BuddySpeakOptions {
  text: string;
  lang?: 'english' | 'tanglish' | 'tamil';
  rate?: number;
  pitch?: number;
  onStatusChange?: (status: BuddyPlaybackStatus) => void;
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
  if (isBrowserSpeechAvailable()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  onStatusChange?.(isBrowserSpeechAvailable() ? 'idle' : 'unavailable');
}

export function pauseBuddySpeech(onStatusChange?: (status: BuddyPlaybackStatus) => void): boolean {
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
  const { text, lang = 'english', rate = 1.0, pitch = 1.04, onStatusChange } = options;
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
    utterance.lang = bcp47;
    utterance.rate = Math.max(0.7, Math.min(1.5, rate));
    utterance.pitch = Math.max(0.8, Math.min(1.3, pitch));
    const voice = pickBestVoice(bcp47);
    if (voice) utterance.voice = voice;

    utterance.onstart = () => onStatusChange?.('playing');
    utterance.onpause = () => onStatusChange?.('paused');
    utterance.onresume = () => onStatusChange?.('playing');
    utterance.onend = () => onStatusChange?.('idle');
    utterance.onerror = () => onStatusChange?.('idle');

    onStatusChange?.('playing');
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    onStatusChange?.('idle');
    return false;
  }
}

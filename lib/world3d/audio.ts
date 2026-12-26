/**
 * XPEDITION World — Stage 4A.6 Original Procedural Web Audio Soundscape & SFX Engine
 *
 * Synthesizes 100% original forest ambience, river/waterfall rush, songbird chirps,
 * light rain, gentle medieval pentatonic harp pads, and gameplay SFX (construction,
 * upgrade, reward collection, level-up celebration) via Web Audio API.
 *
 * - ₹0 expenditure, zero copyrighted soundtracks, zero large MP3 downloads.
 * - Strict browser autoplay compliance (starts only after user gesture).
 * - Persists Master / Music / Effects / Ambient / Mute preferences in localStorage.
 * - Full resource cleanup on unmount (`dispose()`).
 */

import type { TimeOfDayMode, WeatherMode } from './environment';

export interface WorldAudioPreferences {
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  effectsVolume: number; // 0..1
  ambientVolume: number; // 0..1
  muted: boolean;
}

export const DEFAULT_AUDIO_PREFERENCES: WorldAudioPreferences = {
  masterVolume: 0.7,
  musicVolume: 0.35,
  effectsVolume: 0.75,
  ambientVolume: 0.65,
  muted: false,
};

const STORAGE_KEY = 'xpedition_world_audio_prefs_v1';

export function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, Number(v.toFixed(2))));
}

export function normalizeAudioPreferences(
  input?: Partial<WorldAudioPreferences> | null
): WorldAudioPreferences {
  return {
    masterVolume: clampVolume(input?.masterVolume ?? DEFAULT_AUDIO_PREFERENCES.masterVolume),
    musicVolume: clampVolume(input?.musicVolume ?? DEFAULT_AUDIO_PREFERENCES.musicVolume),
    effectsVolume: clampVolume(input?.effectsVolume ?? DEFAULT_AUDIO_PREFERENCES.effectsVolume),
    ambientVolume: clampVolume(input?.ambientVolume ?? DEFAULT_AUDIO_PREFERENCES.ambientVolume),
    muted: Boolean(input?.muted ?? DEFAULT_AUDIO_PREFERENCES.muted),
  };
}

export function loadAudioPreferences(): WorldAudioPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_PREFERENCES };
    return normalizeAudioPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_AUDIO_PREFERENCES };
  }
}

export function saveAudioPreferences(prefs: WorldAudioPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeAudioPreferences(prefs)));
  } catch {
    // Ignore storage quota errors
  }
}

export class WorldAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private birdTimer: ReturnType<typeof setInterval> | null = null;
  private harpTimer: ReturnType<typeof setInterval> | null = null;
  private prefs: WorldAudioPreferences;
  private timeOfDay: TimeOfDayMode = 'day';
  private weather: WeatherMode = 'clear';
  private started = false;

  constructor(initialPrefs?: WorldAudioPreferences) {
    this.prefs = normalizeAudioPreferences(initialPrefs ?? loadAudioPreferences());
  }

  getPreferences(): WorldAudioPreferences {
    return { ...this.prefs };
  }

  /** Must be called from a user interaction (click/pointer/key) for browser autoplay compliance */
  unlock(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.rainGain = this.ctx.createGain();

      this.ambientGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.startAmbientLoop();
      this.applyVolumes();
      this.started = true;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return true;
  }

  private startAmbientLoop(): void {
    if (!this.ctx || !this.ambientGain || !this.rainGain) return;

    // 2-second seamless pink-tinted noise buffer for forest wind, waterfall & rain
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.06) * 0.35;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    // Soft forest wind + waterfall low-pass/band-pass bed
    const waterFilter = this.ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 540;
    waterFilter.Q.value = 0.65;
    const waterGain = this.ctx.createGain();
    waterGain.gain.value = 0.22;
    src.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(this.ambientGain);

    // Rain high-pass hiss channel (fades in smoothly only when weather === 'rain')
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 2100;
    src.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    this.rainGain.gain.value = this.weather === 'rain' ? 0.18 : 0.0;

    src.start();
    this.noiseSource = src;

    // Gentle periodic songbird chirps (day/morning + non-rain)
    this.birdTimer = setInterval(() => {
      if (!this.ctx || !this.ambientGain || this.prefs.muted) return;
      if (this.timeOfDay === 'night' || this.weather === 'rain') return;
      if (Math.random() > 0.55) return;
      this.playBirdChirp();
    }, 3400);

    // Gentle original medieval pentatonic harp notes (D major pentatonic)
    const harpNotes = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33];
    let step = 0;
    this.harpTimer = setInterval(() => {
      if (!this.ctx || !this.musicGain || this.prefs.muted || this.prefs.musicVolume <= 0.01) return;
      const freq = harpNotes[step % harpNotes.length];
      step += 1 + (step % 2);
      this.playTone(freq, 1.35, 'triangle', 0.055, this.musicGain);
    }, 4200);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const base = 2400 + Math.random() * 950;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.18);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.04, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    dest: AudioNode,
    delay = 0
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peakGain, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  setPreferences(next: Partial<WorldAudioPreferences>): WorldAudioPreferences {
    this.prefs = normalizeAudioPreferences({ ...this.prefs, ...next });
    saveAudioPreferences(this.prefs);
    this.applyVolumes();
    return this.getPreferences();
  }

  setEnvironment(timeOfDay: TimeOfDayMode, weather: WeatherMode): void {
    this.timeOfDay = timeOfDay;
    this.weather = weather;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(weather === 'rain' ? 0.2 : 0.0, this.ctx.currentTime, 0.35);
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const master = this.prefs.muted ? 0 : this.prefs.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(this.prefs.ambientVolume, now, 0.08);
    this.musicGain.gain.setTargetAtTime(this.prefs.musicVolume, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.prefs.effectsVolume, now, 0.08);
  }

  playConstructionSfx(): void {
    if (!this.started) this.unlock();
    if (!this.sfxGain || this.prefs.muted) return;
    this.playTone(180, 0.14, 'square', 0.12, this.sfxGain, 0);
    this.playTone(240, 0.16, 'triangle', 0.14, this.sfxGain, 0.12);
  }

  playUpgradeSfx(): void {
    if (!this.started) this.unlock();
    if (!this.sfxGain || this.prefs.muted) return;
    [392.0, 493.88, 587.33, 783.99].forEach((f, idx) => {
      this.playTone(f, 0.32, 'triangle', 0.14, this.sfxGain!, idx * 0.08);
    });
  }

  playRewardSfx(): void {
    if (!this.started) this.unlock();
    if (!this.sfxGain || this.prefs.muted) return;
    this.playTone(659.25, 0.18, 'sine', 0.15, this.sfxGain, 0);
    this.playTone(880.0, 0.28, 'sine', 0.16, this.sfxGain, 0.09);
  }

  playLevelUpSfx(): void {
    if (!this.started) this.unlock();
    if (!this.sfxGain || this.prefs.muted) return;
    [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, idx) => {
      this.playTone(f, 0.45, 'triangle', 0.16, this.sfxGain!, idx * 0.085);
    });
  }

  dispose(): void {
    if (this.birdTimer) clearInterval(this.birdTimer);
    if (this.harpTimer) clearInterval(this.harpTimer);
    this.birdTimer = null;
    this.harpTimer = null;
    try {
      this.noiseSource?.stop();
      this.noiseSource?.disconnect();
    } catch {
      // ignore
    }
    this.noiseSource = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.started = false;
  }
}

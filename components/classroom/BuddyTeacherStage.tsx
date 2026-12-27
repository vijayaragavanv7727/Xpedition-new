'use client';

/**
 * BuddyTeacherStage — Right-facing 3D Buddy AI Tutor on natural oak pedestal (Phase 4B.2-R1).
 *
 * - Uses genuine three-quarter right-facing Buddy asset pointing toward the Smart Board.
 * - Subscribes to unified buddySpeechController state (100% synced with ClassroomToolbar).
 * - Exposes Play/Pause, Repeat, Stop, Speed (0.85x–1.3x), and Voice selection.
 * - Surfaces explicit audio-blocked / unavailable notices without silently failing.
 */

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Volume2, Square, Pause, Play, RotateCcw, AlertCircle } from 'lucide-react';
import { BuddyState } from '@/components/buddy/BuddyState';
import {
  isBrowserSpeechAvailable,
  listAvailableVoices,
  pauseBuddySpeech,
  resumeBuddySpeech,
  speakBuddyText,
  stopBuddySpeech,
  subscribeBuddyPlayback,
  type BuddyPlaybackSnapshot,
} from '@/lib/audio/buddySpeechController';

export type BuddyPose = 'teach' | 'think' | 'cheer' | 'support' | 'rest';

export function buddyPoseFor(state: BuddyState): BuddyPose {
  switch (state) {
    case 'THINKING':
    case 'WAITING':
      return 'think';
    case 'CORRECT':
    case 'CELEBRATING':
    case 'COMPLETE':
      return 'cheer';
    case 'INCORRECT':
    case 'ENCOURAGING':
    case 'HINTING':
      return 'support';
    case 'IDLE':
      return 'rest';
    default:
      return 'teach';
  }
}

export interface BuddyTeacherStageProps {
  dialogue: string;
  /** Full narration script for the active stage (falls back to `dialogue`). */
  narrationText?: string;
  state?: BuddyState;
  variant?: 'stage' | 'compact';
  speakerName?: string;
  onNextAction?: () => void;
  nextActionLabel?: string;
  accessory?: React.ReactNode;
  className?: string;
}

const WoodenPedestal: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div data-testid="buddy-pedestal" className="relative flex flex-col items-center w-full pointer-events-none">
    <div
      className={`relative rounded-[100%] border-2 border-amber-300/80 ${
        compact ? 'w-[86%] h-3' : 'w-[82%] max-w-[196px] h-7'
      }`}
      style={{
        background: 'radial-gradient(ellipse at center, #F3D9A4 0%, #B7824E 65%, #7C522E 100%)',
        boxShadow: '0 6px 20px rgba(92,58,33,0.35), inset 0 1px 6px rgba(255,248,220,0.8)',
      }}
    />
    {!compact && (
      <div
        className="relative -mt-3.5 w-[76%] max-w-[180px] h-8 rounded-b-[45%] border-x border-b border-[#6D472B]/60 flex items-end justify-center pb-1"
        style={{ background: 'linear-gradient(180deg, #9B6B42 0%, #6D472B 100%)' }}
      >
        <span className="px-2.5 py-0.5 rounded-md bg-[#FDFCF8]/90 text-[#14543D] font-sans text-[9px] font-extrabold tracking-[0.2em]">
          BUDDY
        </span>
      </div>
    )}
  </div>
);

export const BuddyTeacherStage: React.FC<BuddyTeacherStageProps> = React.memo(
  ({
    dialogue,
    narrationText,
    state = 'EXPLAINING',
    variant = 'stage',
    speakerName = 'Buddy',
    accessory,
    className = '',
  }) => {
    const [playback, setPlayback] = useState<BuddyPlaybackSnapshot>({
      status: 'idle',
      errorMessage: null,
      sentenceIndex: -1,
      totalSentences: 0,
      rate: 1.0,
      voiceURI: null,
    });
    const [rate, setRate] = useState<number>(1.0);
    const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

    const speaking = playback.status === 'playing';
    const paused = playback.status === 'paused';
    const speechUnavailable = playback.status === 'unavailable';
    const pose = buddyPoseFor(state);
    const compact = variant === 'compact';
    const textToSpeak = (narrationText || dialogue || '').trim();

    useEffect(() => {
      return subscribeBuddyPlayback(setPlayback);
    }, []);

    useEffect(() => {
      if (!isBrowserSpeechAvailable()) return;
      const syncVoices = () => {
        const list = listAvailableVoices();
        if (list.length > 0) {
          setVoices(list.filter((v) => /^(en|ta)/i.test(v.lang)).slice(0, 12));
        }
      };
      syncVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
      };
    }, []);

    const startSpeech = useCallback(
      (overrideRate?: number, overrideVoice?: string) => {
        speakBuddyText({
          text: textToSpeak,
          lang: /[\u0B80-\u0BFF]/.test(textToSpeak) ? 'tamil' : 'english',
          rate: overrideRate ?? rate,
          pitch: 1.02,
          voiceURI: (overrideVoice ?? selectedVoiceURI) || null,
        });
      },
      [textToSpeak, rate, selectedVoiceURI]
    );

    const toggleSpeech = useCallback(() => {
      if (speaking) {
        pauseBuddySpeech();
        return;
      }
      if (paused) {
        resumeBuddySpeech();
        return;
      }
      startSpeech();
    }, [speaking, paused, startSpeech]);

    const handleStop = useCallback(() => {
      stopBuddySpeech();
    }, []);

    const cycleSpeed = useCallback(() => {
      const speeds = [0.85, 1.0, 1.15, 1.3];
      const next = speeds[(speeds.indexOf(rate) + 1) % speeds.length];
      setRate(next);
      if (speaking || paused) {
        startSpeech(next);
      }
    }, [rate, speaking, paused, startSpeech]);

    if (compact) {
      return (
        <div
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#FDFCF8]/95 border border-[#DFD5C3] shadow-md ${className}`}
        >
          <div className="relative w-12 h-12 shrink-0">
            <Image
              src="/images/classroom/buddy-tutor-right.webp"
              alt="Buddy AI Tutor"
              fill
              sizes="56px"
              className="object-contain"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#14543D]">{speakerName}</span>
              <span className="text-[10px] text-slate-500">Your AI Tutor</span>
            </div>
            <p className="text-xs text-[#142033] leading-snug line-clamp-2">{dialogue}</p>
          </div>
          <button
            type="button"
            onClick={toggleSpeech}
            aria-label={speaking ? 'Pause Buddy' : 'Play Buddy narration'}
            className="w-8 h-8 rounded-full bg-[#14543D] text-white flex items-center justify-center shrink-0"
          >
            {speaking ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {accessory}
        </div>
      );
    }

    return (
      <div className={`w-full h-full flex flex-col justify-end items-center gap-2.5 pb-1 ${className}`}>
        {/* Warm White Speech Bubble with Full Audio Controls */}
        <div className="relative w-full rounded-2xl bg-[#FDFCF8]/98 border border-[#E2DDD0] p-3.5 shadow-[0_10px_28px_rgba(45,28,14,0.14)] space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-5 h-5 rounded-full bg-[#14543D] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                B
              </span>
              <span className="text-xs font-extrabold text-[#142033]">{speakerName}</span>
              <span className="text-[10px] text-slate-500 truncate">AI Tutor</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={cycleSpeed}
                title="Change Buddy speech speed"
                className="px-1.5 py-0.5 rounded-md bg-[#F2EFE7] hover:bg-[#E3ECE5] text-[10px] font-bold text-[#14543D] cursor-pointer"
              >
                {rate}x
              </button>
              <button
                type="button"
                onClick={toggleSpeech}
                title={speaking ? 'Pause explanation' : paused ? 'Resume explanation' : 'Play Audio'}
                aria-label={speaking ? 'Pause explanation' : 'Play Audio'}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  speaking
                    ? 'bg-[#14543D] text-white'
                    : 'bg-[#E3ECE5] hover:bg-[#14543D] text-[#14543D] hover:text-white'
                }`}
              >
                {speaking ? <Pause className="w-3.5 h-3.5" /> : paused ? <Play className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => startSpeech()}
                title="Repeat explanation"
                aria-label="Repeat explanation"
                className="w-7 h-7 rounded-full bg-[#F2EFE7] hover:bg-[#E3ECE5] text-slate-700 hover:text-[#14543D] flex items-center justify-center transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              {(speaking || paused) && (
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop narration"
                  aria-label="Stop narration"
                  className="w-7 h-7 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" />
                </button>
              )}
            </div>
          </div>

          <p className="font-sans text-[12.5px] leading-relaxed text-[#142033] max-h-[128px] overflow-y-auto pr-0.5">
            {dialogue}
          </p>

          {/* Voice selector when multiple voices are available */}
          {voices.length > 1 && (
            <select
              value={selectedVoiceURI}
              onChange={(e) => {
                setSelectedVoiceURI(e.target.value);
                if (speaking || paused) startSpeech(rate, e.target.value);
              }}
              aria-label="Select Buddy voice"
              className="w-full rounded-lg border border-[#E2DDD0] bg-[#FAF8F2] px-2 py-1 text-[10.5px] text-slate-700 truncate"
            >
              <option value="">Default Voice (English / Tamil)</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          )}

          {speaking && (
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#14543D]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>
                Speaking{playback.totalSentences > 1 ? ` (${Math.max(1, playback.sentenceIndex + 1)}/${playback.totalSentences})` : '...'}
              </span>
            </div>
          )}

          {(playback.status === 'blocked' || playback.status === 'error' || playback.status === 'unavailable') &&
            playback.errorMessage && (
              <div className="flex items-start gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2 py-1.5 text-[10.5px] text-amber-900">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                <span>{playback.errorMessage}</span>
              </div>
            )}

          {/* Speech tail */}
          <div
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-[#FDFCF8] border-r border-b border-[#E2DDD0] rotate-45"
          />
        </div>

        {/* Right-Facing 3D Buddy AI Tutor standing on Natural Wooden Pedestal */}
        <div className="relative flex flex-col items-center w-full">
          <div
            className={`relative w-[136px] xl:w-[158px] h-[182px] xl:h-[210px] -mb-3 z-10 transition-transform duration-300 ${
              pose === 'cheer' ? '-translate-y-1.5' : ''
            }`}
          >
            <Image
              src="/images/classroom/buddy-tutor-right.webp"
              alt="Buddy AI Tutor facing Smart Board"
              fill
              priority
              sizes="180px"
              className="object-contain object-bottom drop-shadow-[0_10px_18px_rgba(45,28,14,0.28)]"
            />
          </div>
          <WoodenPedestal />
        </div>
      </div>
    );
  }
);

BuddyTeacherStage.displayName = 'BuddyTeacherStage';
export default BuddyTeacherStage;

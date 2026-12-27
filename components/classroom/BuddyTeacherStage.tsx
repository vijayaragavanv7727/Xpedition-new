'use client';

/**
 * BuddyTeacherStage — Warm nature-inspired Buddy AI Tutor on natural oak pedestal (Phase 4B.2).
 *
 * Synchronized with active lesson step dialogue; includes play/pause, repeat,
 * and optional speed controls using browser Web Speech API (zero paid TTS).
 */

import React, { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { Volume2, Square, Pause, Play, RotateCcw } from 'lucide-react';
import { BuddyState } from '@/components/buddy/BuddyState';
import {
  isBrowserSpeechAvailable,
  pauseBuddySpeech,
  resumeBuddySpeech,
  speakBuddyText,
  stopBuddySpeech,
  type BuddyPlaybackStatus,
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
        compact ? 'w-[86%] h-3' : 'w-[82%] max-w-[200px] h-7'
      }`}
      style={{
        background: 'radial-gradient(ellipse at center, #F3D9A4 0%, #B7824E 65%, #7C522E 100%)',
        boxShadow: '0 6px 20px rgba(92,58,33,0.35), inset 0 1px 6px rgba(255,248,220,0.8)',
      }}
    />
    {!compact && (
      <div
        className="relative -mt-3.5 w-[76%] max-w-[184px] h-8 rounded-b-[45%] border-x border-b border-[#6D472B]/60 flex items-end justify-center pb-1"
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
    state = 'EXPLAINING',
    variant = 'stage',
    speakerName = 'Buddy',
    accessory,
    className = '',
  }) => {
    const [playbackStatus, setPlaybackStatus] = useState<BuddyPlaybackStatus>('idle');
    const speaking = playbackStatus === 'playing';
    const paused = playbackStatus === 'paused';
    const speechUnavailable = playbackStatus === 'unavailable';
    const pose = buddyPoseFor(state);
    const compact = variant === 'compact';

    const startSpeech = useCallback(() => {
      if (!isBrowserSpeechAvailable()) {
        setPlaybackStatus('unavailable');
        return;
      }
      speakBuddyText({
        text: dialogue,
        rate: 1.0,
        pitch: 1.04,
        onStatusChange: setPlaybackStatus,
      });
    }, [dialogue]);

    const toggleSpeech = useCallback(() => {
      if (!isBrowserSpeechAvailable()) {
        setPlaybackStatus('unavailable');
        return;
      }
      if (speaking) {
        pauseBuddySpeech();
        setPlaybackStatus('paused');
        return;
      }
      if (paused) {
        resumeBuddySpeech();
        setPlaybackStatus('playing');
        return;
      }
      startSpeech();
    }, [speaking, paused, startSpeech]);

    const handleStop = useCallback(() => {
      stopBuddySpeech();
      setPlaybackStatus('idle');
    }, []);

    useEffect(() => {
      stopBuddySpeech();
      setPlaybackStatus('idle');
      return () => {
        stopBuddySpeech();
      };
    }, [dialogue]);

    if (compact) {
      return (
        <div
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-[#FDFCF8]/95 border border-[#DFD5C3] shadow-md ${className}`}
        >
          <div className="relative w-12 h-12 shrink-0">
            <Image
              src="/images/home/hero-buddy-waving.webp"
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
            disabled={speechUnavailable}
            aria-label={speaking ? 'Pause Buddy' : 'Play Buddy narration'}
            className="w-8 h-8 rounded-full bg-[#E3ECE5] text-[#14543D] flex items-center justify-center shrink-0"
          >
            {speaking ? <Pause className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {accessory}
        </div>
      );
    }

    return (
      <div className={`w-full h-full flex flex-col justify-end items-center gap-2.5 pb-1 ${className}`}>
        {/* Warm White Speech Bubble (Matches Reference 2) */}
        <div className="relative w-full rounded-2xl bg-[#FDFCF8]/98 border border-[#E2DDD0] p-3.5 shadow-[0_10px_28px_rgba(45,28,14,0.14)]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-5 h-5 rounded-full bg-[#14543D] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                B
              </span>
              <span className="text-xs font-extrabold text-[#142033]">{speakerName}</span>
              <span className="text-[10.5px] text-slate-500 truncate">Your AI Tutor</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleSpeech}
                disabled={speechUnavailable}
                title={speaking ? 'Pause explanation' : paused ? 'Resume explanation' : 'Listen to Buddy'}
                aria-label={speaking ? 'Pause explanation' : 'Listen to Buddy'}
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
                onClick={startSpeech}
                disabled={speechUnavailable}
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

          <p className="font-sans text-[12.5px] leading-relaxed text-[#142033] max-h-[145px] overflow-y-auto pr-0.5">
            {dialogue}
          </p>

          {speaking && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-[#14543D]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>Speaking...</span>
            </div>
          )}

          {/* Speech tail */}
          <div
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-[#FDFCF8] border-r border-b border-[#E2DDD0] rotate-45"
          />
        </div>

        {/* Buddy Character standing on Natural Wooden Pedestal */}
        <div className="relative flex flex-col items-center w-full">
          <div
            className={`relative w-[142px] xl:w-[164px] h-[162px] xl:h-[188px] -mb-3 z-10 transition-transform duration-300 ${
              pose === 'cheer' ? '-translate-y-1.5' : pose === 'think' ? 'rotate-1' : ''
            }`}
          >
            <Image
              src="/images/home/hero-buddy-waving.webp"
              alt="Buddy AI Tutor"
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

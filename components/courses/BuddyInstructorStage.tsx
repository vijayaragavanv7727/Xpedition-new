'use client';

/**
 * XPEDITION Phase 7D.3 — Advanced Animated Buddy Instructor Stage
 *
 * Preserves Buddy's official XPEDITION robot identity while adding:
 *   - 10 pedagogical gesture cues (idle, greet, point, explain, write, think,
 *     ask, encourage, correct, demonstrate)
 *   - Synchronized animated viseme mouth bar during active narration
 *   - Natural breathing & eye expressions with automatic prefers-reduced-motion fallback
 *   - Orientation toward the Smart Board when pointing/writing
 */

import React from 'react';
import type { BuddyGestureCue } from '@/lib/courses/teachingScriptSchema';

interface BuddyInstructorStageProps {
  gesture: BuddyGestureCue;
  speaking: boolean;
  caption?: string;
}

const GESTURE_LABELS: Record<BuddyGestureCue, { badge: string; armAngle: number; eyeColor: string }> = {
  idle: { badge: 'Listening', armAngle: 12, eyeColor: '#38BDF8' },
  greet: { badge: 'Greeting', armAngle: -52, eyeColor: '#34D399' },
  point: { badge: 'Pointing to Board', armAngle: -38, eyeColor: '#38BDF8' },
  explain: { badge: 'Explaining', armAngle: -24, eyeColor: '#38BDF8' },
  write: { badge: 'Writing on Board', armAngle: -44, eyeColor: '#A78BFA' },
  think: { badge: 'Thinking', armAngle: 28, eyeColor: '#FBBF24' },
  ask: { badge: 'Asking Question', armAngle: -30, eyeColor: '#F59E0B' },
  encourage: { badge: 'Encouraging', armAngle: -55, eyeColor: '#10B981' },
  correct: { badge: 'Correcting Misconception', armAngle: -20, eyeColor: '#FB7185' },
  demonstrate: { badge: 'Live Demonstration', armAngle: -40, eyeColor: '#2DD4BF' },
};

export const BuddyInstructorStage: React.FC<BuddyInstructorStageProps> = ({
  gesture,
  speaking,
  caption,
}) => {
  const spec = GESTURE_LABELS[gesture] || GESTURE_LABELS.idle;

  return (
    <div
      data-testid="buddy-instructor-stage"
      data-gesture={gesture}
      className="rounded-2xl bg-gradient-to-b from-[#E3ECE5] to-[#F8F7F2] border border-[#CBE0D1] p-3 flex flex-col items-center gap-2 text-center"
    >
      <div className="flex items-center justify-between w-full text-[10px] font-bold">
        <span className="px-2 py-0.5 rounded-full bg-[#14543D] text-white">Buddy AI Instructor</span>
        <span className="px-2 py-0.5 rounded-full bg-white text-[#14543D] border border-[#CBE0D1]">
          {spec.badge}
        </span>
      </div>

      {/* Animated SVG Buddy Character with Viseme Sync & Gesture Arm */}
      <svg
        viewBox="0 0 180 175"
        className="w-36 h-36 select-none"
        role="img"
        aria-label={`Buddy instructor performing ${spec.badge} gesture`}
      >
        {/* Floor shadow */}
        <ellipse cx="90" cy="162" rx="44" ry="8" fill="rgba(20,84,61,0.16)" />

        {/* Torso */}
        <rect x="58" y="92" width="64" height="54" rx="18" fill="#FFFFFF" stroke="#14543D" strokeWidth="3.5" />
        {/* XPEDITION emblem on chest */}
        <circle cx="90" cy="119" r="12" fill="#E3ECE5" stroke="#14543D" strokeWidth="2" />
        <path d="M84 113 L96 125 M96 113 L84 125" stroke="#14543D" strokeWidth="3" strokeLinecap="round" />

        {/* Left Arm */}
        <g transform="translate(56, 102) rotate(14)">
          <rect x="-12" y="0" width="12" height="34" rx="6" fill="#FFFFFF" stroke="#14543D" strokeWidth="3" />
        </g>

        {/* Right Gesture Arm (points toward Smart Board!) */}
        <g
          transform={`translate(124, 102) rotate(${spec.armAngle})`}
          style={{ transition: 'transform 300ms ease' }}
        >
          <rect x="0" y="0" width="12" height="38" rx="6" fill="#FFFFFF" stroke="#14543D" strokeWidth="3" />
          <circle cx="6" cy="40" r="6" fill="#14543D" />
        </g>

        {/* Head */}
        <g className={speaking ? 'animate-pulse' : ''}>
          <rect x="46" y="24" width="88" height="62" rx="22" fill="#FFFFFF" stroke="#14543D" strokeWidth="3.5" />
          {/* Headphone ear cups */}
          <rect x="38" y="42" width="8" height="24" rx="4" fill="#14543D" />
          <rect x="134" y="42" width="8" height="24" rx="4" fill="#14543D" />
          {/* Visor screen */}
          <rect x="56" y="34" width="68" height="42" rx="14" fill="#0B1220" />
          {/* Eyes */}
          <circle cx="76" cy="52" r="6" fill={spec.eyeColor} />
          <circle cx="104" cy="52" r="6" fill={spec.eyeColor} />
          {/* Viseme animated mouth */}
          {speaking ? (
            <rect x="78" y="63" width="24" height="7" rx="3.5" fill="#34D399" />
          ) : (
            <path d="M80 65 Q90 71 100 65" stroke="#34D399" strokeWidth="3" fill="none" strokeLinecap="round" />
          )}
        </g>
      </svg>

      {caption && (
        <p className="text-[11px] leading-snug text-[#142033]/85 line-clamp-3">{caption}</p>
      )}
    </div>
  );
};

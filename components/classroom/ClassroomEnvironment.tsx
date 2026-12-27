'use client';

/**
 * ClassroomEnvironment — Warm nature-inspired wooden classroom studio (Phase 4B.2).
 *
 * Replaces the legacy dark navy/space backdrop with a luminous, cozy oak-wood
 * learning room featuring a sunlit mountain window on the left, botanical vines
 * along the upper arch, and warm lantern depth at the corners.
 *
 * Neutral by design: nothing in the room is lesson-specific.
 */

import React from 'react';

export interface ClassroomEnvironmentProps {
  /** Subtle accent colour (defaults to forest green). */
  accent?: string;
}

export const ClassroomEnvironment: React.FC<ClassroomEnvironmentProps> = React.memo(() => {
  return (
    <div
      data-testid="classroom-environment"
      aria-hidden="true"
      className="pointer-events-none select-none fixed inset-0 overflow-hidden z-0 bg-[#EFE6D5]"
    >
      {/* Warm sunlit oak paneled studio gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 65% at 50% 42%, #FAF5EA 0%, #EADBC4 58%, #CEB38E 100%)',
        }}
      />

      {/* Soft sunlit mountain window ambient glow on the far left */}
      <div
        className="hidden lg:block absolute left-0 top-10 bottom-16 w-[22%] opacity-40 rounded-r-[48px] overflow-hidden border-r-8 border-[#8B5E3C]/35"
        style={{
          backgroundImage: 'url(/images/login-study-bg.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'left center',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-amber-100/20 via-[#FAF5EA]/30 to-[#EADBC4]/95" />
      </div>

      {/* Subtle architectural wood arch framing top & sides */}
      <div
        className="absolute inset-x-0 top-0 h-20 opacity-50"
        style={{
          background:
            'linear-gradient(180deg, rgba(110,71,43,0.30) 0%, rgba(138,93,59,0.08) 60%, transparent 100%)',
        }}
      />

      {/* Delicate botanical vine leaves along upper corners */}
      <svg
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        className="hidden md:block absolute top-12 inset-x-0 w-full h-20 opacity-45"
      >
        <path
          d="M0 10 Q 120 42, 260 18 T 540 12 M 660 12 Q 860 36, 1020 14 T 1200 22"
          fill="none"
          stroke="#2E6F4E"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {[60, 140, 220, 340, 820, 940, 1060, 1140].map((cx, idx) => (
          <ellipse
            key={cx}
            cx={cx}
            cy={22 + (idx % 3) * 8}
            rx="16"
            ry="7"
            transform={`rotate(${idx % 2 === 0 ? -18 : 20} ${cx} ${22 + (idx % 3) * 8})`}
            fill={idx % 2 === 0 ? '#2E7D52' : '#4C9A6A'}
          />
        ))}
      </svg>

      {/* Warm oak wooden floor & desk surface at bottom */}
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{
          background:
            'linear-gradient(180deg, rgba(139,94,60,0) 0%, rgba(139,94,60,0.22) 45%, rgba(92,58,33,0.42) 100%)',
        }}
      />

      {/* Subtle warm lantern glow at bottom-left and top-right corners */}
      <div
        className="hidden lg:block absolute bottom-8 left-6 w-36 h-36 rounded-full blur-3xl opacity-40"
        style={{ background: 'radial-gradient(circle, #FBBF24 0%, transparent 70%)' }}
      />
      <div
        className="hidden lg:block absolute top-16 right-8 w-40 h-40 rounded-full blur-3xl opacity-35"
        style={{ background: 'radial-gradient(circle, #F59E0B 0%, transparent 70%)' }}
      />
    </div>
  );
});

ClassroomEnvironment.displayName = 'ClassroomEnvironment';
export default ClassroomEnvironment;

'use client';

import React from 'react';
import dynamic from 'next/dynamic';

/**
 * Dynamically loads the genuine real-time 3D KingdomWorld3D scene client-side
 * so Three.js / React Three Fiber chunks stay isolated to `/world` and never
 * inflate unrelated XPEDITION route bundles.
 *
 * Legacy 2.5D sample (`components/world/WorldStage.tsx`) is preserved untouched
 * in the repository until the Phase 4A.3 owner review gate passes.
 */
const KingdomWorld3D = dynamic(
  () => import('@/components/world3d/KingdomWorld3D'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[calc(100vh-3.75rem)] min-h-[540px] bg-slate-950 text-slate-200 flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-amber-400/30 border-t-amber-300 rounded-full animate-spin" />
        <p className="text-xs font-mono tracking-wider uppercase text-amber-200">
          Loading 3D Kingdom of Knowledge…
        </p>
      </div>
    ),
  }
);

export default function WorldPage() {
  return <KingdomWorld3D />;
}

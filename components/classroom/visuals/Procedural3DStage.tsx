'use client';

/**
 * XPEDITION Phase 2D.3 — Lazy-Loaded Procedural 3D Stage with Automatic 2D Fallback
 *
 * Detects WebGL availability safely, pauses when tab is hidden or reduced-motion
 * is active, lazy-loads `Procedural3DCanvasInner` via `next/dynamic` (zero initial
 * bundle bloat on non-3D steps), and automatically renders a deterministic 2D SVG
 * schematic whenever WebGL is unavailable or the learner selects 2D mode.
 */

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Procedural3DSpecData } from '@/lib/visualEngine/types';

const Lazy3DCanvas = dynamic(() => import('./Procedural3DCanvasInner'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[235px] items-center justify-center rounded-xl border border-white/10 bg-[#050C1F] text-xs font-mono text-cyan-200">
      Loading lightweight procedural 3D model…
    </div>
  ),
});

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(ctx);
  } catch {
    return false;
  }
}

function Schematic2DFallback({ data }: { data: Procedural3DSpecData }) {
  return (
    <div data-testid="procedural-3d-2d-fallback" className="rounded-xl border border-cyan-400/25 bg-[#050C1F] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] uppercase tracking-wider text-cyan-300">
          Deterministic 2D Schematic View ({data.scenePreset.replace(/_/g, ' ')})
        </span>
      </div>
      <p className="text-xs leading-relaxed text-slate-200">{data.geometrySummary}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {data.hotspots.map((h) => (
          <div key={h.id} className="rounded-lg border border-white/10 bg-[#081531] px-2.5 py-2 text-[11px]">
            <div className="font-bold text-cyan-200">{h.label}</div>
            <div className="mt-0.5 text-slate-300">{h.detail}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Procedural3DStage({
  data,
  reducedMotion = false,
}: {
  data: Procedural3DSpecData;
  reducedMotion?: boolean;
}) {
  const [webglReady, setWebglReady] = useState<boolean>(false);
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [paused, setPaused] = useState<boolean>(reducedMotion);
  const [offscreen, setOffscreen] = useState<boolean>(false);
  const [selectedHotspot, setSelectedHotspot] = useState<string>(data.hotspots[0]?.id || '');
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ok = detectWebGLSupport();
    setWebglReady(ok);
    if (!ok) setMode('2d');
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || !stageRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        setOffscreen(!entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    obs.observe(stageRef.current);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const activeHotspot = data.hotspots.find((h) => h.id === selectedHotspot) || data.hotspots[0];

  return (
    <div ref={stageRef} className="space-y-2.5" data-testid="procedural-3d-stage" data-3d-preset={data.scenePreset}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] uppercase tracking-wider text-violet-300">
          Procedural 3D · {data.domain}
        </span>
        <div className="flex items-center gap-1.5">
          {webglReady && mode === '3d' && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[9.5px] uppercase text-cyan-100 cursor-pointer"
            >
              {paused ? 'Rotate' : 'Pause'}
            </button>
          )}
          <button
            type="button"
            disabled={!webglReady}
            onClick={() => setMode((m) => (m === '3d' ? '2d' : '3d'))}
            className="rounded-lg border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[9.5px] uppercase text-violet-100 disabled:opacity-45 cursor-pointer"
          >
            {mode === '3d' ? '2D Schematic' : webglReady ? '3D View' : '2D Fallback (No WebGL)'}
          </button>
        </div>
      </div>

      {mode === '3d' && webglReady ? (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#050C1F]">
          <Lazy3DCanvas
            preset={data.scenePreset}
            paused={paused || reducedMotion || offscreen}
            onContextLost={() => {
              setWebglReady(false);
              setMode('2d');
            }}
          />
        </div>
      ) : (
        <Schematic2DFallback data={data} />
      )}

      {data.hotspots.length > 0 && mode === '3d' && webglReady && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1.5">
            {data.hotspots.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setSelectedHotspot(h.id)}
                className={`rounded-lg border px-2.5 py-1 text-[10.5px] cursor-pointer ${
                  h.id === selectedHotspot
                    ? 'border-cyan-400 bg-cyan-500/20 text-white font-semibold'
                    : 'border-white/10 bg-white/[0.03] text-slate-300'
                }`}
              >
                {h.label}
              </button>
            ))}
          </div>
          {activeHotspot && (
            <div className="rounded-lg border border-white/10 bg-[#071128] px-3 py-1.5 text-[11px] text-slate-200">
              <strong className="text-cyan-200">{activeHotspot.label}:</strong> {activeHotspot.detail}
            </div>
          )}
        </div>
      )}

      <p className="text-[10px] text-slate-400 italic">Model scope: {data.simplificationNote}</p>
    </div>
  );
}

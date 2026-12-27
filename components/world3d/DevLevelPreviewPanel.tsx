'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Eye, X } from 'lucide-react';
import type { PlayerLevelSnapshot } from '@/lib/world3d/progression';
import type { World3DDiagnostics } from '@/lib/world3d/types';

export const LEVEL_PREVIEW_MILESTONES = [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

/**
 * Strictly gates Level Preview Mode to local developer environments only.
 * Always returns false on public production deployments (e.g. Vercel).
 */
export function isDevLevelPreviewAllowed(): boolean {
  const buildAllowed =
    process.env.NODE_ENV !== 'production' ||
    process.env.NEXT_PUBLIC_WORLD_DEV_PREVIEW === 'true';
  if (!buildAllowed) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export interface DevLevelPreviewPanelProps {
  previewLevel: number;
  levelSnap: PlayerLevelSnapshot;
  unlockedBuildingsCount: number;
  diagnostics: World3DDiagnostics | null;
  onSelectLevel: (level: number) => void;
  onExit: () => void;
}

export function DevLevelPreviewPanel({
  previewLevel,
  levelSnap,
  unlockedBuildingsCount,
  diagnostics,
  onSelectLevel,
  onExit,
}: DevLevelPreviewPanelProps) {
  const clamp = (lvl: number) => Math.max(1, Math.min(100, Math.round(lvl)));

  return (
    <div
      data-hud="dev-level-preview"
      className="pointer-events-auto relative z-30 w-[330px] max-w-[calc(100vw-20px)] rounded-xl bg-slate-950/92 backdrop-blur-md border border-amber-400/45 p-3 text-white shadow-2xl space-y-2"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Eye className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="text-[11px] font-bold tracking-wide text-amber-200 uppercase truncate">
            Dev Level Preview · Lv.{previewLevel}
          </span>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-[10px] font-semibold text-rose-200 transition-colors cursor-pointer"
          title="Exit Level Preview Mode and restore real player state"
        >
          <X className="w-3 h-3" /> Exit Preview
        </button>
      </div>

      {/* Chapter + Synthetic Isolation Notice */}
      <div className="flex items-center justify-between text-[10px] text-slate-300 border-b border-white/10 pb-1.5">
        <span className="truncate font-medium text-sky-200">
          Ch.{levelSnap.chapter.chapter}: {levelSnap.chapter.theme}
        </span>
        <span className="text-[9px] text-emerald-300/90 shrink-0 ml-2">
          Isolated · Read-Only
        </span>
      </div>

      {/* Live 3D Telemetry Strip */}
      <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-900/90 border border-white/10 px-2 py-1 text-center font-mono">
        <div>
          <div className="text-[9px] text-slate-400">FPS</div>
          <div className="text-[11px] font-bold text-emerald-300">
            {diagnostics ? diagnostics.fps : '—'}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-400">TRIS</div>
          <div className="text-[11px] font-bold text-sky-200">
            {diagnostics ? `${Math.round(diagnostics.triangles / 1000)}k` : '—'}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-400">CALLS</div>
          <div className="text-[11px] font-bold text-amber-200">
            {diagnostics ? diagnostics.drawCalls : '—'}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-slate-400">BLDGS</div>
          <div className="text-[11px] font-bold text-violet-200">
            {unlockedBuildingsCount}
          </div>
        </div>
      </div>

      {/* 10-Level Milestone Quick Buttons */}
      <div className="grid grid-cols-6 gap-1">
        {LEVEL_PREVIEW_MILESTONES.map((lvl) => {
          const active = previewLevel === lvl;
          return (
            <button
              key={lvl}
              type="button"
              data-preview-level={lvl}
              onClick={() => onSelectLevel(lvl)}
              className={`py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              {lvl}
            </button>
          );
        })}
      </div>

      {/* 1-100 Slider + Previous / Next Controls */}
      <div className="flex items-center gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => onSelectLevel(clamp(previewLevel - 1))}
          disabled={previewLevel <= 1}
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[10px] font-semibold cursor-pointer"
          title="Previous Level"
        >
          <ChevronLeft className="w-3 h-3" /> Prev
        </button>
        <input
          type="range"
          min={1}
          max={100}
          value={previewLevel}
          onChange={(e) => onSelectLevel(clamp(Number(e.target.value)))}
          aria-label="Preview Level Slider"
          className="flex-1 accent-amber-400 cursor-pointer h-1.5"
        />
        <button
          type="button"
          onClick={() => onSelectLevel(clamp(previewLevel + 1))}
          disabled={previewLevel >= 100}
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-40 text-[10px] font-semibold cursor-pointer"
          title="Next Level"
        >
          Next <ChevronRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

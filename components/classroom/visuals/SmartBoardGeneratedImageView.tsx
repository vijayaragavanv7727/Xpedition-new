'use client';

/**
 * XPEDITION Phase 3A.2 — Milestone 3A.2.15: Smart Board AI-Generated Image Renderer
 *
 * Renders ONLY inside the existing `ProgrammaticVisualStage.tsx` container.
 * Supports:
 *   - Verified AI-generated educational illustration display with explicit provenance badge
 *   - Programmatic React/SVG educational callout overlays (never trusts diffusion text)
 *   - Honest disabled / unavailable / failed fallback states (never substitutes stock photos)
 *   - Lazy loading, responsive sizing, error fallback & cleanup on lesson switching
 */

import React, { useEffect, useState } from 'react';
import type {
  GeneratedImageArtifact,
  GenerativeProviderState,
} from '@/lib/xira/vision/generative/generativeTypes';
import { isSafeHttpsUrl } from '@/lib/xira/vision/multimedia/securityUrlGuard';

interface SmartBoardGeneratedImageViewProps {
  artifact?: GeneratedImageArtifact | null;
  providerState?: GenerativeProviderState;
  onFallbackToDiagram?: () => void;
}

export function SmartBoardGeneratedImageView({
  artifact,
  providerState = 'disabled',
  onFallbackToDiagram,
}: SmartBoardGeneratedImageViewProps) {
  const firstPinId = artifact?.programmaticCallouts?.[0]?.id ?? null;
  const [imgFailed, setImgFailed] = useState(false);
  const [activePinId, setActivePinId] = useState<string | null>(firstPinId);

  useEffect(() => {
    setImgFailed(false);
    setActivePinId(firstPinId);
  }, [artifact?.imageId, artifact?.imageUrl, firstPinId]);

  const validUrl = Boolean(
    artifact?.imageUrl &&
      (isSafeHttpsUrl(artifact.imageUrl) || artifact.imageUrl.startsWith('/images/'))
  );

  if (!artifact || !validUrl || imgFailed) {
    return (
      <div
        className="space-y-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100"
        data-testid="smartboard-generated-unavailable"
      >
        <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
          XIRA Vision Generative · Status: {imgFailed ? 'load_failed' : providerState}
        </div>
        <p className="leading-relaxed text-slate-200">
          {imgFailed
            ? 'Generated educational illustration failed to load. Falling back cleanly to the deterministic Smart Board visual.'
            : `AI image generation is currently ${providerState}. XPEDITION never substitutes stock imagery as AI-generated output. Use the deterministic diagram or verified educational media instead.`}
        </p>
        {onFallbackToDiagram && (
          <button
            type="button"
            data-testid="generated-fallback-diagram-btn"
            onClick={onFallbackToDiagram}
            className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1 text-[11px] font-semibold text-white hover:bg-cyan-500/35 cursor-pointer"
          >
            Switch to Deterministic Diagram
          </button>
        )}
      </div>
    );
  }

  const activePin = artifact.programmaticCallouts?.find((p) => p.id === activePinId);

  return (
    <div className="space-y-2.5" data-testid="smartboard-generated-image-view">
      <div className="relative overflow-hidden rounded-xl border border-cyan-400/25 bg-[#040B1B]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={artifact.imageUrl}
          alt={`AI-generated educational illustration: ${artifact.originalPrompt}`}
          loading="lazy"
          className="mx-auto max-h-[260px] w-auto object-contain"
          onError={() => setImgFailed(true)}
        />
        <span
          className="absolute left-2 top-2 rounded-md border border-violet-300/50 bg-[#040B1B]/85 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-violet-200"
          data-testid="ai-generated-provenance-badge"
        >
          AI-Generated · {artifact.modelId}
        </span>

        {artifact.programmaticCallouts && artifact.programmaticCallouts.length > 0 && (
          <div className="pointer-events-none absolute inset-0" aria-label="Programmatic educational callouts">
            {artifact.programmaticCallouts.map((pin, idx) => {
              const isAct = pin.id === activePinId;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setActivePinId(pin.id)}
                  style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%` }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold shadow cursor-pointer ${
                    isAct
                      ? 'border-cyan-300 bg-cyan-500 text-[#020617]'
                      : 'border-cyan-300/60 bg-[#020714]/85 text-cyan-100'
                  }`}
                >
                  <span>{idx + 1}</span>
                  <span className="max-w-[90px] truncate">{pin.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {activePin && (
        <div className="rounded-lg border border-cyan-400/25 bg-[#07122B] px-3 py-1.5 text-[10.5px] text-slate-200">
          <strong className="text-cyan-200">{activePin.label}:</strong> {activePin.detail}
        </div>
      )}

      <div
        className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[10px] leading-relaxed text-slate-300"
        data-testid="generated-provenance-meta"
      >
        <div className="font-semibold text-violet-200">
          {artifact.educationalDisclaimer}
        </div>
        {artifact.methodDisclosure && (
          <div className="mt-0.5 text-[9.5px] text-slate-300" data-testid="generated-method-disclosure">
            {artifact.methodDisclosure}
          </div>
        )}
        <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[9.5px] text-slate-400 font-mono">
          <span>Model: {artifact.modelId}</span>
          <span>Rev: {artifact.modelRevision.slice(0, 12)}</span>
          <span>Seed: {artifact.seed}</span>
          <span>{artifact.width}×{artifact.height}</span>
          {artifact.generationDurationMs > 0 && (
            <span>Latency: {(artifact.generationDurationMs / 1000).toFixed(2)}s</span>
          )}
          <span>License: {artifact.license}</span>
        </div>
      </div>
    </div>
  );
}

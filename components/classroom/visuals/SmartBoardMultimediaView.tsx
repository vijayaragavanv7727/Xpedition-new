'use client';

/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.7 & 3A.1.8: Smart Board Multimedia Player
 *
 * Renders ONLY inside the existing Smart Board educational visual stage
 * (`ProgrammaticVisualStage.tsx`). Zero changes to classroom shell, Buddy avatar,
 * XIRA panel, World page, or navigation.
 *
 * Security & Policy Invariants:
 *   - Validates every URL strictly via `isSafeHttpsUrl` / `isAuthorizedEmbedUrl`
 *   - ZERO unsolicited audio autoplay (click-to-play for embedded YouTube / PhET)
 *   - Preserves official YouTube IFrame controls, branding, captions & fullscreen
 *   - Automatically pauses Buddy narration when audio-bearing media plays & cleans up on unmount
 *   - Respects `prefers-reduced-motion` for GIFs & degrades cleanly to diagram on error
 */

import React, { useEffect, useRef, useState } from 'react';
import { notifyMultimediaPlaybackState } from '@/lib/audio/buddySpeechController';
import type { MultimediaResourceV1, StepMultimediaBundle } from '@/lib/xira/vision/multimedia/multimediaTypes';
import { isAuthorizedEmbedUrl, isSafeHttpsUrl } from '@/lib/xira/vision/multimedia/securityUrlGuard';

interface SmartBoardMultimediaViewProps {
  bundle: StepMultimediaBundle;
  reducedMotion?: boolean;
  onFallbackToDiagram?: () => void;
}

function formatDuration(sec: number | null): string | null {
  if (sec === null || !Number.isFinite(sec) || sec <= 0) return null;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SmartBoardMultimediaView({
  bundle,
  reducedMotion = false,
  onFallbackToDiagram,
}: SmartBoardMultimediaViewProps) {
  const candidates: MultimediaResourceV1[] = [
    ...(bundle.primaryResource && bundle.primaryResource.provider !== 'xpedition_deterministic'
      ? [bundle.primaryResource]
      : []),
    ...bundle.secondaryResources.filter((r) => r.provider !== 'xpedition_deterministic'),
  ];

  const [activeIdx, setActiveIdx] = useState(0);
  const [embedStarted, setEmbedStarted] = useState(false);
  const [gifAllowed, setGifAllowed] = useState(!reducedMotion);
  const [mediaError, setMediaError] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const resource = candidates[activeIdx] || null;

  // Listen to official YouTube IFrame postMessage playerState events (origin-checked)
  useEffect(() => {
    if (typeof window === 'undefined' || !embedStarted || !resource || resource.provider !== 'youtube_official') {
      return;
    }
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== 'https://www.youtube-nocookie.com' && ev.origin !== 'https://www.youtube.com') return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        const playerState = data?.info?.playerState;
        if (playerState === 1) {
          notifyMultimediaPlaybackState({ state: 'playing', resourceId: resource.resourceId, provider: resource.provider, hasAudio: true });
        } else if (playerState === 2) {
          notifyMultimediaPlaybackState({ state: 'paused', resourceId: resource.resourceId, provider: resource.provider, hasAudio: true });
        } else if (playerState === 0) {
          notifyMultimediaPlaybackState({ state: 'ended', resourceId: resource.resourceId, provider: resource.provider, hasAudio: true });
        }
      } catch {
        // Ignore non-JSON postMessage frames
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [embedStarted, resource]);

  // Reset player state & clean up active playback whenever resource or step changes
  const activeResId = resource?.resourceId;
  const activeResProvider = resource?.provider;
  const activeResHasAudio = resource?.mediaType === 'educational_video' || resource?.mediaType === 'experiment_video';
  useEffect(() => {
    setEmbedStarted(false);
    setMediaError(false);
    setGifAllowed(!reducedMotion);
    setPlaybackRate(1);
    const v = videoRef.current;
    return () => {
      if (v) {
        try {
          v.pause();
          v.removeAttribute('src');
          v.load();
        } catch {
          // ignore cleanup errors
        }
      }
      if (activeResId && activeResProvider) {
        notifyMultimediaPlaybackState({
          state: 'closed',
          resourceId: activeResId,
          provider: activeResProvider,
          hasAudio: activeResHasAudio,
        });
      }
    };
  }, [bundle.stepId, activeResId, activeResProvider, activeResHasAudio, reducedMotion]);

  if (!resource && bundle.externalLinks.length === 0) {
    return (
      <div
        className="rounded-xl border border-white/10 bg-[#07122B]/90 p-3 text-xs text-slate-300"
        data-testid="smartboard-multimedia-empty"
      >
        No verified external multimedia is required for this step. Use the deterministic Smart Board visual.
      </div>
    );
  }

  const isYouTube =
    resource?.provider === 'youtube_official' &&
    Boolean(resource.authorizedEmbedUrl && isAuthorizedEmbedUrl(resource.authorizedEmbedUrl));
  const isPhetSim =
    resource?.provider === 'oer_curated' &&
    Boolean(resource.authorizedEmbedUrl && isAuthorizedEmbedUrl(resource.authorizedEmbedUrl));
  const isDirectVideo =
    resource &&
    (resource.mediaType === 'educational_video' || resource.mediaType === 'experiment_video') &&
    resource.provider !== 'youtube_official' &&
    Boolean(resource.authorizedEmbedUrl && isSafeHttpsUrl(resource.authorizedEmbedUrl));
  const isGif = resource?.mediaType === 'gif_animation';
  const isImage =
    resource &&
    !isYouTube &&
    !isPhetSim &&
    !isDirectVideo &&
    Boolean((resource.authorizedEmbedUrl || resource.thumbnailUrl) && isSafeHttpsUrl(resource.authorizedEmbedUrl || resource.thumbnailUrl || ''));

  const handleDirectVideoRate = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  return (
    <div className="space-y-2.5" data-testid="smartboard-multimedia-view">
      {candidates.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {candidates.map((cand, idx) => (
            <button
              key={cand.resourceId}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`rounded-lg border px-2.5 py-1 text-[10.5px] font-semibold cursor-pointer transition-colors ${
                idx === activeIdx
                  ? 'border-emerald-400 bg-emerald-600 text-white'
                  : 'border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
              }`}
            >
              {idx + 1}. {cand.title.slice(0, 32)}{cand.title.length > 32 ? '…' : ''}
            </button>
          ))}
        </div>
      )}

      {resource && !mediaError && (
        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#040B1B]">
          {/* 1. YouTube Official IFrame Player (click-to-play, zero autoplay, preserves controls & branding) */}
          {isYouTube && resource.authorizedEmbedUrl && (
            <div className="relative aspect-video w-full max-h-[265px] bg-black" data-testid="multimedia-youtube-player">
              {!embedStarted ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 p-4 text-center relative">
                  {resource.thumbnailUrl && isSafeHttpsUrl(resource.thumbnailUrl) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resource.thumbnailUrl}
                      alt={resource.accessibility.altText}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover opacity-35"
                    />
                  )}
                  <div className="relative z-10 max-w-md space-y-2">
                    <div className="text-xs font-bold text-white">{resource.title}</div>
                    <div className="text-[10.5px] text-slate-300">
                      {resource.creatorOrOrg}
                      {formatDuration(resource.durationSeconds) ? ` · ${formatDuration(resource.durationSeconds)}` : ''}
                    </div>
                    <button
                      type="button"
                      data-testid="multimedia-play-youtube-btn"
                      onClick={() => {
                        setEmbedStarted(true);
                        notifyMultimediaPlaybackState({
                          state: 'playing',
                          resourceId: resource.resourceId,
                          provider: resource.provider,
                          hasAudio: true,
                        });
                      }}
                      className="rounded-xl border border-cyan-300/60 bg-cyan-500/25 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cyan-500/40 cursor-pointer"
                    >
                      Play Educational Video (Pauses Buddy)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex h-full w-full flex-col">
                  <iframe
                    src={
                      typeof window !== 'undefined' && resource.authorizedEmbedUrl.includes('enablejsapi=1') && !resource.authorizedEmbedUrl.includes('origin=')
                        ? `${resource.authorizedEmbedUrl}&origin=${encodeURIComponent(window.location.origin)}`
                        : resource.authorizedEmbedUrl
                    }
                    title={resource.title}
                    className="h-full w-full flex-1 border-0"
                    loading="lazy"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    onError={() => {
                      notifyMultimediaPlaybackState({
                        state: 'error',
                        resourceId: resource.resourceId,
                        provider: resource.provider,
                        hasAudio: true,
                      });
                      setMediaError(true);
                    }}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#050C1F] px-2.5 py-1 text-[10px]">
                    <button
                      type="button"
                      data-testid="multimedia-done-youtube-btn"
                      onClick={() => {
                        setEmbedStarted(false);
                        notifyMultimediaPlaybackState({
                          state: 'ended',
                          resourceId: resource.resourceId,
                          provider: resource.provider,
                          hasAudio: true,
                        });
                      }}
                      className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9.5px] text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                    >
                      Done Watching (Resume Buddy)
                    </button>
                    <button
                      type="button"
                      data-testid="multimedia-unavailable-fallback-btn"
                      onClick={() => {
                        setEmbedStarted(false);
                        notifyMultimediaPlaybackState({
                          state: 'error',
                          resourceId: resource.resourceId,
                          provider: resource.provider,
                          hasAudio: true,
                        });
                        setMediaError(true);
                      }}
                      className="rounded border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[9.5px] text-amber-200 hover:bg-amber-500/20 cursor-pointer"
                    >
                      Video Unavailable? Fallback
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. Authorized PhET Interactive HTML5 Simulation */}
          {isPhetSim && resource.authorizedEmbedUrl && (
            <div className="relative aspect-video w-full max-h-[265px] bg-[#061128]" data-testid="multimedia-phet-embed">
              {!embedStarted ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                  <div className="text-xs font-bold text-cyan-100">{resource.title}</div>
                  <p className="max-w-md text-[11px] text-slate-300">{resource.description}</p>
                  <button
                    type="button"
                    data-testid="multimedia-launch-oer-btn"
                    onClick={() => setEmbedStarted(true)}
                    className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-1.5 text-xs font-bold text-emerald-100 hover:bg-emerald-500/35 cursor-pointer"
                  >
                    Launch Interactive OER Simulation
                  </button>
                </div>
              ) : (
                <iframe
                  src={resource.authorizedEmbedUrl}
                  title={resource.title}
                  className="h-full w-full border-0"
                  loading="lazy"
                  sandbox="allow-scripts allow-same-origin"
                  allowFullScreen
                />
              )}
            </div>
          )}

          {/* 3. Direct Open-Licensed HTML5 Video (Wikimedia Commons WebM/OGV) */}
          {isDirectVideo && resource.authorizedEmbedUrl && (
            <div className="space-y-1.5 p-2" data-testid="multimedia-html5-video">
              <video
                ref={videoRef}
                src={resource.authorizedEmbedUrl}
                poster={resource.thumbnailUrl && isSafeHttpsUrl(resource.thumbnailUrl) ? resource.thumbnailUrl : undefined}
                controls
                preload="none"
                playsInline
                className="mx-auto max-h-[235px] w-full rounded-lg bg-black"
                onPlay={() =>
                  notifyMultimediaPlaybackState({
                    state: 'playing',
                    resourceId: resource.resourceId,
                    provider: resource.provider,
                    hasAudio: true,
                  })
                }
                onPause={() =>
                  notifyMultimediaPlaybackState({
                    state: 'paused',
                    resourceId: resource.resourceId,
                    provider: resource.provider,
                    hasAudio: true,
                  })
                }
                onEnded={() =>
                  notifyMultimediaPlaybackState({
                    state: 'ended',
                    resourceId: resource.resourceId,
                    provider: resource.provider,
                    hasAudio: true,
                  })
                }
                onError={() => {
                  notifyMultimediaPlaybackState({
                    state: 'error',
                    resourceId: resource.resourceId,
                    provider: resource.provider,
                    hasAudio: true,
                  });
                  setMediaError(true);
                }}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-slate-300">
                <div className="flex items-center gap-1">
                  <span className="font-mono uppercase text-slate-400">Speed:</span>
                  {[0.75, 1, 1.25, 1.5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleDirectVideoRate(r)}
                      className={`rounded px-1.5 py-0.5 font-mono cursor-pointer ${
                        playbackRate === r ? 'bg-cyan-500/30 text-cyan-100' : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (videoRef.current) {
                      videoRef.current.currentTime = 0;
                      videoRef.current.play().catch(() => {});
                    }
                  }}
                  className="rounded border border-white/15 px-2 py-0.5 font-mono text-[9.5px] uppercase text-cyan-200 cursor-pointer"
                >
                  Replay
                </button>
              </div>
            </div>
          )}

          {/* 4. Open-Licensed Image / Scientific Illustration / Reduced-Motion-Safe GIF */}
          {isImage && (
            <div className="p-2 text-center" data-testid="multimedia-image-display">
              {isGif && !gifAllowed ? (
                <div className="flex min-h-[160px] flex-col items-center justify-center gap-2 p-4">
                  <p className="text-xs text-slate-200">
                    Animated GIF paused automatically because reduced motion is enabled.
                  </p>
                  <button
                    type="button"
                    data-testid="multimedia-enable-gif-btn"
                    onClick={() => setGifAllowed(true)}
                    className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-100 cursor-pointer"
                  >
                    Display Animation
                  </button>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resource.thumbnailUrl || resource.authorizedEmbedUrl || ''}
                  alt={resource.accessibility.altText}
                  loading="lazy"
                  className="mx-auto max-h-[245px] w-auto rounded-lg object-contain"
                  onError={() => setMediaError(true)}
                />
              )}
            </div>
          )}
        </div>
      )}

      {mediaError && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
          data-testid="multimedia-error-fallback"
        >
          <span>External media could not load cleanly. Falling back to the deterministic Smart Board visual.</span>
          {onFallbackToDiagram && (
            <button
              type="button"
              onClick={onFallbackToDiagram}
              className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[10.5px] font-semibold text-white cursor-pointer"
            >
              Show Deterministic Visual
            </button>
          )}
        </div>
      )}

      {/* Mandatory Attribution, License & Verification Honesty Bar */}
      {resource && (
        <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[10px] leading-relaxed text-slate-300" data-testid="multimedia-attribution-bar">
          <div className="font-semibold text-cyan-200">{resource.attributionText}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2.5 text-[9.5px] text-slate-400">
            <span>License: {resource.licenseName}</span>
            <span>Status: {resource.verificationStatus.replace(/_/g, ' ')}</span>
            {resource.metadataRelevanceOnly && (
              <span>Metadata-ranked educational reference (verify concepts with Buddy & diagram)</span>
            )}
            {isSafeHttpsUrl(resource.originalSourceUrl) && (
              <a
                href={resource.originalSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-cyan-300 hover:text-cyan-200"
              >
                Original Source
              </a>
            )}
            {resource.licenseUrl && isSafeHttpsUrl(resource.licenseUrl) && (
              <a
                href={resource.licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-emerald-300 hover:text-emerald-200"
              >
                License Terms
              </a>
            )}
          </div>
        </div>
      )}

      {/* External-Link-Only OER Resources (e.g., OpenStax / MIT OCW) */}
      {bundle.externalLinks.length > 0 && (
        <div className="rounded-lg border border-white/10 bg-[#07122B]/80 px-2.5 py-2 text-[10px] text-slate-300" data-testid="multimedia-external-links">
          <div className="font-mono text-[9px] uppercase tracking-wider text-slate-400 mb-1">
            Verified External Educational References (External Link Only)
          </div>
          <ul className="space-y-1">
            {bundle.externalLinks.map((lnk) => (
              <li key={lnk.url} className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={isSafeHttpsUrl(lnk.url) ? lnk.url : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-300 underline hover:text-cyan-200"
                >
                  {lnk.title}
                </a>
                <span className="text-[9px] text-slate-400">{lnk.licenseName}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

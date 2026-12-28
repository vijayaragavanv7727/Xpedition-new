'use client';

/**
 * EducationalImageExplorer — Smart Board Visual Storytelling Carousel +
 * Non-Destructive Educational Annotation Layer + Full-Screen Zoom/Pan Explorer (Phase 4B.2-R4)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  ExternalLink,
  Layers,
  Info,
} from 'lucide-react';
import type { MultimediaResourceV1 } from '@/lib/xira/vision/multimedia/multimediaTypes';
import {
  buildEducationalImageAnnotation,
  type EducationalAnnotationItem,
} from '@/lib/xira/vision/imageAnnotationEngine';
import { buildEducationalImageProxyUrl } from '@/lib/xira/vision/imageProxyUrl';

export interface SelectedImageContext {
  title: string;
  description: string;
  creatorOrOrg: string;
  licenseName: string;
  provider: string;
  originalSourceUrl: string;
  imageIndex: number;
  totalImages: number;
  annotationsEnabled: boolean;
  activeAnnotationLabel?: string;
  annotationLabels: string[];
  buddySummaryScript: string;
}

interface EducationalImageExplorerProps {
  images: MultimediaResourceV1[];
  conceptName: string;
  subject: string;
  stepTitle: string;
  onSelectedImageChange?: (ctx: SelectedImageContext) => void;
  onBuddyFocusCue?: (cue: string) => void;
  onAllImagesFailed?: () => void;
}

export const EducationalImageExplorer: React.FC<EducationalImageExplorerProps> = ({
  images,
  conceptName,
  subject,
  stepTitle,
  onSelectedImageChange,
  onBuddyFocusCue,
  onAllImagesFailed,
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [annotationsOpen, setAnnotationsOpen] = useState(true);
  const [activeAnnotationNum, setActiveAnnotationNum] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOriginRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Track per-image fallback from proxy -> direct -> failed
  const [fallbackStage, setFallbackStage] = useState<Record<string, 'proxy' | 'direct' | 'failed'>>({});

  // Reset index when image list changes
  useEffect(() => {
    setActiveIdx(0);
    setActiveAnnotationNum(1);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [conceptName, stepTitle, images.length]);

  const safeIdx = Math.min(Math.max(activeIdx, 0), Math.max(0, images.length - 1));
  const current = images[safeIdx] || null;

  const annotation = useMemo(() => {
    if (!current) return null;
    return buildEducationalImageAnnotation({
      resource: current,
      conceptName,
      subject,
      stepTitle,
      imageIndex: safeIdx,
      totalImages: images.length,
    });
  }, [current, conceptName, subject, stepTitle, safeIdx, images.length]);

  // Synchronize selected image metadata & active annotation upward to Buddy + XIRA
  useEffect(() => {
    if (!current || !annotation) return;
    const activeItem = annotation.items.find((i) => i.number === activeAnnotationNum);
    onSelectedImageChange?.({
      title: current.title,
      description: annotation.educationalCaption,
      creatorOrOrg: current.creatorOrOrg,
      licenseName: current.licenseName,
      provider: current.provider,
      originalSourceUrl: current.originalSourceUrl,
      imageIndex: safeIdx,
      totalImages: images.length,
      annotationsEnabled: annotationsOpen,
      activeAnnotationLabel: activeItem?.label,
      annotationLabels: annotation.items.map((i) => `${i.number}. ${i.label} (${i.role})`),
      buddySummaryScript: activeItem ? activeItem.buddyCue : annotation.buddySummaryScript,
    });
  }, [
    current,
    annotation,
    safeIdx,
    images.length,
    annotationsOpen,
    activeAnnotationNum,
    onSelectedImageChange,
  ]);

  const goPrev = useCallback(() => {
    setActiveIdx((i) => (i <= 0 ? images.length - 1 : i - 1));
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setActiveAnnotationNum(1);
  }, [images.length]);

  const goNext = useCallback(() => {
    setActiveIdx((i) => (i >= images.length - 1 ? 0 : i + 1));
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setActiveAnnotationNum(1);
  }, [images.length]);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Keyboard navigation in full-screen explorer
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
      else if (e.key === 'ArrowLeft' && images.length > 1) goPrev();
      else if (e.key === 'ArrowRight' && images.length > 1) goNext();
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      else if (e.key === '-') setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))));
      else if (e.key === '0') resetView();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, images.length, goPrev, goNext, resetView]);

  if (!current || !annotation) return null;

  const rawImgUrl = current.thumbnailUrl || current.authorizedEmbedUrl || '';
  const stage = fallbackStage[current.resourceId] || 'proxy';
  const resolvedSrc =
    stage === 'proxy'
      ? buildEducationalImageProxyUrl(rawImgUrl, current.licenseName, fullscreen ? 1280 : 800)
      : rawImgUrl;

  const handleImgError = () => {
    if (stage === 'proxy') {
      setFallbackStage((prev) => ({ ...prev, [current.resourceId]: 'direct' }));
    } else {
      setFallbackStage((prev) => ({ ...prev, [current.resourceId]: 'failed' }));
      if (images.length > 1 && safeIdx < images.length - 1) {
        setActiveIdx((i) => i + 1);
      } else {
        onAllImagesFailed?.();
      }
    }
  };

  const handleSelectAnnotation = (item: EducationalAnnotationItem) => {
    setActiveAnnotationNum(item.number);
    onBuddyFocusCue?.(item.buddyCue);
  };

  return (
    <div className="space-y-2.5" data-testid="educational-image-explorer">
      {/* Top storytelling & control bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE5] text-[#14543D] text-[10.5px] font-bold shrink-0">
            <Layers className="w-3 h-3" />
            <span>
              Image {safeIdx + 1} of {images.length}
            </span>
          </span>
          <span className="text-[11px] font-bold text-[#142033] truncate">{current.title}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {images.length > 1 && (
            <>
              <button
                type="button"
                data-testid="image-prev-btn"
                onClick={goPrev}
                aria-label="Previous educational image"
                className="w-7 h-7 rounded-lg bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] flex items-center justify-center text-[#142033] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="image-next-btn"
                onClick={goNext}
                aria-label="Next educational image"
                className="w-7 h-7 rounded-lg bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] flex items-center justify-center text-[#142033] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            data-testid="toggle-image-annotations"
            onClick={() => setAnnotationsOpen((o) => !o)}
            aria-pressed={annotationsOpen}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer ${
              annotationsOpen
                ? 'bg-[#14543D] text-white border-[#14543D]'
                : 'bg-white text-[#142033] border-[#DDD7C8] hover:bg-[#E3ECE5]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>{annotationsOpen ? 'Legend ON' : 'Legend OFF'}</span>
          </button>

          <button
            type="button"
            data-testid="expand-image-explorer"
            onClick={() => {
              resetView();
              setFullscreen(true);
            }}
            aria-label="Open full-screen image explorer"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] text-[10.5px] font-bold text-[#14543D] cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Explore</span>
          </button>
        </div>
      </div>

      {/* Main educational image surface (aspect-preserving, zero label cropping) */}
      <figure className="space-y-2" data-testid="oer-verified-image">
        <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-white border border-[#DCE4DD] flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`${current.resourceId}-${stage}`}
            src={resolvedSrc}
            alt={current.accessibility.altText || current.title}
            className="w-full h-full object-contain p-1.5"
            loading="eager"
            decoding="async"
            fetchPriority="high"
            onError={handleImgError}
          />
        </div>

        <figcaption className="text-[11px] text-slate-700 leading-snug px-0.5 space-y-1">
          <p className="font-medium text-[#142033] line-clamp-2">{annotation.educationalCaption}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
            <span className="truncate">
              <strong>Source:</strong> {current.creatorOrOrg} · {current.licenseName}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={current.originalSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[#14543D] font-semibold hover:underline"
              >
                <span>Original</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
              {current.licenseUrl && (
                <a
                  href={current.licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-600 hover:underline"
                >
                  License
                </a>
              )}
            </div>
          </div>
        </figcaption>
      </figure>

      {/* Non-Destructive Educational Annotation / Key-Structure Legend */}
      {annotationsOpen && (
        <div
          data-testid="image-annotation-legend"
          className="rounded-xl bg-white border border-[#DCE4DD] p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-[#14543D]">
              Key Structures &amp; Visual Guide — {annotation.storyStageTitle}
            </span>
            <span className="text-[9.5px] text-slate-500 inline-flex items-center gap-1">
              <Info className="w-3 h-3" />
              Click any item for Buddy cue
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {annotation.items.map((item) => {
              const active = item.number === activeAnnotationNum;
              return (
                <button
                  key={item.number}
                  type="button"
                  onClick={() => handleSelectAnnotation(item)}
                  className={`rounded-lg border p-2 text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#E3ECE5] border-[#14543D]/60 shadow-xs'
                      : 'bg-[#FAF8F2] border-[#E5DFD2] hover:bg-[#F1F5F1]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-4 h-4 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#14543D] text-white' : 'bg-white border border-[#14543D]/40 text-[#14543D]'
                      }`}
                    >
                      {item.number}
                    </span>
                    <span className="text-[11px] font-bold text-[#142033] truncate">{item.label}</span>
                  </div>
                  <p className="mt-1 text-[10.5px] text-slate-600 leading-snug">{item.detail}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full-Screen Zoom / Pan Educational Image Explorer Modal */}
      {fullscreen && (
        <div
          data-testid="fullscreen-image-explorer"
          className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Full-screen educational image explorer: ${current.title}`}
          onClick={() => setFullscreen(false)}
        >
          <div
            className="bg-[#FDFCF8] rounded-2xl border border-[#DDD7C8] shadow-2xl w-full max-w-6xl max-h-[92dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#E5DFD2] bg-[#FAF8F2]">
              <div className="min-w-0">
                <div className="text-[10.5px] font-bold text-[#14543D]">
                  Image {safeIdx + 1} of {images.length} · {conceptName}
                </div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#142033] truncate">{current.title}</h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out"
                  className="p-1.5 rounded-lg bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4 text-[#142033]" />
                </button>
                <span className="text-xs font-mono font-bold text-[#142033] w-11 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Zoom in"
                  className="p-1.5 rounded-lg bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4 text-[#142033]" />
                </button>
                <button
                  type="button"
                  onClick={resetView}
                  aria-label="Fit to screen and reset zoom"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] text-xs font-semibold text-[#142033] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Fit</span>
                </button>
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Previous image"
                      className="p-1.5 rounded-lg bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4 text-[#142033]" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Next image"
                      className="p-1.5 rounded-lg bg-white border border-[#DDD7C8] hover:bg-[#E3ECE5] cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4 text-[#142033]" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setAnnotationsOpen((o) => !o)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    annotationsOpen
                      ? 'bg-[#14543D] text-white border-[#14543D]'
                      : 'bg-white text-[#142033] border-[#DDD7C8]'
                  }`}
                >
                  {annotationsOpen ? 'Hide Legend' : 'Show Legend'}
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen(false)}
                  aria-label="Close full-screen image explorer"
                  className="w-8 h-8 rounded-full bg-white border border-[#DDD7C8] flex items-center justify-center hover:bg-[#EFECE3] cursor-pointer"
                >
                  <X className="w-4 h-4 text-[#142033]" />
                </button>
              </div>
            </div>

            {/* Interactive Pan/Zoom Canvas + Optional Legend Sidebar */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
              <div
                className={`${annotationsOpen ? 'lg:col-span-8' : 'lg:col-span-12'} relative bg-white overflow-hidden flex items-center justify-center min-h-[340px] select-none ${
                  zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                }`}
                onPointerDown={(e) => {
                  if (zoom <= 1) return;
                  setDragging(true);
                  dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
                }}
                onPointerMove={(e) => {
                  if (!dragging) return;
                  setPan({
                    x: dragOriginRef.current.panX + (e.clientX - dragOriginRef.current.x),
                    y: dragOriginRef.current.panY + (e.clientY - dragOriginRef.current.y),
                  });
                }}
                onPointerUp={() => setDragging(false)}
                onPointerLeave={() => setDragging(false)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolvedSrc}
                  alt={current.accessibility.altText || current.title}
                  draggable={false}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transition: dragging ? 'none' : 'transform 140ms ease-out',
                  }}
                  className="max-h-[68dvh] max-w-full object-contain p-4"
                />
              </div>

              {annotationsOpen && (
                <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E5DFD2] bg-[#FAF8F2] p-4 overflow-y-auto space-y-3">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#14543D]">
                      Educational Guide
                    </h4>
                    <p className="mt-1 text-xs text-slate-700 leading-relaxed">{annotation.educationalCaption}</p>
                  </div>
                  <div className="space-y-2">
                    {annotation.items.map((item) => (
                      <button
                        key={item.number}
                        type="button"
                        onClick={() => handleSelectAnnotation(item)}
                        className={`w-full rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          item.number === activeAnnotationNum
                            ? 'bg-[#E3ECE5] border-[#14543D]/60'
                            : 'bg-white border-[#E5DFD2] hover:bg-[#F1F5F1]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[#14543D] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                            {item.number}
                          </span>
                          <span className="text-xs font-bold text-[#142033]">{item.label}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{item.detail}</p>
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[#E5DFD2] text-[10.5px] text-slate-600 space-y-1">
                    <div>
                      <strong>Attribution:</strong> {current.attributionText}
                    </div>
                    <div className="flex items-center gap-3">
                      <a
                        href={current.originalSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#14543D] font-semibold hover:underline"
                      >
                        View Original Source
                      </a>
                      {current.licenseUrl && (
                        <a
                          href={current.licenseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-slate-600 hover:underline"
                        >
                          {current.licenseName}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

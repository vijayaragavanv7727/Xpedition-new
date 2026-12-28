'use client';

/**
 * MultimodalVisualWorkspace — Unified Dual-Visual Smart Board Region (Phase 4B.2-R2)
 *
 * Reconnects ALL existing XPEDITION visual intelligence engines into one warm,
 * non-cluttered classroom visual workspace:
 *  1. Preserved Curated Neural Network illustrations (10 assets untouched)
 *  2. VisualSpecV2 Synthesizer (`synthesizeVisualSpecV2`) -> 19 STEM/CS simulations
 *     (including Chloroplast Photosynthesis & Physics simulators), 9 math chart families,
 *     8 interactive 3D models (`ProgrammaticVisualStage`)
 *  3. Authored Concept Renderers (`SmartBoardVisualRenderer` — Water 104.5° H2O, DC Motor,
 *     Projectile Motion, Heart Anatomy, Binary Search, Polymorphism, Periodic Table)
 *  4. Verified Educational Videos & OER Images (`POST /api/xira/v1/multimedia` ->
 *     `SmartBoardMultimediaView` with YouTube Official IFrame + Buddy auto-pause/resume +
 *     Wikimedia/Openverse/NASA attribution)
 *  5. Mandatory Supplementary Concept Block Diagram (`ConceptBlockDiagram`) alongside
 *     the primary educational visual
 *
 * Contextual controls ONLY appear for resources actually available for the current concept.
 * Generic lesson roadmaps NEVER replace available concept-specific visuals.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import {
  PlayCircle,
  FlaskConical,
  Box,
  LineChart,
  Image as ImageIcon,
  Maximize2,
  X,
  Loader2,
  Info,
} from 'lucide-react';
import type { CanonicalConcept } from '@/lib/concepts/types';
import type { ClassroomLesson, ClassroomLessonStep } from './types';
import { buildStepVisualPayload } from '@/lib/classroom/visualIdentity';
import { synthesizeVisualSpecV2 } from '@/lib/xira/vision/visualSpecSynthesizer';
import { buildConceptBlockDiagram } from '@/lib/classroom/blockDiagramEngine';
import { resolveSemanticConceptContext } from '@/lib/classroom/semanticConceptResolver';
import { ConceptBlockDiagram } from './ConceptBlockDiagram';
import {
  extractFirstEducationalImage,
  fetchStepMultimediaCached,
  getCachedStepMultimedia,
  primeStepMultimediaCache,
  shouldAllowBackgroundPrefetch,
  warmEducationalImage,
} from '@/lib/xira/vision/multimedia/clientMediaCache';
import { EducationalImageExplorer, type SelectedImageContext } from './EducationalImageExplorer';
import type { StepMultimediaBundle } from '@/lib/xira/vision/multimedia/multimediaTypes';
import type { LearningFrameworkStage } from '@/lib/classroom/teachingContentEnricher';

const SmartBoardVisualRenderer = dynamic(
  () => import('./SmartBoardVisualRenderer').then((m) => m.SmartBoardVisualRenderer),
  { ssr: false }
);

const ProgrammaticVisualStage = dynamic(
  () => import('./visuals/ProgrammaticVisualStage').then((m) => m.ProgrammaticVisualStage),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-[220px] rounded-xl bg-[#F4F2EA] flex items-center justify-center text-xs text-slate-600">
        Loading interactive visual...
      </div>
    ),
  }
);

const SmartBoardMultimediaView = dynamic(
  () => import('./visuals/SmartBoardMultimediaView').then((m) => m.SmartBoardMultimediaView),
  { ssr: false }
);

export interface ActiveVisualStatus {
  primaryKind: string;
  primaryLabel: string;
  activeTab: string;
  hasSimulation: boolean;
  has3D: boolean;
  hasMathGraph: boolean;
  hasVideo: boolean;
  hasOerImage: boolean;
  oerImageCount: number;
  selectedImage: SelectedImageContext | null;
  diagramTitle: string;
}

interface MultimodalVisualWorkspaceProps {
  concept: CanonicalConcept;
  lesson: ClassroomLesson;
  step: ClassroomLessonStep;
  stepIndex: number;
  stage: LearningFrameworkStage;
  curatedNeuralVisual?: { src: string; caption: string } | null;
  onVisualStatusChange?: (status: ActiveVisualStatus) => void;
  onBuddyVisualCue?: (cue: string) => void;
}

type VisualTab = 'primary' | 'simulation' | 'phet' | 'video' | 'oer';

export const MultimodalVisualWorkspace: React.FC<MultimodalVisualWorkspaceProps> = ({
  concept,
  lesson,
  step,
  stepIndex,
  stage,
  curatedNeuralVisual,
  onVisualStatusChange,
  onBuddyVisualCue,
}) => {
  // 0. Universal semantic resolution (never treats "Overview" / "Part 1" as the concept!)
  const semantic = useMemo(
    () =>
      resolveSemanticConceptContext({
        conceptId: concept.id,
        lesson,
        step,
        teachingStage: stage,
      }),
    [concept.id, lesson, step, stage]
  );

  // 1. Synthesize deterministic VisualSpecV2 (simulations, 3D models, math charts)
  const synthesized = useMemo(
    () =>
      synthesizeVisualSpecV2({
        conceptSlug: concept.id,
        conceptName: semantic.canonicalTopic,
        subject: semantic.subject,
        stepId: step.id,
        stepNumber: stepIndex + 1,
        stepTitle: semantic.resolvedConcept,
        learningObjective: semantic.learningObjective,
        conciseTheory: step.boardSummary,
        keyIdea: step.keyPrinciple,
        isCurated: concept.id === 'neural_network_basics',
      }),
    [concept.id, semantic.canonicalTopic, semantic.subject, semantic.resolvedConcept, semantic.learningObjective, step.id, step.boardSummary, step.keyPrinciple, stepIndex]
  );

  // 2. Supplementary concept-specific block diagram / process flowchart
  const blockDiagram = useMemo(
    () => buildConceptBlockDiagram(concept.id, lesson, step),
    [concept.id, lesson, step]
  );

  // 3. Determine whether an authored concept renderer exists (not generic semantic_lesson roadmap)
  const hasAuthoredRenderer =
    !curatedNeuralVisual && concept.visualKind && concept.visualKind !== 'semantic_lesson';

  const hasProgrammaticSimulation = synthesized.matched && synthesized.tier === 'interactive_simulation';
  const hasProgrammatic3D = synthesized.matched && synthesized.tier === 'procedural_3d';
  const hasProgrammaticMath = synthesized.matched && synthesized.tier === 'deterministic_math_chart';
  const hasProgrammaticPrimary = hasProgrammaticSimulation || hasProgrammatic3D || hasProgrammaticMath;

  // 4. Cache-first + intelligent prefetch for verified educational YouTube videos & OER images
  const preEmbeddedBundle = (step.visualSpec as any)?.multimediaBundle as StepMultimediaBundle | undefined;
  const [multimediaBundle, setMultimediaBundle] = useState<StepMultimediaBundle | null>(
    () => preEmbeddedBundle || getCachedStepMultimedia(concept.id, step.id)
  );
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setMediaNotice(null);

    // 4a. Instant cache hit from pre-embedded lesson bundle or client LRU cache (< 1ms!)
    const instant = preEmbeddedBundle || getCachedStepMultimedia(concept.id, step.id);
    if (instant) {
      primeStepMultimediaCache(concept.id, step.id, instant);
      warmEducationalImage(extractFirstEducationalImage(instant), 800);
      setMultimediaBundle(instant);
      setMediaLoading(false);
    } else {
      setMultimediaBundle(null);
      setMediaLoading(true);
      fetchStepMultimediaCached(
        {
          conceptSlug: concept.id,
          conceptName: semantic.canonicalTopic,
          subject: semantic.subject,
          stepId: step.id,
          stepTitle: semantic.resolvedConcept,
          learningObjective: semantic.learningObjective,
          conciseTheory: step.boardSummary,
        },
        controller.signal
      )
        .then(({ bundle, authRequired }) => {
          if (controller.signal.aborted) return;
          if (bundle) {
            setMultimediaBundle(bundle);
          } else if (authRequired) {
            setMediaNotice('Sign in to load verified educational videos & OER media; local interactive visuals remain active.');
          } else {
            setMediaNotice('Live external video/image lookup is unavailable in this session; deterministic visuals are active.');
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setMediaNotice('External multimedia unavailable right now; using verified local visual.');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setMediaLoading(false);
        });
    }

    // 4b. Network-aware prefetch of ONLY the next lesson step's multimedia + lead image
    const nextStep = lesson.steps?.[stepIndex + 1];
    if (nextStep && shouldAllowBackgroundPrefetch()) {
      const nextSemantic = resolveSemanticConceptContext({
        conceptId: concept.id,
        lesson,
        step: nextStep,
      });
      const prefetchTimer = setTimeout(() => {
        if (controller.signal.aborted) return;
        if (!getCachedStepMultimedia(concept.id, nextStep.id)) {
          fetchStepMultimediaCached({
            conceptSlug: concept.id,
            conceptName: nextSemantic.canonicalTopic,
            subject: nextSemantic.subject,
            stepId: nextStep.id,
            stepTitle: nextSemantic.resolvedConcept,
            learningObjective: nextSemantic.learningObjective,
            conciseTheory: nextStep.boardSummary,
          }).catch(() => {});
        }
      }, 400);
      return () => {
        clearTimeout(prefetchTimer);
        controller.abort();
      };
    }

    return () => controller.abort();
  }, [concept.id, lesson, preEmbeddedBundle, semantic.canonicalTopic, semantic.learningObjective, semantic.resolvedConcept, semantic.subject, step.boardSummary, step.id, stepIndex]);

  const allExternalMedia = useMemo(() => {
    if (!multimediaBundle) return [];
    return [
      ...(multimediaBundle.primaryResource &&
      multimediaBundle.primaryResource.provider !== 'xpedition_deterministic'
        ? [multimediaBundle.primaryResource]
        : []),
      ...multimediaBundle.secondaryResources.filter(
        (r) => r.provider !== 'xpedition_deterministic'
      ),
    ];
  }, [multimediaBundle]);

  const videoResources = useMemo(
    () =>
      allExternalMedia.filter(
        (r) =>
          r.provider === 'youtube_official' ||
          r.mediaType === 'educational_video' ||
          r.mediaType === 'experiment_video'
      ),
    [allExternalMedia]
  );

  const phetSimResources = useMemo(
    () =>
      allExternalMedia.filter(
        (r) =>
          r.provider === 'oer_curated' &&
          r.mediaType === 'interactive_simulation' &&
          Boolean(r.authorizedEmbedUrl)
      ),
    [allExternalMedia]
  );

  const oerImageResources = useMemo(
    () =>
      allExternalMedia.filter(
        (r) =>
          r.provider !== 'youtube_official' &&
          r.provider !== 'oer_curated' &&
          r.mediaType !== 'educational_video' &&
          r.mediaType !== 'experiment_video' &&
          r.mediaType !== 'interactive_simulation' &&
          Boolean(r.thumbnailUrl || r.authorizedEmbedUrl)
      ),
    [allExternalMedia]
  );

  const hasVideo = videoResources.length > 0;
  const hasPhetSim = phetSimResources.length > 0;
  const hasOerImage = oerImageResources.length > 0;
  const [selectedImageCtx, setSelectedImageCtx] = useState<SelectedImageContext | null>(null);
  const userChoseTabRef = useRef(false);

  // Smart default tab per stage (never overrides an explicit user click within the same step/stage)
  const [activeTab, setActiveTab] = useState<VisualTab>('primary');
  const [expandedPrimary, setExpandedPrimary] = useState(false);

  useEffect(() => {
    userChoseTabRef.current = false;
    setSelectedImageCtx(null);
  }, [stage, concept.id, step.id]);

  const isIntroBioOrHistory =
    stage === 'concept' &&
    !curatedNeuralVisual &&
    /\b(biology|life sciences|botany|anatomy|history|geography|astronomy)\b/i.test(lesson.subject);

  useEffect(() => {
    if (userChoseTabRef.current) return;
    if (stage === 'experiment' && hasProgrammaticSimulation) {
      setActiveTab('simulation');
    } else if (stage === 'application' && hasVideo) {
      setActiveTab('video');
    } else if (isIntroBioOrHistory && hasOerImage) {
      setActiveTab('oer');
    } else {
      setActiveTab('primary');
    }
  }, [stage, concept.id, step.id, hasProgrammaticSimulation, hasVideo, hasOerImage, isIntroBioOrHistory]);

  const selectTab = (tab: VisualTab) => {
    userChoseTabRef.current = true;
    setActiveTab(tab);
  };

  // Synchronize visual status upward so Buddy & XIRA only reference actually rendered visuals
  useEffect(() => {
    onVisualStatusChange?.({
      primaryKind: curatedNeuralVisual
        ? 'curated_neural_artwork'
        : hasProgrammaticSimulation
          ? 'interactive_simulation'
          : hasProgrammatic3D
            ? 'procedural_3d'
            : hasProgrammaticMath
              ? 'math_graph'
              : hasAuthoredRenderer
                ? concept.visualKind
                : 'concept_block_diagram',
      primaryLabel: curatedNeuralVisual
        ? step.title
        : hasProgrammaticPrimary
          ? synthesized.spec.title
          : lesson.topicTitle,
      activeTab,
      hasSimulation: hasProgrammaticSimulation,
      has3D: hasProgrammatic3D,
      hasMathGraph: hasProgrammaticMath,
      hasVideo,
      hasOerImage,
      oerImageCount: oerImageResources.length,
      selectedImage: activeTab === 'oer' ? selectedImageCtx : null,
      diagramTitle: blockDiagram.title,
    });
  }, [
    onVisualStatusChange,
    curatedNeuralVisual,
    hasProgrammaticSimulation,
    hasProgrammatic3D,
    hasProgrammaticMath,
    hasProgrammaticPrimary,
    hasAuthoredRenderer,
    concept.visualKind,
    synthesized.spec.title,
    step.title,
    lesson.topicTitle,
    activeTab,
    hasVideo,
    hasOerImage,
    oerImageResources.length,
    selectedImageCtx,
    blockDiagram.title,
  ]);

  const primaryTabLabel = curatedNeuralVisual
    ? 'Diagram'
    : hasProgrammaticSimulation
      ? 'Simulation'
      : hasProgrammatic3D
        ? '3D Model'
        : hasProgrammaticMath
          ? 'Graph'
          : 'Diagram';

  const PrimaryIcon = hasProgrammaticSimulation
    ? FlaskConical
    : hasProgrammatic3D
      ? Box
      : hasProgrammaticMath
        ? LineChart
        : ImageIcon;

  const renderPrimaryVisual = () => {
    // 1. Video tab (strictly verified YouTube / educational video only)
    if (activeTab === 'video' && multimediaBundle && hasVideo) {
      return (
        <div className="rounded-xl overflow-hidden bg-[#0F2426] p-2">
          <SmartBoardMultimediaView
            bundle={{
              ...multimediaBundle,
              primaryResource: videoResources[0],
              secondaryResources: videoResources.slice(1),
            }}
            onFallbackToDiagram={() => setActiveTab('primary')}
          />
        </div>
      );
    }

    // 1b. PhET / Curated HTML5 Interactive Simulation tab
    if (activeTab === 'phet' && multimediaBundle && hasPhetSim) {
      return (
        <div className="rounded-xl overflow-hidden bg-[#0F2426] p-2" data-testid="phet-simulation-container">
          <SmartBoardMultimediaView
            bundle={{
              ...multimediaBundle,
              primaryResource: phetSimResources[0],
              secondaryResources: phetSimResources.slice(1),
            }}
            onFallbackToDiagram={() => setActiveTab('primary')}
          />
        </div>
      );
    }

    // 2. Verified Educational Images & Visual Storytelling Explorer (Wikimedia / NASA / Openverse)
    if (activeTab === 'oer' && hasOerImage) {
      return (
        <EducationalImageExplorer
          images={oerImageResources}
          conceptName={semantic.canonicalTopic}
          subject={semantic.subject}
          stepTitle={semantic.resolvedConcept}
          onSelectedImageChange={(ctx) => {
            setSelectedImageCtx(ctx);
          }}
          onBuddyFocusCue={onBuddyVisualCue}
          onAllImagesFailed={() => selectTab('primary')}
        />
      );
    }

    // 3. Curated Neural Network illustration (all 10 preserved untouched!)
    if (curatedNeuralVisual && activeTab !== 'simulation') {
      return (
        <figure className="space-y-2">
          <div className="relative w-full aspect-[16/10] rounded-xl overflow-hidden bg-[#101A24] border border-[#DCE4DD] shadow-xs">
            <Image
              src={curatedNeuralVisual.src}
              alt={step.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="object-contain"
            />
          </div>
          <figcaption className="text-xs text-slate-700 leading-relaxed px-1">
            <strong className="text-[#14543D]">Diagram Guide: </strong>
            {curatedNeuralVisual.caption}
          </figcaption>
        </figure>
      );
    }

    // 4. Deterministic VisualSpecV2 (19 STEM/CS simulations incl. Photosynthesis Chloroplast, 9 math charts, 8 3D presets)
    if (hasProgrammaticPrimary || activeTab === 'simulation') {
      return (
        <div
          data-testid="programmatic-visual-container"
          className="rounded-xl overflow-hidden border border-[#DCE4DD]"
        >
          <ProgrammaticVisualStage spec={synthesized.spec} />
        </div>
      );
    }

    // 5. Authored Concept Renderer (e.g. Water 104.5° H2O, DC Motor, Heart, Binary Search, Polymorphism)
    if (hasAuthoredRenderer) {
      return (
        <div className="rounded-xl overflow-hidden bg-[#0F2426] border border-[#1E3A3C] p-2.5 min-h-[240px] flex items-center justify-center">
          <SmartBoardVisualRenderer
            activeConceptId={concept.id}
            payload={buildStepVisualPayload(concept, lesson, step, stepIndex)}
          />
        </div>
      );
    }

    // 6. Verified OER image as primary when no deterministic simulation/renderer exists (always white canvas for transparent-background scientific diagrams)
    if (hasOerImage) {
      return (
        <EducationalImageExplorer
          images={oerImageResources}
          conceptName={semantic.canonicalTopic}
          subject={semantic.subject}
          stepTitle={semantic.resolvedConcept}
          onSelectedImageChange={(ctx) => {
            setSelectedImageCtx(ctx);
          }}
          onBuddyFocusCue={onBuddyVisualCue}
        />
      );
    }

    // 7. Honest concept-specific visual fallback (NEVER a generic Step 1/2/3 roadmap)
    return (
      <div className="rounded-xl bg-white border border-[#E5DFD2] p-4 space-y-2 text-xs text-slate-700">
        <div className="inline-flex items-center gap-1.5 text-[#14543D] font-bold">
          <Info className="w-4 h-4" />
          <span>Concept Visual Fallback</span>
        </div>
        <p className="leading-relaxed">
          No interactive simulation is required for <strong>{semantic.resolvedConcept}</strong>. Explore the structured concept block diagram below to trace every relationship in <strong>{semantic.canonicalTopic}</strong> step by step.
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-3" data-testid="multimodal-visual-workspace">
      {/* Contextual Visual Controls Bar — ONLY shows buttons for actually available resources */}
      <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="visual-control-primary"
              onClick={() => selectTab('primary')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'primary'
                  ? 'bg-[#14543D] text-white'
                  : 'bg-white border border-[#DDD7C8] text-[#142033] hover:bg-[#E3ECE5]'
              }`}
            >
              <PrimaryIcon className="w-3.5 h-3.5" />
              <span>{primaryTabLabel}</span>
            </button>

            {curatedNeuralVisual && hasProgrammaticSimulation && (
              <button
                type="button"
                onClick={() => selectTab('simulation')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'simulation'
                    ? 'bg-[#14543D] text-white'
                    : 'bg-white border border-[#DDD7C8] text-[#142033] hover:bg-[#E3ECE5]'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Simulation</span>
              </button>
            )}

            {hasPhetSim && (
              <button
                type="button"
                data-testid="visual-control-phet"
                onClick={() => selectTab('phet')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'phet'
                    ? 'bg-[#14543D] text-white'
                    : 'bg-white border border-[#DDD7C8] text-[#142033] hover:bg-[#E3ECE5]'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>PhET Lab</span>
              </button>
            )}

            {hasOerImage && (
              <button
                type="button"
                data-testid="visual-control-oer"
                onClick={() => selectTab('oer')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'oer'
                    ? 'bg-[#14543D] text-white'
                    : 'bg-white border border-[#DDD7C8] text-[#142033] hover:bg-[#E3ECE5]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Illustration ({oerImageResources.length})</span>
              </button>
            )}

            {hasVideo && (
              <button
                type="button"
                data-testid="visual-control-video"
                onClick={() => selectTab('video')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'video'
                    ? 'bg-[#14543D] text-white'
                    : 'bg-white border border-[#DDD7C8] text-[#142033] hover:bg-[#E3ECE5]'
                }`}
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Video ({videoResources.length})</span>
              </button>
            )}

            {mediaLoading && (
              <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 px-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                Checking media...
              </span>
            )}
          </div>

          {activeTab !== 'oer' && (
            <button
              type="button"
              onClick={() => setExpandedPrimary(true)}
              title="Expand primary visual"
              aria-label="Expand primary visual"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] text-[10.5px] font-semibold text-[#14543D] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Expand</span>
            </button>
          )}
        </div>

        {/* Primary Educational Visual */}
        {renderPrimaryVisual()}

        {mediaNotice && !hasVideo && stage === 'application' && (
          <p className="text-[11px] text-slate-500 px-1">{mediaNotice}</p>
        )}
      </div>

      {/* Mandatory Supplementary Concept Block Diagram / Flowchart */}
      <ConceptBlockDiagram spec={blockDiagram} compact />

      {/* Full-Screen Primary Visual Modal */}
      {expandedPrimary && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Educational Visual"
          onClick={() => setExpandedPrimary(false)}
        >
          <div
            className="bg-[#FDFCF8] rounded-2xl border border-[#E2DDD0] shadow-2xl max-w-5xl w-full max-h-[90dvh] overflow-y-auto p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#142033]">{step.title} — Visual View</h3>
              <button
                type="button"
                onClick={() => setExpandedPrimary(false)}
                aria-label="Close expanded visual"
                className="w-8 h-8 rounded-full bg-white border border-[#DDD7C8] flex items-center justify-center hover:bg-[#EFECE3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderPrimaryVisual()}
          </div>
        </div>
      )}
    </div>
  );
};

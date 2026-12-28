'use client';

/**
 * ClassroomLayout — the Class runtime shell (Buddy · Smart Board · Xira · tools).
 *
 * Input is a RESOLVED lesson from `resolveClassLesson()` (lib/concepts). This
 * component never looks up concepts itself and has no default concept.
 *
 * All lesson-scoped state is owned by `classRuntimeReducer`. The page mounts
 * this component with `key={conceptId|intent}`, so switching concept performs
 * a full reset. As a second line of defence, a concept/lesson change without a
 * remount re-initialises the reducer.
 */

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { Sparkles, Check, LogOut, BookOpen, Box, FlaskConical, Sigma, Rocket, FileText, Trophy, Star, GraduationCap } from 'lucide-react';
import { XpeditionLogo } from '@/components/XpeditionLogo';
import { getStoreData } from '@/lib/store';
import { resolveHomeState } from '@/lib/home/homeState';
import { buildEnrichedStageContent, type LearningFrameworkStage } from '@/lib/classroom/teachingContentEnricher';
import { resolveSemanticConceptContext } from '@/lib/classroom/semanticConceptResolver';
import { RichTeachingContent } from './RichTeachingContent';
import { MultimodalVisualWorkspace, type ActiveVisualStatus } from './MultimodalVisualWorkspace';
import { buildConceptBlockDiagram } from '@/lib/classroom/blockDiagramEngine';
import { ConceptBlockDiagram } from './ConceptBlockDiagram';
import type { ClassroomToolType } from './types';
import { BuddyTeacherStage } from './BuddyTeacherStage';
import { ClassroomEnvironment } from './ClassroomEnvironment';
import { ClassroomXiraAssistant } from './ClassroomXiraAssistant';
import { ClassroomToolbar } from './ClassroomToolbar';
import { defaultClassroomIntelligence, type ClassroomTelemetryEvent } from '@/lib/classroom/classroomIntelligence';
import { requestExternalTeachingScene } from '@/lib/classroom/integrations/classroomIntegrationRuntime';
import { enqueueProgressSync, flushQueuedProgressSyncs } from '@/lib/classroom/progressSyncQueue';

const ClassroomToolsModal = dynamic(
  () => import('./tools/ClassroomToolsModal').then((m) => m.ClassroomToolsModal),
  { ssr: false }
);
import {
  isBrowserSpeechAvailable,
  pauseBuddySpeech,
  resumeBuddySpeech,
  speakBuddyText,
  stopBuddySpeech,
  subscribeBuddyPlayback,
  type BuddyPlaybackStatus,
} from '@/lib/audio/buddySpeechController';
import {
  classRuntimeReducer,
  createClassRuntimeState,
  selectBuddy,
  selectCurrentStep,
  selectVisualToken,
  selectXiraContext,
  selectBoardView,
  selectEvidenceSummary,
  selectXiraObservation,
  isStepResolved,
  maxReachableStep,
  stepActivityKind,
} from '@/lib/classroom/classRuntime';
import { resolveStepStage } from '@/lib/classroom/classStage';
import { currentAuthMode } from '@/lib/auth/authMode';
import { supabase } from '@/lib/supabase';
import { shouldRequestServerSession, type ClassPersistence } from '@/lib/classroom/classPersistence';
import { ANDROID_BACK_EVENT, ANDROID_LIFECYCLE_EVENT } from '@/lib/android/nativeBridge';
import type { CanonicalConcept, ClassIntent } from '@/lib/concepts/types';
import type { ClassroomLesson } from './types';

export interface ClassroomLayoutProps {
  requestedConceptId: string;
  concept: CanonicalConcept;
  lesson: ClassroomLesson;
  intent: ClassIntent;
  initialStepIndex?: number;
  backHref?: string;
  onClassComplete?: () => void;
  className?: string;
}

/** Room/board accent per teaching stage (see ClassroomEnvironment). */
const STAGE_ACCENT: Record<string, string> = {
  default: '#38BDF8',
  question: '#818CF8',
  practice: '#818CF8',
  challenge: '#F59E0B',
  assess: '#A78BFA',
  reward: '#34D399',
  complete: '#34D399',
};

const INTENT_LABELS: Partial<Record<ClassIntent, string>> = {
  revision: 'Revision',
  exam: 'Exam prep',
  gk: 'General knowledge',
  course: 'Course',
  project: 'Project',
};

const CURATED_NEURAL_IMAGES: Array<{ stepId: string; mode: string; src: string; caption: string }> = [
  { stepId: 'm1_single_neuron', mode: 'm1', src: '/images/neural-network/step-01-one-neuron.png', caption: 'Inputs multiplied by weights, shifted by bias, and passed through an activation function.' },
  { stepId: 'm2_activation', mode: 'm2', src: '/images/neural-network/step-02-activation-functions.jpeg', caption: 'Non-linear activation functions (ReLU, Sigmoid, Tanh) enable networks to learn curves.' },
  { stepId: 'm3_forward', mode: 'm3', src: '/images/neural-network/step-03-forward-propagation.png', caption: 'Forward propagation passes activations layer by layer from input to final prediction.' },
  { stepId: 'm4_loss', mode: 'm4', src: '/images/neural-network/step-04-loss-function.jpeg', caption: 'Loss functions measure the numeric gap between predicted output and true target.' },
  { stepId: 'm5_backprop', mode: 'm5', src: '/images/neural-network/step-05-backpropagation.png', caption: 'Backpropagation applies the chain rule to assign error gradients to every weight.' },
  { stepId: 'm6_gradient', mode: 'm6', src: '/images/neural-network/step-06-gradient-descent.png', caption: 'Gradient descent updates weights downhill along the loss landscape.' },
  { stepId: 'm7_embeddings', mode: 'm7', src: '/images/neural-network/step-07-tokens-embeddings.jpeg', caption: 'Tokens map discrete words into dense semantic vector embeddings.' },
  { stepId: 'm8_attention', mode: 'm8', src: '/images/neural-network/step-08-self-attention.jpeg', caption: 'Self-attention weighs how strongly every token relates to every other token.' },
  { stepId: 'm9_heads_position', mode: 'm9', src: '/images/neural-network/step-09-multi-head-attention.png', caption: 'Multi-head attention and positional encodings capture parallel syntax and order.' },
  { stepId: 'm10_transformer', mode: 'm10', src: '/images/neural-network/step-10-transformer-block.png', caption: 'A complete Transformer block combines attention, residuals, normalization, and FFN.' },
];

export const ClassroomLayout: React.FC<ClassroomLayoutProps> = ({
  requestedConceptId,
  concept,
  lesson,
  intent,
  initialStepIndex = 0,
  backHref = '/learn',
  onClassComplete,
  className = '',
}) => {
  const [state, dispatch] = useReducer(
    classRuntimeReducer,
    undefined,
    () => createClassRuntimeState(lesson, intent, initialStepIndex)
  );

  const router = useRouter();
  const [frameworkStage, setFrameworkStage] = useState<LearningFrameworkStage>('concept');
  const [questSkipped, setQuestSkipped] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [exitSaving, setExitSaving] = useState(false);
  const [exitSyncError, setExitSyncError] = useState<string | null>(null);
  const [learnerXp, setLearnerXp] = useState<number>(0);
  const [learnerInitial, setLearnerInitial] = useState<string>('L');
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(-1);
  const [visualStatus, setVisualStatus] = useState<ActiveVisualStatus | null>(null);

  useEffect(() => {
    try {
      const st = getStoreData();
      const hs = resolveHomeState(st);
      setLearnerXp(hs.stats.xp || 0);
      const nm = st.learnerProfile?.name || st.handle || 'L';
      setLearnerInitial(nm.charAt(0).toUpperCase());
    } catch {
      // ignore
    }
  }, []);

  // Reset stage to Concept when lesson step changes
  useEffect(() => {
    setFrameworkStage('concept');
    setQuestSkipped(false);
  }, [state.stepIndex, state.conceptId]);

  const FRAMEWORK_STAGES = [
    { id: 'concept' as const, label: 'Concept', icon: BookOpen },
    { id: 'visual' as const, label: 'Visual', icon: Box },
    { id: 'experiment' as const, label: 'Experiment', icon: FlaskConical },
    { id: 'example' as const, label: 'Example', icon: Sigma },
    { id: 'application' as const, label: 'Application', icon: Rocket },
    { id: 'summary' as const, label: 'Summary', icon: FileText },
  ];

  // Defensive re-init if props change without a remount.
  useEffect(() => {
    if (state.conceptId !== lesson.conceptId || state.lessonId !== lesson.id || state.intent !== intent) {
      dispatch({ type: 'INIT', lesson, intent });
    }
  }, [lesson, intent, state.conceptId, state.lessonId, state.intent]);

  // Android native hardware Back button & background lifecycle integration
  useEffect(() => {
    const onAndroidBack = (event: Event) => {
      event.preventDefault();
      if (exitModalOpen) {
        if (!exitSaving) setExitModalOpen(false);
        return;
      }
      setExitSyncError(null);
      setExitModalOpen(true);
    };
    const onAndroidLifecycle = (event: Event) => {
      const detail = (event as CustomEvent<{ isActive?: boolean }>).detail;
      if (detail && detail.isActive === false) {
        stopBuddySpeech();
      }
    };
    window.addEventListener(ANDROID_BACK_EVENT, onAndroidBack);
    window.addEventListener(ANDROID_LIFECYCLE_EVENT, onAndroidLifecycle);
    return () => {
      window.removeEventListener(ANDROID_BACK_EVENT, onAndroidBack);
      window.removeEventListener(ANDROID_LIFECYCLE_EVENT, onAndroidLifecycle);
    };
  }, [exitModalOpen, exitSaving]);

  const step = selectCurrentStep(state);
  const totalSteps = lesson.steps.length;
  const stage = resolveStepStage(step, state.stepIndex, totalSteps);
  const semanticContext = useMemo(
    () =>
      resolveSemanticConceptContext({
        conceptId: concept.id,
        lesson,
        step,
        teachingStage: frameworkStage,
      }),
    [concept.id, lesson, step, frameworkStage]
  );
  const enrichedStage = useMemo(
    () => buildEnrichedStageContent(concept.id, lesson, step, frameworkStage),
    [concept.id, lesson, step, frameworkStage]
  );
  const curatedNeuralVisual = useMemo(() => {
    if (concept.id !== 'neural_network_basics') return null;
    const mode = typeof step.visualData?.neuralMode === 'string' ? step.visualData.neuralMode : '';
    return (
      CURATED_NEURAL_IMAGES.find((img) => (mode && img.mode === mode) || img.stepId === step.id) ||
      CURATED_NEURAL_IMAGES[Math.min(Math.max(state.stepIndex, 0), CURATED_NEURAL_IMAGES.length - 1)]
    );
  }, [concept.id, step.id, step.visualData, state.stepIndex]);
  const buddy = selectBuddy(state);
  const baseXiraContext = selectXiraContext(state);
  const xiraContext = useMemo(
    () => ({
      ...baseXiraContext,
      conceptName: semanticContext.canonicalTopic,
      stepTitle: semanticContext.resolvedConcept,
      visualExplanation: visualStatus
        ? [
            `Resolved concept: ${semanticContext.resolvedConcept} (Topic: ${semanticContext.canonicalTopic}, Subject: ${semanticContext.subject}, Stage: ${frameworkStage}).`,
            `Active visual tab: ${visualStatus.activeTab}. Primary visual: ${visualStatus.primaryLabel} (${visualStatus.primaryKind}).`,
            visualStatus.selectedImage
              ? `Currently displayed educational image (${visualStatus.selectedImage.imageIndex + 1}/${visualStatus.selectedImage.totalImages}): "${visualStatus.selectedImage.title}" by ${visualStatus.selectedImage.creatorOrOrg} (${visualStatus.selectedImage.licenseName}, via ${visualStatus.selectedImage.provider}). Description: ${visualStatus.selectedImage.description}. Verified legend items: ${visualStatus.selectedImage.annotationLabels.join('; ')}.${visualStatus.selectedImage.activeAnnotationLabel ? ` Student highlighted: ${visualStatus.selectedImage.activeAnnotationLabel}.` : ''} [Grounded in verified image metadata and lesson context; do not claim direct pixel inspection.]`
              : '',
            `Block diagram: ${visualStatus.diagramTitle}. Simulation: ${visualStatus.hasSimulation ? 'active' : 'none'}. Video: ${visualStatus.hasVideo ? 'available' : 'none'}. Illustrations: ${visualStatus.oerImageCount}.`,
          ]
            .filter(Boolean)
            .join(' ')
        : baseXiraContext.visualExplanation,
    }),
    [baseXiraContext, visualStatus, semanticContext.canonicalTopic, semanticContext.resolvedConcept, semanticContext.subject, frameworkStage]
  );
  const summaryBlockDiagram = useMemo(
    () => buildConceptBlockDiagram(concept.id, lesson, step),
    [concept.id, lesson, step]
  );
  const boardView = selectBoardView(state);
  const evidenceSummary = selectEvidenceSummary(state);
  const xiraObservation = selectXiraObservation(state);
  const stepEvidence = state.evidence[step.id];
  const nextBlocked = !isStepResolved(state, state.stepIndex);
  const reachable = maxReachableStep(state);

  // ---- Server session (identity-checked; never drives content) -------------
  // One create per concept|intent; the request is aborted on unmount.
  const initializedConceptRef = useRef<string | null>(null);
  const [persistence, setPersistence] = useState<ClassPersistence>('pending');
  useEffect(() => {
    const sessionKey = `${lesson.conceptId}|${intent}`;
    if (initializedConceptRef.current === sessionKey) return;
    initializedConceptRef.current = sessionKey;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // See lib/classroom/classPersistence.ts: only an authenticated learner gets a
    // server session; guests are explicitly ephemeral (nothing persisted).
    shouldRequestServerSession(currentAuthMode(), supabase ? supabase.auth : null).then((eligible) => {
      if (controller.signal.aborted) return;
      if (!eligible) {
        setPersistence('guest_ephemeral');
        return;
      }
      timer = setTimeout(() => controller.abort(), 3000);
      fetch('/api/classroom/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', conceptId: lesson.conceptId, intent }),
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.success && data.session) {
            dispatch({ type: 'SESSION_CREATED', session: data.session });
            setPersistence('server_session');
          } else {
            setPersistence('guest_ephemeral');
          }
        })
        .catch((err) => {
          if (err?.name !== 'AbortError') console.warn('[ClassroomLayout] Session init warning:', err?.message);
        })
        .finally(() => {
          if (timer) clearTimeout(timer);
        });
    });
    return () => {
      if (timer) clearTimeout(timer);
      controller.abort();
      initializedConceptRef.current = null;
    };
  }, [lesson.conceptId, intent]);

  // ---- Optional external scene (artwork only; identity + generation gated) --
  const token = selectVisualToken(state);
  useEffect(() => {
    const controller = new AbortController();
    const requestToken = { ...token };
    requestExternalTeachingScene({ lesson, step, stepIndex: requestToken.stepIndex, signal: controller.signal })
      .then((payload) => {
        if (!controller.signal.aborted && payload) {
          dispatch({ type: 'EXTERNAL_VISUAL', token: requestToken, payload });
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') console.warn('[ClassroomLayout] External scene warning:', err?.message);
      });
    return () => controller.abort();
    // token fields are primitives; listing them keeps the effect keyed to concept+step+generation
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token.conceptId, token.stepIndex, token.generation]);

  // ---- Adaptive intelligence (directive is concept-tagged) -----------------
  const handleTelemetry = useCallback(
    (event: ClassroomTelemetryEvent) => {
      // The service keeps its own counters, but its generic directives are NOT
      // surfaced in the Class: Xira's observations come from this class's real
      // evidence (selectXiraObservation). A hint request counts as evidence.
      defaultClassroomIntelligence.processTelemetry(event);
      if (event.eventType === 'hint_requested' && event.conceptId === lesson.conceptId) {
        dispatch({ type: 'REVEAL_HINT' });
      }
    },
    [lesson.conceptId]
  );

  // ---- Tools / UI state -----------------------------------------------------
  const [activeTool, setActiveTool] = useState<ClassroomToolType | null>(null);
  const [isMobileXiraOpen, setIsMobileXiraOpen] = useState(false);
  const [audioStatus, setAudioStatus] = useState<BuddyPlaybackStatus>('idle');
  const isAudioPlaying = audioStatus === 'playing';

  useEffect(() => {
    return subscribeBuddyPlayback((snap) => {
      setAudioStatus(snap.status);
      setActiveSentenceIdx(snap.sentenceIndex);
    });
  }, []);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  // Buddy narrates the "How it works" point the learner is looking at. Feedback
  // on an answer and the class result always take priority (runtime-owned).
  const [teachLine, setTeachLine] = useState<{ stepId: string; line: string } | null>(null);
  const handleTeachLine = useCallback((stepId: string, line: string | null) => setTeachLine(line ? { stepId, line } : null), []);
  const buddyDialogue =
    !state.feedback && !state.completed && teachLine && teachLine.stepId === step.id ? teachLine.line : buddy.dialogue;
  const xiraNeedsAttention = Boolean(xiraObservation && (xiraObservation.kind === 'misconception' || xiraObservation.kind === 'scaffold'));

  const completedRef = useRef(false);
  useEffect(() => {
    if (state.completed && !completedRef.current) {
      completedRef.current = true;
      onClassComplete?.();
    }
  }, [state.completed, onClassComplete]);

  // ---- Cross-device cloud progress hydration & automatic local/cloud sync ---
  const hydratedConceptRef = useRef<string | null>(null);
  useEffect(() => {
    if (hydratedConceptRef.current === concept.id) return;
    hydratedConceptRef.current = concept.id;

    let localStepIndex = 0;
    let localSavedAt = 0;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(`xp_classroom_resume_v1:${concept.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          localStepIndex = Math.max(0, Number(parsed?.stepIndex) || 0);
          localSavedAt = Number(parsed?.savedAt) || 0;
        }
      } catch {
        // ignore malformed local cache
      }
      // Flush any previously queued offline progress items when re-entering classroom
      void flushQueuedProgressSyncs();
    }

    if (currentAuthMode() !== 'supabase') {
      if (localStepIndex > 0 && localStepIndex < lesson.steps.length) {
        dispatch({ type: 'GO_TO_STEP', index: localStepIndex });
      }
      return;
    }

    let cancelled = false;
    fetch(`/api/classroom/progress?concept=${encodeURIComponent(concept.id)}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const cloudStep = Math.max(0, Number(data?.progress?.currentStepIndex) || 0);
        const cloudUpdatedAt = Number(data?.progress?.updatedAt) || 0;
        const bestStep =
          cloudUpdatedAt >= localSavedAt ? Math.max(cloudStep, 0) : Math.max(localStepIndex, cloudStep);
        if (bestStep > 0 && bestStep < lesson.steps.length) {
          dispatch({ type: 'GO_TO_STEP', index: bestStep });
        }
      })
      .catch(() => {
        if (!cancelled && localStepIndex > 0 && localStepIndex < lesson.steps.length) {
          dispatch({ type: 'GO_TO_STEP', index: localStepIndex });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [concept.id, lesson.steps.length]);

  // Automatic local + cloud progress checkpoint whenever step or completion updates
  const lastAutoSavedRef = useRef<string>('');
  useEffect(() => {
    const signature = `${concept.id}:${state.stepIndex}:${state.completed ? 1 : 0}`;
    if (lastAutoSavedRef.current === signature) return;
    if (state.stepIndex === 0 && !state.completed && lastAutoSavedRef.current === '') {
      lastAutoSavedRef.current = signature;
      return;
    }
    lastAutoSavedRef.current = signature;

    const completedStepIds = lesson.steps
      .slice(0, state.completed ? lesson.steps.length : state.stepIndex + 1)
      .map((s) => s.id);
    const payload = {
      conceptSlug: concept.id,
      currentStepIndex: state.stepIndex,
      completedStepIds,
      completed: state.completed,
    };

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          `xp_classroom_resume_v1:${concept.id}`,
          JSON.stringify({
            conceptId: concept.id,
            stepIndex: state.stepIndex,
            stepId: lesson.steps[state.stepIndex]?.id || null,
            completed: state.completed,
            savedAt: Date.now(),
          })
        );
      } catch {
        // ignore quota errors
      }
    }

    if (currentAuthMode() !== 'supabase') return;

    const timer = setTimeout(() => {
      fetch('/api/classroom/progress', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(async (res) => {
          if (!res.ok) {
            enqueueProgressSync('/api/classroom/progress', payload);
          }
        })
        .catch(() => {
          enqueueProgressSync('/api/classroom/progress', payload);
        });
    }, 650);

    return () => clearTimeout(timer);
  }, [concept.id, lesson.steps, state.stepIndex, state.completed]);

  const toggleAudio = useCallback(() => {
    if (!isBrowserSpeechAvailable()) {
      setAudioStatus('unavailable');
      setDownloadNotice('Browser speech narration is not supported on this device.');
      setTimeout(() => setDownloadNotice(null), 2600);
      return;
    }
    if (audioStatus === 'playing') {
      pauseBuddySpeech();
      return;
    }
    if (audioStatus === 'paused') {
      resumeBuddySpeech();
      return;
    }
    speakBuddyText({
      text: enrichedStage.narrationScript || buddyDialogue,
      lang: /[\u0B80-\u0BFF]/.test(enrichedStage.narrationScript || buddyDialogue) ? 'tamil' : 'english',
    });
  }, [enrichedStage.narrationScript, buddyDialogue, audioStatus]);

  // Stop narration cleanly when step or teaching stage changes, or on unmount.
  useEffect(() => {
    stopBuddySpeech();
    return () => {
      stopBuddySpeech();
    };
  }, [state.stepIndex, state.conceptId, frameworkStage]);

  const handleNextStep = useCallback(() => dispatch({ type: 'NEXT_STEP' }), []);
  const handlePreviousStep = useCallback(() => dispatch({ type: 'PREVIOUS_STEP' }), []);
  const handleGoToStep = useCallback((index: number) => dispatch({ type: 'GO_TO_STEP', index }), []);
  const handleSelectOption = useCallback((stepId: string, optionId: string) => dispatch({ type: 'SELECT_OPTION', stepId, optionId }), []);
  const handleRetryAnswer = useCallback((stepId: string) => dispatch({ type: 'RETRY_ANSWER', stepId }), []);
  const handleRevealAnswer = useCallback((stepId: string) => dispatch({ type: 'REVEAL_ANSWER', stepId }), []);
  const handleBoardActivity = useCallback(
    (stepId: string, result: { completed: boolean; wrong: number }) =>
      dispatch({ type: 'BOARD_ACTIVITY', stepId, completed: result.completed, wrong: result.wrong }),
    []
  );
  const handleObservationAction = useCallback(
    (action: { kind: 'hint' | 'reveal_answer' | 'revisit'; stepIndex?: number }) => {
      if (action.kind === 'hint') dispatch({ type: 'REVEAL_HINT' });
      else if (action.kind === 'reveal_answer') dispatch({ type: 'REVEAL_ANSWER', stepId: step.id });
      else if (action.kind === 'revisit' && typeof action.stepIndex === 'number') dispatch({ type: 'GO_TO_STEP', index: action.stepIndex });
    },
    [step.id]
  );

  const handleSubmitAnswer = useCallback(
    (stepId: string) => {
      const option = step.checkQuestion?.options.find((o) => o.id === state.answer.selectedOptionId);
      dispatch({ type: 'SUBMIT_ANSWER', stepId });
      if (option && stepId === step.id) {
        handleTelemetry({
          eventType: 'question_attempt',
          conceptId: lesson.conceptId,
          conceptName: lesson.topicTitle,
          stepIndex: state.stepIndex,
          stepTitle: step.title,
          timestamp: Date.now(),
          data: {
            isCorrect: option.isCorrect,
            questionId: step.checkQuestion?.id || step.id,
            attemptNumber: state.answer.attempts + 1,
          },
        });
      }
    },
    [step, state.answer.selectedOptionId, state.answer.attempts, state.stepIndex, lesson.conceptId, lesson.topicTitle, handleTelemetry]
  );

  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashNotice = useCallback((text: string) => {
    setDownloadNotice(text);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setDownloadNotice(null), 2600);
  }, []);
  useEffect(() => () => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, []);

  // Every tool opens INSIDE the class (focused sheet). Saving a card as a file
  // is an explicit action inside the tool, never a surprise download.
  const handleOpenTool = useCallback((tool: ClassroomToolType) => setActiveTool(tool), []);
  const handleCloseTool = useCallback(() => setActiveTool(null), []);

  const handleDownload = useCallback(
    async (kind: 'formula' | 'flashcards' | 'notes', notes?: string) => {
      const { downloadFlashcards, downloadFormulaCards, downloadStudyNote } = await import('@/lib/learningObjectsDownloads');
      if (kind === 'formula' && lesson.formulas && lesson.formulas.length > 0) {
        await downloadFormulaCards(lesson.topicTitle, lesson.formulas);
        flashNotice('Formula cards downloaded');
      } else if (kind === 'flashcards' && lesson.flashcards && lesson.flashcards.length > 0) {
        await downloadFlashcards(
          lesson.topicTitle,
          lesson.flashcards.map((card, idx) => ({ title: card.front.slice(0, 30) || `Card ${idx + 1}`, front: card.front, back: card.back, number: idx + 1 }))
        );
        flashNotice('Flashcards downloaded');
      } else if (kind === 'notes') {
        const noteContent = [
          `Step: ${step.title}`,
          step.boardSummary,
          step.keyPrinciple ? `Key Principle: ${step.keyPrinciple}` : '',
          step.formulaSnippet ? `Formula: ${step.formulaSnippet}` : '',
          notes?.trim() ? `My notes: ${notes.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n\n');
        await downloadStudyNote(lesson.topicTitle, noteContent);
        flashNotice('Study note card downloaded');
      }
    },
    [lesson, step, flashNotice]
  );

  const hasFormulas = Boolean(lesson.hasFormulas && lesson.formulas && lesson.formulas.length > 0);
  const hasQuestions = Boolean(step.checkQuestion || (lesson.questions && lesson.questions.length > 0));
  const hasHint = Boolean(step.hintText || step.progressiveHint || (lesson.progressiveHints && lesson.progressiveHints.length > 0));
  const hasFlashcards = Boolean(lesson.flashcards && lesson.flashcards.length > 0);
  const hasSources = Boolean(lesson.sources && lesson.sources.length > 0);
  const conceptProgress = Math.round(((state.stepIndex + 1) / totalSteps) * 100);
  const intentLabel = INTENT_LABELS[intent];

  // The room answers the teaching stage: the board glow and wall wash change
  // colour for challenge / assessment / the class result.
  const accent = state.completed
    ? STAGE_ACCENT.complete
    : STAGE_ACCENT[stage] ?? STAGE_ACCENT.default;
  const handleReviewCards = useCallback(() => setActiveTool('flashcards'), []);
  const completion = useMemo(
    () =>
      state.completed
        ? {
            summary: evidenceSummary,
            onRevisit: handleGoToStep,
            onReviewCards: hasFlashcards ? handleReviewCards : undefined,
            nextHref: '/learn?tab=explore',
          }
        : null,
    [state.completed, evidenceSummary, handleGoToStep, hasFlashcards, handleReviewCards]
  );

  const xiraButton = (
    <button
      type="button"
      data-testid="xira-open"
      onClick={() => setIsMobileXiraOpen(true)}
      aria-label={xiraNeedsAttention ? 'Open Xira: Xira has a note on your answer' : 'Open Xira'}
      className="relative shrink-0 w-[52px] self-stretch rounded-2xl border border-indigo-400/35 bg-indigo-500/15 text-indigo-200 flex flex-col items-center justify-center gap-1 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300"
    >
      <Sparkles className="w-4 h-4" />
      <span className="text-[10px] font-semibold">Xira</span>
      {xiraNeedsAttention && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
    </button>
  );

  return (
    <div
      data-testid="classroom"
      data-persistence={persistence}
      data-class-stage={state.completed ? 'complete' : stage}
      className={`xp-classroom h-[100dvh] max-h-[100dvh] w-full bg-[#EFE6D5] text-[#142033] flex flex-col overflow-hidden relative pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] ${className}`}
    >
      {/* Identity probe: read by browser tests to assert the identity chain. */}
      <div
        hidden
        data-testid="class-identity"
        data-requested-concept={requestedConceptId}
        data-resolved-concept={concept.id}
        data-lesson-concept={lesson.conceptId}
        data-state-concept={state.conceptId}
        data-stage-concept={state.conceptId === lesson.conceptId ? lesson.conceptId : ''}
        data-intent={state.intent}
        data-step-index={state.stepIndex}
        data-stage={stage}
        data-session-concept={state.session?.conceptId ?? ''}
        data-rejected-count={state.rejectedCount}
      />

      {/* Warm nature-inspired wooden classroom backdrop */}
      <ClassroomEnvironment accent={accent} />

      {/* Warm Cream Classroom Header (Matches Reference 2) */}
      <header className="relative z-40 h-13 lg:h-14 border-b border-[#DFD7C8] bg-[#F8F7F2]/96 backdrop-blur-md flex items-center justify-between gap-2 px-3 sm:px-5 lg:px-7 select-none shrink-0 shadow-[0_2px_10px_rgba(45,28,14,0.06)]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link href="/home" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] rounded-lg">
            <XpeditionLogo className="gap-2 [&_span]:!text-[16px] lg:[&_span]:!text-[18px] [&_span]:!tracking-[0.12em]" />
          </Link>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#14543D] text-white font-sans text-xs font-semibold shrink-0 shadow-xs">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Classroom</span>
          </div>
          {intentLabel && (
            <span data-testid="intent-badge" className="px-2 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-[10px] sm:text-[11px] font-semibold shrink-0">
              {intentLabel}
            </span>
          )}
          <div data-testid="class-breadcrumb" className="hidden md:flex items-center gap-2 font-sans text-xs lg:text-[13px] min-w-0 text-slate-600">
            <span className="font-medium truncate">{lesson.subject}</span>
            {lesson.category && (
              <>
                <span aria-hidden="true" className="text-slate-400">›</span>
                <span className="truncate">{lesson.category}</span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-400">›</span>
            <span data-testid="lesson-title" className="text-[#142033] font-bold truncate max-w-[260px]">
              {lesson.topicTitle}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
          <div className="flex items-center gap-2 font-sans text-xs">
            <span className="text-[#142033] font-bold text-[11px] lg:text-xs whitespace-nowrap">
              Lesson {state.stepIndex + 1} of {totalSteps}
            </span>
            <div className="hidden sm:flex items-center" role="group" aria-label="Lesson steps">
              {lesson.steps.map((s, idx) => (
                <React.Fragment key={s.id}>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'GO_TO_STEP', index: idx })}
                    disabled={idx > reachable}
                    aria-label={`Jump to step ${idx + 1}`}
                    aria-current={idx === state.stepIndex ? 'step' : undefined}
                    className="p-0.5 rounded-full cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span
                      className={`block rounded-full transition-all ${
                        idx === state.stepIndex
                          ? 'w-3 h-3 bg-[#14543D] ring-2 ring-[#14543D]/30'
                          : idx < state.stepIndex
                            ? 'w-2.5 h-2.5 bg-[#2E7D52]'
                            : 'w-2 h-2 bg-slate-300'
                      }`}
                    />
                  </button>
                  {idx < totalSteps - 1 && (
                    <span
                      aria-hidden="true"
                      className={`w-3 h-[2px] ${idx < state.stepIndex ? 'bg-[#2E7D52]' : 'bg-slate-300'}`}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Verified XP Pill */}
          <Link
            href="/passport"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF6DF] border border-[#E8D08B] text-[#6B4A08] font-sans text-xs font-extrabold shadow-xs"
          >
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-400" />
            <span>{learnerXp.toLocaleString()} XP</span>
          </Link>

          {/* Avatar */}
          <Link
            href="/profile"
            aria-label="Learner profile"
            className="hidden sm:flex w-8 h-8 rounded-full bg-[#14543D] text-white items-center justify-center font-bold text-xs shadow-xs"
          >
            {learnerInitial}
          </Link>

          <button
            type="button"
            data-testid="classroom-exit-btn"
            aria-label="Exit Classroom"
            onClick={() => {
              setExitSyncError(null);
              setExitModalOpen(true);
            }}
            className="flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-xl bg-white hover:bg-[#EFECE3] text-[#142033] border border-[#DDD7C8] font-sans text-xs font-semibold shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </header>

      {/* Exit Classroom Confirmation Modal (Save & Exit + Resource Cleanup) */}
      {exitModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Exit Classroom confirmation"
          data-testid="classroom-exit-modal"
          onClick={() => !exitSaving && setExitModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl xp-glass-elevated p-5 space-y-4 text-[#142033]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <h2 className="text-base font-extrabold">Exit Classroom?</h2>
              <p className="text-xs text-slate-600">
                Current lesson: <strong>{lesson.topicTitle}</strong>
              </p>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#E3ECE5] text-[#14543D] text-xs font-bold mt-1">
                <span>
                  Progress: Lesson {state.stepIndex + 1} of {totalSteps} (
                  {Math.round(((state.stepIndex + 1) / Math.max(1, totalSteps)) * 100)}%)
                </span>
              </div>
            </div>

            {exitSyncError && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-800 font-medium">
                {exitSyncError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                data-testid="classroom-continue-btn"
                disabled={exitSaving}
                onClick={() => setExitModalOpen(false)}
                className="px-4 py-2 rounded-xl xp-glass-btn text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Continue Learning
              </button>
              <button
                type="button"
                data-testid="classroom-save-exit-btn"
                disabled={exitSaving}
                onClick={async () => {
                  setExitSaving(true);
                  setExitSyncError(null);
                  try {
                    // 1. Stop Buddy narration & pause active media immediately
                    stopBuddySpeech();
                    if (typeof document !== 'undefined') {
                      document.querySelectorAll('video, audio').forEach((el) => {
                        try {
                          (el as HTMLMediaElement).pause();
                        } catch {}
                      });
                    }

                    // 2. Persist local resume checkpoint immediately
                    if (typeof window !== 'undefined') {
                      window.localStorage.setItem(
                        `xp_classroom_resume_v1:${concept.id}`,
                        JSON.stringify({
                          conceptId: concept.id,
                          stepIndex: state.stepIndex,
                          stepId: lesson.steps[state.stepIndex]?.id || null,
                          savedAt: Date.now(),
                        })
                      );
                    }

                    // 3. Attempt cloud progress sync (bounded 4.5s timeout; enqueue on failure and never falsely claim cloud sync)
                    const completedStepIds = lesson.steps
                      .slice(0, state.completed ? lesson.steps.length : state.stepIndex + 1)
                      .map((s) => s.id);
                    const progressPayload = {
                      conceptSlug: concept.id,
                      currentStepIndex: state.stepIndex,
                      completedStepIds,
                      completed: state.completed,
                    };

                    if (currentAuthMode() === 'supabase' && !exitSyncError) {
                      const ctrl = new AbortController();
                      const timer = setTimeout(() => ctrl.abort(), 4500);
                      try {
                        const res = await fetch('/api/classroom/progress', {
                          method: 'POST',
                          credentials: 'same-origin',
                          headers: { 'Content-Type': 'application/json' },
                          signal: ctrl.signal,
                          body: JSON.stringify(progressPayload),
                        });
                        const data = await res.json().catch(() => null);
                        if (!res.ok || data?.persistedToCloud === false) {
                          enqueueProgressSync('/api/classroom/progress', progressPayload);
                          setExitSyncError(
                            'Your progress was saved locally and queued for automatic cloud retry, but cloud sync could not confirm right now. Click "Exit Anyway" to leave.'
                          );
                          setExitSaving(false);
                          return;
                        }
                      } catch {
                        enqueueProgressSync('/api/classroom/progress', progressPayload);
                        setExitSyncError(
                          'Offline or slow network: your progress was saved locally and queued for automatic cloud sync. Click "Exit Anyway" to leave.'
                        );
                        setExitSaving(false);
                        return;
                      } finally {
                        clearTimeout(timer);
                      }
                    }

                    setExitModalOpen(false);
                    router.push(backHref);
                  } catch {
                    window.location.assign(backHref);
                  } finally {
                    setExitSaving(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#14543D] hover:bg-[#0F4330] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {exitSaving ? 'Saving…' : exitSyncError ? 'Exit Anyway' : 'Save & Exit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Classroom stage: Buddy · Warm Wooden Smart Board · XIRA */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-[1640px] mx-auto px-2 sm:px-4 lg:px-5 pt-2 pb-1 overflow-hidden">
        <div className="h-full min-h-0 overflow-hidden grid grid-cols-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-rows-1 lg:grid-cols-[minmax(195px,18%)_minmax(0,1fr)_minmax(240px,19%)] gap-2.5 lg:gap-4 items-center">
          {/* Left: Buddy AI Tutor (Right-facing toward Smart Board) */}
          <div
            data-testid="buddy-column"
            className="order-2 lg:order-1 min-h-0 h-[96px] sm:h-[104px] lg:h-full flex lg:flex-col lg:justify-end"
          >
            <BuddyTeacherStage
              dialogue={buddyDialogue}
              narrationText={enrichedStage.narrationScript}
              state={buddy.mood}
              variant="stage"
              className="hidden lg:flex"
            />
            <BuddyTeacherStage
              dialogue={buddyDialogue}
              narrationText={enrichedStage.narrationScript}
              state={buddy.mood}
              variant="compact"
              className="lg:hidden"
              accessory={xiraButton}
            />
          </div>

          {/* Center: Warm Oak Wooden-Framed Smart Board */}
          <div className="order-1 lg:order-2 min-h-0 min-w-0 h-full flex flex-col">
            <div
              data-testid="smartboard-frame"
              className="relative flex-1 min-h-0 rounded-[24px] p-[6px] lg:p-[9px] bg-gradient-to-b from-[#8A5D3B] via-[#6D472B] to-[#53351F] border border-[#A87954]/50 shadow-[0_22px_54px_rgba(45,28,14,0.34)] flex flex-col overflow-hidden"
            >
              <div className="flex-1 min-h-0 rounded-[18px] bg-[#FDFCF8] overflow-hidden flex flex-col">
                {/* Smart Board Teaching Surface (Stages 1–6) */}
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {frameworkStage === 'concept' ? (
                    <div className="h-full p-4 sm:p-5 lg:p-6 flex flex-col gap-4 text-[#142033] overflow-y-auto">
                      {/* Single Crisp Lesson Title Row (Zero Duplicate Title) */}
                      <div className="flex items-start justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#E3ECE5] border border-[#C6DEC9] flex items-center justify-center text-[#14543D] shrink-0">
                            <FlaskConical className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h1 className="font-sans text-xl sm:text-2xl font-extrabold text-[#142033] tracking-tight leading-tight">
                              {semanticContext.displayHeading}
                            </h1>
                            <p className="font-sans text-xs sm:text-sm text-slate-600 mt-0.5">
                              {step.subtitle || lesson.learningObjective}
                            </p>
                          </div>
                        </div>
                        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E3ECE5] border border-[#C8DEC9] text-[#14543D] text-xs font-bold shrink-0">
                          <Sparkles className="w-3.5 h-3.5" />
                          Key Concept
                        </span>
                      </div>

                      {/* Two-Column Rich Teaching & Dual-Visual Multimodal Workspace */}
                      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        <div className="lg:col-span-6 rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-4 sm:p-5">
                          <RichTeachingContent
                            block={enrichedStage}
                            activeSentenceIndex={activeSentenceIdx}
                          />
                        </div>

                        <div className="lg:col-span-6">
                          <MultimodalVisualWorkspace
                            concept={concept}
                            lesson={lesson}
                            step={step}
                            stepIndex={state.stepIndex}
                            stage="concept"
                            curatedNeuralVisual={curatedNeuralVisual}
                            onVisualStatusChange={setVisualStatus}
                            onBuddyVisualCue={(cue) => {
                              stopBuddySpeech();
                              handleTeachLine(step.id, cue);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : frameworkStage === 'visual' || frameworkStage === 'experiment' ? (
                    <div className="h-full p-4 sm:p-6 space-y-4 overflow-y-auto text-[#142033]">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-xs font-bold">
                        {frameworkStage === 'visual'
                          ? 'Stage 2 · Visual Exploration'
                          : 'Stage 3 · Interactive Experiment & Simulation'}
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-[#142033]">{semanticContext.displayHeading}</h2>
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        <div className="lg:col-span-7">
                          <MultimodalVisualWorkspace
                            concept={concept}
                            lesson={lesson}
                            step={step}
                            stepIndex={state.stepIndex}
                            stage={frameworkStage}
                            curatedNeuralVisual={curatedNeuralVisual}
                            onVisualStatusChange={setVisualStatus}
                            onBuddyVisualCue={(cue) => {
                              stopBuddySpeech();
                              handleTeachLine(step.id, cue);
                            }}
                          />
                        </div>
                        <div className="lg:col-span-5 rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-4">
                          <RichTeachingContent block={enrichedStage} activeSentenceIndex={activeSentenceIdx} />
                        </div>
                      </div>
                    </div>
                  ) : frameworkStage === 'example' || frameworkStage === 'application' ? (
                    <div className="h-full p-4 sm:p-6 space-y-4 overflow-y-auto text-[#142033]">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-xs font-bold">
                        {frameworkStage === 'example' ? 'Stage 4 · Worked Example' : 'Stage 5 · Real-World Application & Media'}
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-[#142033]">{semanticContext.displayHeading}</h2>
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        <div className="lg:col-span-7 rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-5">
                          <RichTeachingContent block={enrichedStage} activeSentenceIndex={activeSentenceIdx} />
                        </div>
                        <div className="lg:col-span-5">
                          <MultimodalVisualWorkspace
                            concept={concept}
                            lesson={lesson}
                            step={step}
                            stepIndex={state.stepIndex}
                            stage={frameworkStage}
                            curatedNeuralVisual={curatedNeuralVisual}
                            onVisualStatusChange={setVisualStatus}
                            onBuddyVisualCue={(cue) => {
                              stopBuddySpeech();
                              handleTeachLine(step.id, cue);
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-full p-4 sm:p-6 space-y-4 overflow-y-auto text-[#142033]">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] text-xs font-bold">
                        Stage 6 · Summary &amp; Revision
                      </span>
                      <h2 className="text-xl sm:text-2xl font-extrabold text-[#142033]">
                        {lesson.topicTitle} — Key Takeaways
                      </h2>

                      <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD2] p-5">
                        <RichTeachingContent block={enrichedStage} activeSentenceIndex={activeSentenceIdx} />
                      </div>

                      {/* Summary Concept Block Diagram */}
                      <ConceptBlockDiagram spec={summaryBlockDiagram} compact={false} />

                      {/* Optional Knowledge Quest Card (Never Mandatory!) */}
                      <div
                        data-testid="optional-knowledge-quest"
                        className="p-4 rounded-2xl bg-gradient-to-r from-[#E3ECE5] to-[#F3F8F4] border border-[#C6DEC9] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#14543D] text-white flex items-center justify-center shrink-0">
                            <Trophy className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-[#142033]">
                              Optional Knowledge Quest
                            </h3>
                            <p className="text-xs text-slate-700 mt-0.5">
                              {questSkipped
                                ? 'Quest skipped for now. Your lesson progress and earned XP are preserved — you can attempt the quest anytime to earn mastery evidence.'
                                : 'Test your understanding with verified questions to earn mastery evidence and World rewards, or skip for now.'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            href={`/quest?concept=${encodeURIComponent(concept.id)}`}
                            className="px-4 py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-bold transition-colors"
                          >
                            Start Knowledge Quest
                          </Link>
                          <button
                            type="button"
                            onClick={() => setQuestSkipped(true)}
                            className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF8F2] border border-[#D8D3C5] text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Skip for Now
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 6-Stage XPEDITION Learning Framework Navigation Bar (Matches Reference 2) */}
                <div
                  role="tablist"
                  aria-label="XPEDITION 6-Stage Learning Framework"
                  className="shrink-0 px-3 py-2 bg-[#F6F3EB] border-t border-[#E5DFD2] flex items-center justify-between gap-1 overflow-x-auto"
                >
                  {FRAMEWORK_STAGES.map((st) => {
                    const Icon = st.icon;
                    const active = frameworkStage === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setFrameworkStage(st.id)}
                        className={`flex-1 min-w-[92px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl font-sans text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#14543D] text-white shadow-sm'
                            : 'text-[#142033]/80 hover:bg-[#E3ECE5]/70 hover:text-[#14543D]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Right: XIRA Contextual Assistant */}
          <div className="order-3 hidden lg:flex min-h-0 flex-col justify-center max-h-full">
            <ClassroomXiraAssistant
              context={xiraContext}
              prompts={lesson.xiraPrompts}
              observation={xiraObservation}
              onObservationAction={handleObservationAction}
              onOpenTool={handleOpenTool}
              className="w-full"
            />
          </div>
        </div>
      </main>

      {downloadNotice && (
        <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-24 z-[70] inline-flex items-center gap-2 rounded-full bg-[#14543D] text-white px-4 py-2 text-xs font-semibold shadow-xl">
          <Check className="w-4 h-4" />
          {downloadNotice}
        </div>
      )}

      {/* Bottom Natural Wooden Learning Dock (Matches Reference 2) */}
      <footer className="relative z-30 w-full px-2 sm:px-4 pt-1 pb-2 lg:pb-3 shrink-0 select-none flex justify-center">
        <ClassroomToolbar
          activeTool={activeTool}
          onSelectTool={handleOpenTool}
          hasFormulas={hasFormulas}
          hasQuestions={hasQuestions}
          hasHint={hasHint}
          hasFlashcards={hasFlashcards}
          hasSources={hasSources}
          isAudioPlaying={isAudioPlaying}
          onToggleAudio={toggleAudio}
          conceptProgress={conceptProgress}
          checksFirstTry={evidenceSummary.firstTryCorrect}
          checksTotal={evidenceSummary.totalChecks}
          onPreviousStep={handlePreviousStep}
          onNextStep={() => {
            if (state.stepIndex >= totalSteps - 1 && frameworkStage !== 'summary') {
              setFrameworkStage('summary');
            } else {
              handleNextStep();
            }
          }}
          canGoPrevious={state.stepIndex > 0}
          canGoNext={!nextBlocked}
          isLastStep={state.stepIndex >= totalSteps - 1}
        />
      </footer>

      {activeTool !== null && (
        <ClassroomToolsModal
          isOpen={true}
          onClose={handleCloseTool}
          toolType={activeTool}
          lesson={lesson}
          currentStep={step}
          currentStepIndex={state.stepIndex}
          onSelectStep={handleGoToStep}
          onOpenTool={handleOpenTool}
          onTelemetry={handleTelemetry}
          maxReachableStep={reachable}
          onDownload={handleDownload}
        />
      )}

      {isMobileXiraOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-[#02040C]/70 backdrop-blur-sm lg:hidden" onClick={() => setIsMobileXiraOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Xira"
            className="w-full max-h-[85dvh] rounded-t-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ClassroomXiraAssistant
              context={xiraContext}
              prompts={lesson.xiraPrompts}
              observation={xiraObservation}
              onObservationAction={(a) => {
                handleObservationAction(a);
                if (a.kind !== 'hint') setIsMobileXiraOpen(false);
              }}
              onOpenTool={(t) => {
                setIsMobileXiraOpen(false);
                handleOpenTool(t);
              }}
              onCloseMobileDrawer={() => setIsMobileXiraOpen(false)}
              className="max-h-[80dvh] rounded-b-none"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassroomLayout;

'use client';

/**
 * XPEDITION Phase 7C.9 / 7C.10 / 7C.11 / 7C.12 — Interactive 3D Virtual Lab Workspace
 *
 * Integrates:
 *   - Real-Time 3D University Lab Viewport (`VirtualLabScene3D`)
 *   - Guided / Independent / Demonstration Modes + 4 Graphics Presets (Low–Ultra)
 *   - Adjustable Scientific Variables + Reset / Pause / Resume / Fullscreen
 *   - Live Simulated Measurements, Observation Table & Real-Time SVG Scientific Graph
 *   - Buddy Virtual Lab Instructor + Context-Aware XIRA Guidance
 *   - Practical Assessment (requires >= 2 logged observations + >= 70% score)
 *   - Printable PDF Virtual Lab Record Export (`downloadVirtualLabReportPdf`)
 *   - Save & Exit with Offline Queue Resilience (`enqueueProgressSync`)
 */

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  PlusCircle,
  Download,
  Maximize2,
  Minimize2,
  ShieldAlert,
  CheckCircle2,
  FlaskConical,
  Sparkles,
  BookOpen,
  LogOut,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { getDefaultParamsForExperiment } from '@/lib/labs/experimentCatalog';
import { getDepartmentMeta } from '@/lib/labs/instrumentRegistry';
import { runExperimentSimulation } from '@/lib/labs/scientificEngine';
import {
  downloadVirtualLabReportPdf,
  evaluatePracticalAssessment,
  type PracticalAssessmentEvaluation,
} from '@/lib/labs/labAssessmentAndReport';
import {
  detectInitialLabGraphicsQuality,
  loadLabObservationsLocally,
  saveLabObservationsLocally,
} from '@/lib/labs/labOfflineAndArVr';
import { enqueueProgressSync } from '@/lib/classroom/progressSyncQueue';
import {
  createInitialInteractiveLabState,
  isReferenceInteractiveExperiment,
  type InteractiveLabState,
} from '@/lib/labs/interactionEngine';
import { ReferenceDepartmentPanels } from './reference/ReferenceDepartmentPanels';
import type {
  LabExecutionMode,
  LabExperimentDefinition,
  LabGraphicsQuality,
  LabObservationRow,
} from '@/lib/labs/types';

const VirtualLabScene3D = dynamic(
  () => import('./VirtualLabScene3D').then((m) => m.VirtualLabScene3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full min-h-[340px] rounded-2xl bg-slate-100 flex items-center justify-center text-xs text-slate-600">
        Initializing 3D University Laboratory…
      </div>
    ),
  }
);

interface LabWorkspaceProps {
  experiment: LabExperimentDefinition;
}

export const LabWorkspace: React.FC<LabWorkspaceProps> = ({ experiment }) => {
  const router = useRouter();
  const dept = getDepartmentMeta(experiment.department);
  const [params, setParams] = useState<Record<string, number>>(() =>
    getDefaultParamsForExperiment(experiment)
  );
  const [mode, setMode] = useState<LabExecutionMode>('guided');
  const [quality, setQuality] = useState<LabGraphicsQuality>('low');
  const [paused, setPaused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedInstrument, setSelectedInstrument] = useState<string | null>(null);
  const [observations, setObservations] = useState<LabObservationRow[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [assessmentResult, setAssessmentResult] = useState<PracticalAssessmentEvaluation | null>(null);
  const [activeTab, setActiveTab] = useState<'controls' | 'observations' | 'manual' | 'assessment'>('controls');
  const [xiraTip, setXiraTip] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [savingExit, setSavingExit] = useState(false);
  const [interactive, setInteractive] = useState<InteractiveLabState>(() =>
    createInitialInteractiveLabState()
  );
  const [undoStack, setUndoStack] = useState<Array<{ params: Record<string, number>; interactive: InteractiveLabState }>>([]);
  const [interactionHint, setInteractionHint] = useState<string | null>(null);
  const isReferenceLab = isReferenceInteractiveExperiment(experiment.id);

  // Real-time Stopwatch ticker for Physics Simple Pendulum
  useEffect(() => {
    if (!interactive.stopwatchRunning) return;
    const id = setInterval(() => {
      setInteractive((prev) => ({
        ...prev,
        stopwatchElapsedSec: Number((prev.stopwatchElapsedSec + 0.05).toFixed(2)),
      }));
    }, 50);
    return () => clearInterval(id);
  }, [interactive.stopwatchRunning]);

  const handleChangeParamsWithUndo = (patch: Record<string, number>) => {
    setUndoStack((prev) => [...prev.slice(-15), { params: { ...params }, interactive }]);
    setParams((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdateInteractiveWithUndo = (
    updater: (prev: InteractiveLabState) => InteractiveLabState
  ) => {
    setInteractive((prev) => {
      const next = updater(prev);
      return next;
    });
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setParams(last.params);
    setInteractive(last.interactive);
  };

  useEffect(() => {
    setQuality(detectInitialLabGraphicsQuality());
    const localObs = loadLabObservationsLocally(experiment.id);
    setObservations(localObs);

    // Hydrate cloud observations & step progress for cross-device continuity
    let cancelled = false;
    fetch(`/api/labs/evidence?experimentId=${encodeURIComponent(experiment.id)}`, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok || !data.record) return;
        const cloudObs: LabObservationRow[] = Array.isArray(data.record.observations)
          ? data.record.observations
          : [];
        if (cloudObs.length > 0) {
          const byId = new Map<string, LabObservationRow>();
          for (const row of [...cloudObs, ...localObs]) {
            if (row && row.id) byId.set(row.id, row);
          }
          const merged = Array.from(byId.values()).slice(-30);
          setObservations(merged);
          saveLabObservationsLocally(experiment.id, merged);
        }
        if (Number(data.record.stepIndex) > 0) {
          setStepIdx(Math.min(experiment.procedure.length - 1, Number(data.record.stepIndex)));
        }
      })
      .catch(() => {
        // stay on local cache when offline
      });

    return () => {
      cancelled = true;
    };
  }, [experiment.id, experiment.procedure.length]);

  const simulation = useMemo(
    () => runExperimentSimulation(experiment.id, params),
    [experiment.id, params]
  );

  const handleReset = () => {
    setParams(getDefaultParamsForExperiment(experiment));
    setInteractive(createInitialInteractiveLabState());
    setUndoStack([]);
    setInteractionHint(null);
    setPaused(false);
    setStepIdx(0);
    setXiraTip(null);
  };

  const syncLabCheckpoint = async (nextObs: LabObservationRow[], nextStep: number) => {
    const payload = {
      mode: 'checkpoint',
      experimentId: experiment.id,
      observationsCount: nextObs.length,
      observations: nextObs.slice(-15),
      stepIndex: nextStep,
    };
    try {
      const res = await fetch('/api/labs/evidence', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.persistedToCloud !== false) {
        setSyncNotice('Observation saved to cloud.');
        return true;
      }
      enqueueProgressSync('/api/labs/evidence', payload);
      setSyncNotice('Saved locally; queued for automatic cloud sync.');
      return false;
    } catch {
      enqueueProgressSync('/api/labs/evidence', payload);
      setSyncNotice('Offline: saved locally and queued for automatic cloud sync.');
      return false;
    }
  };

  const handleRecordObservation = () => {
    if (!simulation.valid) return;
    const row: LabObservationRow = {
      id: `obs_${Date.now().toString(36)}`,
      recordedAt: new Date().toISOString(),
      inputs: { ...params },
      primaryValue: simulation.primaryMetricValue,
      primaryUnit: simulation.primaryMetricUnit,
    };
    const next = [...observations, row].slice(-30);
    const nextStep = stepIdx < experiment.procedure.length - 1 ? stepIdx + 1 : stepIdx;
    setObservations(next);
    saveLabObservationsLocally(experiment.id, next);
    setStepIdx(nextStep);
    void syncLabCheckpoint(next, nextStep);
  };

  const handleSaveAndExit = async () => {
    setSavingExit(true);
    saveLabObservationsLocally(experiment.id, observations);
    await syncLabCheckpoint(observations, stepIdx);
    setSavingExit(false);
    router.push('/laboratory');
  };

  const handleEvaluateAssessment = async () => {
    const evalRes = evaluatePracticalAssessment(experiment, {
      experimentId: experiment.id,
      observationsCount: observations.length,
      answersByQuestionId: answers,
    });
    setAssessmentResult(evalRes);

    if (evalRes.practicalEvidenceVerified) {
      const payload = {
        mode: 'assessment',
        experimentId: experiment.id,
        conceptSlug: experiment.conceptSlug,
        scorePct: evalRes.scorePct,
        observationsCount: observations.length,
        observations: observations.slice(-15),
        stepIndex: stepIdx,
        modelVersion: experiment.modelVersion,
      };
      try {
        const res = await fetch('/api/labs/evidence', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.persistedToCloud !== false) {
          setSyncNotice(
            data?.alreadyVerified
              ? 'Practical mastery already verified in cloud (duplicate reward prevented).'
              : 'Practical evidence verified & synced to cloud.'
          );
        } else {
          enqueueProgressSync('/api/labs/evidence', payload);
          setSyncNotice('Saved locally and queued for automatic cloud sync.');
        }
      } catch {
        enqueueProgressSync('/api/labs/evidence', payload);
        setSyncNotice('Offline: saved locally and queued for automatic cloud sync.');
      }
    }
  };

  const handleAskXiraLocalContext = () => {
    setXiraTip(
      `XIRA Lab Context (${experiment.title}): Current simulated reading is ${simulation.primaryMetricValue} ${simulation.primaryMetricUnit} (${simulation.equationTrace}). Governing equation: ${experiment.scientificEquations[0]}. Limitation: ${experiment.modelLimitations}`
    );
  };

  const handleExportPdf = async () => {
    await downloadVirtualLabReportPdf({
      experiment,
      studentName: 'XPEDITION Learner',
      observations,
      latestOutput: simulation,
      assessmentScorePct: assessmentResult?.scorePct ?? null,
      generatedAt: new Date().toISOString(),
    });
  };

  // Compute SVG graph polyline path cleanly
  const graphPath = useMemo(() => {
    const pts = simulation.graphSeries;
    if (pts.length < 2) return '';
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = Math.max(1e-6, maxX - minX);
    const spanY = Math.max(1e-6, maxY - minY);
    return pts
      .map((p, i) => {
        const px = 28 + ((p.x - minX) / spanX) * 244;
        const py = 112 - ((p.y - minY) / spanY) * 92;
        return `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join(' ');
  }, [simulation.graphSeries]);

  const currentStep = experiment.procedure[stepIdx] || experiment.procedure[0];

  return (
    <div className="min-h-[100dvh] flex flex-col gap-3 p-3 sm:p-4 max-w-[1520px] mx-auto">
      {/* Top Bar */}
      <header className="xp-glass rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/laboratory"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Laboratory</span>
          </Link>
          <button
            type="button"
            data-testid="lab-save-exit-btn"
            disabled={savingExit}
            onClick={handleSaveAndExit}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{savingExit ? 'Saving…' : 'Save & Exit'}</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: dept.accentHex }}
              />
              <h1 className="text-sm sm:text-base font-extrabold truncate">{experiment.title}</h1>
            </div>
            <p className="text-[11px] opacity-75 truncate">
              {dept.name} · {experiment.scientificConcept} · Virtual Simulated Data
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Mode */}
          <select
            aria-label="Experiment Mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as LabExecutionMode)}
            className="rounded-xl border border-slate-300/70 bg-white/90 text-slate-900 px-2 py-1 text-xs font-semibold"
          >
            <option value="guided">Guided</option>
            <option value="independent">Independent</option>
            <option value="demonstration">Demo</option>
          </select>

          {/* 4 Graphics Presets */}
          <div className="flex items-center gap-0.5 rounded-xl bg-black/5 p-0.5">
            {(['low', 'medium', 'high', 'ultra'] as LabGraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuality(q)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer ${
                  quality === q ? 'bg-[#14543D] text-white' : 'hover:bg-black/5'
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold cursor-pointer"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">PDF Record</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            aria-label="Toggle Fullscreen"
            className="p-1.5 rounded-xl bg-black/5 hover:bg-black/10 cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Responsive Grid: 3D Lab Viewport + Scientific Controls / Graphs / Buddy / Assessment */}
      <div className={`grid gap-3 flex-1 ${fullscreen ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* 3D Viewport */}
        <div className={`${fullscreen ? 'h-[78dvh]' : 'lg:col-span-7 xl:col-span-8 h-[46dvh] lg:h-[72dvh]'} flex flex-col gap-2`}>
          <div className="relative flex-1 min-h-[340px]">
            <VirtualLabScene3D
              experiment={experiment}
              simulation={simulation}
              quality={quality}
              paused={paused}
              params={params}
              onChangeParams={handleChangeParamsWithUndo}
              interactive={interactive}
              onUpdateInteractive={handleUpdateInteractiveWithUndo}
              onSelectInstrument={setSelectedInstrument}
              onInteractionHint={setInteractionHint}
            />
            {/* Live Readout HUD Overlay */}
            <div className="absolute top-3 left-3 right-3 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
              <div className="rounded-xl bg-slate-950/85 text-white px-3 py-2 shadow-lg max-w-xs">
                <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                  {simulation.primaryMetricLabel} (Simulated)
                </div>
                <div className="text-lg sm:text-xl font-extrabold font-mono">
                  {simulation.primaryMetricValue} {simulation.primaryMetricUnit}
                </div>
                <div className="text-[10px] text-slate-300 font-mono truncate">
                  {simulation.equationTrace}
                </div>
              </div>
              {selectedInstrument && (
                <div className="rounded-xl bg-white/95 text-slate-900 px-3 py-1.5 text-xs font-bold shadow">
                  Selected: {selectedInstrument}
                </div>
              )}
            </div>
          </div>

          {/* Buddy Virtual Lab Instructor Bar */}
          {mode !== 'independent' && (
            <div className="xp-glass rounded-2xl p-3 flex items-start justify-between gap-3 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="font-extrabold text-[#14543D] flex items-center gap-1.5">
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>Buddy Lab Instructor — Step {currentStep.stepNumber}: {currentStep.title}</span>
                </div>
                <p className="opacity-85">{currentStep.buddyGuidance}</p>
                {currentStep.safetyNote && (
                  <p className="text-[11px] text-amber-700 flex items-center gap-1 font-semibold">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>Safety: {currentStep.safetyNote}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleAskXiraLocalContext}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600/15 text-[#14543D] font-bold hover:bg-emerald-600/25 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask XIRA</span>
              </button>
            </div>
          )}

          {interactionHint && (
            <div
              data-testid="lab-interaction-hint"
              className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-900"
            >
              {interactionHint}
            </div>
          )}

          {xiraTip && (
            <div className="rounded-2xl border border-emerald-600/25 bg-emerald-500/10 p-3 text-xs">
              {xiraTip}
            </div>
          )}
        </div>

        {/* Right Scientific Workbench Panel */}
        {!fullscreen && (
          <aside className="lg:col-span-5 xl:col-span-4 xp-glass rounded-2xl p-3.5 flex flex-col gap-3 overflow-y-auto max-h-[76dvh]">
            <div className="flex items-center gap-1 border-b border-slate-200/70 pb-2">
              {(
                [
                  ['controls', 'Controls'],
                  ['observations', `Table (${observations.length})`],
                  ['manual', 'Lab Manual'],
                  ['assessment', 'Viva & Check'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex-1 py-1.5 px-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                    activeTab === id ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {activeTab === 'controls' && (
              <div className="space-y-3">
                {isReferenceLab && (
                  <ReferenceDepartmentPanels
                    experiment={experiment}
                    params={params}
                    onChangeParams={handleChangeParamsWithUndo}
                    simulation={simulation}
                    interactive={interactive}
                    onUpdateInteractive={handleUpdateInteractiveWithUndo}
                  />
                )}
                {/* Variable Sliders */}
                <div className="space-y-2.5">
                  {experiment.adjustableVariables.map((vr) => (
                    <label key={vr.key} className="block space-y-1 text-xs">
                      <div className="flex items-center justify-between font-bold">
                        <span>{vr.label}</span>
                        <span className="font-mono text-[#14543D]">
                          {params[vr.key]} {vr.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={vr.min}
                        max={vr.max}
                        step={vr.step}
                        value={params[vr.key] ?? vr.defaultValue}
                        onChange={(e) =>
                          setParams((prev) => ({ ...prev, [vr.key]: Number(e.target.value) }))
                        }
                        className="w-full accent-[#14543D]"
                      />
                    </label>
                  ))}
                </div>

                {/* Secondary Readings */}
                <div className="grid grid-cols-2 gap-2">
                  {simulation.secondaryMetrics.map((m, i) => (
                    <div key={i} className="rounded-xl border border-slate-200/70 p-2 text-xs">
                      <div className="text-[10px] opacity-70">{m.label}</div>
                      <div className="font-bold font-mono">
                        {m.value} {m.unit}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="record-observation-btn"
                  onClick={handleRecordObservation}
                  className="w-full py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  Record Reading to Observation Table
                </button>

                {/* Real-Time SVG Scientific Graph */}
                <div className="rounded-2xl border border-slate-200/70 p-2.5 space-y-1">
                  <div className="text-xs font-bold flex items-center justify-between">
                    <span>{simulation.graphTitle}</span>
                    <span className="text-[10px] opacity-65">{simulation.graphXLabel} → {simulation.graphYLabel}</span>
                  </div>
                  <svg viewBox="0 0 285 130" className="w-full h-32 bg-white/70 rounded-xl">
                    <line x1="28" y1="112" x2="275" y2="112" stroke="#94A3B8" strokeWidth="1" />
                    <line x1="28" y1="14" x2="28" y2="112" stroke="#94A3B8" strokeWidth="1" />
                    {graphPath && (
                      <path d={graphPath} fill="none" stroke={dept.accentHex} strokeWidth="2.5" />
                    )}
                  </svg>
                </div>

                <div className="rounded-xl bg-black/5 p-2.5 text-[11px] space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" /> Governing Equations &amp; Limitations
                  </div>
                  <div className="font-mono">{experiment.scientificEquations.join(' · ')}</div>
                  <div className="opacity-75">{experiment.modelLimitations}</div>
                </div>
              </div>
            )}

            {activeTab === 'observations' && (
              <div className="space-y-2 text-xs">
                {observations.length === 0 ? (
                  <p className="opacity-70">
                    No observations recorded yet. Adjust parameters and click &quot;Record Reading&quot; to build your lab table.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {observations.map((o, idx) => (
                      <div key={o.id} className="rounded-xl border border-slate-200/70 p-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] truncate">
                          #{idx + 1}: {Object.entries(o.inputs).map(([k, v]) => `${k}=${v}`).join(', ')}
                        </span>
                        <span className="font-mono font-bold text-[#14543D] shrink-0">
                          {o.primaryValue} {o.primaryUnit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'manual' && (
              <div data-testid="lab-manual-tab" className="space-y-3 text-xs">
                <div className="rounded-xl bg-black/5 p-3 space-y-1">
                  <div className="font-extrabold text-[#14543D]">1. Aim</div>
                  <p className="opacity-85">{experiment.aim}</p>
                </div>
                <div className="rounded-xl bg-black/5 p-3 space-y-1">
                  <div className="font-extrabold text-[#14543D]">2. Required Apparatus</div>
                  <p className="opacity-85">{experiment.requiredApparatusIds.join(', ')}</p>
                </div>
                <div className="rounded-xl bg-black/5 p-3 space-y-1">
                  <div className="font-extrabold text-[#14543D]">3. Scientific Theory</div>
                  <p className="opacity-85">{experiment.theorySummary}</p>
                </div>
                <div className="rounded-xl bg-black/5 p-3 space-y-1">
                  <div className="font-extrabold text-[#14543D]">4. Interactive Procedure</div>
                  <ol className="list-decimal list-inside space-y-1 opacity-85">
                    {experiment.procedure.map((p) => (
                      <li key={p.stepNumber}>
                        <strong>{p.title}:</strong> {p.buddyGuidance}
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="rounded-xl bg-black/5 p-3 space-y-1">
                  <div className="font-extrabold text-[#14543D]">5. Calculations &amp; Live Result</div>
                  <div className="font-mono text-[11px]">{experiment.scientificEquations.join(' · ')}</div>
                  <div className="font-mono font-bold text-[#14543D]">
                    Current Reading: {simulation.primaryMetricValue} {simulation.primaryMetricUnit} ({simulation.equationTrace})
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'assessment' && (
              <div className="space-y-3 text-xs">
                <p className="opacity-80">
                  Practical completion requires at least <strong>2 recorded observations</strong> (currently {observations.length}) and <strong>≥ 70%</strong> accuracy.
                </p>
                {experiment.assessmentQuestions.map((q, qi) => (
                  <div key={q.id} className="rounded-xl border border-slate-200/70 p-2.5 space-y-1.5">
                    <div className="font-bold">
                      {qi + 1}. {q.prompt}
                    </div>
                    {q.options.map((opt, oi) => (
                      <label key={oi} className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === oi}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                          className="mt-0.5 accent-[#14543D]"
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={handleEvaluateAssessment}
                  className="w-full py-2 rounded-xl bg-[#14543D] text-white font-bold cursor-pointer"
                >
                  Submit Practical Verification
                </button>
                {assessmentResult && (
                  <div
                    className={`rounded-xl p-3 space-y-1 ${
                      assessmentResult.practicalEvidenceVerified
                        ? 'bg-emerald-500/15 border border-emerald-600/30'
                        : 'bg-amber-500/15 border border-amber-600/30'
                    }`}
                  >
                    <div className="font-extrabold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      Score: {assessmentResult.scorePct}% ({assessmentResult.correctCount}/{assessmentResult.totalQuestions})
                    </div>
                    <p>{assessmentResult.feedback}</p>
                    {syncNotice && <p className="text-[11px] font-semibold opacity-80">{syncNotice}</p>}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};

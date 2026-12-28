'use client';

/**
 * XPEDITION Phase 7C-R2 — Department-Specific Interactive Instrument Panels
 * & Accessible Alternative Controls for the 6 Reference Experiments:
 *   - phys_01: Virtual Stopwatch, Bob Release/Hold, Experimental vs Theoretical T
 *   - chem_01: Flask Snap, Stopcock Valve, +1 Drop (+0.5 mL), Phenolphthalein Swatch
 *   - bio_01:  Live Optical Eyepiece View (Real Focus Blur, X/Y Stage Pan, Magnification, Scale Bar)
 *   - elec_01: Circuit Wire & Toggle Switch Builder, Open/Closed Live Ammeter
 *   - eng_01:  Driven Gear Shaft Mount, Drive Motor Toggle, Live GR/RPM/Torque
 *   - ai_01:   Interactive Click-to-Add Dataset Scatter Plot, Auto-Fit OLS, Live MSE/R²
 */

import React from 'react';
import {
  Play,
  Square,
  RotateCcw,
  Droplets,
  Zap,
  Cog,
  Microscope,
  Sparkles,
  Plus,
} from 'lucide-react';
import {
  computeLinearRegressionMetrics,
  type InteractiveLabState,
} from '@/lib/labs/interactionEngine';
import { getExperimentInteractionSpec } from '@/lib/labs/experimentArchetypes';
import type { LabExperimentDefinition, LabSimulationOutput } from '@/lib/labs/types';

interface ReferenceDepartmentPanelsProps {
  experiment: LabExperimentDefinition;
  params: Record<string, number>;
  onChangeParams: (patch: Record<string, number>) => void;
  simulation: LabSimulationOutput;
  interactive: InteractiveLabState;
  onUpdateInteractive: (updater: (prev: InteractiveLabState) => InteractiveLabState) => void;
}

export const ReferenceDepartmentPanels: React.FC<ReferenceDepartmentPanelsProps> = ({
  experiment,
  params,
  onChangeParams,
  simulation,
  interactive,
  onUpdateInteractive,
}) => {
  // 1. PHYSICS — SIMPLE PENDULUM
  if (experiment.id === 'phys_01') {
    const expPeriod =
      interactive.oscillationCount > 0
        ? (interactive.stopwatchElapsedSec / interactive.oscillationCount).toFixed(3)
        : '—';
    return (
      <div
        data-testid="ref-panel-phys-01"
        className="rounded-2xl border border-emerald-600/25 bg-emerald-500/5 p-3 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between font-extrabold text-[#14543D]">
          <span>Interactive Pendulum &amp; Stopwatch</span>
          <span className="font-mono">θ = {interactive.pendulumManualAngleDeg}°</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="pendulum-release-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                pendulumReleased: !prev.pendulumReleased,
              }))
            }
            className="px-2.5 py-1.5 rounded-xl bg-[#14543D] text-white font-bold cursor-pointer"
          >
            {interactive.pendulumReleased ? 'Hold Bob' : 'Release Bob'}
          </button>
          <button
            type="button"
            data-testid="stopwatch-toggle-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                stopwatchRunning: !prev.stopwatchRunning,
                pendulumReleased: true,
              }))
            }
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            {interactive.stopwatchRunning ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {interactive.stopwatchRunning ? 'Stop Timer' : 'Start Stopwatch'}
          </button>
          <button
            type="button"
            data-testid="stopwatch-reset-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                stopwatchRunning: false,
                stopwatchElapsedSec: 0,
                oscillationCount: 0,
              }))
            }
            className="px-2 py-1.5 rounded-xl bg-black/10 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Zero
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
          <div className="rounded-lg bg-white/80 p-1.5 border border-slate-200">
            <div className="text-[10px] text-slate-500">Elapsed (t)</div>
            <div className="font-extrabold text-slate-900">{interactive.stopwatchElapsedSec.toFixed(2)} s</div>
          </div>
          <div className="rounded-lg bg-white/80 p-1.5 border border-slate-200">
            <div className="text-[10px] text-slate-500">Oscillations (N)</div>
            <div className="font-extrabold text-slate-900">{interactive.oscillationCount}</div>
          </div>
          <div className="rounded-lg bg-white/80 p-1.5 border border-slate-200">
            <div className="text-[10px] text-slate-500">T_exp = t/N</div>
            <div className="font-extrabold text-[#14543D]">{expPeriod} s</div>
          </div>
        </div>
      </div>
    );
  }

  // 2. CHEMISTRY — ACID-BASE TITRATION
  if (experiment.id === 'chem_01') {
    const naoh = params.base_ml ?? params.naoh_ml ?? 0;
    const ph = simulation.primaryMetricValue;
    const swatchHex = ph < 7.8 ? '#E0F2FE' : ph < 8.6 ? '#F9A8D4' : '#EC4899';
    return (
      <div
        data-testid="ref-panel-chem-01"
        className="rounded-2xl border border-sky-600/25 bg-sky-500/5 p-3 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between font-extrabold text-sky-900">
          <span className="inline-flex items-center gap-1">
            <Droplets className="w-3.5 h-3.5" /> Burette &amp; Flask Controls
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span className="w-3 h-3 rounded-full border border-slate-400" style={{ backgroundColor: swatchHex }} />
            pH {ph.toFixed(2)}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="chem-snap-flask-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                flaskSnapped: !prev.flaskSnapped,
                flaskPos: !prev.flaskSnapped ? [0.04, 0.86, 0] : [-0.36, 0.86, 0.14],
                stopcockState: !prev.flaskSnapped ? prev.stopcockState : 'closed',
              }))
            }
            className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              interactive.flaskSnapped ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {interactive.flaskSnapped ? 'Flask Positioned ✓' : 'Position Flask Under Burette'}
          </button>
          <button
            type="button"
            data-testid="chem-add-drop-btn"
            disabled={!interactive.flaskSnapped}
            onClick={() => onChangeParams({ base_ml: Math.min(50, Number((naoh + 0.5).toFixed(1))) })}
            className="px-2.5 py-1.5 rounded-xl bg-[#14543D] text-white font-bold cursor-pointer disabled:opacity-45"
          >
            +1 Drop (+0.5 mL)
          </button>
          <button
            type="button"
            data-testid="chem-stopcock-btn"
            disabled={!interactive.flaskSnapped}
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                stopcockState:
                  prev.stopcockState === 'closed'
                    ? 'drop'
                    : prev.stopcockState === 'drop'
                      ? 'stream'
                      : 'closed',
              }))
            }
            className="px-2.5 py-1.5 rounded-xl bg-sky-700 text-white font-bold cursor-pointer disabled:opacity-45"
          >
            Stopcock: {interactive.stopcockState.toUpperCase()}
          </button>
        </div>
      </div>
    );
  }

  // 3. BIOLOGY — COMPOUND MICROSCOPE OPERATION (with Live Optical Eyepiece View!)
  if (experiment.id === 'bio_01') {
    const objective = params.objective_x ?? params.objective ?? 40;
    const fineFocus = params.focus_pct ?? 85;
    const coarseErr = Math.abs(interactive.coarseFocus - 52) * 0.14;
    const fineErr = Math.abs(100 - fineFocus) * 0.08;
    const blurPx = interactive.slideSnapped ? Math.max(0, Number((coarseErr + fineErr).toFixed(1))) : 8;
    const scaleFactor = objective === 4 ? 0.55 : objective === 10 ? 0.9 : objective === 40 ? 1.55 : 2.2;
    const scaleBarLabel = objective === 4 ? '250 µm' : objective === 10 ? '100 µm' : objective === 40 ? '25 µm' : '10 µm';

    return (
      <div
        data-testid="ref-panel-bio-01"
        className="rounded-2xl border border-emerald-600/25 bg-emerald-500/5 p-3 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between font-extrabold text-[#14543D]">
          <span className="inline-flex items-center gap-1">
            <Microscope className="w-3.5 h-3.5" /> Live Optical Eyepiece ({objective * 10}×)
          </span>
          <span className="font-mono">{blurPx <= 0.8 ? 'IN FOCUS ✓' : `Blur ${blurPx}px`}</span>
        </div>

        {/* Circular Optical Ocular Specimen Viewport */}
        <div className="relative mx-auto w-44 h-44 rounded-full overflow-hidden border-4 border-slate-900 bg-[#F8FAFC] shadow-inner">
          {interactive.slideSnapped ? (
            <svg
              viewBox="-100 -100 200 200"
              className="w-full h-full transition-all duration-150"
              style={{ filter: `blur(${blurPx}px)` }}
            >
              <g
                transform={`translate(${interactive.stageX * 32}, ${interactive.stageY * 32}) scale(${scaleFactor})`}
              >
                {interactive.specimenId === 'onion' &&
                  [-60, -20, 20, 60].map((y, rIdx) =>
                    [-60, -10, 40].map((x, cIdx) => (
                      <g key={`${rIdx}-${cIdx}`} transform={`translate(${x + (rIdx % 2) * 18}, ${y})`}>
                        <rect
                          x="-24"
                          y="-16"
                          width="48"
                          height="32"
                          rx="4"
                          fill="#EDE9FE"
                          stroke="#6D28D9"
                          strokeWidth="2"
                        />
                        <circle cx="4" cy="0" r="5" fill="#4C1D95" />
                      </g>
                    ))
                  )}
                {interactive.specimenId === 'cheek' &&
                  [
                    [-30, -22],
                    [26, -10],
                    [-12, 28],
                    [35, 32],
                  ].map(([cx, cy], idx) => (
                    <g key={idx} transform={`translate(${cx}, ${cy})`}>
                      <ellipse rx="24" ry="18" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="1.8" />
                      <circle cx="2" cy="-1" r="5.5" fill="#1E3A8A" />
                    </g>
                  ))}
                {interactive.specimenId === 'chloroplast' &&
                  [-45, 0, 45].map((y, rIdx) =>
                    [-45, 0, 45].map((x, cIdx) => (
                      <g key={`${rIdx}-${cIdx}`} transform={`translate(${x}, ${y})`}>
                        <rect
                          x="-20"
                          y="-18"
                          width="40"
                          height="36"
                          rx="6"
                          fill="#DCFCE7"
                          stroke="#15803D"
                          strokeWidth="2"
                        />
                        <circle cx="-8" cy="-6" r="4" fill="#16A34A" />
                        <circle cx="9" cy="-4" r="4" fill="#16A34A" />
                        <circle cx="0" cy="8" r="4" fill="#16A34A" />
                      </g>
                    ))
                  )}
              </g>
            </svg>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-center p-4 text-[11px] font-semibold text-slate-500">
              No slide on stage. Drag or clip a specimen slide to view.
            </div>
          )}
          {/* Optical scale bar */}
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-slate-950/75 text-white text-[9px] font-mono">
            ├─ {scaleBarLabel} ─┤
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="bio-snap-slide-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                slideSnapped: !prev.slideSnapped,
                slidePos: !prev.slideSnapped ? [0, 1.04, 0.02] : [-0.34, 0.86, 0.12],
              }))
            }
            className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              interactive.slideSnapped ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {interactive.slideSnapped ? 'Slide on Stage ✓' : 'Place Slide on Stage'}
          </button>
          <select
            aria-label="Specimen Slide"
            value={interactive.specimenId}
            onChange={(e) =>
              onUpdateInteractive((prev) => ({
                ...prev,
                specimenId: e.target.value as InteractiveLabState['specimenId'],
              }))
            }
            className="rounded-xl border border-slate-300 bg-white text-slate-900 px-2 py-1 font-semibold"
          >
            <option value="onion">Onion Epidermal Cells</option>
            <option value="cheek">Cheek Epithelial Cells</option>
            <option value="chloroplast">Elodea Chloroplasts</option>
          </select>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold">Coarse Focus</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={interactive.coarseFocus}
              onChange={(e) =>
                onUpdateInteractive((prev) => ({ ...prev, coarseFocus: Number(e.target.value) }))
              }
              className="w-full accent-[#14543D]"
            />
          </label>
          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold">Stage X</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.1}
              value={interactive.stageX}
              onChange={(e) =>
                onUpdateInteractive((prev) => ({ ...prev, stageX: Number(e.target.value) }))
              }
              className="w-full accent-[#14543D]"
            />
          </label>
          <label className="block space-y-0.5">
            <span className="text-[10px] font-bold">Stage Y</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.1}
              value={interactive.stageY}
              onChange={(e) =>
                onUpdateInteractive((prev) => ({ ...prev, stageY: Number(e.target.value) }))
              }
              className="w-full accent-[#14543D]"
            />
          </label>
        </div>
      </div>
    );
  }

  // 4. ELECTRONICS — OHM'S LAW
  if (experiment.id === 'elec_01') {
    const wireReady = interactive.wiresConnected.resistorToMeter;
    const circuitClosed = wireReady && interactive.switchClosed;
    return (
      <div
        data-testid="ref-panel-elec-01"
        className="rounded-2xl border border-amber-600/25 bg-amber-500/5 p-3 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between font-extrabold text-amber-900">
          <span className="inline-flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" /> Circuit Wiring &amp; Switch
          </span>
          <span className={`font-mono ${circuitClosed ? 'text-emerald-700' : 'text-amber-700'}`}>
            {circuitClosed ? 'CIRCUIT CLOSED' : 'OPEN CIRCUIT (0 mA)'}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="elec-wire-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                wiresConnected: {
                  ...prev.wiresConnected,
                  resistorToMeter: !prev.wiresConnected.resistorToMeter,
                },
              }))
            }
            className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              wireReady ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {wireReady ? 'R → Ammeter Wire Connected ✓' : 'Connect R → Ammeter Wire'}
          </button>
          <button
            type="button"
            data-testid="elec-switch-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({ ...prev, switchClosed: !prev.switchClosed }))
            }
            className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              interactive.switchClosed ? 'bg-[#14543D] text-white' : 'bg-slate-800 text-white'
            }`}
          >
            Switch: {interactive.switchClosed ? 'ON (Closed)' : 'OFF (Open)'}
          </button>
        </div>
      </div>
    );
  }

  // 5. ENGINEERING — GEAR RATIO ANALYSIS
  if (experiment.id === 'eng_01') {
    return (
      <div
        data-testid="ref-panel-eng-01"
        className="rounded-2xl border border-indigo-600/25 bg-indigo-500/5 p-3 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between font-extrabold text-indigo-900">
          <span className="inline-flex items-center gap-1">
            <Cog className="w-3.5 h-3.5" /> Gear Mesh &amp; Drive Rig
          </span>
          <span className="font-mono">
            {interactive.drivenGearMounted && interactive.motorRunning ? 'MESH RUNNING' : 'IDLE'}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="eng-mount-gear-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                drivenGearMounted: !prev.drivenGearMounted,
              }))
            }
            className={`px-2.5 py-1.5 rounded-xl font-bold cursor-pointer ${
              interactive.drivenGearMounted ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {interactive.drivenGearMounted ? 'Driven Gear Mounted ✓' : 'Mount Driven Gear on Shaft'}
          </button>
          <button
            type="button"
            data-testid="eng-motor-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }))
            }
            className="px-2.5 py-1.5 rounded-xl bg-[#14543D] text-white font-bold cursor-pointer"
          >
            Drive Motor: {interactive.motorRunning ? 'RUNNING' : 'STOPPED'}
          </button>
        </div>
      </div>
    );
  }

  // 6. AI & COMPUTER SCIENCE — LINEAR REGRESSION (Computational-First Interactive Dataset!)
  if (experiment.id === 'ai_01') {
    const m = params.slope_m ?? params.m ?? 2;
    const b = params.intercept_b ?? params.b ?? 1;
    const metrics = computeLinearRegressionMetrics(interactive.datasetPoints, m, b);

    const handlePlotClick = (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const relY = (e.clientY - rect.top) / rect.height;
      const x = Number(Math.max(0.2, Math.min(7.8, ((relX * 280 - 28) / 240) * 8)).toFixed(2));
      const y = Number(Math.max(0.2, Math.min(17.5, ((124 - relY * 145) / 108) * 18)).toFixed(2));
      onUpdateInteractive((prev) => ({
        ...prev,
        datasetPoints: [...prev.datasetPoints, { x, y }].slice(-18),
      }));
    };

    return (
      <div
        data-testid="ref-panel-ai-01"
        className="rounded-2xl border border-violet-600/25 bg-violet-500/5 p-3 space-y-2.5 text-xs"
      >
        <div className="flex items-center justify-between font-extrabold text-violet-900">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> Interactive Dataset (Click Plot to Add Points)
          </span>
          <span className="font-mono">n = {interactive.datasetPoints.length}</span>
        </div>

        <svg
          data-testid="ai-interactive-plot"
          viewBox="0 0 280 145"
          onClick={handlePlotClick}
          className="w-full h-36 rounded-xl bg-slate-950 cursor-crosshair"
        >
          <line x1="28" y1="124" x2="268" y2="124" stroke="#64748B" strokeWidth="1.2" />
          <line x1="28" y1="16" x2="28" y2="124" stroke="#64748B" strokeWidth="1.2" />
          {/* Residuals */}
          {interactive.datasetPoints.map((pt, i) => {
            const px = 28 + (pt.x / 8) * 240;
            const py = 124 - (pt.y / 18) * 108;
            const predY = 124 - (Math.max(0, Math.min(18, m * pt.x + b)) / 18) * 108;
            return (
              <line
                key={`res-${i}`}
                x1={px}
                y1={py}
                x2={px}
                y2={predY}
                stroke="#F87171"
                strokeWidth="1.5"
                strokeDasharray="2 2"
              />
            );
          })}
          {/* Regression Line */}
          <line
            x1={28}
            y1={124 - (Math.max(0, Math.min(18, b)) / 18) * 108}
            x2={268}
            y2={124 - (Math.max(0, Math.min(18, m * 8 + b)) / 18) * 108}
            stroke="#38BDF8"
            strokeWidth="2.5"
          />
          {/* Data Points */}
          {interactive.datasetPoints.map((pt, i) => (
            <circle
              key={`pt-${i}`}
              cx={28 + (pt.x / 8) * 240}
              cy={124 - (pt.y / 18) * 108}
              r="4.5"
              fill="#34D399"
              stroke="#064E3B"
              strokeWidth="1.2"
            />
          ))}
        </svg>

        <div className="grid grid-cols-3 gap-1.5 text-center font-mono">
          <div className="rounded-lg bg-white/85 p-1.5 border border-slate-200">
            <div className="text-[10px] text-slate-500">MSE</div>
            <div className="font-extrabold text-slate-900">{metrics.mse}</div>
          </div>
          <div className="rounded-lg bg-white/85 p-1.5 border border-slate-200">
            <div className="text-[10px] text-slate-500">RMSE</div>
            <div className="font-extrabold text-slate-900">{metrics.rmse}</div>
          </div>
          <div className="rounded-lg bg-white/85 p-1.5 border border-slate-200">
            <div className="text-[10px] text-slate-500">R² Score</div>
            <div className="font-extrabold text-[#14543D]">{metrics.r2}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            data-testid="ai-autofit-btn"
            onClick={() =>
              onChangeParams({
                slope_m: Math.max(-2, Math.min(5, Number(metrics.optimalM.toFixed(1)))),
                intercept_b: Math.max(-5, Math.min(5, Number(metrics.optimalB.toFixed(1)))),
              })
            }
            className="px-2.5 py-1.5 rounded-xl bg-[#14543D] text-white font-bold cursor-pointer"
          >
            Auto-Fit OLS (m={metrics.optimalM}, b={metrics.optimalB})
          </button>
          <button
            type="button"
            data-testid="ai-add-sample-btn"
            onClick={() =>
              onUpdateInteractive((prev) => ({
                ...prev,
                datasetPoints: [
                  ...prev.datasetPoints,
                  { x: Number((1.5 + (prev.datasetPoints.length % 6)).toFixed(1)), y: Number((3.5 + (prev.datasetPoints.length % 6) * 2.1).toFixed(1)) },
                ].slice(-18),
              }))
            }
            className="px-2.5 py-1.5 rounded-xl bg-black/10 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" /> Add Point
          </button>
        </div>
      </div>
    );
  }

  // UNIVERSAL INTERACTIVE INSTRUMENT PANEL FOR ALL REMAINING 94 EXPERIMENTS
  const spec = getExperimentInteractionSpec(experiment.id);
  const firstVar = experiment.adjustableVariables[0];

  const handlePrimaryUniversalAction = () => {
    switch (spec.archetype) {
      case 'physics_pendulum':
      case 'physics_mechanics_track':
        onUpdateInteractive((prev) => ({ ...prev, pendulumReleased: !prev.pendulumReleased }));
        break;
      case 'chemistry_glassware':
      case 'chemistry_electro_spectro':
      case 'physics_thermal_fluid':
        onUpdateInteractive((prev) => ({
          ...prev,
          flaskSnapped: !prev.flaskSnapped,
          flaskPos: !prev.flaskSnapped ? [0.04, 0.86, 0] : [-0.36, 0.86, 0.14],
        }));
        break;
      case 'biology_microscope_assay':
        onUpdateInteractive((prev) => ({ ...prev, slideSnapped: !prev.slideSnapped }));
        break;
      case 'electronics_circuit_bench':
        onUpdateInteractive((prev) => ({
          ...prev,
          wiresConnected: {
            ...prev.wiresConnected,
            resistorToMeter: !prev.wiresConnected.resistorToMeter,
          },
          switchClosed: true,
        }));
        break;
      case 'ai_computational_bench':
        if (firstVar) {
          const cur = params[firstVar.key] ?? firstVar.defaultValue;
          const next =
            cur + firstVar.step <= firstVar.max
              ? Number((cur + firstVar.step).toFixed(3))
              : firstVar.min;
          onChangeParams({ [firstVar.key]: next });
        }
        break;
      default:
        onUpdateInteractive((prev) => ({ ...prev, motorRunning: !prev.motorRunning }));
        break;
    }
  };

  const handleSecondaryUniversalAction = () => {
    if (spec.archetype === 'physics_pendulum' || spec.archetype === 'physics_mechanics_track') {
      onUpdateInteractive((prev) => ({
        ...prev,
        stopwatchRunning: !prev.stopwatchRunning,
        pendulumReleased: true,
      }));
    } else if (spec.archetype === 'electronics_circuit_bench') {
      onUpdateInteractive((prev) => ({ ...prev, switchClosed: !prev.switchClosed }));
    } else if (firstVar) {
      const mid = Number(((firstVar.min + firstVar.max) / 2).toFixed(3));
      const cur = params[firstVar.key] ?? firstVar.defaultValue;
      const target = Math.abs(cur - mid) < firstVar.step ? firstVar.max : mid;
      onChangeParams({ [firstVar.key]: target });
    }
  };

  return (
    <div
      data-testid="universal-interactive-panel"
      className="rounded-2xl border border-emerald-600/25 bg-emerald-500/5 p-3 space-y-2 text-xs"
    >
      <div className="flex items-center justify-between gap-2 font-extrabold text-[#14543D]">
        <span className="truncate">{experiment.title} — Interactive Rig</span>
        <span className="font-mono text-[10px] uppercase opacity-80">
          {simulation.primaryMetricValue} {simulation.primaryMetricUnit}
        </span>
      </div>
      <p className="text-[11px] opacity-80 leading-snug">{spec.interactionInstruction}</p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-testid="universal-primary-action-btn"
          onClick={handlePrimaryUniversalAction}
          className="px-2.5 py-1.5 rounded-xl bg-[#14543D] text-white font-bold cursor-pointer"
        >
          {spec.primaryActionLabel}
        </button>
        <button
          type="button"
          data-testid="universal-secondary-action-btn"
          onClick={handleSecondaryUniversalAction}
          className="px-2.5 py-1.5 rounded-xl bg-slate-900 text-white font-bold cursor-pointer"
        >
          {spec.secondaryActionLabel}
        </button>
      </div>
    </div>
  );
};

'use client';

/**
 * XPEDITION Phase 2D.2 — Interactive Deterministic Math Graphs & Statistical Charts
 *
 * Powered by `lib/visualEngine/mathSampler.ts` (backed by `lib/xira/reason/mathEngine.ts`).
 * Strictly deterministic calculations — ZERO eval() or arbitrary script execution.
 * Renders cleanly inside the existing Smart Board container.
 */

import React, { useMemo, useState } from 'react';
import {
  computeConfusionMetrics,
  computeOlsRegression,
  sampleMathFunctionFamily,
  sampleProbabilityDistribution,
} from '@/lib/visualEngine/mathSampler';
import type {
  InteractiveChartSpecData,
  MathGraphSpecData,
  VisualNumericParameter,
} from '@/lib/visualEngine/types';
import { KaTeXRenderer } from '@/components/learning-objects/KaTeXRenderer';

const SERIES_COLORS: Record<string, string> = {
  cyan: '#38BDF8',
  violet: '#A78BFA',
  emerald: '#34D399',
  amber: '#FBBF24',
};

export function InteractiveMathGraphView({
  data,
  numericParameters,
  activeHighlightLabel,
}: {
  data: MathGraphSpecData;
  numericParameters?: Record<string, VisualNumericParameter>;
  activeHighlightLabel?: string;
}) {
  const initialValues = useMemo(() => {
    const out: Record<string, number> = { ...(data.params || {}) };
    if (numericParameters) {
      for (const [k, def] of Object.entries(numericParameters)) {
        if (out[k] === undefined) out[k] = def.value;
      }
    }
    return out;
  }, [data.params, numericParameters]);

  const [paramValues, setParamValues] = useState<Record<string, number>>(initialValues);
  const [showDeriv, setShowDeriv] = useState<boolean>(Boolean(data.showDerivative));

  const sampled = useMemo(() => {
    if (!data.functionFamily) return null;
    return sampleMathFunctionFamily({
      family: data.functionFamily,
      xRange: data.xRange,
      values: paramValues,
      showDerivative: showDeriv,
      showGradientSteps: data.showGradientSteps,
      expression: data.expression,
    });
  }, [data.functionFamily, data.xRange, data.showGradientSteps, data.expression, paramValues, showDeriv]);

  const activeSeries = sampled ? sampled.series : data.series;
  const activeAnnotations = sampled ? sampled.annotations : data.annotations || [];
  const equationLatex = sampled ? sampled.equationLatex : data.equationLatex;

  const [xMin, xMax] = data.xRange;
  const [yMin, yMax] = data.yRange;
  const width = 560;
  const height = 240;
  const pad = { l: 46, r: 20, t: 18, b: 36 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;

  const toX = (x: number) => pad.l + ((x - xMin) / Math.max(0.0001, xMax - xMin)) * plotW;
  const toY = (y: number) =>
    pad.t + (1 - (Math.max(yMin, Math.min(yMax, y)) - yMin) / Math.max(0.0001, yMax - yMin)) * plotH;

  const zeroX = xMin <= 0 && xMax >= 0 ? toX(0) : null;
  const zeroY = yMin <= 0 && yMax >= 0 ? toY(0) : null;
  const paramEntries = numericParameters ? Object.entries(numericParameters) : [];

  return (
    <div className="space-y-2.5" data-testid="interactive-math-graph">
      {equationLatex && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/20 bg-[#08152F]/90 px-3 py-1.5 text-cyan-100">
          <div className="text-xs">
            <KaTeXRenderer math={equationLatex} />
          </div>
          {(data.functionFamily === 'quadratic' || data.functionFamily === 'polynomial') && (
            <button
              type="button"
              onClick={() => setShowDeriv((s) => !s)}
              className={`rounded-lg border px-2 py-0.5 font-mono text-[9.5px] uppercase cursor-pointer ${
                showDeriv
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-white/[0.04] text-slate-300'
              }`}
            >
              {showDeriv ? "Hide f'(x)" : "Show f'(x)"}
            </button>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto max-h-[245px] rounded-xl bg-[#050C1F]/90 border border-white/10"
        role="img"
        aria-label={`Mathematical graph of ${data.yLabel} versus ${data.xLabel}`}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const gx = pad.l + t * plotW;
          const gy = pad.t + t * plotH;
          return (
            <g key={t}>
              <line x1={gx} y1={pad.t} x2={gx} y2={height - pad.b} stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
              <line x1={pad.l} y1={gy} x2={width - pad.r} y2={gy} stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
            </g>
          );
        })}

        {zeroX !== null && <line x1={zeroX} y1={pad.t} x2={zeroX} y2={height - pad.b} stroke="rgba(226,232,240,0.45)" strokeWidth="1.2" />}
        {zeroY !== null && <line x1={pad.l} y1={zeroY} x2={width - pad.r} y2={zeroY} stroke="rgba(226,232,240,0.45)" strokeWidth="1.2" />}

        {activeSeries.map((s, idx) => {
          const color = SERIES_COLORS[s.accent || 'cyan'] || '#38BDF8';
          const isHighlighted = !activeHighlightLabel || activeHighlightLabel === s.label;
          const isTrajectory = s.label.toLowerCase().includes('trajectory');
          const dPath = s.points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.x).toFixed(1)} ${toY(pt.y).toFixed(1)}`).join(' ');
          return (
            <g key={`${s.label}-${idx}`} opacity={isHighlighted ? 1 : 0.35}>
              <path
                d={dPath}
                fill="none"
                stroke={color}
                strokeWidth={isHighlighted ? 2.6 : 1.8}
                strokeDasharray={isTrajectory ? '4 3' : undefined}
              />
              {isTrajectory &&
                s.points.map((pt, j) => (
                  <circle key={j} cx={toX(pt.x)} cy={toY(pt.y)} r={j === s.points.length - 1 ? 4.5 : 3} fill={color} />
                ))}
            </g>
          );
        })}

        {activeAnnotations.map((a, idx) => (
          <g key={`${a.label}-${idx}`}>
            <circle cx={toX(a.x)} cy={toY(a.y)} r="4" fill="#FBBF24" stroke="#020617" strokeWidth="1.5" />
            <text
              x={Math.min(width - 96, Math.max(pad.l + 6, toX(a.x) + 7))}
              y={Math.max(pad.t + 12, toY(a.y) - 6)}
              fill="#FDE68A"
              fontSize="9.5"
              fontFamily="monospace"
            >
              {a.label}
            </text>
          </g>
        ))}

        <text x={width / 2} y={height - 8} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
          {data.xLabel} [{xMin}, {xMax}]
        </text>
        <text x={14} y={height / 2} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace" transform={`rotate(-90 14 ${height / 2})`}>
          {data.yLabel}
        </text>
      </svg>

      {paramEntries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#071128]/90 p-2.5">
          {paramEntries.map(([key, def]) => {
            const current = paramValues[key] ?? def.value;
            return (
              <label key={key} className="block space-y-1 text-[10.5px]">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="font-semibold text-cyan-200">{def.label}</span>
                  <span className="font-mono text-white">
                    {current}
                    {def.unit ? ` ${def.unit}` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={def.min}
                  max={def.max}
                  step={def.step}
                  value={current}
                  onChange={(e) => setParamValues((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex flex-wrap gap-3 text-slate-300">
          {activeSeries.map((s, idx) => (
            <span key={`${s.label}-${idx}`} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: SERIES_COLORS[s.accent || 'cyan'] || '#38BDF8' }} />
              {s.label}
            </span>
          ))}
        </div>
        {sampled && sampled.keyReadouts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {sampled.keyReadouts.map((r) => (
              <span key={r.label} className="rounded-md border border-cyan-400/20 bg-cyan-500/10 px-2 py-0.5 font-mono text-[9.5px] text-cyan-100">
                {r.label}: <strong className="text-white">{r.value}</strong>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function InteractiveChartView({
  data,
  numericParameters,
}: {
  data: InteractiveChartSpecData;
  numericParameters?: Record<string, VisualNumericParameter>;
}) {
  const [distParams, setDistParams] = useState<Record<string, number>>(data.distributionParams || {});
  const [cm, setCm] = useState(
    data.confusionMatrix || { tp: 42, fp: 8, fn: 6, tn: 44, positiveLabel: 'Positive', negativeLabel: 'Negative' }
  );

  if (data.chartType === 'confusion_matrix') {
    const m = computeConfusionMetrics(cm);
    const cells: Array<{ key: 'tp' | 'fp' | 'fn' | 'tn'; title: string; color: string; val: number }> = [
      { key: 'tp', title: `TP (Actual ${cm.positiveLabel}, Pred ${cm.positiveLabel})`, color: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-100', val: cm.tp },
      { key: 'fn', title: `FN (Actual ${cm.positiveLabel}, Pred ${cm.negativeLabel})`, color: 'border-rose-400/45 bg-rose-500/15 text-rose-100', val: cm.fn },
      { key: 'fp', title: `FP (Actual ${cm.negativeLabel}, Pred ${cm.positiveLabel})`, color: 'border-amber-400/45 bg-amber-500/15 text-amber-100', val: cm.fp },
      { key: 'tn', title: `TN (Actual ${cm.negativeLabel}, Pred ${cm.negativeLabel})`, color: 'border-cyan-400/45 bg-cyan-500/15 text-cyan-100', val: cm.tn },
    ];
    return (
      <div className="space-y-3" data-testid="interactive-confusion-matrix">
        <div className="grid grid-cols-2 gap-2.5">
          {cells.map((c) => (
            <div key={c.key} className={`rounded-xl border p-3 ${c.color}`}>
              <div className="text-[10px] font-semibold opacity-90">{c.title}</div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-mono text-xl font-black text-white">{c.val}</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={c.val}
                  aria-label={c.title}
                  onChange={(e) => setCm((prev) => ({ ...prev, [c.key]: Number(e.target.value) }))}
                  className="w-24 accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          {[
            ['Accuracy', `${(m.accuracy * 100).toFixed(1)}%`],
            ['Precision', `${(m.precision * 100).toFixed(1)}%`],
            ['Recall', `${(m.recall * 100).toFixed(1)}%`],
            ['F1 Score', m.f1.toFixed(3)],
          ].map(([lbl, val]) => (
            <div key={lbl} className="rounded-lg border border-white/10 bg-[#07122B] px-2.5 py-1.5">
              <div className="text-[9.5px] font-mono uppercase text-slate-400">{lbl}</div>
              <div className="font-mono text-sm font-bold text-cyan-200">{val}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (data.chartType === 'scatter_regression') {
    const pts = data.points || [];
    const ols = computeOlsRegression(pts);
    const minX = Math.min(...pts.map((p) => p.x), 0);
    const maxX = Math.max(...pts.map((p) => p.x), 10);
    const minY = Math.min(...pts.map((p) => p.y), 0);
    const maxY = Math.max(...pts.map((p) => p.y), 100);
    const W = 540;
    const H = 220;
    const pad = { l: 42, r: 18, t: 16, b: 32 };
    const sx = (x: number) => pad.l + ((x - minX) / Math.max(0.01, maxX - minX)) * (W - pad.l - pad.r);
    const sy = (y: number) => pad.t + (1 - (y - minY) / Math.max(0.01, maxY - minY)) * (H - pad.t - pad.b);

    return (
      <div className="space-y-2.5" data-testid="interactive-scatter-regression">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[225px] rounded-xl border border-white/10 bg-[#050C1F]/90" role="img" aria-label="Scatter plot with OLS regression line">
          <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke="rgba(226,232,240,0.4)" />
          <line x1={pad.l} y1={pad.t} x2={pad.l} y2={H - pad.b} stroke="rgba(226,232,240,0.4)" />
          {ols && (
            <line
              x1={sx(ols.linePoints[0].x)}
              y1={sy(ols.linePoints[0].y)}
              x2={sx(ols.linePoints[1].x)}
              y2={sy(ols.linePoints[1].y)}
              stroke="#FBBF24"
              strokeWidth="2.5"
            />
          )}
          {pts.map((p, idx) => (
            <circle key={idx} cx={sx(p.x)} cy={sy(p.y)} r="4.5" fill="#38BDF8" stroke="#020617" strokeWidth="1.2" />
          ))}
          <text x={W / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
            {data.xLabel}
          </text>
        </svg>
        {ols && (
          <div className="flex flex-wrap gap-2 text-[10px] font-mono">
            <span className="rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-amber-200">
              ŷ = {ols.slope}x + {ols.intercept}
            </span>
            <span className="rounded-md border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">
              R² = {ols.rSquared}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Bar, Line, or Probability Distributions
  const isProb =
    data.chartType === 'probability_normal' ||
    data.chartType === 'probability_binomial' ||
    data.chartType === 'probability_poisson';

  const probSample = isProb ? sampleProbabilityDistribution(data.chartType as any, distParams) : null;
  const labels = probSample ? probSample.labels : data.categories || [];
  const values = probSample ? probSample.values : data.values || [];
  const maxVal = Math.max(0.01, ...values.map((v) => Math.abs(v)));
  const W = 540;
  const H = 215;
  const pad = { l: 40, r: 16, t: 18, b: 34 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const barW = Math.max(8, plotW / Math.max(1, values.length) - 4);

  return (
    <div className="space-y-2.5" data-testid="interactive-bar-prob-chart">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[220px] rounded-xl border border-white/10 bg-[#050C1F]/90" role="img" aria-label={`Chart of ${data.yLabel} by ${data.xLabel}`}>
        <line x1={pad.l} y1={H - pad.b} x2={W - pad.r} y2={H - pad.b} stroke="rgba(226,232,240,0.4)" />
        {data.chartType === 'line' ? (
          <path
            d={values
              .map((v, i) => {
                const x = pad.l + (i / Math.max(1, values.length - 1)) * plotW;
                const y = pad.t + (1 - Math.max(0, v) / maxVal) * plotH;
                return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
              })
              .join(' ')}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.6"
          />
        ) : (
          values.map((v, i) => {
            const x = pad.l + (i * plotW) / Math.max(1, values.length) + 2;
            const h = (Math.max(0, v) / maxVal) * plotH;
            const y = H - pad.b - h;
            return (
              <g key={`${labels[i]}-${i}`}>
                <rect x={x} y={y} width={barW} height={Math.max(1, h)} rx="3" fill="#38BDF8" fillOpacity="0.72" stroke="#7DD3FC" strokeWidth="0.8" />
                {values.length <= 14 || i % 3 === 0 ? (
                  <text x={x + barW / 2} y={H - 14} textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                    {String(labels[i] ?? '').slice(0, 7)}
                  </text>
                ) : null}
              </g>
            );
          })
        )}
      </svg>

      {isProb && numericParameters && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#071128]/90 p-2.5">
          {Object.entries(numericParameters).map(([key, def]) => {
            const val = distParams[key] ?? def.value;
            return (
              <label key={key} className="block space-y-1 text-[10.5px]">
                <div className="flex justify-between text-slate-300">
                  <span className="font-semibold text-cyan-200">{def.label}</span>
                  <span className="font-mono text-white">{val}</span>
                </div>
                <input
                  type="range"
                  min={def.min}
                  max={def.max}
                  step={def.step}
                  value={val}
                  onChange={(e) => setDistParams((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      )}

      {probSample && (
        <div className="flex flex-wrap gap-2 font-mono text-[10px] text-cyan-100">
          <span className="rounded-md border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5">Mean μ = {probSample.mean}</span>
          <span className="rounded-md border border-violet-400/25 bg-violet-500/10 px-2 py-0.5">Std Dev σ = {probSample.stdDev}</span>
        </div>
      )}
    </div>
  );
}

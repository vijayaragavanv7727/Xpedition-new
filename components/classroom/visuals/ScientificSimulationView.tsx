'use client';

/**
 * XPEDITION Phase 2D.3 — Deterministic Educational Scientific & CS Simulations
 *
 * Covers Computer Science, AI, Physics, Chemistry, Biology, and Engineering
 * through safe, predefined mathematical/algorithmic models (ZERO arbitrary AI
 * code execution, respects prefers-reduced-motion, pauses when tab is hidden).
 */

import React, { useEffect, useMemo, useState } from 'react';
import type { ScientificSimulationSpecData, VisualNumericParameter } from '@/lib/visualEngine/types';

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

const SORT_BASE = [42, 17, 68, 29, 85, 11, 54, 33];

function computeBubbleSortStates(arr: number[]): Array<{ arr: number[]; compare: [number, number] | null; sortedFrom: number; note: string }> {
  const a = [...arr];
  const states: Array<{ arr: number[]; compare: [number, number] | null; sortedFrom: number; note: string }> = [
    { arr: [...a], compare: null, sortedFrom: a.length, note: 'Initial unsorted array.' },
  ];
  for (let i = 0; i < a.length - 1 && states.length < 18; i++) {
    for (let j = 0; j < a.length - 1 - i && states.length < 18; j++) {
      const swap = a[j] > a[j + 1];
      if (swap) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
      }
      states.push({
        arr: [...a],
        compare: [j, j + 1],
        sortedFrom: a.length - i,
        note: swap ? `Swapped index ${j} & ${j + 1}` : `Kept index ${j} ≤ ${j + 1}`,
      });
    }
  }
  return states;
}

const SORTED_SEARCH_ARR = [8, 15, 23, 31, 42, 56, 64, 77, 89, 94];

function computeBinarySearchTrace(target: number) {
  let low = 0;
  let high = SORTED_SEARCH_ARR.length - 1;
  const steps: Array<{ low: number; mid: number; high: number; verdict: string }> = [];
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const val = SORTED_SEARCH_ARR[mid];
    if (val === target) {
      steps.push({ low, mid, high, verdict: `Found ${target} at index ${mid}` });
      break;
    } else if (val < target) {
      steps.push({ low, mid, high, verdict: `${val} < ${target} → move low = ${mid + 1}` });
      low = mid + 1;
    } else {
      steps.push({ low, mid, high, verdict: `${val} > ${target} → move high = ${mid - 1}` });
      high = mid - 1;
    }
  }
  if (steps.length === 0 || !steps[steps.length - 1].verdict.startsWith('Found')) {
    steps.push({ low, mid: -1, high, verdict: `${target} not present (interval empty)` });
  }
  return steps;
}

const GRAPH_NODES = [
  { id: 'A', x: 260, y: 28 },
  { id: 'B', x: 145, y: 88 },
  { id: 'C', x: 375, y: 88 },
  { id: 'D', x: 85, y: 158 },
  { id: 'E', x: 205, y: 158 },
  { id: 'F', x: 315, y: 158 },
  { id: 'G', x: 435, y: 158 },
];
const GRAPH_EDGES: Array<[string, string]> = [
  ['A', 'B'], ['A', 'C'], ['B', 'D'], ['B', 'E'], ['C', 'F'], ['C', 'G'],
];
const BFS_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const DFS_ORDER = ['A', 'B', 'D', 'E', 'C', 'F', 'G'];

export function ScientificSimulationView({
  data,
  numericParameters,
  reducedMotion = false,
}: {
  data: ScientificSimulationSpecData;
  numericParameters?: Record<string, VisualNumericParameter>;
  reducedMotion?: boolean;
}) {
  const [params, setParams] = useState<Record<string, number>>(() => ({
    ...(data.initialParams || {}),
    ...(numericParameters
      ? Object.fromEntries(Object.entries(numericParameters).map(([k, v]) => [k, data.initialParams?.[k] ?? v.value]))
      : {}),
  }));
  const [playing, setPlaying] = useState(false);
  const [phaseTick, setPhaseTick] = useState(0);
  const [stackItems, setStackItems] = useState<number[]>([10, 20, 30]);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion || tabHidden) return;
    const id = window.setInterval(() => {
      setPhaseTick((t) => (t + 1) % 360);
    }, 120);
    return () => window.clearInterval(id);
  }, [playing, reducedMotion, tabHidden]);

  const sortStates = useMemo(() => computeBubbleSortStates(SORT_BASE), []);
  const paramEntries = numericParameters ? Object.entries(numericParameters) : [];

  const renderCanvas = () => {
    switch (data.preset) {
      case 'cs_sorting': {
        const idx = clamp(Math.round(params.step ?? 0), 0, sortStates.length - 1);
        const st = sortStates[idx];
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 185" className="w-full h-auto max-h-[195px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Sorting bars visualization">
              {st.arr.map((val, i) => {
                const isComp = st.compare && (st.compare[0] === i || st.compare[1] === i);
                const isLocked = i >= st.sortedFrom;
                const h = (val / 95) * 125;
                const x = 32 + i * 58;
                return (
                  <g key={i}>
                    <rect
                      x={x}
                      y={150 - h}
                      width="42"
                      height={h}
                      rx="6"
                      fill={isComp ? '#FBBF24' : isLocked ? '#34D399' : '#38BDF8'}
                      fillOpacity="0.82"
                    />
                    <text x={x + 21} y={168} textAnchor="middle" fill="#E2E8F0" fontSize="11" fontFamily="monospace">
                      {val}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="text-[11px] font-mono text-amber-200">{st.note}</div>
          </div>
        );
      }

      case 'cs_binary_search': {
        const target = Math.round(params.target ?? 42);
        const trace = computeBinarySearchTrace(target);
        const last = trace[trace.length - 1];
        return (
          <div className="space-y-2.5">
            <div className="flex flex-wrap justify-center gap-1.5">
              {SORTED_SEARCH_ARR.map((val, idx) => {
                const isMid = idx === last.mid;
                const inRange = idx >= last.low && idx <= last.high;
                return (
                  <div
                    key={idx}
                    className={`w-11 rounded-xl border px-1.5 py-2 text-center font-mono ${
                      isMid
                        ? 'border-emerald-400 bg-emerald-500/20 text-white font-black'
                        : inRange
                        ? 'border-cyan-400/50 bg-cyan-500/10 text-cyan-100'
                        : 'border-white/10 bg-white/[0.02] text-slate-500 opacity-50'
                    }`}
                  >
                    <div className="text-[9px] text-slate-400">[{idx}]</div>
                    <div className="text-xs">{val}</div>
                  </div>
                );
              })}
            </div>
            <div className="space-y-1 rounded-xl border border-white/10 bg-[#071128] p-2 font-mono text-[10px] text-slate-200">
              {trace.map((t, i) => (
                <div key={i}>
                  Step {i + 1}: low={t.low}, high={t.high} → <span className="text-cyan-200">{t.verdict}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'cs_stack_queue': {
        const isQueue = Math.round(params.mode ?? 0) === 1;
        const pushNext = () => setStackItems((prev) => (prev.length >= 6 ? prev : [...prev, (prev[prev.length - 1] ?? 0) + 10]));
        const popItem = () => setStackItems((prev) => (prev.length === 0 ? prev : isQueue ? prev.slice(1) : prev.slice(0, -1)));
        return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-cyan-200">
                Mode: {isQueue ? 'QUEUE (FIFO — First In, First Out)' : 'STACK (LIFO — Last In, First Out)'}
              </span>
              <div className="flex gap-1.5">
                <button type="button" onClick={pushNext} className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-100 cursor-pointer">
                  {isQueue ? 'Enqueue' : 'Push'}
                </button>
                <button type="button" onClick={popItem} className="rounded-lg border border-rose-400/40 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-100 cursor-pointer">
                  {isQueue ? 'Dequeue' : 'Pop'}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-center gap-2 min-h-[76px] rounded-xl border border-white/10 bg-[#050C1F] p-3">
              {stackItems.length === 0 ? (
                <span className="text-xs text-slate-400">Empty structure</span>
              ) : (
                stackItems.map((v, i) => (
                  <div
                    key={`${v}-${i}`}
                    className={`rounded-xl border px-3 py-2 font-mono text-xs font-bold ${
                      (isQueue && i === 0) || (!isQueue && i === stackItems.length - 1)
                        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                        : 'border-cyan-400/35 bg-cyan-500/10 text-white'
                    }`}
                  >
                    {v}
                  </div>
                ))
              )}
            </div>
          </div>
        );
      }

      case 'cs_graph_traversal': {
        const isDfs = Math.round(params.mode ?? 0) === 1;
        const stepCount = clamp(Math.round(params.step ?? 1), 1, 7);
        const order = isDfs ? DFS_ORDER : BFS_ORDER;
        const visited = new Set(order.slice(0, stepCount));
        const active = order[stepCount - 1];
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 190" className="w-full h-auto max-h-[195px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Graph traversal visualization">
              {GRAPH_EDGES.map(([u, v]) => {
                const a = GRAPH_NODES.find((n) => n.id === u)!;
                const b = GRAPH_NODES.find((n) => n.id === v)!;
                return <line key={`${u}-${v}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="rgba(148,163,184,0.35)" strokeWidth="2" />;
              })}
              {GRAPH_NODES.map((n) => {
                const isAct = n.id === active;
                const isVis = visited.has(n.id);
                return (
                  <g key={n.id}>
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r="18"
                      fill={isAct ? '#F59E0B' : isVis ? '#0284C7' : '#0F172A'}
                      stroke={isAct ? '#FEF08A' : isVis ? '#7DD3FC' : '#475569'}
                      strokeWidth="2.2"
                    />
                    <text x={n.x} y={n.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                      {n.id}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="font-mono text-[10.5px] text-cyan-200">
              {isDfs ? 'DFS (Stack)' : 'BFS (Queue)'} Visited: {order.slice(0, stepCount).join(' → ')}
            </div>
          </div>
        );
      }

      case 'cs_neural_forward':
      case 'cs_gradient_descent': {
        const w1 = params.w1 ?? 1.2;
        const w2 = params.w2 ?? -0.8;
        const bias = params.bias ?? 0.2;
        const x1 = 1.0;
        const x2 = 0.5;
        const z = w1 * x1 + w2 * x2 + bias;
        const sig = 1 / (1 + Math.exp(-z));
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 175" className="w-full h-auto max-h-[180px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Single neuron forward pass">
              <line x1="90" y1="50" x2="255" y2="88" stroke="#38BDF8" strokeWidth="2.2" />
              <line x1="90" y1="126" x2="255" y2="88" stroke="#A78BFA" strokeWidth="2.2" />
              <line x1="295" y1="88" x2="430" y2="88" stroke="#34D399" strokeWidth="2.5" />
              <circle cx="70" cy="50" r="22" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="2" />
              <text x="70" y="54" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="monospace">x₁=1.0</text>
              <circle cx="70" cy="126" r="22" fill="#3B0764" stroke="#A78BFA" strokeWidth="2" />
              <text x="70" y="130" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="monospace">x₂=0.5</text>
              <text x="172" y="58" fill="#BAE6FD" fontSize="10" fontFamily="monospace">w₁={round2(w1)}</text>
              <text x="172" y="122" fill="#DDD6FE" fontSize="10" fontFamily="monospace">w₂={round2(w2)}</text>
              <circle cx="275" cy="88" r="28" fill="#1E293B" stroke="#FBBF24" strokeWidth="2.2" />
              <text x="275" y="85" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="monospace">Σ + b</text>
              <text x="275" y="100" textAnchor="middle" fill="#fff" fontSize="10" fontFamily="monospace">z={round2(z)}</text>
              <rect x="415" y="64" width="84" height="48" rx="12" fill="#064E3B" stroke="#34D399" strokeWidth="2" />
              <text x="457" y="84" textAnchor="middle" fill="#A7F3D0" fontSize="9.5" fontFamily="monospace">σ(z)</text>
              <text x="457" y="101" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700" fontFamily="monospace">{round2(sig)}</text>
            </svg>
          </div>
        );
      }

      case 'physics_projectile': {
        const v0 = clamp(params.velocity ?? 22, 5, 50);
        const rad = (clamp(params.angleDeg ?? 45, 10, 85) * Math.PI) / 180;
        const g = 9.81;
        const tFlight = (2 * v0 * Math.sin(rad)) / g;
        const range = (v0 * v0 * Math.sin(2 * rad)) / g;
        const maxH = (v0 * v0 * Math.sin(rad) ** 2) / (2 * g);
        const pts: string[] = [];
        for (let i = 0; i <= 30; i++) {
          const t = (tFlight * i) / 30;
          const x = v0 * Math.cos(rad) * t;
          const y = v0 * Math.sin(rad) * t - 0.5 * g * t * t;
          const sx = 34 + (x / Math.max(10, range * 1.05)) * 450;
          const sy = 165 - (Math.max(0, y) / Math.max(5, maxH * 1.2)) * 135;
          pts.push(`${i === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`);
        }
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 190" className="w-full h-auto max-h-[195px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Projectile trajectory curve">
              <line x1="26" y1="165" x2="496" y2="165" stroke="rgba(148,163,184,0.45)" strokeWidth="2" />
              <path d={pts.join(' ')} fill="none" stroke="#38BDF8" strokeWidth="2.8" />
              <circle cx={34 + (range / 2 / Math.max(10, range * 1.05)) * 450} cy={165 - (maxH / Math.max(5, maxH * 1.2)) * 135} r="5" fill="#FBBF24" />
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">Range R = {round2(range)} m</span>
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">Max Height = {round2(maxH)} m</span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Flight Time = {round2(tFlight)} s</span>
            </div>
          </div>
        );
      }

      case 'physics_newtons_laws':
      case 'physics_kinematics': {
        const force = params.force ?? 24;
        const mass = Math.max(0.5, params.mass ?? 4);
        const friction = params.friction ?? 4;
        const netF = Math.max(0, force - friction);
        const accel = data.preset === 'physics_kinematics' ? params.accel ?? 2 : netF / mass;
        const v0 = params.v0 ?? 4;
        const t = params.time ?? 5;
        const vFinal = v0 + accel * t;
        const disp = v0 * t + 0.5 * accel * t * t;
        const arrowLen = clamp(force * 2.5, 16, 150);
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 155" className="w-full h-auto max-h-[165px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Force and motion vector diagram">
              <line x1="24" y1="120" x2="496" y2="120" stroke="#475569" strokeWidth="3" />
              <rect x="200" y="64" width="90" height="54" rx="10" fill="#0EA5E9" fillOpacity="0.22" stroke="#38BDF8" strokeWidth="2.2" />
              <text x="245" y="95" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="700" fontFamily="monospace">
                {data.preset === 'physics_kinematics' ? `a=${round2(accel)}` : `m=${mass}kg`}
              </text>
              <line x1="292" y1="90" x2={292 + arrowLen} y2="90" stroke="#34D399" strokeWidth="4" />
              <text x={296 + arrowLen / 2} y="78" textAnchor="middle" fill="#A7F3D0" fontSize="10" fontFamily="monospace">
                F={round2(force)}N
              </text>
              {friction > 0 && data.preset === 'physics_newtons_laws' && (
                <>
                  <line x1="198" y1="106" x2={Math.max(40, 198 - friction * 3)} y2="106" stroke="#FB7185" strokeWidth="3" />
                  <text x="140" y="96" textAnchor="middle" fill="#FECDD3" fontSize="10" fontFamily="monospace">
                    f={round2(friction)}N
                  </text>
                </>
              )}
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              {data.preset === 'physics_newtons_laws' ? (
                <>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">F_net = {round2(netF)} N</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">a = F_net / m = {round2(accel)} m/s²</span>
                </>
              ) : (
                <>
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">v(t) = {round2(vFinal)} m/s</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Δx = {round2(disp)} m</span>
                </>
              )}
            </div>
          </div>
        );
      }

      case 'physics_wave_interference': {
        const f1 = params.freq1 ?? 1.5;
        const f2 = params.freq2 ?? 1.5;
        const phi = ((params.phaseDeg ?? 0) * Math.PI) / 180;
        const shift = reducedMotion ? 0 : (phaseTick * Math.PI) / 24;
        const buildPath = (fn: (x: number) => number, baseY: number, scaleY: number) => {
          const pts: string[] = [];
          for (let i = 0; i <= 80; i++) {
            const xNorm = (i / 80) * 2 * Math.PI;
            const px = 24 + (i / 80) * 472;
            const py = baseY - fn(xNorm) * scaleY;
            pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
          }
          return pts.join(' ');
        };
        const p1 = buildPath((x) => Math.sin(f1 * x + shift), 50, 22);
        const p2 = buildPath((x) => Math.sin(f2 * x + phi + shift), 100, 22);
        const pSum = buildPath((x) => Math.sin(f1 * x + shift) + Math.sin(f2 * x + phi + shift), 158, 18);
        return (
          <div className="space-y-1.5">
            <svg viewBox="0 0 520 198" className="w-full h-auto max-h-[205px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Wave interference superposition">
              <path d={p1} fill="none" stroke="#38BDF8" strokeWidth="1.8" />
              <path d={p2} fill="none" stroke="#A78BFA" strokeWidth="1.8" />
              <path d={pSum} fill="none" stroke="#34D399" strokeWidth="2.8" />
              <text x="32" y="20" fill="#BAE6FD" fontSize="9.5" fontFamily="monospace">Wave 1</text>
              <text x="110" y="20" fill="#DDD6FE" fontSize="9.5" fontFamily="monospace">Wave 2 (φ={params.phaseDeg ?? 0}°)</text>
              <text x="275" y="20" fill="#A7F3D0" fontSize="9.5" fontFamily="monospace">Superposition Sum</text>
            </svg>
          </div>
        );
      }

      case 'physics_pendulum': {
        const L = clamp(params.length ?? 2, 0.5, 6);
        const g = clamp(params.gravity ?? 9.81, 1, 30);
        const maxDeg = clamp(params.maxAngleDeg ?? 25, 5, 45);
        const period = 2 * Math.PI * Math.sqrt(L / g);
        const theta = ((maxDeg * Math.PI) / 180) * Math.cos((phaseTick * 0.25) * (reducedMotion ? 0 : 1));
        const rodPx = 55 + L * 18;
        const bobX = 260 + Math.sin(theta) * rodPx;
        const bobY = 26 + Math.cos(theta) * rodPx;
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 185" className="w-full h-auto max-h-[190px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Simple pendulum oscillation">
              <line x1="180" y1="26" x2="340" y2="26" stroke="#64748B" strokeWidth="4" />
              <line x1="260" y1="26" x2={bobX} y2={bobY} stroke="#94A3B8" strokeWidth="2.2" />
              <circle cx={bobX} cy={bobY} r="14" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">Period T = 2π√(L/g) = {round2(period)} s</span>
              <span className="rounded bg-violet-500/15 px-2 py-0.5 text-violet-200">Frequency f = {round2(1 / period)} Hz</span>
            </div>
          </div>
        );
      }

      case 'physics_circuit_ohm':
      case 'eng_electrical_power': {
        const V = clamp(params.voltage ?? 12, 1, 48);
        const R = Math.max(0.5, params.resistance ?? 6);
        const I = V / R;
        const P = V * I;
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 170" className="w-full h-auto max-h-[175px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Ohm law DC circuit">
              <rect x="85" y="34" width="350" height="104" rx="14" fill="none" stroke="#38BDF8" strokeWidth="3" strokeDasharray={reducedMotion ? undefined : '8 6'} strokeDashoffset={reducedMotion ? 0 : -(phaseTick * Math.max(1, I))} />
              <rect x="48" y="64" width="76" height="44" rx="10" fill="#1E293B" stroke="#FBBF24" strokeWidth="2" />
              <text x="86" y="90" textAnchor="middle" fill="#FDE68A" fontSize="11" fontWeight="700" fontFamily="monospace">{V} V</text>
              <rect x="394" y="64" width="84" height="44" rx="10" fill="#1E293B" stroke="#A78BFA" strokeWidth="2" />
              <text x="436" y="90" textAnchor="middle" fill="#DDD6FE" fontSize="11" fontWeight="700" fontFamily="monospace">{R} Ω</text>
              <text x="260" y="90" textAnchor="middle" fill="#A7F3D0" fontSize="12" fontWeight="700" fontFamily="monospace">I = {round2(I)} A</text>
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Current I = V/R = {round2(I)} A</span>
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">Power P = V·I = {round2(P)} W</span>
            </div>
          </div>
        );
      }

      case 'eng_gear_torque': {
        const n1 = Math.max(6, params.inputTeeth ?? 12);
        const n2 = Math.max(6, params.outputTeeth ?? 36);
        const t1 = params.inputTorque ?? 10;
        const ratio = n2 / n1;
        const t2 = t1 * ratio;
        const a1 = reducedMotion ? 0 : phaseTick * 6;
        const a2 = reducedMotion ? 0 : -a1 / ratio;
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 175" className="w-full h-auto max-h-[180px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Meshing gear ratio diagram">
              <g transform={`translate(175 88) rotate(${a1})`}>
                <circle r="34" fill="#0EA5E9" fillOpacity="0.2" stroke="#38BDF8" strokeWidth="4" strokeDasharray="8 5" />
                <line x1="-22" y1="0" x2="22" y2="0" stroke="#7DD3FC" strokeWidth="2" />
              </g>
              <g transform={`translate(305 88) rotate(${a2})`}>
                <circle r="54" fill="#8B5CF6" fillOpacity="0.2" stroke="#A78BFA" strokeWidth="5" strokeDasharray="10 6" />
                <line x1="-36" y1="0" x2="36" y2="0" stroke="#DDD6FE" strokeWidth="2" />
              </g>
              <text x="175" y="158" textAnchor="middle" fill="#BAE6FD" fontSize="10" fontFamily="monospace">Driver N₁={n1}</text>
              <text x="305" y="158" textAnchor="middle" fill="#DDD6FE" fontSize="10" fontFamily="monospace">Driven N₂={n2}</text>
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">Gear Ratio = {round2(ratio)}:1</span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Output Torque τ₂ = {round2(t2)} N·m</span>
              <span className="rounded bg-violet-500/15 px-2 py-0.5 text-violet-200">Speed Ratio ω₂/ω₁ = {round2(1 / ratio)}×</span>
            </div>
          </div>
        );
      }

      case 'physics_em_induction': {
        const turns = clamp(Math.round(params.coilTurns ?? 6), 2, 12);
        const speed = clamp(params.magnetSpeed ?? 5, 0, 10);
        const fieldB = clamp(params.fieldStrength ?? 1.2, 0.4, 2.5);
        const osc = reducedMotion ? 0.5 : Math.sin(phaseTick * 0.16);
        const velFactor = reducedMotion ? 1 : Math.cos(phaseTick * 0.16);
        const magnetX = 68 + osc * 34;
        const inducedEmf = round2(turns * fieldB * speed * 0.25 * (playing && !reducedMotion ? velFactor : 1));
        const needleDeg = clamp(inducedEmf * 2.2, -55, 55);
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 190" className="w-full h-auto max-h-[198px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Faraday electromagnetic induction simulator">
              {/* Magnetic flux lines */}
              <ellipse cx={magnetX + 60} cy="96" rx="95" ry="42" fill="none" stroke="#38BDF8" strokeOpacity="0.32" strokeDasharray="5 4" strokeWidth="1.5" />
              <ellipse cx={magnetX + 60} cy="96" rx="68" ry="25" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeDasharray="4 3" strokeWidth="1.5" />
              {/* Bar Magnet */}
              <rect x={magnetX} y="76" width="52" height="40" rx="5" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.5" />
              <text x={magnetX + 26} y="101" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800">N</text>
              <rect x={magnetX + 52} y="76" width="52" height="40" rx="5" fill="#2563EB" stroke="#93C5FD" strokeWidth="1.5" />
              <text x={magnetX + 78} y="101" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="800">S</text>
              {/* Solenoid Coil */}
              <rect x="218" y="64" width="128" height="64" rx="10" fill="#1E293B" fillOpacity="0.45" stroke="#F59E0B" strokeOpacity="0.4" strokeWidth="1.5" />
              {Array.from({ length: turns }).map((_, i) => {
                const cx = 228 + (i * 108) / Math.max(1, turns - 1);
                return (
                  <ellipse key={i} cx={cx} cy="96" rx="9" ry="30" fill="none" stroke="#FBBF24" strokeWidth="2.6" />
                );
              })}
              <text x="282" y="148" textAnchor="middle" fill="#FDE68A" fontSize="10" fontFamily="monospace">Solenoid (N={turns} turns)</text>
              {/* Wires to Galvanometer */}
              <path d="M 228 126 L 228 164 L 410 164 L 410 128" fill="none" stroke="#34D399" strokeWidth="2" />
              <path d="M 336 126 L 336 154 L 444 154 L 444 128" fill="none" stroke="#34D399" strokeWidth="2" />
              {/* Galvanometer */}
              <circle cx="427" cy="92" r="36" fill="#0F172A" stroke="#34D399" strokeWidth="2.4" />
              <text x="427" y="72" textAnchor="middle" fill="#A7F3D0" fontSize="9.5" fontFamily="monospace">EMF (V)</text>
              <g transform={`translate(427 98) rotate(${needleDeg})`}>
                <line x1="0" y1="6" x2="0" y2="-26" stroke="#FB7185" strokeWidth="2.6" strokeLinecap="round" />
                <circle cx="0" cy="0" r="3.5" fill="#F8FAFC" />
              </g>
              <text x="427" y="121" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="700" fontFamily="monospace">
                {inducedEmf >= 0 ? `+${inducedEmf}` : inducedEmf} V
              </text>
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">ε = -N·(ΔΦ/Δt) ≈ {Math.abs(inducedEmf)} V</span>
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">Flux Link N·B = {round2(turns * fieldB)}</span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">{speed === 0 ? 'No Motion → Zero EMF' : 'Changing Flux → Current Induced'}</span>
            </div>
          </div>
        );
      }

      case 'bio_photosynthesis': {
        const light = params.lightIntensity ?? 70;
        const co2 = params.co2Level ?? 65;
        const water = params.waterLevel ?? 80;
        const rate = Math.min(light, co2, water);
        const limiting = rate === light ? 'Light' : rate === co2 ? 'CO₂' : 'Water';
        const sunOpacity = clamp(0.25 + light / 120, 0.25, 1);
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 198" className="w-full h-auto max-h-[205px] rounded-xl bg-[#041812] border border-emerald-400/25" role="img" aria-label="Interactive chloroplast photosynthesis diagram">
              {/* Outer Chloroplast Envelope */}
              <rect x="18" y="20" width="484" height="156" rx="44" fill="#072B21" stroke="#34D399" strokeWidth="2.4" />
              <text x="260" y="38" textAnchor="middle" fill="#A7F3D0" fontSize="10" fontWeight="700" fontFamily="monospace">CHLOROPLAST (Rate: {rate}% · Limiting: {limiting})</text>
              {/* Sunlight Rays */}
              <g opacity={sunOpacity}>
                <circle cx="52" cy="48" r="14" fill="#FBBF24" />
                <line x1="66" y1="58" x2="108" y2="82" stroke="#FDE047" strokeWidth="2.6" strokeDasharray="4 3" />
                <text x="52" y="75" textAnchor="middle" fill="#FDE68A" fontSize="9" fontFamily="monospace">Light {light}%</text>
              </g>
              {/* Thylakoid Grana (Light Reactions) */}
              <rect x="92" y="64" width="136" height="88" rx="14" fill="#064E3B" stroke="#10B981" strokeWidth="2" />
              <rect x="112" y="82" width="44" height="12" rx="6" fill="#34D399" fillOpacity="0.85" />
              <rect x="112" y="98" width="44" height="12" rx="6" fill="#34D399" fillOpacity="0.85" />
              <rect x="112" y="114" width="44" height="12" rx="6" fill="#34D399" fillOpacity="0.85" />
              <text x="160" y="77" textAnchor="middle" fill="#ECFDF5" fontSize="9.5" fontWeight="700">Thylakoid (Light Rxn)</text>
              <text x="192" y="102" textAnchor="middle" fill="#7DD3FC" fontSize="9" fontFamily="monospace">H₂O {water}%</text>
              <text x="192" y="118" textAnchor="middle" fill="#6EE7B7" fontSize="9.5" fontWeight="700">→ O₂ ↑</text>
              {/* ATP / NADPH Energy Bridge */}
              <line x1="228" y1="96" x2="294" y2="96" stroke="#FBBF24" strokeWidth="2.6" />
              <text x="261" y="88" textAnchor="middle" fill="#FDE68A" fontSize="9" fontWeight="700" fontFamily="monospace">ATP + NADPH</text>
              <line x1="294" y1="122" x2="228" y2="122" stroke="#94A3B8" strokeWidth="1.6" strokeDasharray="3 3" />
              <text x="261" y="136" textAnchor="middle" fill="#CBD5E1" fontSize="8.5" fontFamily="monospace">ADP + NADP⁺</text>
              {/* Stroma Calvin Cycle */}
              <rect x="296" y="64" width="184" height="88" rx="14" fill="#0F2942" stroke="#38BDF8" strokeWidth="2" />
              <circle cx="388" cy="108" r="24" fill="none" stroke="#7DD3FC" strokeWidth="2.2" strokeDasharray="6 4" />
              <text x="388" y="79" textAnchor="middle" fill="#E0F2FE" fontSize="9.5" fontWeight="700">Stroma (Calvin Cycle)</text>
              <text x="334" y="105" textAnchor="middle" fill="#BAE6FD" fontSize="9" fontFamily="monospace">CO₂</text>
              <text x="334" y="118" textAnchor="middle" fill="#BAE6FD" fontSize="9" fontFamily="monospace">{co2}%</text>
              <text x="444" y="105" textAnchor="middle" fill="#FDE68A" fontSize="9" fontWeight="700">Glucose</text>
              <text x="444" y="118" textAnchor="middle" fill="#FDE68A" fontSize="8.5" fontFamily="monospace">C₆H₁₂O₆</text>
              {/* Rate Bar */}
              <rect x="80" y="160" width="360" height="8" rx="4" fill="#0F172A" />
              <rect x="80" y="160" width={Math.max(8, (rate / 100) * 360)} height="8" rx="4" fill="#34D399" />
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Rate = {rate}%</span>
              <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-200">Limiting Factor: {limiting}</span>
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂</span>
            </div>
          </div>
        );
      }

      case 'bio_blood_circulation': {
        const hr = clamp(params.heartRate ?? 72, 45, 160);
        const sv = clamp(params.strokeVolume ?? 70, 50, 110);
        const coLMin = round2((hr * sv) / 1000);
        const pulseScale = playing && !reducedMotion ? 1 + 0.045 * Math.sin(phaseTick * (hr / 140)) : 1;
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 194" className="w-full h-auto max-h-[200px] rounded-xl bg-[#071022] border border-white/10" role="img" aria-label="Human heart double circulation diagram">
              {/* Lungs (Top) */}
              <rect x="195" y="12" width="130" height="32" rx="12" fill="#0C4A6E" stroke="#38BDF8" strokeWidth="1.8" />
              <text x="260" y="32" textAnchor="middle" fill="#E0F2FE" fontSize="11" fontWeight="700">Lungs (O₂ Exchange)</text>
              {/* Pulmonary Loop Arrows */}
              <path d="M 218 82 C 165 56, 165 28, 195 28" fill="none" stroke="#60A5FA" strokeWidth="3" />
              <path d="M 325 28 C 355 28, 355 56, 302 82" fill="none" stroke="#F87171" strokeWidth="3" />
              <text x="122" y="48" textAnchor="middle" fill="#93C5FD" fontSize="9" fontFamily="monospace">Pulmonary Artery</text>
              <text x="402" y="48" textAnchor="middle" fill="#FCA5A5" fontSize="9" fontFamily="monospace">Pulmonary Vein</text>
              {/* 4-Chamber Heart */}
              <g transform={`translate(260 105) scale(${pulseScale}) translate(-260 -105)`}>
                <rect x="198" y="64" width="60" height="40" rx="8" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="2" />
                <text x="228" y="88" textAnchor="middle" fill="#DBEAFE" fontSize="10" fontWeight="700">Right Atrium</text>
                <rect x="198" y="106" width="60" height="42" rx="8" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="2" />
                <text x="228" y="131" textAnchor="middle" fill="#EFF6FF" fontSize="10" fontWeight="700">Right Ventr.</text>
                <rect x="262" y="64" width="60" height="40" rx="8" fill="#991B1B" stroke="#F87171" strokeWidth="2" />
                <text x="292" y="88" textAnchor="middle" fill="#FEE2E2" fontSize="10" fontWeight="700">Left Atrium</text>
                <rect x="262" y="106" width="60" height="42" rx="8" fill="#DC2626" stroke="#FCA5A5" strokeWidth="2" />
                <text x="292" y="131" textAnchor="middle" fill="#FEF2F2" fontSize="10" fontWeight="700">Left Ventr.</text>
              </g>
              {/* Systemic Body Loop */}
              <path d="M 322 128 C 392 128, 392 172, 330 172" fill="none" stroke="#EF4444" strokeWidth="3" />
              <path d="M 190 172 C 128 172, 128 128, 198 84" fill="none" stroke="#3B82F6" strokeWidth="3" />
              <rect x="190" y="156" width="140" height="28" rx="10" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.6" />
              <text x="260" y="174" textAnchor="middle" fill="#F8FAFC" fontSize="10.5" fontWeight="700">Body Tissues (Systemic)</text>
              <text x="435" y="152" textAnchor="middle" fill="#FCA5A5" fontSize="9" fontFamily="monospace">Aorta (O₂-rich)</text>
              <text x="88" y="152" textAnchor="middle" fill="#93C5FD" fontSize="9" fontFamily="monospace">Vena Cava (CO₂)</text>
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-rose-500/15 px-2 py-0.5 text-rose-200">Heart Rate = {hr} bpm</span>
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">Stroke Vol = {sv} mL</span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Cardiac Output = {coLMin} L/min</span>
            </div>
          </div>
        );
      }

      case 'chem_molecular_bonding': {
        const enA = params.enA ?? 2.1;
        const enB = params.enB ?? 3.5;
        const diff = Math.abs(enB - enA);
        const bondType = diff < 0.4 ? 'Nonpolar Covalent' : diff <= 1.7 ? 'Polar Covalent' : 'Ionic Transfer';
        const shiftPx = clamp((enB - enA) * 26, -65, 65);
        return (
          <div className="space-y-2">
            <svg viewBox="0 0 520 140" className="w-full h-auto max-h-[145px] rounded-xl bg-[#050C1F] border border-white/10" role="img" aria-label="Chemical bond electron cloud">
              <ellipse cx={260 + shiftPx} cy="70" rx="110" ry="38" fill="#38BDF8" fillOpacity="0.16" stroke="#38BDF8" strokeDasharray="4 4" />
              <circle cx="170" cy="70" r="24" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="2" />
              <text x="170" y="74" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="monospace">A ({round2(enA)})</text>
              <circle cx="350" cy="70" r="24" fill="#581C87" stroke="#C084FC" strokeWidth="2" />
              <text x="350" y="74" textAnchor="middle" fill="#fff" fontSize="11" fontFamily="monospace">B ({round2(enB)})</text>
            </svg>
            <div className="flex flex-wrap gap-2 font-mono text-[10.5px]">
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">ΔEN = {round2(diff)}</span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">Classification: {bondType}</span>
            </div>
          </div>
        );
      }

      default:
        return (
          <div className="rounded-xl border border-white/10 bg-[#071128] p-3 text-xs text-slate-200">
            {data.summary}
          </div>
        );
    }
  };

  return (
    <div className="space-y-2.5" data-testid="scientific-simulation-view" data-sim-preset={data.preset}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] uppercase tracking-wider text-emerald-300">
          Interactive Simulation · {data.domain.replace(/_/g, ' ')}
        </span>
        {['physics_wave_interference', 'physics_pendulum', 'physics_circuit_ohm', 'physics_em_induction', 'bio_blood_circulation', 'eng_gear_torque'].includes(data.preset) && (
          <button
            type="button"
            disabled={reducedMotion}
            onClick={() => setPlaying((p) => !p)}
            className="rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-0.5 font-mono text-[9.5px] uppercase text-cyan-100 disabled:opacity-40 cursor-pointer"
          >
            {playing ? 'Pause Motion' : 'Animate'}
          </button>
        )}
      </div>

      {renderCanvas()}

      {paramEntries.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#071128]/90 p-2.5">
          {paramEntries.map(([key, def]) => {
            const val = params[key] ?? def.value;
            return (
              <label key={key} className="block space-y-1 text-[10.5px]">
                <div className="flex justify-between text-slate-300">
                  <span className="font-semibold text-cyan-200">{def.label}</span>
                  <span className="font-mono text-white">
                    {val}
                    {def.unit ? ` ${def.unit}` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  min={def.min}
                  max={def.max}
                  step={def.step}
                  value={val}
                  onChange={(e) => setParams((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      )}

      <p className="text-[10px] text-slate-400 italic">Model scope: {data.simplificationNote}</p>
    </div>
  );
}

'use client';

/**
 * XPEDITION Phase 1 — Programmatic Educational Visual Stage
 *
 * Renders all 12 validated ProgrammaticVisualKind specifications using pure,
 * accessible React + SVG + CSS + KaTeX inside XPEDITION's holographic Smart Board.
 * Strictly typed JSON input only — NEVER executes arbitrary AI HTML or JS.
 */

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import type { WikimediaImageAsset } from '@/lib/xira/vision/types';
import type {
  ComparisonSpecData,
  DataStructureSpecData,
  DecisionTreeSpecData,
  FlowchartSpecData,
  HierarchySpecData,
  InteractiveChartSpecData,
  LabeledComponentSpecData,
  LayeredArchitectureSpecData,
  MathGraphSpecData,
  NetworkDiagramSpecData,
  Procedural3DSpecData,
  ProcessDiagramSpecData,
  ProgrammaticVisualSpec,
  ScientificSimulationSpecData,
  StepTransformationSpecData,
  TimelineSpecData,
} from '@/lib/visualEngine/types';
import { buildSafeFallbackVisualSpec, validateVisualSpec } from '@/lib/visualEngine/visualSpecValidator';
import { BUDDY_NARRATION_PROGRESS_EVENT, type BuddyNarrationProgressDetail } from '@/lib/audio/buddySpeechController';

const KaTeXRenderer = dynamic(
  () => import('@/components/learning-objects/KaTeXRenderer').then((m) => m.KaTeXRenderer),
  { ssr: false }
);

const InteractiveMathGraphView = dynamic(
  () => import('./InteractiveMathChartView').then((m) => m.InteractiveMathGraphView),
  { ssr: false }
);

const InteractiveChartView = dynamic(
  () => import('./InteractiveMathChartView').then((m) => m.InteractiveChartView),
  { ssr: false }
);

const ScientificSimulationView = dynamic(
  () => import('./ScientificSimulationView').then((m) => m.ScientificSimulationView),
  { ssr: false }
);

const Procedural3DStage = dynamic(
  () => import('./Procedural3DStage').then((m) => m.Procedural3DStage),
  { ssr: false }
);

const SmartBoardMultimediaView = dynamic(
  () => import('./SmartBoardMultimediaView').then((m) => m.SmartBoardMultimediaView),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[160px] items-center justify-center rounded-xl border border-white/10 bg-[#050C1F]/90 text-xs font-mono text-cyan-200">
        Loading verified educational media...
      </div>
    ),
  }
);

const SmartBoardGeneratedImageView = dynamic(
  () => import('./SmartBoardGeneratedImageView').then((m) => m.SmartBoardGeneratedImageView),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[160px] items-center justify-center rounded-xl border border-white/10 bg-[#050C1F]/90 text-xs font-mono text-violet-200">
        Loading AI visual stage...
      </div>
    ),
  }
);

const ACCENT_HEX: Record<string, { stroke: string; fill: string; text: string }> = {
  cyan: { stroke: '#38BDF8', fill: 'rgba(56,189,248,0.14)', text: '#BAE6FD' },
  violet: { stroke: '#A78BFA', fill: 'rgba(167,139,250,0.15)', text: '#DDD6FE' },
  emerald: { stroke: '#34D399', fill: 'rgba(52,211,153,0.14)', text: '#A7F3D0' },
  amber: { stroke: '#FBBF24', fill: 'rgba(251,191,36,0.14)', text: '#FDE68A' },
  rose: { stroke: '#FB7185', fill: 'rgba(251,113,133,0.14)', text: '#FECDD3' },
  slate: { stroke: '#94A3B8', fill: 'rgba(148,163,184,0.12)', text: '#E2E8F0' },
};

const KIND_LABELS: Record<string, string> = {
  flowchart: 'Flowchart',
  process_diagram: 'Process Diagram',
  hierarchy: 'Hierarchy',
  timeline: 'Timeline',
  comparison: 'Comparison',
  math_graph: 'Mathematical Graph',
  network_diagram: 'Network Diagram',
  decision_tree: 'Decision Tree',
  data_structure: 'Data Structure',
  layered_architecture: 'Layered Architecture',
  labeled_component: 'Component Diagram',
  step_transformation: 'Step Transformation',
  interactive_chart: 'Interactive Chart',
  scientific_simulation: 'Interactive Simulation',
  procedural_3d: 'Procedural 3D Model',
};

function FlowchartView({ data }: { data: FlowchartSpecData }) {
  const [selectedId, setSelectedId] = useState<string | null>(data.nodes[0]?.id ?? null);
  const count = Math.max(2, data.nodes.length);
  const cols = data.direction === 'vertical' ? 1 : Math.min(count, 4);
  const rows = Math.ceil(count / cols);
  const boxW = 148;
  const boxH = 56;
  const gapX = 36;
  const gapY = 36;
  const width = Math.max(540, cols * boxW + (cols - 1) * gapX + 48);
  const height = Math.max(200, rows * boxH + (rows - 1) * gapY + 56);

  const positions = new Map<string, { x: number; y: number }>();
  data.nodes.forEach((n, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = 24 + c * (boxW + gapX);
    const y = 28 + r * (boxH + gapY);
    positions.set(n.id, { x, y });
  });

  const selectedNode = data.nodes.find((n) => n.id === selectedId);

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto max-h-[270px]" role="img" aria-label="Flowchart diagram">
        <defs>
          <marker id="xpFlowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#38BDF8" />
          </marker>
        </defs>
        {data.edges.map((e, idx) => {
          const from = positions.get(e.from);
          const to = positions.get(e.to);
          if (!from || !to) return null;
          const x1 = from.x + boxW / 2;
          const y1 = from.y + boxH / 2;
          const x2 = to.x + boxW / 2;
          const y2 = to.y + boxH / 2;
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          return (
            <g key={`${e.from}-${e.to}-${idx}`}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="2" markerEnd="url(#xpFlowArrow)" />
              {e.label && (
                <text x={mx} y={my - 6} textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="monospace">
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {data.nodes.map((n) => {
          const pos = positions.get(n.id);
          if (!pos) return null;
          const pal = ACCENT_HEX[n.accent || 'cyan'] || ACCENT_HEX.cyan;
          const active = n.id === selectedId;
          return (
            <g
              key={n.id}
              onClick={() => setSelectedId(n.id)}
              className="cursor-pointer"
              tabIndex={0}
              role="button"
              aria-label={n.label}
            >
              <rect
                x={pos.x}
                y={pos.y}
                width={boxW}
                height={boxH}
                rx="12"
                fill={active ? pal.fill : '#09142B'}
                stroke={pal.stroke}
                strokeWidth={active ? '2.4' : '1.4'}
              />
              <text x={pos.x + boxW / 2} y={pos.y + (n.sublabel ? 24 : 32)} textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="700">
                {n.label.slice(0, 22)}
              </text>
              {n.sublabel && (
                <text x={pos.x + boxW / 2} y={pos.y + 41} textAnchor="middle" fill={pal.text} fontSize="9">
                  {n.sublabel.slice(0, 28)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {selectedNode && (
        <div className="rounded-xl border border-cyan-400/25 bg-[#07122B]/90 px-3 py-2 text-[11px] text-slate-200">
          <span className="font-bold text-cyan-300">{selectedNode.label}</span>
          {selectedNode.sublabel ? <span className="text-slate-300"> — {selectedNode.sublabel}</span> : null}
        </div>
      )}
    </div>
  );
}

function ProcessDiagramView({ data }: { data: ProcessDiagramSpecData }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = data.stages[activeIdx] || data.stages[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {data.stages.map((st, idx) => {
          const active = idx === activeIdx;
          return (
            <React.Fragment key={`${st.step}-${st.title}`}>
              <button
                type="button"
                onClick={() => setActiveIdx(idx)}
                className={`min-w-[116px] max-w-[170px] rounded-2xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-cyan-300 bg-cyan-500/15 shadow-[0_0_20px_rgba(56,189,248,0.28)]'
                    : 'border-white/10 bg-[#08132C]/90 hover:border-cyan-400/40'
                }`}
              >
                <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                  Stage {st.step}
                </div>
                <div className="mt-0.5 text-xs font-bold text-white leading-snug">{st.title}</div>
                {st.formula && <div className="mt-1 font-mono text-[10px] text-violet-200 truncate">{st.formula}</div>}
              </button>
              {idx < data.stages.length - 1 && (
                <span aria-hidden="true" className="text-cyan-400/80 font-mono text-sm font-bold">
                  →
                </span>
              )}
            </React.Fragment>
          );
        })}
        {data.cyclic && (
          <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] uppercase text-emerald-300">
            ↻ Cycle
          </span>
        )}
      </div>
      {current && (
        <div className="rounded-xl border border-white/10 bg-[#071127]/95 px-3.5 py-2.5 text-xs text-slate-200">
          <div className="font-bold text-cyan-200">
            Stage {current.step}: {current.title}
          </div>
          <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300">{current.detail}</p>
        </div>
      )}
    </div>
  );
}

function HierarchyView({ data }: { data: HierarchySpecData }) {
  const roots = data.nodes.filter((n) => !n.parentId || !data.nodes.some((x) => x.id === n.parentId));
  const childrenOf = (id: string) => data.nodes.filter((n) => n.parentId === id);

  return (
    <div className="space-y-3">
      <div className="mx-auto w-fit rounded-xl border border-violet-400/45 bg-violet-500/15 px-4 py-2 text-xs font-black text-violet-100 shadow-lg">
        {data.rootLabel}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {roots.map((r) => {
          const kids = childrenOf(r.id);
          return (
            <div key={r.id} className="rounded-2xl border border-cyan-400/25 bg-[#08142E]/90 p-3">
              <div className="text-xs font-bold text-cyan-200">{r.label}</div>
              {r.detail && <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">{r.detail}</p>}
              {kids.length > 0 && (
                <div className="mt-2 space-y-1 border-l-2 border-cyan-400/30 pl-2.5">
                  {kids.map((k) => (
                    <div key={k.id} className="text-[11px] text-slate-200">
                      <span className="font-semibold text-white">{k.label}</span>
                      {k.detail ? <span className="text-slate-400"> — {k.detail}</span> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TimelineView({ data }: { data: TimelineSpecData }) {
  const [selected, setSelected] = useState(0);
  const active = data.events[selected] || data.events[0];

  return (
    <div className="space-y-3">
      <div className="relative flex items-start gap-2 overflow-x-auto pb-1">
        {data.events.map((ev, idx) => (
          <button
            key={`${ev.period}-${idx}`}
            type="button"
            onClick={() => setSelected(idx)}
            className={`min-w-[130px] flex-1 rounded-xl border p-2.5 text-left transition cursor-pointer ${
              idx === selected
                ? 'border-amber-300/70 bg-amber-500/15'
                : 'border-white/10 bg-[#08132C]/85 hover:border-amber-300/35'
            }`}
          >
            <div className="font-mono text-[10px] font-bold text-amber-300">{ev.period}</div>
            <div className="mt-0.5 text-xs font-bold text-white leading-snug">{ev.title}</div>
          </button>
        ))}
      </div>
      {active && (
        <div className="rounded-xl border border-amber-400/20 bg-[#071127] px-3.5 py-2.5 text-xs text-slate-200">
          <span className="font-mono font-bold text-amber-300">{active.period}</span> ·{' '}
          <span className="font-bold text-white">{active.title}</span>
          <p className="mt-1 text-[11.5px] text-slate-300 leading-relaxed">{active.detail}</p>
        </div>
      )}
    </div>
  );
}

function ComparisonView({ data }: { data: ComparisonSpecData }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#071127]">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-white/10 bg-[#0B1938]">
            <th className="px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">Aspect</th>
            <th className="px-3 py-2 font-bold text-cyan-300">{data.leftTitle}</th>
            <th className="px-3 py-2 font-bold text-violet-300">{data.rightTitle}</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, idx) => (
            <tr key={`${r.dimension}-${idx}`} className="border-b border-white/[0.06] last:border-0">
              <td className="px-3 py-2 font-semibold text-white whitespace-nowrap">{r.dimension}</td>
              <td className="px-3 py-2 text-slate-200">{r.left}</td>
              <td className="px-3 py-2 text-slate-200">{r.right}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MathGraphView({ data }: { data: MathGraphSpecData }) {
  const W = 540;
  const H = 230;
  const padL = 44;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const [xMin, xMax] = data.xRange;
  const [yMin, yMax] = data.yRange;

  const toX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const toY = (y: number) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

  const zeroX = xMin <= 0 && xMax >= 0 ? toX(0) : padL;
  const zeroY = yMin <= 0 && yMax >= 0 ? toY(0) : padT + plotH;

  return (
    <div className="space-y-2">
      {data.equationLatex && (
        <div className="inline-flex items-center rounded-xl border border-cyan-400/25 bg-[#081533] px-3 py-1 text-cyan-100">
          <KaTeXRenderer math={data.equationLatex} />
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[245px]" role="img" aria-label="Mathematical function graph">
        {[0.25, 0.5, 0.75].map((f) => (
          <g key={f}>
            <line x1={padL + plotW * f} y1={padT} x2={padL + plotW * f} y2={padT + plotH} stroke="#1E293B" strokeDasharray="3 3" />
            <line x1={padL} y1={padT + plotH * f} x2={padL + plotW} y2={padT + plotH * f} stroke="#1E293B" strokeDasharray="3 3" />
          </g>
        ))}
        <line x1={padL} y1={zeroY} x2={padL + plotW} y2={zeroY} stroke="#64748B" strokeWidth="1.5" />
        <line x1={zeroX} y1={padT} x2={zeroX} y2={padT + plotH} stroke="#64748B" strokeWidth="1.5" />
        {data.series.map((s, sIdx) => {
          const pal = ACCENT_HEX[s.accent || (sIdx === 0 ? 'cyan' : 'violet')] || ACCENT_HEX.cyan;
          const pts = s.points
            .map((p) => `${toX(Math.max(xMin, Math.min(xMax, p.x))).toFixed(1)},${toY(Math.max(yMin, Math.min(yMax, p.y))).toFixed(1)}`)
            .join(' ');
          return (
            <g key={`${s.label}-${sIdx}`}>
              <polyline fill="none" stroke={pal.stroke} strokeWidth="2.6" points={pts} />
              {s.points.slice(0, 12).map((p, pi) => (
                <circle
                  key={pi}
                  cx={toX(Math.max(xMin, Math.min(xMax, p.x)))}
                  cy={toY(Math.max(yMin, Math.min(yMax, p.y)))}
                  r="3"
                  fill={pal.stroke}
                />
              ))}
            </g>
          );
        })}
        {(data.annotations || []).map((a, idx) => (
          <g key={idx}>
            <circle cx={toX(a.x)} cy={toY(a.y)} r="4.5" fill="#FBBF24" />
            <text x={toX(a.x) + 7} y={toY(a.y) - 6} fill="#FDE68A" fontSize="10" fontWeight="700">
              {a.label}
            </text>
          </g>
        ))}
        <text x={padL + plotW / 2} y={H - 8} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
          {data.xLabel} [{xMin}, {xMax}]
        </text>
        <text x={14} y={padT + plotH / 2} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace" transform={`rotate(-90 14 ${padT + plotH / 2})`}>
          {data.yLabel}
        </text>
      </svg>
      <div className="flex flex-wrap gap-2">
        {data.series.map((s, idx) => {
          const pal = ACCENT_HEX[s.accent || (idx === 0 ? 'cyan' : 'violet')] || ACCENT_HEX.cyan;
          return (
            <span key={s.label} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#08132B] px-2.5 py-1 text-[10px] text-slate-200">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: pal.stroke }} />
              {s.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function NetworkDiagramView({ data }: { data: NetworkDiagramSpecData }) {
  const layers = data.layers && data.layers.length >= 2
    ? data.layers
    : [{ name: 'Nodes', nodes: (data.nodes || []).map((n) => n.label) }];
  const W = 540;
  const H = 225;
  const colStep = W / Math.max(layers.length, 2);

  const coords = layers.map((layer, lIdx) => {
    const x = colStep * lIdx + colStep / 2;
    const rowStep = (H - 44) / Math.max(layer.nodes.length, 1);
    return layer.nodes.map((label, nIdx) => ({
      label,
      x,
      y: 34 + rowStep * nIdx + rowStep / 2,
    }));
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto max-h-[245px]" role="img" aria-label="Network topology diagram">
      {coords.map((layerCoords, lIdx) =>
        lIdx < coords.length - 1
          ? layerCoords.flatMap((from, fi) =>
              coords[lIdx + 1].map((to, ti) => (
                <line
                  key={`${lIdx}-${fi}-${ti}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke="#38BDF8"
                  strokeOpacity="0.28"
                  strokeWidth="1.2"
                />
              ))
            )
          : null
      )}
      {layers.map((layer, lIdx) => (
        <text key={`lbl-${lIdx}`} x={colStep * lIdx + colStep / 2} y={18} textAnchor="middle" fill="#7DD3FC" fontSize="10" fontWeight="700" fontFamily="monospace">
          {layer.name.slice(0, 18)}
        </text>
      ))}
      {coords.map((layerCoords, lIdx) =>
        layerCoords.map((pt, nIdx) => (
          <g key={`n-${lIdx}-${nIdx}`}>
            <circle cx={pt.x} cy={pt.y} r="15" fill="#0B1B3B" stroke={lIdx === 0 ? '#38BDF8' : lIdx === layers.length - 1 ? '#34D399' : '#A78BFA'} strokeWidth="2" />
            <text x={pt.x} y={pt.y + 3.5} textAnchor="middle" fill="#F8FAFC" fontSize="8.5" fontWeight="700">
              {pt.label.slice(0, 8)}
            </text>
          </g>
        ))
      )}
    </svg>
  );
}

function DecisionTreeView({ data }: { data: DecisionTreeSpecData }) {
  const [currentId, setCurrentId] = useState(data.nodes[0]?.id || '');
  const current = data.nodes.find((n) => n.id === currentId) || data.nodes[0];
  const yesNode = data.nodes.find((n) => n.id === current?.yesTargetId);
  const noNode = data.nodes.find((n) => n.id === current?.noTargetId);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-cyan-400/35 bg-[#081533] p-4 text-center">
        <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
          {current?.isLeaf || (!yesNode && !noNode) ? 'Outcome' : 'Decision Point'}
        </div>
        <div className="mt-1 text-sm font-black text-white">{current?.questionOrOutcome}</div>
        {(yesNode || noNode) && (
          <div className="mt-3 flex items-center justify-center gap-3">
            {yesNode && (
              <button
                type="button"
                onClick={() => setCurrentId(yesNode.id)}
                className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
              >
                Yes → {yesNode.questionOrOutcome.slice(0, 26)}
              </button>
            )}
            {noNode && (
              <button
                type="button"
                onClick={() => setCurrentId(noNode.id)}
                className="rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                No → {noNode.questionOrOutcome.slice(0, 26)}
              </button>
            )}
          </div>
        )}
        {current?.id !== data.nodes[0]?.id && (
          <button
            type="button"
            onClick={() => setCurrentId(data.nodes[0]?.id || '')}
            className="mt-2.5 text-[11px] font-mono text-cyan-300 hover:underline cursor-pointer"
          >
            ↺ Restart decision tree
          </button>
        )}
      </div>
    </div>
  );
}

function DataStructureView({ data }: { data: DataStructureSpecData }) {
  const isStack = data.structureType === 'stack';
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-cyan-300">
        <span>Structure: {data.structureType.replace('_', ' ')}</span>
        {data.operationNote && <span className="text-slate-300 normal-case">{data.operationNote}</span>}
      </div>
      <div className={isStack ? 'flex flex-col-reverse items-center gap-1.5' : 'flex flex-wrap items-center justify-center gap-2'}>
        {data.items.map((item, idx) => (
          <React.Fragment key={`${item.key}-${idx}`}>
            <div
              className={`min-w-[68px] rounded-xl border px-3 py-2 text-center ${
                item.highlight
                  ? 'border-amber-300 bg-amber-500/20 shadow-[0_0_16px_rgba(251,191,36,0.3)]'
                  : 'border-cyan-400/30 bg-[#091633]'
              }`}
            >
              <div className="font-mono text-[9px] text-slate-400">{item.key ?? idx}</div>
              <div className="text-xs font-black text-white">{item.value}</div>
              {item.pointer && <div className="mt-0.5 font-mono text-[9px] text-emerald-300">{item.pointer}</div>}
            </div>
            {!isStack && data.structureType === 'linked_list' && idx < data.items.length - 1 && (
              <span aria-hidden="true" className="font-mono text-cyan-300 font-bold">
                →
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function LayeredArchitectureView({ data }: { data: LayeredArchitectureSpecData }) {
  return (
    <div className="space-y-1.5">
      {data.layers.map((layer, idx) => (
        <div
          key={`${layer.level}-${idx}`}
          className="rounded-xl border border-indigo-400/30 bg-gradient-to-r from-[#0A1736] via-[#0F1F47] to-[#0A1736] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div>
            <span className="font-mono text-[10px] font-bold text-cyan-300 mr-2">L{layer.level}</span>
            <span className="text-xs font-black text-white">{layer.name}</span>
            <p className="text-[11px] text-slate-300 mt-0.5">{layer.responsibility}</p>
          </div>
          {layer.components && layer.components.length > 0 && (
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {layer.components.map((c) => (
                <span key={c} className="rounded-lg border border-cyan-300/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-100">
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function LabeledComponentView({ data }: { data: LabeledComponentSpecData }) {
  const [selectedId, setSelectedId] = useState(data.parts[0]?.id || '');
  const selected = data.parts.find((p) => p.id === selectedId) || data.parts[0];

  return (
    <div className="space-y-2.5">
      <div className="relative h-[220px] w-full rounded-2xl border border-cyan-400/25 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.14),rgba(2,7,20,0.96))] overflow-hidden">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full pointer-events-none" aria-hidden="true">
          {data.subjectShape === 'cell' || data.subjectShape === 'atom' ? (
            <>
              <ellipse cx="50" cy="50" rx="38" ry="34" fill="rgba(56,189,248,0.06)" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="0.8" />
              <circle cx="50" cy="50" r="14" fill="rgba(167,139,250,0.12)" stroke="#A78BFA" strokeOpacity="0.5" strokeWidth="0.8" />
            </>
          ) : (
            <rect x="14" y="16" width="72" height="68" rx="8" fill="rgba(56,189,248,0.05)" stroke="#38BDF8" strokeOpacity="0.35" strokeWidth="0.8" />
          )}
        </svg>
        {data.parts.map((part, idx) => {
          const active = part.id === selected?.id;
          return (
            <button
              key={part.id}
              type="button"
              onClick={() => setSelectedId(part.id)}
              style={{ left: `${part.xPercent}%`, top: `${part.yPercent}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition cursor-pointer ${
                active
                  ? 'z-20 border-cyan-300 bg-cyan-500/30 text-white shadow-[0_0_16px_rgba(56,189,248,0.55)]'
                  : 'z-10 border-white/20 bg-[#061028]/90 text-slate-200 hover:border-cyan-300/60'
              }`}
            >
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-cyan-400 text-[#020714] font-mono text-[9px] font-black">
                {idx + 1}
              </span>
              <span className="whitespace-nowrap">{part.name}</span>
            </button>
          );
        })}
      </div>
      {selected && (
        <div className="rounded-xl border border-cyan-400/20 bg-[#07122B] px-3.5 py-2 text-xs text-slate-200">
          <span className="font-bold text-cyan-300">{selected.name}:</span> {selected.role}
        </div>
      )}
    </div>
  );
}

function StepTransformationView({ data }: { data: StepTransformationSpecData }) {
  return (
    <div className="space-y-2">
      {data.stages.map((s, idx) => (
        <div key={`${s.label}-${idx}`} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-white/10 bg-[#08132B] p-2.5 text-xs">
          <div className="rounded-lg bg-[#050C1D] border border-white/10 px-2.5 py-1.5">
            <div className="font-mono text-[9px] text-slate-400">{s.label} · Input</div>
            <div className="font-semibold text-slate-100">{s.before}</div>
          </div>
          <div className="text-center px-2">
            <div className="rounded-full border border-violet-400/40 bg-violet-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-violet-200">
              {s.operation} →
            </div>
          </div>
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/30 px-2.5 py-1.5">
            <div className="font-mono text-[9px] text-emerald-300">Result</div>
            <div className="font-semibold text-emerald-100">{s.after}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

export interface ProgrammaticVisualStageProps {
  spec: ProgrammaticVisualSpec;
  conceptName?: string;
  className?: string;
  referenceImage?: WikimediaImageAsset;
  /** Optional Buddy narration cue index to synchronize highlighted SVG stages. */
  activeNarrationCueIndex?: number;
  onFocusLabelChange?: (label: string) => void;
}

function extractSpotlightLabels(spec: ProgrammaticVisualSpec): string[] {
  if (spec.animationStages && spec.animationStages.length > 0) {
    return spec.animationStages.map((s) => s.label);
  }
  switch (spec.kind) {
    case 'flowchart':
      return (spec.data as FlowchartSpecData).nodes.map((n) => n.label);
    case 'process_diagram':
      return (spec.data as ProcessDiagramSpecData).stages.map((s) => `${s.step}. ${s.title}`);
    case 'hierarchy': {
      const d = spec.data as HierarchySpecData;
      return [d.rootLabel, ...d.nodes.map((n) => n.label)];
    }
    case 'timeline':
      return (spec.data as TimelineSpecData).events.map((e) => `${e.period} — ${e.title}`);
    case 'comparison':
      return (spec.data as ComparisonSpecData).rows.map((r) => r.dimension);
    case 'math_graph':
      return (spec.data as MathGraphSpecData).series.map((s) => s.label);
    case 'network_diagram':
      return ((spec.data as NetworkDiagramSpecData).layers || []).map((l) => l.name);
    case 'decision_tree':
      return (spec.data as DecisionTreeSpecData).nodes.map((n) => n.questionOrOutcome);
    case 'data_structure':
      return (spec.data as DataStructureSpecData).items.map((i) => (i.key ? `${i.key}: ${i.value}` : i.value));
    case 'layered_architecture':
      return (spec.data as LayeredArchitectureSpecData).layers.map((l) => l.name);
    case 'labeled_component':
      return (spec.data as LabeledComponentSpecData).parts.map((p) => `${p.name} — ${p.role}`);
    case 'step_transformation':
      return (spec.data as StepTransformationSpecData).stages.map((s) => `${s.label}: ${s.operation}`);
    case 'interactive_chart':
    case 'scientific_simulation':
    case 'procedural_3d':
      return spec.educationalLabels || [];
    default:
      return [];
  }
}

export const ProgrammaticVisualStage: React.FC<ProgrammaticVisualStageProps> = ({
  spec,
  conceptName = 'Concept',
  className = '',
  referenceImage,
  activeNarrationCueIndex,
  onFocusLabelChange,
}) => {
  const safeSpec = useMemo(() => {
    const check = validateVisualSpec(spec);
    if (check.valid && check.sanitized) return check.sanitized;
    if (spec?.fallbackSpec) {
      const fbCheck = validateVisualSpec(spec.fallbackSpec);
      if (fbCheck.valid && fbCheck.sanitized) return fbCheck.sanitized;
    }
    return buildSafeFallbackVisualSpec({
      title: spec?.title || conceptName,
      conceptName,
      keyIdea: spec?.caption || conceptName,
      summary: spec?.explanation || 'Structured educational diagram',
    });
  }, [spec, conceptName]);

  const spotlightItems = useMemo(() => extractSpotlightLabels(safeSpec).slice(0, 8), [safeSpec]);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [viewMode, setViewMode] = useState<'diagram' | 'reference' | 'multimedia' | 'generated'>('diagram');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [refImgFailed, setRefImgFailed] = useState(false);
  const [activePinId, setActivePinId] = useState<string | null>(null);

  const hasGeneratedSection = Boolean(safeSpec.generatedImage || safeSpec.generativeStatus);

  const hasExternalMultimedia = Boolean(
    safeSpec.multimediaBundle &&
      ((safeSpec.multimediaBundle.primaryResource &&
        safeSpec.multimediaBundle.primaryResource.provider !== 'xpedition_deterministic') ||
        safeSpec.multimediaBundle.secondaryResources.some((r) => r.provider !== 'xpedition_deterministic') ||
        safeSpec.multimediaBundle.externalLinks.length > 0)
  );

  useEffect(() => {
    setSpotlightIndex(0);
    setViewMode('diagram');
    setIsPlaying(false);
    setRefImgFailed(false);
    setActivePinId(safeSpec.overlayPins?.[0]?.id ?? null);
  }, [safeSpec.title, safeSpec.kind, safeSpec.overlayPins]);

  useEffect(() => {
    if (typeof activeNarrationCueIndex === 'number' && spotlightItems.length > 0) {
      setSpotlightIndex(Math.max(0, Math.min(activeNarrationCueIndex, spotlightItems.length - 1)));
    }
  }, [activeNarrationCueIndex, spotlightItems.length]);

  useEffect(() => {
    if (typeof window === 'undefined' || spotlightItems.length <= 1) return;
    const onNarrationProgress = (ev: Event) => {
      if (reducedMotion) return;
      const detail = (ev as CustomEvent<BuddyNarrationProgressDetail>).detail;
      if (!detail || !detail.speaking) return;
      const ratio = Math.max(0, Math.min(0.999, Number(detail.ratio) || 0));
      const nextIdx = Math.floor(ratio * spotlightItems.length);
      setSpotlightIndex(Math.max(0, Math.min(spotlightItems.length - 1, nextIdx)));
    };
    window.addEventListener(BUDDY_NARRATION_PROGRESS_EVENT, onNarrationProgress);
    return () => window.removeEventListener(BUDDY_NARRATION_PROGRESS_EVENT, onNarrationProgress);
  }, [spotlightItems.length, reducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  useEffect(() => {
    if (!isPlaying || reducedMotion || spotlightItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setSpotlightIndex((prev) => (prev + 1) % spotlightItems.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isPlaying, reducedMotion, spotlightItems.length]);

  useEffect(() => {
    const currentLabel = spotlightItems[spotlightIndex];
    if (currentLabel && onFocusLabelChange) {
      onFocusLabelChange(currentLabel);
    }
  }, [spotlightIndex, spotlightItems, onFocusLabelChange]);

  const activeSpotlight = spotlightItems[spotlightIndex];

  return (
    <div
      data-testid="programmatic-visual-stage"
      data-visual-kind={safeSpec.kind}
      role="region"
      aria-label={safeSpec.altText || safeSpec.title}
      className={`w-full rounded-[22px] border border-cyan-300/25 bg-[#040B1C]/95 p-3.5 sm:p-4 text-white shadow-[0_18px_50px_-24px_rgba(14,165,233,0.45)] ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
        <div className="min-w-0">
          <div className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] text-cyan-300/80">
            XIRA Vision · {KIND_LABELS[safeSpec.kind] || 'Diagram'}
          </div>
          <h4 className="truncate text-sm font-black text-white">{safeSpec.title}</h4>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {spotlightItems.length > 1 && viewMode === 'diagram' && (
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              disabled={reducedMotion}
              title={reducedMotion ? 'Auto-highlight paused (reduced motion preferred)' : isPlaying ? 'Pause walkthrough' : 'Play progressive highlight'}
              className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[9px] uppercase text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40 cursor-pointer"
            >
              {isPlaying ? 'Pause' : 'Walkthrough'}
            </button>
          )}
          {hasGeneratedSection && (
            <button
              type="button"
              data-testid="smartboard-toggle-generated-btn"
              onClick={() => setViewMode((m) => (m === 'generated' ? 'diagram' : 'generated'))}
              className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 font-mono text-[9px] uppercase text-fuchsia-200 hover:bg-fuchsia-500/25 cursor-pointer"
            >
              {viewMode === 'generated' ? 'Diagram' : 'AI Visual'}
            </button>
          )}
          {hasExternalMultimedia && (
            <button
              type="button"
              data-testid="smartboard-toggle-multimedia-btn"
              onClick={() => setViewMode((m) => (m === 'multimedia' ? 'diagram' : 'multimedia'))}
              className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[9px] uppercase text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              {viewMode === 'multimedia' ? 'Diagram' : 'Media'}
            </button>
          )}
          {referenceImage && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'reference' ? 'diagram' : 'reference'))}
              className="rounded-lg border border-violet-400/35 bg-violet-500/15 px-2 py-0.5 font-mono text-[9px] uppercase text-violet-200 hover:bg-violet-500/25 cursor-pointer"
            >
              {viewMode === 'reference' ? 'Diagram' : 'OER Photo'}
            </button>
          )}
          <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] uppercase text-emerald-300">
            Live SVG
          </span>
        </div>
      </div>

      {viewMode === 'generated' && hasGeneratedSection ? (
        <SmartBoardGeneratedImageView
          artifact={safeSpec.generatedImage}
          providerState={safeSpec.generativeStatus}
          onFallbackToDiagram={() => setViewMode('diagram')}
        />
      ) : viewMode === 'multimedia' && safeSpec.multimediaBundle && hasExternalMultimedia ? (
        <SmartBoardMultimediaView
          bundle={safeSpec.multimediaBundle}
          reducedMotion={reducedMotion}
          onFallbackToDiagram={() => setViewMode('diagram')}
        />
      ) : viewMode === 'reference' && referenceImage && !refImgFailed ? (
        <div className="space-y-2.5" data-testid="wikimedia-reference-view">
          <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black/40">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={referenceImage.thumbUrl}
              alt={safeSpec.altText || referenceImage.title}
              className="mx-auto max-h-[250px] w-auto object-contain"
              loading="lazy"
              onError={() => {
                setRefImgFailed(true);
                setViewMode('diagram');
              }}
            />
            {safeSpec.overlayPins && safeSpec.overlayPins.length > 0 && (
              <div className="pointer-events-none absolute inset-0" aria-label="Educational callout pins">
                {safeSpec.overlayPins.map((pin, idx) => {
                  const isActive = pin.id === activePinId;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={() => setActivePinId(pin.id)}
                      style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%` }}
                      className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold shadow-lg cursor-pointer ${
                        isActive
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
          {safeSpec.overlayPins && activePinId && (
            <div className="rounded-lg border border-cyan-400/25 bg-[#07122B] px-3 py-1.5 text-[10.5px] text-slate-200">
              {(() => {
                const p = safeSpec.overlayPins.find((x) => x.id === activePinId);
                return p ? (
                  <>
                    <strong className="text-cyan-200">{p.label}:</strong> {p.detail}
                  </>
                ) : null;
              })()}
            </div>
          )}
          <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[10px] leading-relaxed text-slate-300">
            <div className="font-semibold text-cyan-200">{referenceImage.attributionText}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[9.5px] text-slate-400">
              <span>{referenceImage.educationalDisclaimer}</span>
              <a
                href={referenceImage.sourcePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-cyan-300 hover:text-cyan-200"
              >
                Wikimedia Source
              </a>
              <a
                href={referenceImage.licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-emerald-300 hover:text-emerald-200"
              >
                {referenceImage.licenseName}
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="min-h-[160px]">
          {safeSpec.kind === 'flowchart' && <FlowchartView data={safeSpec.data as FlowchartSpecData} />}
          {safeSpec.kind === 'process_diagram' && <ProcessDiagramView data={safeSpec.data as ProcessDiagramSpecData} />}
          {safeSpec.kind === 'hierarchy' && <HierarchyView data={safeSpec.data as HierarchySpecData} />}
          {safeSpec.kind === 'timeline' && <TimelineView data={safeSpec.data as TimelineSpecData} />}
          {safeSpec.kind === 'comparison' && <ComparisonView data={safeSpec.data as ComparisonSpecData} />}
          {safeSpec.kind === 'math_graph' && (
            <InteractiveMathGraphView
              data={safeSpec.data as MathGraphSpecData}
              numericParameters={safeSpec.numericParameters}
              activeHighlightLabel={activeSpotlight}
            />
          )}
          {safeSpec.kind === 'interactive_chart' && (
            <InteractiveChartView
              data={safeSpec.data as InteractiveChartSpecData}
              numericParameters={safeSpec.numericParameters}
            />
          )}
          {safeSpec.kind === 'scientific_simulation' && (
            <ScientificSimulationView
              data={safeSpec.data as ScientificSimulationSpecData}
              numericParameters={safeSpec.numericParameters}
              reducedMotion={reducedMotion}
            />
          )}
          {safeSpec.kind === 'procedural_3d' && (
            <Procedural3DStage
              data={safeSpec.data as Procedural3DSpecData}
              reducedMotion={reducedMotion}
            />
          )}
          {safeSpec.kind === 'network_diagram' && <NetworkDiagramView data={safeSpec.data as NetworkDiagramSpecData} />}
          {safeSpec.kind === 'decision_tree' && <DecisionTreeView data={safeSpec.data as DecisionTreeSpecData} />}
          {safeSpec.kind === 'data_structure' && <DataStructureView data={safeSpec.data as DataStructureSpecData} />}
          {safeSpec.kind === 'layered_architecture' && <LayeredArchitectureView data={safeSpec.data as LayeredArchitectureSpecData} />}
          {safeSpec.kind === 'labeled_component' && <LabeledComponentView data={safeSpec.data as LabeledComponentSpecData} />}
          {safeSpec.kind === 'step_transformation' && <StepTransformationView data={safeSpec.data as StepTransformationSpecData} />}
        </div>
      )}

      {viewMode === 'diagram' && spotlightItems.length > 1 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2">
          <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400">Focus:</span>
          {spotlightItems.map((item, idx) => (
            <button
              key={`${item}-${idx}`}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setSpotlightIndex(idx);
              }}
              className={`rounded-md px-2 py-0.5 text-[10px] transition-colors cursor-pointer ${
                idx === spotlightIndex
                  ? 'border border-cyan-400/60 bg-cyan-500/20 text-cyan-100 font-semibold'
                  : 'border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {item.slice(0, 32)}
            </button>
          ))}
        </div>
      )}

      {(safeSpec.caption || activeSpotlight) && (
        <p className="mt-2.5 border-t border-white/[0.07] pt-2 text-[11px] leading-relaxed text-slate-300" aria-live="polite">
          {safeSpec.caption}
        </p>
      )}
    </div>
  );
};

export default ProgrammaticVisualStage;

'use client';

/**
 * ConceptBlockDiagram — Safe, warm-styled supplementary block diagram & flowchart renderer.
 *
 * Uses structured nodes + directed arrows in XPEDITION's warm cream (#FAF8F2),
 * white (#FFFFFF), and forest-green (#14543D) palette. Supports node inspection
 * and full-screen modal expansion without overlapping labels.
 */

import React, { useState } from 'react';
import { ArrowRight, Maximize2, X, GitBranch } from 'lucide-react';
import type { ConceptBlockDiagramSpec } from '@/lib/classroom/blockDiagramEngine';

interface ConceptBlockDiagramProps {
  spec: ConceptBlockDiagramSpec;
  compact?: boolean;
}

const ROLE_STYLES = {
  input: 'bg-[#E3ECE5] border-[#BBD4C2] text-[#14543D]',
  process: 'bg-white border-[#DDD7C8] text-[#142033]',
  decision: 'bg-[#FEF6DF] border-[#EBD59A] text-[#6B4A08]',
  output: 'bg-[#14543D] border-[#14543D] text-white',
} as const;

export const ConceptBlockDiagram: React.FC<ConceptBlockDiagramProps> = ({
  spec,
  compact = true,
}) => {
  const [selectedId, setSelectedId] = useState<string>(spec.nodes[0]?.id ?? '');
  const [expanded, setExpanded] = useState(false);

  const selectedNode = spec.nodes.find((n) => n.id === selectedId) || spec.nodes[0];

  const renderDiagramBody = (isModal: boolean) => (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {spec.nodes.map((node, idx) => {
          const isSelected = node.id === selectedNode?.id;
          return (
            <React.Fragment key={node.id}>
              <button
                type="button"
                onClick={() => setSelectedId(node.id)}
                aria-pressed={isSelected}
                className={`rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                  ROLE_STYLES[node.role]
                } ${isSelected ? 'ring-2 ring-[#14543D]/40 shadow-sm' : 'hover:opacity-95'} ${
                  isModal ? 'min-w-[140px] flex-1' : 'min-w-[104px] flex-1'
                }`}
              >
                <div className={`font-sans font-bold leading-tight ${isModal ? 'text-xs' : 'text-[11px]'}`}>
                  {node.label}
                </div>
                {node.sublabel && (
                  <div
                    className={`mt-0.5 leading-tight ${
                      node.role === 'output' ? 'text-emerald-100/90' : 'text-slate-500'
                    } ${isModal ? 'text-[11px]' : 'text-[9.5px]'}`}
                  >
                    {node.sublabel}
                  </div>
                )}
              </button>
              {idx < spec.nodes.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-[#14543D]/70 shrink-0" aria-hidden="true" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {spec.feedbackLabel && (
        <div className="text-[10.5px] font-semibold text-[#14543D] flex items-center gap-1.5">
          <span>↺ Feedback loop:</span>
          <span className="font-normal text-slate-600">{spec.feedbackLabel}</span>
        </div>
      )}

      {selectedNode && (
        <div className="rounded-xl bg-white border border-[#E5DFD2] px-3 py-2 text-xs text-[#142033] leading-relaxed">
          <strong className="text-[#14543D]">{selectedNode.label}: </strong>
          {selectedNode.detail}
        </div>
      )}

      <p className="text-[11px] text-slate-500 leading-snug">{spec.caption}</p>
    </div>
  );

  return (
    <>
      <section
        data-testid="supplementary-block-diagram"
        aria-label={spec.title}
        className={`rounded-2xl bg-[#FAF8F2] border border-[#E2DDD0] ${compact ? 'p-3' : 'p-4'} space-y-2.5`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <GitBranch className="w-3.5 h-3.5 text-[#14543D] shrink-0" />
            <h3 className="font-sans text-xs font-extrabold text-[#142033] truncate">
              {spec.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            title="Expand diagram full screen"
            aria-label="Expand block diagram"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-[#E3ECE5] border border-[#DDD7C8] text-[10.5px] font-semibold text-[#14543D] shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Expand</span>
          </button>
        </div>

        {renderDiagramBody(false)}
      </section>

      {expanded && (
        <div
          className="fixed inset-0 z-[80] bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={spec.title}
          onClick={() => setExpanded(false)}
        >
          <div
            className="bg-[#FDFCF8] rounded-2xl border border-[#E2DDD0] shadow-2xl max-w-4xl w-full p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#14543D]" />
                <h3 className="text-base font-extrabold text-[#142033]">{spec.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Close expanded diagram"
                className="w-8 h-8 rounded-full bg-white border border-[#DDD7C8] flex items-center justify-center hover:bg-[#EFECE3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderDiagramBody(true)}
          </div>
        </div>
      )}
    </>
  );
};

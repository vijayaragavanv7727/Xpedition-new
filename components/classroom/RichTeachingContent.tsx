'use client';

/**
 * RichTeachingContent — Safe structured rich-text educational renderer (Phase 4B.2-R1).
 *
 * - Soft forest-green keyword highlights for important domain terms
 * - KaTeX mathematical equation rendering
 * - Comfortable 15.5px–17px desktop typography (never shrunk to fit!)
 * - Yellow key-principle callout + amber common-mistake box
 * - Zero unsanitized AI HTML
 */

import React from 'react';
import katex from 'katex';
import { BookOpen, AlertTriangle, Lightbulb, CheckCircle2 } from 'lucide-react';
import type { EnrichedTeachingBlock } from '@/lib/classroom/teachingContentEnricher';

interface RichTeachingContentProps {
  block: EnrichedTeachingBlock;
  activeSentenceIndex?: number;
  compact?: boolean;
}

function renderHighlightedText(text: string, keywords: string[]): React.ReactNode {
  if (!text || !keywords.length) return text;
  const escaped = keywords
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`\\b(${escaped.join('|')})\\b`, 'g');
  const parts = text.split(re);

  return parts.map((part, idx) => {
    if (idx % 2 === 1) {
      return (
        <span
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-[#E3ECE5] text-[#14543D] font-bold"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const RichTeachingContent: React.FC<RichTeachingContentProps> = ({
  block,
  activeSentenceIndex = -1,
}) => {
  const formulaHtml = React.useMemo(() => {
    if (!block.formulaLatex) return null;
    try {
      return katex.renderToString(block.formulaLatex, {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return null;
    }
  }, [block.formulaLatex]);

  return (
    <div className="space-y-4 text-[#142033]">
      {/* Intro & Why It Matters */}
      <div className="space-y-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#14543D]">
          <BookOpen className="w-4 h-4" />
          <span>{block.stageTitle}</span>
        </div>

        <p
          className={`font-sans text-[15px] sm:text-[16px] leading-[1.65] text-[#142033] rounded-xl transition-colors ${
            activeSentenceIndex === 1 ? 'bg-[#E3ECE5]/55 px-2.5 py-1.5 -mx-2.5' : ''
          }`}
        >
          {renderHighlightedText(block.intro, block.keywords)}
        </p>

        {block.whyItMatters && (
          <p className="font-sans text-[14px] sm:text-[15px] leading-relaxed text-slate-700">
            <strong className="text-[#14543D]">Why it matters: </strong>
            {renderHighlightedText(block.whyItMatters, block.keywords)}
          </p>
        )}
      </div>

      {/* Mathematical Formula Box (KaTeX) */}
      {formulaHtml && (
        <div className="rounded-xl bg-white border border-[#DCE6DE] px-3 py-2.5 shadow-xs">
          <div
            className="overflow-x-auto text-[#142033] text-center [&_.katex-display]:my-0.5 [&_.katex]:text-[0.95em]"
            dangerouslySetInnerHTML={{ __html: formulaHtml }}
          />
          {block.formulaCaption && (
            <p className="text-xs text-slate-500 text-center mt-1">{block.formulaCaption}</p>
          )}
        </div>
      )}

      {/* Key Components Breakdown */}
      {block.keyPoints.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Core Building Blocks
          </h3>
          <ul className="space-y-2">
            {block.keyPoints.map((pt, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl bg-white/90 border border-[#E6E1D5] px-3.5 py-2.5 text-[14px] sm:text-[15px] leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-[#14543D] shrink-0 mt-1" />
                <div>
                  <strong className="text-[#14543D] font-bold">{pt.term}: </strong>
                  <span className="text-[#142033]">
                    {renderHighlightedText(pt.explanation, block.keywords)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Worked Numerical / Step-by-Step Example */}
      {block.workedExampleSteps && block.workedExampleSteps.length > 0 && (
        <div className="rounded-2xl bg-[#F2F7F4] border border-[#CFE2D5] p-4 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#14543D]">
            <Lightbulb className="w-4 h-4" />
            <span>{block.workedExampleTitle || 'Worked Example'}</span>
          </div>
          <ol className="space-y-2 list-decimal pl-5 text-[14.5px] sm:text-[15.5px] leading-relaxed text-[#142033]">
            {block.workedExampleSteps.map((s, i) => (
              <li key={i}>{renderHighlightedText(s, block.keywords)}</li>
            ))}
          </ol>
        </div>
      )}

      {/* Yellow Key Principle Callout */}
      <div className="rounded-2xl bg-[#FEF6DF] border border-[#EBD59A] p-3.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7A5409]">
          Key Principle
        </div>
        <p className="font-sans text-[14.5px] sm:text-[15.5px] font-bold text-[#14543D] mt-1 leading-snug">
          {renderHighlightedText(block.keyPrinciple, block.keywords)}
        </p>
      </div>

      {/* Common Mistake Callout */}
      {block.commonMistake && (
        <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-3.5 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-[13.5px] sm:text-[14.5px] text-amber-950 leading-relaxed">
            <strong className="font-bold">Common Mistake to Avoid: </strong>
            {renderHighlightedText(block.commonMistake, block.keywords)}
          </div>
        </div>
      )}
    </div>
  );
};

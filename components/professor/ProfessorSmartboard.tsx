'use client';

/**
 * XPEDITION Phase 7D-R.6 — Live Dynamic Professor Smartboard
 *
 * Renders crisp, interactive educational content in the center of the classroom:
 *  - Dynamic heading with emerald accent underline
 *  - Synchronized bullet points
 *  - Live editable & runnable Python code box (uses genuine XPEDITION Code Lab runtime)
 *  - Live Output box
 *  - Clean SVG execution flowchart (matching the approved reference)
 *  - Bottom Smartboard interactive toolbar
 */

import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, Sparkles, Highlighter, Code2 } from 'lucide-react';
import type { ProfessorLessonChapter } from '@/lib/professor/referenceForLoopsLesson';
import { runPythonEducational } from '@/lib/codelab/sandboxRuntime';

interface ProfessorSmartboardProps {
  chapter: ProfessorLessonChapter;
  overrideCode?: string | null;
  highlightNote?: string | null;
}

export const ProfessorSmartboard: React.FC<ProfessorSmartboardProps> = ({
  chapter,
  overrideCode,
  highlightNote,
}) => {
  const [code, setCode] = useState(chapter.code);
  const [outputLines, setOutputLines] = useState<string[]>(chapter.expectedOutput.split('\n'));
  const [isRunning, setIsRunning] = useState(false);
  const [highlightMode, setHighlightMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCode(overrideCode || chapter.code);
    setOutputLines(chapter.expectedOutput.split('\n'));
    setErrorMsg(null);
  }, [chapter, overrideCode]);

  const handleRunLive = () => {
    setIsRunning(true);
    setErrorMsg(null);
    const res = runPythonEducational(code);
    if (res.ok) {
      setOutputLines(res.stdout.length > 0 ? res.stdout : ['(no output)']);
    } else {
      setErrorMsg(res.stderr || 'Execution error');
    }
    setIsRunning(false);
  };

  return (
    <div
      data-testid="professor-smartboard"
      className="relative flex flex-col justify-between rounded-2xl border-[5px] border-[#1f2933] bg-gradient-to-br from-[#0f1726] via-[#131d2f] to-[#0c1422] text-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.55)] overflow-hidden h-full min-h-[380px]"
    >
      {/* Top Smartboard Content */}
      <div className="p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
        {/* Left/Main Explanation + Live Code */}
        <div className={`${chapter.showFlowchart ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight">
              <span className="text-white">{chapter.boardHeading} </span>
              <span className="text-emerald-400 underline decoration-emerald-400/70 decoration-2 underline-offset-4">
                {chapter.boardAccent}
              </span>
            </h2>
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-mono text-emerald-300 shrink-0">
              Python 3
            </span>
          </div>

          <ul className="space-y-1.5 text-xs md:text-sm text-slate-200 leading-relaxed">
            {chapter.bullets.map((b, idx) => (
              <li
                key={idx}
                className={`flex items-start gap-2 rounded-lg px-2 py-1 transition ${
                  highlightMode ? 'bg-emerald-500/15 border border-emerald-400/30' : ''
                }`}
              >
                <span className="text-emerald-400 font-bold mt-0.5">•</span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          {highlightNote && (
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-950/60 px-3.5 py-2.5 text-xs text-emerald-100 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{highlightNote}</span>
            </div>
          )}

          {/* Live Interactive Code Box */}
          <div className="rounded-xl border border-sky-400/35 bg-[#09101d] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-sky-300 flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5" />
                Live Interactive Code
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="smartboard-run-btn"
                  onClick={handleRunLive}
                  disabled={isRunning}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Run Live
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCode(chapter.code);
                    setOutputLines(chapter.expectedOutput.split('\n'));
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] cursor-pointer"
                  title="Reset board code"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>
            <textarea
              aria-label="Smartboard Python Code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={Math.min(7, Math.max(3, code.split('\n').length + 1))}
              spellCheck={false}
              className="w-full bg-transparent text-emerald-300 font-mono text-xs md:text-sm leading-6 focus:outline-none resize-none"
            />
          </div>

          {/* Live Output Box */}
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-slate-400">Output:</p>
            <div
              data-testid="smartboard-output"
              className="rounded-lg border border-slate-600/60 bg-[#0b1322] px-3 py-2 font-mono text-xs text-slate-100 whitespace-pre-wrap"
            >
              {errorMsg ? <span className="text-rose-400">{errorMsg}</span> : outputLines.join('\n')}
            </div>
          </div>
        </div>

        {/* Right Flowchart Column (matching reference visual) */}
        {chapter.showFlowchart && (
          <div className="lg:col-span-4 flex flex-col items-center justify-center border-t lg:border-t-0 lg:border-l border-white/10 pt-4 lg:pt-0 lg:pl-4">
            <svg
              viewBox="0 0 220 270"
              className="w-full max-w-[210px] h-auto"
              aria-label="Python For Loop Execution Flowchart"
            >
              <defs>
                <marker id="xpArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                  <path d="M0,0 L0,6 L6,3 z" fill="#4ade80" />
                </marker>
              </defs>
              {/* Start */}
              <rect x="65" y="6" width="90" height="30" rx="15" fill="#132238" stroke="#94a3b8" strokeWidth="1.5" />
              <text x="110" y="25" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="600">
                Start
              </text>
              <line x1="110" y1="36" x2="110" y2="60" stroke="#4ade80" strokeWidth="1.6" markerEnd="url(#xpArrow)" />

              {/* For each item */}
              <rect x="30" y="64" width="160" height="42" rx="10" fill="#132238" stroke="#94a3b8" strokeWidth="1.5" />
              <text x="110" y="82" textAnchor="middle" fill="#f8fafc" fontSize="10.5">
                For each item
              </text>
              <text x="110" y="96" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">
                in sequence
              </text>
              <line x1="110" y1="106" x2="110" y2="132" stroke="#4ade80" strokeWidth="1.6" markerEnd="url(#xpArrow)" />

              {/* Execute block */}
              <rect x="35" y="136" width="150" height="42" rx="10" fill="#132238" stroke="#94a3b8" strokeWidth="1.5" />
              <text x="110" y="154" textAnchor="middle" fill="#f8fafc" fontSize="10.5">
                Execute
              </text>
              <text x="110" y="168" textAnchor="middle" fill="#cbd5e1" fontSize="10.5">
                block of code
              </text>
              <line x1="110" y1="178" x2="110" y2="204" stroke="#4ade80" strokeWidth="1.6" markerEnd="url(#xpArrow)" />

              {/* Next item */}
              <rect x="55" y="208" width="110" height="32" rx="10" fill="#132238" stroke="#94a3b8" strokeWidth="1.5" />
              <text x="110" y="228" textAnchor="middle" fill="#f8fafc" fontSize="10.5">
                Next item
              </text>

              {/* Loop back arrow */}
              <path
                d="M165 224 L204 224 L204 85 L194 85"
                fill="none"
                stroke="#4ade80"
                strokeWidth="1.6"
                markerEnd="url(#xpArrow)"
              />
            </svg>
            <p className="text-[10px] text-emerald-300/90 text-center mt-2">{chapter.keyTakeaway}</p>
          </div>
        )}
      </div>

      {/* Bottom Smartboard Annotation Pill Bar */}
      <div className="px-4 py-2 bg-black/35 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-400 truncate">Dynamic Smartboard · Synchronized with Professor</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHighlightMode((h) => !h)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition cursor-pointer ${
              highlightMode ? 'bg-emerald-500 text-slate-950 font-bold' : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <Highlighter className="w-3 h-3" />
            Highlight Key Ideas
          </button>
        </div>
      </div>
    </div>
  );
};

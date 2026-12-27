'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { JourneyNode, LearningJourneyData } from '@/lib/learningJourney/learningJourneyModel';
import {
  Check,
  Lock,
  ArrowRight,
  Clock,
  BarChart2,
  Atom,
  Sparkles,
  Mountain,
  Info,
  X,
  Play,
  RotateCcw,
} from 'lucide-react';

interface JourneyPathCardProps {
  data: LearningJourneyData;
  onExploreTopics?: () => void;
}

export const JourneyPathCard: React.FC<JourneyPathCardProps> = ({ data, onExploreTopics }) => {
  const router = useRouter();
  const [selectedNode, setSelectedNode] = useState<JourneyNode | null>(null);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const handleNodeClick = (node: JourneyNode) => {
    if (node.status === 'locked') {
      setLockedNotice(`"${node.title}" is locked. Complete the previous concept first.`);
      setTimeout(() => setLockedNotice(null), 3500);
      return;
    }
    setSelectedNode(node);
  };

  const handleContinueLesson = (conceptId: string, stepNumber?: number) => {
    const params = new URLSearchParams({ concept: conceptId });
    if (conceptId === 'neural_network_basics' && typeof stepNumber === 'number' && stepNumber >= 1) {
      params.set('step', String(stepNumber));
    }
    router.push(`/class?${params.toString()}`);
  };

  return (
    <div className="w-full space-y-1.5 sm:space-y-3 select-none"><style>{`
        @keyframes xpJourneyNode { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-3px) scale(1.025); } }
        @keyframes xpJourneyTrail { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -52; } }
        .xp-journey-node { animation: xpJourneyNode 3.8s ease-in-out infinite; }
        .xp-journey-node:nth-child(2n) { animation-delay: .35s; }
        .xp-journey-node:nth-child(3n) { animation-delay: .7s; }
        .xp-journey-trail { animation: xpJourneyTrail 8s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .xp-journey-node, .xp-journey-trail { animation: none; } }
      `}</style>
      {/* 1. Subject & Pathway Header Card (Section C in reference) */}
      <div className="w-full rounded-xl sm:rounded-3xl bg-white/95 border border-[#EBE7DF] p-2 xs:p-2.5 sm:p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Left: Physics Icon + Subject Title & Topic */}
          <div className="flex items-center gap-2 sm:gap-3.5">
            <div className="w-8 h-8 xs:w-9 xs:h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-2xl bg-[#0F5132] text-white flex items-center justify-center shadow-xs sm:shadow-md sm:shadow-[#0F5132]/20 shrink-0">
              <Atom className="w-4 h-4 sm:w-6 sm:h-6" />
            </div>
            <div>
              <h2 className="font-serif font-black text-xs xs:text-sm sm:text-lg md:text-xl text-slate-900 tracking-tight leading-none">
                {data.subject.title}
              </h2>
              <p className="font-sans text-[9.5px] xs:text-[10.5px] sm:text-xs text-slate-500 font-semibold mt-0.5">
                {data.subject.topic}
              </p>
            </div>
          </div>

          {/* Right: Progress Bar + Level Badge */}
          <div className="flex flex-col items-end gap-1 min-w-[125px] xs:min-w-[145px] sm:min-w-[200px]">
            <div className="flex items-center justify-between w-full text-[9.5px] xs:text-[10.5px] sm:text-xs font-sans font-semibold text-slate-700">
              <span>{data.subject.completedCount + 1} of {data.subject.totalCount} lessons</span>
              <span className="font-mono text-slate-500">{data.subject.progressPercentage}%</span>
            </div>
            <div className="w-full h-1.5 sm:h-2 rounded-full bg-[#EAE6DB] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0F5132] transition-all duration-500"
                style={{ width: `${data.subject.progressPercentage}%` }}
              />
            </div>
            {/* Level Pill + Explore CTA */}
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E8F5EE] border border-[#C5E6D2] text-[#0F5132] text-[9px] xs:text-[9.5px] sm:text-xs font-sans font-bold shadow-2xs">
                <Mountain className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0F5132]" />
                <span>Level {data.subject.level} • {data.subject.levelTitle}</span>
              </div>
              {onExploreTopics && (
                <button
                  type="button"
                  onClick={onExploreTopics}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF8F5] hover:bg-[#EFECE4] border border-[#EBE7DF] text-slate-700 text-[9px] xs:text-[9.5px] sm:text-xs font-sans font-semibold cursor-pointer transition-colors"
                >
                  <Sparkles className="w-2.5 h-2.5 text-amber-500" />
                  <span>Explore Topics</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Locked Concept Floating Banner Notice */}
      {lockedNotice && (
        <div className="absolute top-14 sm:top-20 left-1/2 transform -translate-x-1/2 z-30 bg-[#2D3748] text-white text-xs font-sans font-medium px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full shadow-lg flex items-center gap-2 animate-fadeIn border border-white/10 max-w-[90%]">
          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">{lockedNotice}</span>
          <button
            type="button"
            onClick={() => setLockedNotice(null)}
            className="ml-1 text-slate-400 hover:text-white"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* 2. Main Learning Journey Card (Map + Current Lesson) */}
      <div className="w-full rounded-xl sm:rounded-3xl bg-white/95 border border-[#EBE7DF] p-2 xs:p-2.5 sm:p-3 md:p-4 shadow-xs sm:shadow-[0_4px_24px_-4px_rgba(0,0,0,0.06)] relative select-none">
        {/* Section Header: Compass + Title */}
        <div className="flex items-center gap-1.5 sm:gap-2 pb-1.5 sm:pb-3 border-b border-[#F0ECE1]">
          <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#E8F5EE] text-[#0F5132] flex items-center justify-center p-0.5 shrink-0">
            <Image
              src="/images/learning-journey/compass.svg"
              alt=""
              width={16}
              height={16}
              className="object-contain"
            />
          </div>
          <h3 className="font-serif font-black text-xs xs:text-sm sm:text-lg text-slate-900 tracking-tight">
            Learning Journey
          </h3>
        </div>

        {/* Desktop Grid Layout: Map (Left) + Current Lesson (Right) | Mobile Stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-3 pt-1.5 sm:pt-2 items-stretch">
          {/* Learning Expedition: Dynamic Adventure Checkpoint Cards with Trail Connectors
              Replaces the cramped absolute SVG map; scales cleanly to ANY subject & lesson count */}
          <div className="xp-journey-map flex lg:col-span-7 xl:col-span-8 relative rounded-xl sm:rounded-2xl overflow-hidden bg-gradient-to-b from-[#EEF5F0] via-[#F8F7F2] to-[#F3EFE6] border border-[#E3DFD3] p-3 sm:p-4 flex-col">
            {/* Subtle mountain horizon backdrop */}
            <div className="absolute inset-0 opacity-15 pointer-events-none">
              <Image
                src="/images/learning-journey/learning-journey-bg.jpg"
                alt=""
                fill
                className="object-cover object-bottom"
              />
            </div>

            <div className="relative z-10 flex items-center justify-between mb-2.5">
              <span className="text-[11px] font-sans font-bold uppercase tracking-wider text-[#14543D]">
                Expedition Checkpoints ({data.nodes.length} stops)
              </span>
              <span className="text-[11px] font-sans text-slate-600">
                Click any unlocked stop to inspect or start
              </span>
            </div>

            {/* Internally scrollable checkpoint grid with clear trail progression & zero label overlap */}
            <div className="relative z-10 grid grid-cols-1 xl:grid-cols-2 gap-2.5 max-h-[310px] sm:max-h-[330px] overflow-y-auto pr-1">
              {data.nodes.map((node, idx) => {
                const isCompleted = node.status === 'completed';
                const isCurrent = node.status === 'current';
                const isLocked = node.status === 'locked';
                const isOpen = node.status === 'open';

                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-label={`Concept ${node.stepNumber}: ${node.title} - ${node.status}`}
                    onClick={() => handleNodeClick(node)}
                    className={`group relative flex items-start gap-3 p-3 rounded-2xl border text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14543D] cursor-pointer ${
                      isCurrent
                        ? 'bg-[#E3ECE5] border-[#14543D] shadow-sm ring-1 ring-[#14543D]/20'
                        : isCompleted
                        ? 'bg-white border-[#B9D8C4] hover:border-[#14543D]/60 shadow-2xs'
                        : isOpen
                        ? 'bg-white border-[#DFDBD0] hover:border-[#14543D]/50 hover:bg-[#FAF9F5]'
                        : 'bg-[#F8F7F2]/85 border-[#E6E2D8] opacity-75 hover:opacity-95'
                    }`}
                  >
                    {/* Step Trail Connector Badge */}
                    <div className="flex flex-col items-center shrink-0 pt-0.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-sans font-bold text-xs transition-colors ${
                          isCompleted
                            ? 'bg-[#14543D] text-white'
                            : isCurrent
                            ? 'bg-[#14543D] text-white shadow-sm'
                            : isOpen
                            ? 'bg-[#E3ECE5] text-[#14543D]'
                            : 'bg-[#ECE9E0] text-slate-500'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : isLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <span>{node.stepNumber}</span>
                        )}
                      </div>
                      {idx < data.nodes.length - 1 && (
                        <div
                          className={`w-0.5 h-3 mt-1 rounded-full ${
                            isCompleted ? 'bg-[#14543D]/50' : 'bg-[#D5D0C3]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    {/* Checkpoint Title, Subtitle & Clear State Pill */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <p
                          className={`text-xs sm:text-[13px] font-sans font-bold leading-snug truncate ${
                            isCurrent
                              ? 'text-[#14543D]'
                              : isLocked
                              ? 'text-slate-500'
                              : 'text-[#142033]'
                          }`}
                        >
                          {node.title}
                        </p>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded-md text-[9.5px] font-bold uppercase tracking-wide ${
                            isCurrent
                              ? 'bg-[#14543D] text-white'
                              : isCompleted
                              ? 'bg-[#E3ECE5] text-[#14543D]'
                              : isOpen
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isCurrent ? 'Current' : isCompleted ? 'Done' : isOpen ? 'Ready' : 'Locked'}
                        </span>
                      </div>
                      <p className="text-[11px] font-sans text-slate-600 mt-0.5 line-clamp-1">
                        {node.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Current Lesson Area (Horizontal on Mobile matching reference, Pedestal on Desktop) */}
          <div className="xp-journey-current lg:col-span-5 xl:col-span-4 flex flex-col justify-between rounded-xl sm:rounded-2xl bg-[#FAF8F5] border border-[#EBE7DF] p-2 xs:p-2.5 sm:p-5 md:p-6 shadow-2xs sm:shadow-xs">
            {/* Desktop Pedestal Illustration */}
            <div className="hidden sm:flex relative w-full h-32 md:h-42 rounded-xl overflow-hidden bg-gradient-to-br from-[#E8F5EE] via-[#FAF9F5] to-[#E5EFE8] border border-[#D5E6DC] items-center justify-center p-2.5 sm:p-3 shadow-inner">
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: 'radial-gradient(circle, rgba(232, 245, 238, 0.95) 0%, rgba(247, 244, 233, 0.4) 65%, transparent 100%)',
                }}
              />
              <Image
                src={data.currentLesson.imageSrc}
                alt={data.currentLesson.title}
                width={150}
                height={110}
                className="object-contain drop-shadow-md sm:drop-shadow-lg transition-transform duration-300 hover:scale-105 relative z-10 max-h-24 sm:max-h-32"
              />
              <div className="absolute top-2 left-2 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#0F5132] text-white font-mono text-[9px] sm:text-[10px] font-bold shadow-xs z-10">
                Next Destination
              </div>
            </div>

            {/* Mobile Horizontal Layout with DC Motor on Left */}
            <div className="flex items-center gap-2.5 sm:block sm:space-y-2">
              {/* 3D DC Motor model image on Mobile */}
              <div className="sm:hidden w-12 h-12 xs:w-14 xs:h-14 rounded-lg bg-gradient-to-br from-[#E8F5EE] via-[#FAF9F5] to-[#E5EFE8] border border-[#D5E6DC] p-1 flex items-center justify-center shrink-0 shadow-2xs">
                <Image
                  src={data.currentLesson.imageSrc}
                  alt={data.currentLesson.title}
                  width={50}
                  height={50}
                  className="object-contain"
                />
              </div>

              {/* Title & Metadata & Description */}
              <div className="min-w-0 flex-1 space-y-0.5">
                <h4 className="font-serif font-black text-xs xs:text-sm sm:text-lg md:text-xl text-slate-900 tracking-tight leading-snug truncate sm:whitespace-normal">
                  {data.currentLesson.title}
                </h4>

                <div className="flex items-center gap-1.5 sm:gap-2 text-[9px] xs:text-[9.5px] sm:text-xs font-sans text-slate-500">
                  <span className="flex items-center gap-1 font-semibold text-slate-700">
                    <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0F5132]" />
                    {data.currentLesson.estimatedMinutes} min
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-mono font-semibold text-slate-700">
                    <BarChart2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0F5132]" />
                    {data.currentLesson.conceptNumberLabel}
                  </span>
                </div>

                <p className="font-sans text-[8.5px] xs:text-[9.5px] sm:text-sm text-slate-600 leading-tight line-clamp-2 sm:line-clamp-none">
                  {data.currentLesson.description}
                </p>
              </div>
            </div>

            {/* Primary CTA: "Continue Learning →" */}
            <div className="pt-1.5 sm:pt-4 mt-auto">
              <button
                type="button"
                onClick={() => handleContinueLesson(data.currentLesson.conceptId)}
                className="w-full h-8 xs:h-8.5 sm:h-12 rounded-lg sm:rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white font-sans font-bold text-xs sm:text-base flex items-center justify-center gap-1.5 sm:gap-2 shadow-sm shadow-[#0F5132]/25 transition-all duration-150 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5132] focus-visible:ring-offset-2"
              >
                <span>Continue Learning</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Node Concept Detail Modal Dialog (when completed or current node is clicked) */}
      {selectedNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#EBE7DF] p-6 shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between pb-3 border-b border-[#F0ECE1]">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    selectedNode.status === 'completed'
                      ? 'bg-[#0F5132] text-white'
                      : 'bg-[#E8F5EE] text-[#0F5132]'
                  }`}
                >
                  {selectedNode.status === 'completed' ? <Check className="w-4 h-4" /> : selectedNode.stepNumber}
                </div>
                <h4 className="font-sans font-bold text-base text-slate-900">{selectedNode.title}</h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="font-sans text-xs sm:text-sm text-slate-600 leading-relaxed">
              {selectedNode.description}
            </p>

            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#EBE7DF] flex items-center justify-between text-xs font-sans text-slate-500">
              <span>Status: <strong className="text-slate-800 capitalize">{selectedNode.status}</strong></span>
              <span>Estimated: ~{selectedNode.estimatedMinutes} min</span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="px-4 py-2 rounded-xl text-xs font-sans font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetConcept = selectedNode.conceptId;
                  const targetStep = selectedNode.stepNumber;
                  setSelectedNode(null);
                  handleContinueLesson(targetConcept, targetStep);
                }}
                className="px-4 py-2 rounded-xl bg-[#0F5132] hover:bg-[#0B3D26] text-white text-xs font-sans font-bold flex items-center gap-1.5 shadow-sm"
              >
                <span>{selectedNode.status === 'completed' ? 'Review Concept' : 'Enter Class'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JourneyPathCard;

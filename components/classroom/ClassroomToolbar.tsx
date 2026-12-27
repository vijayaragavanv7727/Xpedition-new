'use client';

import React from 'react';
import {
  Headphones,
  FileText,
  Layers,
  Link2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ClassroomToolType } from './types';

export interface ClassroomToolbarProps {
  activeTool: ClassroomToolType | null;
  onSelectTool: (tool: ClassroomToolType) => void;
  hasFormulas?: boolean;
  hasQuestions?: boolean;
  hasHint?: boolean;
  hasFlashcards?: boolean;
  hasSources?: boolean;
  isAudioPlaying?: boolean;
  onToggleAudio?: () => void;
  conceptProgress?: number;
  checksFirstTry?: number;
  checksTotal?: number;
  onPreviousStep?: () => void;
  onNextStep?: () => void;
  canGoPrevious?: boolean;
  canGoNext?: boolean;
  isLastStep?: boolean;
  className?: string;
}

export const ClassroomToolbar: React.FC<ClassroomToolbarProps> = React.memo(
  ({
    activeTool,
    onSelectTool,
    isAudioPlaying = false,
    onToggleAudio,
    onPreviousStep,
    onNextStep,
    canGoPrevious = false,
    canGoNext = true,
    isLastStep = false,
    className = '',
  }) => {
    const tools: Array<{
      id: ClassroomToolType;
      label: string;
      icon: React.ReactNode;
      onClick: () => void;
      active: boolean;
    }> = [
      {
        id: 'audio',
        label: isAudioPlaying ? 'Mute' : 'Audio',
        icon: <Headphones className={`w-4 h-4 ${isAudioPlaying ? 'text-[#14543D]' : 'text-[#142033]'}`} />,
        onClick: () => (onToggleAudio ? onToggleAudio() : onSelectTool('audio')),
        active: isAudioPlaying,
      },
      {
        id: 'notes',
        label: 'Notes',
        icon: <FileText className="w-4 h-4 text-[#142033]" />,
        onClick: () => onSelectTool('notes'),
        active: activeTool === 'notes',
      },
      {
        id: 'flashcards',
        label: 'Flashcards',
        icon: <Layers className="w-4 h-4 text-[#142033]" />,
        onClick: () => onSelectTool('flashcards'),
        active: activeTool === 'flashcards',
      },
      {
        id: 'sources',
        label: 'Resources',
        icon: <Link2 className="w-4 h-4 text-[#142033]" />,
        onClick: () => onSelectTool('sources'),
        active: activeTool === 'sources',
      },
    ];

    return (
      <nav
        aria-label="Classroom tools and lesson navigation"
        className={`w-full max-w-[760px] rounded-2xl bg-[#F8F3E8]/98 border border-[#D8C6AB] px-2.5 sm:px-5 py-1.5 sm:py-2 shadow-[0_12px_30px_rgba(45,28,14,0.22)] flex flex-wrap items-center justify-between gap-2 ${className}`}
      >
        {/* Left 4 Classroom Tools (Matches Reference 2) */}
        <div className="flex items-center gap-0.5 sm:gap-2">
          {tools.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={t.onClick}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-xl transition-colors cursor-pointer ${
                t.active
                  ? 'bg-[#E3ECE5] text-[#14543D]'
                  : 'hover:bg-[#EFE7D8] text-[#142033]'
              }`}
            >
              {t.icon}
              <span className="font-sans text-[10px] sm:text-[11px] font-semibold leading-tight">
                {t.label}
              </span>
            </button>
          ))}
        </div>

        {/* Right Previous & Next Controls (Matches Reference 2) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
          {onPreviousStep && (
            <button
              type="button"
              onClick={onPreviousStep}
              disabled={!canGoPrevious}
              className="inline-flex items-center gap-1 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white hover:bg-[#F2ECE0] disabled:opacity-45 border border-[#DDD2BE] text-xs font-bold text-[#142033] shadow-xs transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Previous</span>
            </button>
          )}
          {onNextStep && (
            <button
              type="button"
              onClick={onNextStep}
              disabled={!canGoNext}
              className="inline-flex items-center gap-1 px-3 sm:px-5 py-1.5 sm:py-2 rounded-xl bg-[#14543D] hover:bg-[#104431] disabled:opacity-45 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{isLastStep ? 'Summary' : 'Next'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </nav>
    );
  }
);

ClassroomToolbar.displayName = 'ClassroomToolbar';
export default ClassroomToolbar;

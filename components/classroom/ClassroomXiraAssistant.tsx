'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Send,
  MessageSquare,
  BookOpen,
  Lightbulb,
  Leaf,
  Target,
  ChevronRight,
  Maximize2,
  X,
} from 'lucide-react';
import { ClassroomToolType, XiraLessonPrompts } from './types';
import { AdaptiveDirective } from '@/lib/classroom/classroomIntelligence';
import type { XiraClassContext, XiraObservation } from '@/lib/classroom/classRuntime';
import { XiraRichMarkdown } from '@/components/xira/XiraRichMarkdown';

export interface ClassroomXiraAssistantProps {
  context: XiraClassContext;
  prompts?: XiraLessonPrompts;
  activeMisconception?: string;
  hintsUsedCount?: number;
  adaptiveDirective?: AdaptiveDirective;
  observation?: XiraObservation | null;
  onObservationAction?: (action: { kind: 'hint' | 'reveal_answer' | 'revisit'; stepIndex?: number }) => void;
  onOpenTool?: (tool: ClassroomToolType) => void;
  onCloseMobileDrawer?: () => void;
  className?: string;
}

export function buildXiraQuickActions(context: XiraClassContext, prompts?: XiraLessonPrompts) {
  const p: XiraLessonPrompts = prompts ?? {
    why: `Explain why this works in ${context.topicTitle} (${context.stepTitle}).`,
    simpler: `Explain ${context.stepTitle} in ${context.topicTitle} in simpler beginner-friendly words.`,
    example: `Give a clear worked example of ${context.stepTitle} in ${context.topicTitle}.`,
    hint: `Show a practical real-life use of ${context.topicTitle}.`,
    deeper: `Give me one short practice question on ${context.stepTitle} in ${context.topicTitle} and check my understanding.`,
  };

  return [
    { id: 'why', label: 'Ask a doubt', icon: <MessageSquare className="w-4 h-4 text-[#14543D]" />, prompt: p.why },
    { id: 'simpler', label: 'Explain simpler', icon: <BookOpen className="w-4 h-4 text-[#14543D]" />, prompt: p.simpler },
    { id: 'example', label: 'Give an example', icon: <Lightbulb className="w-4 h-4 text-amber-500" />, prompt: p.example },
    { id: 'real_life', label: 'Show a real-life use', icon: <Leaf className="w-4 h-4 text-emerald-600" />, prompt: p.hint },
    { id: 'practice', label: 'Practice a question', icon: <Target className="w-4 h-4 text-rose-600" />, prompt: p.deeper },
  ];
}

export function buildXiraOfflineAnswer(context: XiraClassContext, question: string): string {
  const lines = [
    `### ${context.topicTitle} — ${context.stepTitle}`,
    `Regarding *"${question}"*:`,
    '',
    `**Key Idea:** ${context.keyIdea}`,
  ];
  if (context.tryThis) lines.push('', `**Try This:** ${context.tryThis}`);
  return lines.join('\n');
}

interface Turn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export const ClassroomXiraAssistant: React.FC<ClassroomXiraAssistantProps> = React.memo(
  ({ context, prompts, onCloseMobileDrawer, className = '' }) => {
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [turns, setTurns] = useState<Turn[]>([]);
    const quickActions = React.useMemo(() => buildXiraQuickActions(context, prompts), [context, prompts]);

    const activeKeyRef = useRef(`${context.conceptId}:${context.stepId}`);
    const endRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      activeKeyRef.current = `${context.conceptId}:${context.stepId}`;
      setTurns([]);
    }, [context.conceptId, context.stepId]);

    useEffect(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [turns.length, isLoading]);

    const handleAsk = async (queryText: string) => {
      const trimmed = queryText.trim();
      if (!trimmed || isLoading) return;

      const reqKey = activeKeyRef.current;
      const userTurn: Turn = { id: `u_${Date.now()}`, role: 'user', content: trimmed };
      setTurns((prev) => [...prev, userTurn]);
      setInputValue('');
      setIsLoading(true);

      try {
        const res = await fetch('/api/xira/workspace/chat', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `[Lesson: ${context.topicTitle} | Step: ${context.stepTitle} | Key Idea: ${context.keyIdea}] ${trimmed}`,
            mode: 'chat',
            currentTopic: context.topicTitle,
            history: turns.slice(-6).map((t) => ({ role: t.role, content: t.content })),
          }),
        });

        const raw = await res.text();
        let data: Record<string, any> = {};
        try {
          data = raw ? JSON.parse(raw) : {};
        } catch {
          data = {};
        }

        if (activeKeyRef.current !== reqKey) return;

        const reply =
          res.ok && data?.reply
            ? String(data.reply)
            : buildXiraOfflineAnswer(context, trimmed);

        setTurns((prev) => [...prev, { id: `a_${Date.now()}`, role: 'assistant', content: reply }]);
      } catch {
        if (activeKeyRef.current !== reqKey) return;
        setTurns((prev) => [
          ...prev,
          { id: `a_${Date.now()}`, role: 'assistant', content: buildXiraOfflineAnswer(context, trimmed) },
        ]);
      } finally {
        if (activeKeyRef.current === reqKey) setIsLoading(false);
      }
    };

    return (
      <aside
        aria-label="XIRA Contextual Learning Assistant"
        className={`flex flex-col overflow-hidden rounded-[22px] bg-[#FDFCF8]/98 border border-[#E2DDD0] shadow-[0_14px_36px_rgba(45,28,14,0.18)] ${className}`}
      >
        {/* Dark Forest-Green Header (Matches Reference 2) */}
        <div className="shrink-0 bg-gradient-to-r from-[#133A2C] via-[#154534] to-[#113326] text-white px-3.5 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6D5DF6] to-[#4A3FD8] flex items-center justify-center shadow-md shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold leading-tight">XIRA</h2>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[9.5px] font-semibold text-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Online
                </span>
              </div>
              <p className="text-[10.5px] text-emerald-100/80 truncate">Your Learning Assistant</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Link
              href="/xira"
              title="Open full-screen XIRA"
              aria-label="Open full-screen XIRA"
              className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </Link>
            {onCloseMobileDrawer && (
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="Close XIRA drawer"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Body: 5 Contextual Quick Actions OR Scrollable Conversation */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2 max-h-[360px]">
          {turns.length === 0 ? (
            <div className="space-y-1.5">
              {quickActions.map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => handleAsk(act.prompt)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white hover:bg-[#E3ECE5]/55 border border-[#EAE5D9] text-left shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {act.icon}
                    <span className="text-xs font-semibold text-[#142033] truncate">{act.label}</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#14543D]">
                  Contextual Chat
                </span>
                <button
                  type="button"
                  onClick={() => setTurns([])}
                  className="text-[11px] font-semibold text-slate-500 hover:text-[#14543D]"
                >
                  Quick Actions
                </button>
              </div>
              {turns.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-xl px-2.5 py-2 text-xs ${
                    t.role === 'user'
                      ? 'bg-[#14543D] text-white ml-4'
                      : 'bg-white border border-[#E5E0D5] text-[#142033]'
                  }`}
                >
                  {t.role === 'user' ? t.content : <XiraRichMarkdown content={t.content} compact />}
                </div>
              ))}
              {isLoading && (
                <div className="text-[11px] text-[#14543D] font-medium px-2 py-1">
                  XIRA is thinking...
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {/* Bottom Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(inputValue);
          }}
          className="shrink-0 p-2.5 bg-[#FAF8F2] border-t border-[#EAE5D9] flex items-center gap-1.5"
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask XIRA anything..."
            aria-label="Ask XIRA anything"
            className="flex-1 min-w-0 h-8 px-3 rounded-full bg-white border border-[#DFD9CA] text-xs text-[#142033] placeholder:text-slate-400 focus:outline-none focus:border-[#14543D]"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isLoading}
            aria-label="Send to XIRA"
            className="w-8 h-8 rounded-full bg-[#14543D] hover:bg-[#104431] disabled:opacity-45 text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </aside>
    );
  }
);

ClassroomXiraAssistant.displayName = 'ClassroomXiraAssistant';
export default ClassroomXiraAssistant;

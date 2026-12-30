'use client';

/**
 * XPEDITION Phase 7D-R.6 & 7D-R.7 — Hybrid Interactive AI Professor Classroom
 *
 * Architecture C (Hybrid Interactive Professor):
 *   - Left Stage: Pre-rendered Colab Professor MP4/WebM clips (loaded from
 *     `/professor/clips/<gesture>.mp4` once Gate 2 Colab artifacts exist;
 *     honestly labeled when awaiting Colab render — NEVER pretends a static
 *     screenshot is a rendered video).
 *   - Center Stage: Live Dynamic React Smartboard (`ProfessorSmartboard`) with
 *     live runnable Python code, output box, and SVG flowchart.
 *   - Right Panel: Course Content (`3.1`-`3.6`) + Live Source-Grounded
 *     "Ask the Professor" (pauses at exact timestamp, answers via `/api/professor/ask`,
 *     updates smartboard, resumes cleanly).
 *   - Bottom Controls: Play/Pause, Seek, Volume, CC Captions, Speed (0.75x-2x),
 *     Fullscreen + Notes, Personalized 1-2 Min Recall, Ask XIRA, Code Lab, Practice, Save & Exit.
 */

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Subtitles,
  Maximize2,
  BookOpen,
  RotateCcw,
  Sparkles,
  Code2,
  Target,
  Mic,
  MicOff,
  Send,
  CheckCircle2,
  Lock,
  Save,
  X,
} from 'lucide-react';
import {
  ASK_PROFESSOR_QUICK_PROMPTS,
  FOR_LOOPS_CHAPTERS,
  FOR_LOOPS_PRACTICE_QUIZ,
  FOR_LOOPS_TOTAL_SECONDS,
  MODULE_3_SYLLABUS,
  formatTimeMMSS,
  getChapterForTimestamp,
} from '@/lib/professor/referenceForLoopsLesson';
import { ProfessorSmartboard } from './ProfessorSmartboard';

const RESUME_STORAGE_KEY = 'xp_prof_ref_for_loops_pos_v1';
const NOTES_STORAGE_KEY = 'xp_prof_ref_for_loops_notes_v1';

export const ProfessorClassroom: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState<number>(195); // Start at 3.3 For Loop Syntax benchmark
  const [speed, setSpeed] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(false);
  const [captionsOn, setCaptionsOn] = useState<boolean>(true);
  const [videoAvailable, setVideoAvailable] = useState<boolean>(false);

  // Interactive panels
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'notes' | 'recall' | 'practice' | 'flashcards'>('none');
  const [flippedCard, setFlippedCard] = useState<number | null>(null);
  const [notesText, setNotesText] = useState<string>('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Ask the Professor state (XIRA Learning Intelligence: depth + misconception detection)
  const [depth, setDepth] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [question, setQuestion] = useState<string>('');
  const [asking, setAsking] = useState<boolean>(false);
  const [profReply, setProfReply] = useState<{
    answer: string;
    suggestedCode?: string;
    sourceNote: string;
    misconceptionDetected?: string | null;
  } | null>(null);
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micError, setMicError] = useState<string | null>(null);

  // Practice Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);

  const chapter = getChapterForTimestamp(currentSec);
  const progressPct = Math.min(100, Math.round((currentSec / FOR_LOOPS_TOTAL_SECONDS) * 100));

  // Hydrate saved timestamp & notes (exact learning-position recovery)
  useEffect(() => {
    try {
      const savedPos = window.localStorage.getItem(RESUME_STORAGE_KEY);
      if (savedPos) {
        const parsed = Number(savedPos);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed < FOR_LOOPS_TOTAL_SECONDS) {
          setCurrentSec(parsed);
          if (parsed > 30) {
            setActiveDrawer('recall');
          }
        }
      }
      const savedNotes = window.localStorage.getItem(NOTES_STORAGE_KEY);
      if (savedNotes) setNotesText(savedNotes);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  // Playback timeline tick
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setCurrentSec((prev) => {
        const next = prev + speed;
        if (next >= FOR_LOOPS_TOTAL_SECONDS) {
          setPlaying(false);
          return FOR_LOOPS_TOTAL_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, speed]);

  // Persist exact position periodically
  useEffect(() => {
    try {
      window.localStorage.setItem(RESUME_STORAGE_KEY, String(Math.floor(currentSec)));
    } catch {
      // ignore
    }
  }, [currentSec]);

  // Optional browser speech synthesis when playing and unmuted
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (playing && !muted) {
      const utter = new SpeechSynthesisUtterance(chapter.narration);
      utter.rate = speed;
      window.speechSynthesis.speak(utter);
    }
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [playing, muted, chapter.id, chapter.narration, speed]);

  const handleAskProfessor = async (promptText?: string, struggling = false) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    // Pause lesson & preserve exact position
    setPlaying(false);
    setAsking(true);
    setQuestion(q);
    try {
      const res = await fetch('/api/professor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, timestampSec: currentSec, depth, struggling }),
      });
      const data = await res.json();
      if (res.ok && data.answer) {
        setProfReply({
          answer: data.answer,
          suggestedCode: data.suggestedCode,
          sourceNote: data.sourceNote || 'Live AI Professor (text/voice)',
          misconceptionDetected: data.misconceptionDetected ?? null,
        });
      }
    } finally {
      setAsking(false);
    }
  };

  const handleToggleMic = () => {
    setMicError(null);
    if (typeof window === 'undefined') return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicError('Voice input is not supported in this browser. Please type your question below.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      setMicActive(true);
      rec.onresult = (ev: any) => {
        const transcript = ev?.results?.[0]?.[0]?.transcript || '';
        setMicActive(false);
        if (transcript) {
          setQuestion(transcript);
          handleAskProfessor(transcript);
        }
      };
      rec.onerror = () => {
        setMicActive(false);
        setMicError('Microphone permission denied or unavailable. Use text input instead.');
      };
      rec.onend = () => setMicActive(false);
      rec.start();
    } catch {
      setMicActive(false);
      setMicError('Could not start voice capture. Use text input instead.');
    }
  };

  const handleSaveNotes = () => {
    try {
      window.localStorage.setItem(NOTES_STORAGE_KEY, notesText);
      window.localStorage.setItem(RESUME_STORAGE_KEY, String(Math.floor(currentSec)));
      setSavedToast('Lesson position & notes saved.');
      window.setTimeout(() => setSavedToast(null), 2200);
    } catch {
      // ignore
    }
  };

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      containerRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const quizCorrectCount = FOR_LOOPS_PRACTICE_QUIZ.filter(
    (q) => quizAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <div
      ref={containerRef}
      data-testid="ai-professor-classroom"
      className="min-h-screen bg-gradient-to-br from-[#081611] via-[#0d2219] to-[#07120e] text-slate-100 flex flex-col"
    >
      {/* Top Studio Header Bar (matching approved visual reference) */}
      <header className="px-4 md:px-6 py-3 border-b border-emerald-400/15 bg-black/40 backdrop-blur-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#14543D] border border-emerald-400/40 flex items-center justify-center font-black text-white">
            X
          </div>
          <div>
            <p className="text-xs font-black tracking-widest uppercase text-white">XPEDITION</p>
            <p className="text-[10px] text-emerald-300/80">AI Professor Studio · Reference Preview (Phase 7D-R)</p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="px-3 py-1.5 rounded-full bg-[#14543D] text-white font-semibold">Classroom</span>
          <Link href="/code-lab" className="px-3 py-1.5 rounded-full text-slate-300 hover:bg-white/10 transition">
            Code Lab
          </Link>
          <Link href="/laboratory" className="px-3 py-1.5 rounded-full text-slate-300 hover:bg-white/10 transition">
            Virtual Lab
          </Link>
          <Link href="/home" className="px-3 py-1.5 rounded-full text-slate-300 hover:bg-white/10 transition">
            Home
          </Link>
        </nav>

        <button
          type="button"
          onClick={handleSaveNotes}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
        >
          <Save className="w-3.5 h-3.5 text-emerald-400" />
          Save &amp; Exit
        </button>
      </header>

      {savedToast && (
        <div className="bg-emerald-900/90 text-emerald-100 text-xs text-center py-1.5 font-semibold">
          {savedToast}
        </div>
      )}

      {/* Main 16:9 Studio Grid: Left Professor + Center Smartboard + Right Course Panel */}
      <main className="flex-1 p-4 md:p-5 grid grid-cols-1 xl:grid-cols-12 gap-4 max-w-[1600px] w-full mx-auto">
        {/* Studio Canvas (Left Professor + Center Smartboard inside walnut wood backdrop) */}
        <section
          className="xl:col-span-9 rounded-3xl border border-amber-200/15 p-4 md:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 relative overflow-hidden"
          style={{
            background:
              'radial-gradient(circle at 22% 18%, rgba(217, 155, 76, 0.22), transparent 45%), linear-gradient(135deg, #2a1d14 0%, #1c140e 42%, #10241c 100%)',
          }}
        >
          {/* Left Professor Stage */}
          <div className="lg:col-span-4 flex flex-col justify-between rounded-2xl border border-white/10 bg-black/30 p-4 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="px-2.5 py-0.5 rounded-full bg-[#14543D] text-emerald-100 font-semibold">
                AI Professor Stage
              </span>
              <span className="text-amber-200/80 font-mono text-[10px]">Gesture: {chapter.gesture}</span>
            </div>

            {/* Real Video Clip Slot (activates automatically when Gate 4 Colab 120s MP4 is placed in public/professor/clips/) */}
            <div className="relative rounded-xl overflow-hidden border border-emerald-400/20 bg-gradient-to-b from-[#1a2f26] to-[#0b1812] aspect-[3/4] flex flex-col items-center justify-center p-4 text-center">
              <video
                src="/professor/clips/xpedition_professor_for_loops_120s.mp4"
                autoPlay={playing}
                muted={muted}
                playsInline
                onLoadedData={() => setVideoAvailable(true)}
                onError={() => setVideoAvailable(false)}
                className={videoAvailable ? 'w-full h-full object-cover' : 'hidden'}
              />
              {!videoAvailable && (
                <div className="space-y-3">
                  <div className="w-20 h-20 rounded-full mx-auto bg-[#14543D] border-2 border-emerald-400/50 flex items-center justify-center text-2xl font-black text-white shadow-lg">
                    XP
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-white">XPEDITION AI Professor</p>
                    <p className="text-[11px] text-emerald-200/80">
                      Master Reference Saved · MuseTalk 1.5 + Kokoro-82M
                    </p>
                  </div>
                  <div className="rounded-lg bg-black/40 border border-amber-300/25 px-3 py-2 text-[10px] text-amber-100/90 leading-relaxed">
                    <strong>Colab Gate 4 Pending:</strong> Run{' '}
                    <code className="text-emerald-300">xpedition_professor_master_production.ipynb</code> on Colab Pro L4
                    and drop <code className="text-emerald-300">xpedition_professor_for_loops_120s.mp4</code> into{' '}
                    <code className="text-emerald-300">public/professor/clips/</code>.
                  </div>
                </div>
              )}
            </div>

            {/* Synchronized Subtitles / Captions */}
            {captionsOn && (
              <div className="rounded-xl bg-black/55 border border-white/10 p-3 text-[11px] text-slate-200 leading-relaxed">
                <span className="text-emerald-400 font-semibold mr-1">CC:</span>
                {chapter.narration}
              </div>
            )}
          </div>

          {/* Center Dynamic Smartboard */}
          <div className="lg:col-span-8 flex flex-col">
            <ProfessorSmartboard
              chapter={chapter}
              overrideCode={profReply?.suggestedCode || null}
              highlightNote={profReply ? `Professor Answer (${profReply.sourceNote}): ${profReply.answer}` : null}
            />
          </div>
        </section>

        {/* Right Panel: Course Content + Ask the Professor (Dark Forest-Green Glass) */}
        <aside className="xl:col-span-3 rounded-3xl border border-emerald-400/20 bg-[#0b1f18]/90 backdrop-blur-md p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Course Progress Header */}
            <div className="space-y-1.5 pb-3 border-b border-white/10">
              <h1 className="text-base font-bold text-white">Python Programming</h1>
              <p className="text-xs text-emerald-200/80">Module 3: Control Flow</p>
              <div className="flex items-center gap-2 pt-1">
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${Math.max(12, progressPct)}%` }} />
                </div>
                <span className="text-xs font-semibold text-emerald-300">{Math.max(12, progressPct)}%</span>
              </div>
            </div>

            {/* Course Content Syllabus (3.1 - 3.6) */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">Course Content</h2>
              <div className="space-y-1">
                {MODULE_3_SYLLABUS.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs transition ${
                      item.status === 'current'
                        ? 'bg-[#14543D] text-white font-bold border border-emerald-400/40'
                        : 'text-slate-300 bg-white/[0.03]'
                    }`}
                  >
                    {item.status === 'completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : item.status === 'current' ? (
                      <Play className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="truncate">
                      {item.code} {item.title}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Chapter Quick Jump */}
            <div className="space-y-1.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-200/80">
                Lesson Chapters ({FOR_LOOPS_CHAPTERS.length})
              </h2>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {FOR_LOOPS_CHAPTERS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setCurrentSec(ch.startSec);
                      setProfReply(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer transition ${
                      ch.id === chapter.id
                        ? 'bg-emerald-500/25 text-emerald-200 font-semibold'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">{ch.title}</span>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      {formatTimeMMSS(ch.startSec)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Ask the Professor Section */}
          <div className="space-y-2.5 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                Ask the Professor <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              </h2>
              {profReply && (
                <button
                  type="button"
                  onClick={() => {
                    setProfReply(null);
                    setPlaying(true);
                  }}
                  className="text-[10px] text-emerald-300 hover:underline cursor-pointer"
                >
                  Resume Lesson
                </button>
              )}
            </div>

            {/* Teaching Depth Selector (Beginner / Intermediate / Advanced) */}
            <div className="flex items-center justify-between gap-1 text-[10px]">
              {(['beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDepth(lvl)}
                  className={`flex-1 py-1 rounded-lg capitalize font-semibold cursor-pointer transition ${
                    depth === lvl
                      ? 'bg-[#14543D] text-white border border-emerald-400/40'
                      : 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400">
              Live text &amp; voice Q&amp;A (pauses lesson automatically; not real-time video).
            </p>
            {profReply?.misconceptionDetected && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-400/35 px-2.5 py-2 text-[10.5px] text-amber-200 leading-snug">
                {profReply.misconceptionDetected}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskProfessor();
              }}
              className="flex items-center gap-1.5 rounded-full bg-black/40 border border-white/15 px-3 py-1.5"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question or doubt..."
                aria-label="Ask the Professor"
                className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={handleToggleMic}
                className={`p-1.5 rounded-full cursor-pointer ${
                  micActive ? 'bg-rose-600 text-white' : 'bg-[#14543D] text-white hover:bg-emerald-700'
                }`}
                title="Voice input (with text fallback)"
              >
                {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="p-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 cursor-pointer"
                title="Send question"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>

            {micError && <p className="text-[10px] text-amber-300">{micError}</p>}

            <div className="space-y-1.5">
              <button
                type="button"
                disabled={asking}
                onClick={() =>
                  handleAskProfessor(
                    `I am struggling with "${chapter.title}". Explain it with a much simpler everyday analogy.`,
                    true
                  )
                }
                className="w-full text-left px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-[11px] font-semibold text-amber-200 transition cursor-pointer"
              >
                Struggling? Explain this simpler
              </button>
              {ASK_PROFESSOR_QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={asking}
                  onClick={() => handleAskProfessor(chip)}
                  className="w-full text-left px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-slate-200 transition cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </main>

      {/* Optional Slide-Up Drawer for Notes / Personalized Recall / Practice Quiz */}
      {activeDrawer !== 'none' && (
        <section className="mx-4 md:mx-6 mb-3 rounded-2xl border border-emerald-400/25 bg-[#0a1d16] p-4 max-w-[1600px] self-center w-[calc(100%-2rem)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-white capitalize">
              {activeDrawer === 'recall'
                ? 'Personalized 1–2 Minute Recall (Skippable)'
                : activeDrawer === 'practice'
                  ? 'Module 3.3 Formative Practice Quiz'
                  : activeDrawer === 'flashcards'
                    ? 'Module 3.3 Concept Flashcards'
                    : 'Lesson Notes'}
            </h3>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeDrawer === 'notes' && (
            <div className="space-y-2">
              <textarea
                value={notesText}
                onChange={(e) => setNotesText(e.target.value)}
                rows={4}
                placeholder="Write your Python For Loop notes here..."
                className="w-full rounded-xl bg-black/40 border border-white/15 p-3 text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveNotes}
                className="px-4 py-1.5 rounded-lg bg-[#14543D] text-white text-xs font-semibold cursor-pointer"
              >
                Save Notes
              </button>
            </div>
          )}

          {activeDrawer === 'recall' && (
            <div className="space-y-3 text-xs text-slate-200">
              <p>
                Welcome back! You paused at <strong>{formatTimeMMSS(currentSec)}</strong> ({chapter.title}). Here is
                your quick 60-second recap before resuming:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-emerald-100/90">
                <li>
                  <code>for item in sequence:</code> runs the indented block once per element.
                </li>
                <li>
                  <code>range(start, stop, step)</code> includes <code>start</code> and stops <em>before</em>{' '}
                  <code>stop</code>.
                </li>
                <li>Always initialize accumulator variables before the loop starts.</li>
              </ul>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDrawer('none');
                    setPlaying(true);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#14543D] text-white font-semibold cursor-pointer"
                >
                  Resume at {formatTimeMMSS(currentSec)}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="px-4 py-1.5 rounded-lg bg-white/10 text-slate-200 font-semibold cursor-pointer"
                >
                  Skip Recall
                </button>
              </div>
            </div>
          )}

          {activeDrawer === 'flashcards' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {[
                {
                  front: 'What does range(1, 5) produce in Python?',
                  back: '1, 2, 3, 4 — the stop argument (5) is exclusive.',
                },
                {
                  front: 'Why must the loop body be indented?',
                  back: 'Python uses indentation (4 spaces) to define which statements repeat inside the for loop.',
                },
                {
                  front: 'What does the third argument in range(0, 10, 2) do?',
                  back: 'It sets the step size (+2), yielding 0, 2, 4, 6, 8.',
                },
              ].map((card, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setFlippedCard((prev) => (prev === idx ? null : idx))}
                  className="text-left rounded-xl bg-black/40 border border-emerald-400/25 p-3.5 space-y-1.5 hover:bg-emerald-950/40 transition cursor-pointer"
                >
                  <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
                    {flippedCard === idx ? 'Answer (Click to flip)' : `Flashcard ${idx + 1} (Click to reveal)`}
                  </p>
                  <p className="text-white font-medium leading-relaxed">
                    {flippedCard === idx ? card.back : card.front}
                  </p>
                </button>
              ))}
            </div>
          )}

          {activeDrawer === 'practice' && (
            <div className="space-y-3 text-xs">
              {FOR_LOOPS_PRACTICE_QUIZ.map((q, idx) => (
                <div key={q.id} className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-2">
                  <p className="font-semibold text-white">
                    {idx + 1}. {q.prompt}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {q.options.map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer ${
                          quizAnswers[q.id] === optIdx
                            ? 'border-emerald-400 bg-emerald-950/60 text-white'
                            : 'border-white/10 text-slate-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={quizAnswers[q.id] === optIdx}
                          onChange={() => setQuizAnswers((p) => ({ ...p, [q.id]: optIdx }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                  {quizSubmitted && (
                    <p className={quizAnswers[q.id] === q.correctIndex ? 'text-emerald-400' : 'text-amber-300'}>
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}
              <div className="flex items-center justify-between">
                {quizSubmitted ? (
                  <span className="font-bold text-emerald-300">
                    Score: {quizCorrectCount} / {FOR_LOOPS_PRACTICE_QUIZ.length}
                  </span>
                ) : (
                  <span className="text-slate-400">Select answers to verify mastery</span>
                )}
                <button
                  type="button"
                  onClick={() => setQuizSubmitted(true)}
                  className="px-4 py-1.5 rounded-lg bg-[#14543D] text-white font-semibold cursor-pointer"
                >
                  Check Answers
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Bottom Playback & Action Control Bar (matching approved visual reference) */}
      <footer className="px-4 md:px-6 py-3 border-t border-white/10 bg-black/55 backdrop-blur-md space-y-2.5">
        {/* Timeline Scrubber */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            data-testid="professor-play-btn"
            onClick={() => setPlaying((p) => !p)}
            className="p-2 rounded-full bg-[#14543D] hover:bg-emerald-700 text-white cursor-pointer"
            aria-label={playing ? 'Pause lesson' : 'Play lesson'}
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <span className="text-xs font-mono text-slate-200 w-24 shrink-0">
            {formatTimeMMSS(currentSec)} / {formatTimeMMSS(FOR_LOOPS_TOTAL_SECONDS)}
          </span>
          <input
            type="range"
            min={0}
            max={FOR_LOOPS_TOTAL_SECONDS}
            value={Math.floor(currentSec)}
            onChange={(e) => setCurrentSec(Number(e.target.value))}
            aria-label="Lesson timeline"
            className="flex-1 accent-emerald-400 cursor-pointer"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
              aria-label="Toggle audio"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCaptionsOn((c) => !c)}
              className={`p-1.5 rounded-lg cursor-pointer ${
                captionsOn ? 'bg-emerald-600/30 text-emerald-300' : 'text-slate-400 hover:bg-white/10'
              }`}
              aria-label="Toggle captions"
            >
              <Subtitles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : s === 1.5 ? 0.75 : 1))}
              className="px-2 py-1 rounded-lg bg-white/10 text-xs font-mono text-slate-200 cursor-pointer"
            >
              {speed.toFixed(2).replace(/\.00$/, '.0')}x
            </button>
            <button
              type="button"
              onClick={handleFullscreen}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 cursor-pointer"
              aria-label="Toggle fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Action Pills: Notes, Recall, Ask XIRA, Code Lab, Practice */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveDrawer((d) => (d === 'notes' ? 'none' : 'notes'))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
            Notes
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer((d) => (d === 'flashcards' ? 'none' : 'flashcards'))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            Flashcards
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer((d) => (d === 'recall' ? 'none' : 'recall'))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-300" />
            Recall
          </button>
          <Link
            href="/xira"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            Ask XIRA
          </Link>
          <Link
            href="/code-lab"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15"
          >
            <Code2 className="w-3.5 h-3.5 text-emerald-300" />
            Code Lab
          </Link>
          <button
            type="button"
            onClick={() => setActiveDrawer((d) => (d === 'practice' ? 'none' : 'practice'))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
          >
            <Target className="w-3.5 h-3.5 text-emerald-300" />
            Practice
          </button>
        </div>
      </footer>
    </div>
  );
};

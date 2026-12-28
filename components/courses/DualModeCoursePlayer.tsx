'use client';

/**
 * XPEDITION Phase 7D.5 — Dual Teaching Modes Course Player
 *
 * A. Lecture Mode:
 *    - Deterministic synchronized lecture timeline (honestly labeled; never falsely
 *      labeled as a prerecorded MP4 video)
 *    - Animated Buddy Instructor + Progressive Smart Board + Subtitles & Transcript
 *    - Play/Pause, Seek bar, Playback Speed (0.75x–2x), Chapter Navigation, Resume
 *
 * B. Interactive Mode:
 *    - Beginner / Intermediate / Advanced depth switcher
 *    - Live embedded sandboxed Code Lab runner for lesson code demonstrations
 *    - Formative misconception checkpoint with immediate feedback
 *    - Pause & Ask XIRA contextual doubt drawer (never auto-completes assessments)
 */

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  CheckCircle2,
  Sparkles,
  Code2,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Film,
} from 'lucide-react';
import type { CourseDefinition, CourseLesson, CourseModule } from '@/lib/courses/courseCatalog';
import { getAllCourseLessonsFlat } from '@/lib/courses/courseCatalog';
import { executeCodeLab, type ExecutionResult } from '@/lib/codelab/sandboxRuntime';
import { BuddyInstructorStage } from './BuddyInstructorStage';

interface DualModeCoursePlayerProps {
  course: CourseDefinition;
  module: CourseModule;
  lesson: CourseLesson;
}

export const DualModeCoursePlayer: React.FC<DualModeCoursePlayerProps> = ({
  course,
  module,
  lesson,
}) => {
  const [mode, setMode] = useState<'lecture' | 'interactive'>('lecture');
  const [playing, setPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speed, setSpeed] = useState<number>(1);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [depth, setDepth] = useState<'beginner' | 'standard' | 'advanced'>('standard');
  const [codeValue, setCodeValue] = useState<string>('');
  const [codeResult, setCodeResult] = useState<ExecutionResult | null>(null);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [xiraReply, setXiraReply] = useState<string | null>(null);
  const [lessonCompleted, setLessonCompleted] = useState(false);

  const script = lesson.script;
  const totalSec = Math.max(1, script.totalDurationSec);

  // Locate active segment for current playback time
  const activeSegIdx = Math.max(
    0,
    script.segments.findIndex(
      (s, i) =>
        elapsedSec >= s.startSec &&
        (elapsedSec < s.startSec + s.durationSec || i === script.segments.length - 1)
    )
  );
  const activeSeg = script.segments[activeSegIdx] || script.segments[0];

  useEffect(() => {
    const firstCode = script.segments.find((s) => s.codeDemo)?.codeDemo?.code || '';
    setCodeValue(firstCode);
    setCodeResult(null);
    setSelectedOpt(null);
    setXiraReply(null);

    // Load local resume position & completion state
    try {
      const saved = window.localStorage.getItem(`xp_course_lesson_${course.id}_${lesson.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.elapsedSec === 'number') setElapsedSec(parsed.elapsedSec);
        if (parsed.completed) setLessonCompleted(true);
      }
    } catch {}
  }, [course.id, lesson.id, script.segments]);

  // Deterministic timeline playback ticker
  useEffect(() => {
    if (!playing || mode !== 'lecture') return;
    const id = setInterval(() => {
      setElapsedSec((prev) => {
        const next = Number((prev + 0.25 * speed).toFixed(2));
        if (next >= totalSec) {
          setPlaying(false);
          return totalSec;
        }
        return next;
      });
    }, 250);
    return () => clearInterval(id);
  }, [playing, mode, speed, totalSec]);

  // Optional browser speech synthesis narration on segment change
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (playing && voiceEnabled && mode === 'lecture') {
      const u = new SpeechSynthesisUtterance(activeSeg.narration);
      u.rate = speed;
      window.speechSynthesis.speak(u);
    }
    return () => {
      try { window.speechSynthesis.cancel(); } catch {}
    };
  }, [activeSeg.id, playing, voiceEnabled, mode, speed, activeSeg.narration]);

  // Persist resume checkpoint locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        `xp_course_lesson_${course.id}_${lesson.id}`,
        JSON.stringify({ elapsedSec, completed: lessonCompleted, updatedAt: Date.now() })
      );
    } catch {}
  }, [course.id, lesson.id, elapsedSec, lessonCompleted]);

  const markComplete = () => {
    setLessonCompleted(true);
    try {
      const key = `xp_course_progress_${course.id}`;
      const raw = window.localStorage.getItem(key);
      const completedIds: string[] = raw ? JSON.parse(raw) : [];
      if (!completedIds.includes(lesson.id)) {
        window.localStorage.setItem(key, JSON.stringify([...completedIds, lesson.id]));
      }
    } catch {}
  };

  const flat = getAllCourseLessonsFlat(course);
  const flatIdx = flat.findIndex((x) => x.lesson.id === lesson.id);
  const prevItem = flatIdx > 0 ? flat[flatIdx - 1] : null;
  const nextItem = flatIdx >= 0 && flatIdx < flat.length - 1 ? flat[flatIdx + 1] : null;
  const demoSpec = script.segments.find((s) => s.codeDemo)?.codeDemo;
  const chkSpec = script.segments.find((s) => s.checkpointQuestion)?.checkpointQuestion;

  return (
    <div className="space-y-4" data-testid="dual-mode-course-player">
      {/* Top Bar */}
      <header className="xp-glass rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={`/courses/${course.id}`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Course
          </Link>
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#14543D] truncate">
              {course.title} · Module {module.moduleNumber}: {module.title}
            </div>
            <h1 className="text-sm sm:text-base font-extrabold truncate">{lesson.title}</h1>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="mode-lecture-btn"
            onClick={() => setMode('lecture')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'lecture' ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            <Film className="w-3.5 h-3.5" /> Lecture Mode
          </button>
          <button
            type="button"
            data-testid="mode-interactive-btn"
            onClick={() => {
              setPlaying(false);
              setMode('interactive');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'interactive' ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Interactive Mode
          </button>
          <button
            type="button"
            data-testid="mark-lesson-complete-btn"
            onClick={markComplete}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
              lessonCompleted ? 'bg-emerald-600 text-white' : 'bg-black/10 hover:bg-black/15'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {lessonCompleted ? 'Completed' : 'Mark Complete'}
          </button>
        </div>
      </header>

      {/* Main Split Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Buddy Instructor + Chapters */}
        <div className="lg:col-span-4 space-y-3">
          <BuddyInstructorStage
            gesture={activeSeg.gesture}
            speaking={playing && mode === 'lecture'}
            caption={activeSeg.narration}
          />

          <div className="xp-glass rounded-2xl p-3 space-y-2 text-xs">
            <div className="font-extrabold text-[#14543D]">Lesson Chapters ({script.segments.length})</div>
            {script.segments.map((seg, idx) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setElapsedSec(seg.startSec)}
                className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer ${
                  idx === activeSegIdx ? 'bg-[#14543D] text-white font-bold' : 'bg-black/5 hover:bg-black/10'
                }`}
              >
                <span className="truncate">
                  {idx + 1}. {seg.title}
                </span>
                <span className="font-mono text-[10px] shrink-0">{seg.startSec}s</span>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Synchronized Smart Board (Lecture Mode) OR Interactive Workbench */}
        <div className="lg:col-span-8 space-y-3">
          {mode === 'lecture' ? (
            <div className="xp-glass-elevated rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-[#E3ECE5] text-[#14543D] font-bold">
                  Deterministic Synchronized Lecture Timeline · {activeSeg.title}
                </span>
                <span className="font-mono opacity-75">
                  {Math.floor(elapsedSec)}s / {totalSec}s
                </span>
              </div>

              {/* Smart Board Surface */}
              <div className="rounded-2xl bg-[#0B1220] text-slate-100 p-4 sm:p-5 space-y-3 border-2 border-[#14543D]/40 min-h-[220px]">
                <h2 className="text-base sm:text-lg font-extrabold text-emerald-300">
                  {activeSeg.title}
                </h2>
                <ul className="space-y-2 text-xs sm:text-sm">
                  {activeSeg.boardMarkdown.map((line, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-emerald-400 font-bold">▸</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                {activeSeg.codeDemo && (
                  <pre className="rounded-xl bg-slate-900 border border-slate-700 p-3 font-mono text-xs text-sky-300 overflow-x-auto">
                    {activeSeg.codeDemo.code}
                  </pre>
                )}
              </div>

              {/* Live Subtitle Bar */}
              <div className="rounded-xl bg-black/5 px-3.5 py-2.5 text-xs leading-relaxed">
                <span className="font-bold text-[#14543D] mr-1.5">Subtitle:</span>
                {activeSeg.narration}
              </div>

              {/* Playback Controls */}
              <div className="space-y-2">
                <input
                  type="range"
                  aria-label="Seek lecture timeline"
                  min={0}
                  max={totalSec}
                  step={0.5}
                  value={elapsedSec}
                  onChange={(e) => setElapsedSec(Number(e.target.value))}
                  className="w-full accent-[#14543D]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="lecture-play-btn"
                      onClick={() => setPlaying((p) => !p)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#14543D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {playing ? 'Pause' : 'Play Lecture'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVoiceEnabled((v) => !v)}
                      className="px-2.5 py-1.5 rounded-xl bg-black/5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      {voiceEnabled ? 'Voice On' : 'Voice Off'}
                    </button>
                  </div>
                  <div className="flex items-center gap-1 text-xs">
                    {[0.75, 1, 1.25, 1.5, 2].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setSpeed(sp)}
                        className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                          speed === sp ? 'bg-[#14543D] text-white' : 'bg-black/5'
                        }`}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Interactive Mode */
            <div className="xp-glass-elevated rounded-3xl p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-extrabold text-sm text-[#14543D]">Interactive Practice &amp; Depth</div>
                <div className="flex items-center gap-1">
                  {(['beginner', 'standard', 'advanced'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDepth(d)}
                      className={`px-2.5 py-1 rounded-lg capitalize font-bold cursor-pointer ${
                        depth === d ? 'bg-[#14543D] text-white' : 'bg-black/5'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-black/5 p-3.5 leading-relaxed">
                {depth === 'beginner'
                  ? lesson.beginnerNote
                  : depth === 'advanced'
                    ? lesson.advancedNote
                    : lesson.summary}
              </div>

              {/* Embedded Live Sandboxed Code Runner */}
              {demoSpec && (
                <div className="rounded-2xl border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between font-bold">
                    <span className="inline-flex items-center gap-1 text-[#14543D]">
                      <Code2 className="w-3.5 h-3.5" /> Interactive Code Demo ({demoSpec.language})
                    </span>
                    <button
                      type="button"
                      data-testid="lesson-run-code-btn"
                      onClick={async () => {
                        const res = await executeCodeLab(demoSpec.language, codeValue);
                        setCodeResult(res);
                      }}
                      className="px-3 py-1 rounded-lg bg-[#14543D] text-white font-bold cursor-pointer"
                    >
                      Run in Sandbox
                    </button>
                  </div>
                  <textarea
                    value={codeValue}
                    onChange={(e) => setCodeValue(e.target.value)}
                    rows={5}
                    className="w-full rounded-xl bg-slate-950 text-emerald-200 p-2.5 font-mono text-xs"
                  />
                  {codeResult && (
                    <pre className="rounded-xl bg-slate-900 text-sky-300 p-2.5 font-mono text-xs">
                      {codeResult.stderr ? `ERROR: ${codeResult.stderr}` : codeResult.stdout.join('\n')}
                    </pre>
                  )}
                </div>
              )}

              {/* Formative Checkpoint */}
              {chkSpec && (
                <div className="rounded-2xl border border-emerald-600/25 bg-emerald-500/5 p-3.5 space-y-2">
                  <div className="font-extrabold text-[#14543D]">Retrieval Checkpoint</div>
                  <p className="font-semibold">{chkSpec.prompt}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {chkSpec.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedOpt(idx)}
                        className={`text-left px-3 py-2 rounded-xl border cursor-pointer ${
                          selectedOpt === idx
                            ? idx === chkSpec.correctIndex
                              ? 'border-emerald-600 bg-emerald-500/15 font-bold'
                              : 'border-rose-500 bg-rose-500/15 font-bold'
                            : 'border-slate-200 bg-white/80 hover:border-[#14543D]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {selectedOpt !== null && (
                    <div className="text-[11px] font-semibold">
                      {selectedOpt === chkSpec.correctIndex
                        ? `Correct! ${chkSpec.explanation}`
                        : `Not quite — review the concept foundation: ${chkSpec.explanation}`}
                    </div>
                  )}
                </div>
              )}

              {/* Pause & Ask XIRA */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setXiraReply(
                      `XIRA Contextual Guide (${lesson.title}): Objective is "${script.learningObjectives[0]}". Try testing a small boundary input in the code runner above—I can explain concepts and errors, while you complete the final assessment independently.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 text-[#14543D] font-bold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Pause &amp; Ask XIRA
                </button>
                <span className="text-[10px] opacity-65">Instructor: {course.instructor}</span>
              </div>
              {xiraReply && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-600/20 p-2.5">
                  {xiraReply}
                </div>
              )}
            </div>
          )}

          {/* Lesson Navigation Footer */}
          <div className="flex items-center justify-between gap-2">
            {prevItem ? (
              <Link
                href={`/courses/${course.id}/learn/${prevItem.lesson.id}`}
                className="px-3.5 py-2 rounded-xl xp-glass text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Previous Lesson
              </Link>
            ) : (
              <div />
            )}
            {nextItem ? (
              <Link
                href={`/courses/${course.id}/learn/${nextItem.lesson.id}`}
                className="px-3.5 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                Next Lesson <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link
                href={`/courses/${course.id}/assessment`}
                className="px-3.5 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                Proceed to Final Assessment <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

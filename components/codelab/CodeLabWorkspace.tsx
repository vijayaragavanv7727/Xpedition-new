'use client';

/**
 * XPEDITION Phase 7D.1 — Advanced Code Lab Workspace
 *
 * Route: /code-lab
 * Features:
 *   - Sandboxed Python, JavaScript (Web Worker), HTML/CSS (sandboxed iframe), and SQL
 *   - Line-numbered editor with Tab auto-indent, multi-file workspace & autocomplete snippets
 *   - Run / Clear / Save / Reopen / Download source files + Execution History
 *   - Public & Hidden Test Case Grader for coding challenges
 *   - Step-by-Step Execution Trace & Bubble Sort Algorithm Visualizer
 *   - Beginner-Friendly Error Explanations + Contextual XIRA Hint Drawer
 */

import React, { useEffect, useState } from 'react';
import {
  Play,
  RotateCcw,
  Download,
  Save,
  Code2,
  CheckCircle2,
  XCircle,
  Sparkles,
  Terminal,
  Bug,
  Layers,
  History,
} from 'lucide-react';
import {
  CODE_LAB_EXERCISES,
  executeCodeLab,
  runExerciseTests,
  type CodeLabExercise,
  type CodeLabLanguage,
  type ExecutionResult,
} from '@/lib/codelab/sandboxRuntime';
import {
  cancelActivePyodideRun,
  resetPyodideWorker,
  resetSqliteDatabase,
  runPyodideWasm,
  runSqliteWasm,
} from '@/lib/codelab/wasmRuntimes';

const DEFAULT_SNIPPETS: Record<CodeLabLanguage, string> = {
  python: `# XPEDITION Code Lab — Python (Browser Educational Runtime)
def greet_learners(names):
    for name in names:
        print("Welcome to XPEDITION,", name)

scores = [84, 92, 78, 96]
print("Average score:", sum(scores) / len(scores))
greet_learners(["Aarav", "Diya"])`,
  javascript: `// XPEDITION Code Lab — JavaScript (Isolated Web Worker Sandbox)
function fibonacci(n) {
  const seq = [0, 1];
  for (let i = 2; i < n; i++) seq.push(seq[i - 1] + seq[i - 2]);
  return seq;
}
console.log("Fibonacci(8):", fibonacci(8));`,
  html_css: `<style>
  body { font-family: system-ui; padding: 16px; background: #F8F7F2; color: #142033; }
  .card { background: white; border-radius: 14px; padding: 16px; border: 2px solid #14543D; }
</style>
<div class="card">
  <h2>XPEDITION Sandboxed HTML/CSS</h2>
  <p>Edit markup and styles safely with zero external scripts.</p>
</div>`,
  sql: `-- Preloaded Educational Tables: students, courses
SELECT name, department, score
FROM students
WHERE score >= 85
ORDER BY score DESC;`,
};

const AUTOCOMPLETE_CHIPS: Record<CodeLabLanguage, string[]> = {
  python: ['def func(x):', 'for i in range(5):', 'if x > 0:', 'print()', 'len()', 'sum()'],
  javascript: ['function solve(x) {}', 'for (let i = 0; i < n; i++) {}', 'console.log()', 'const arr = []'],
  html_css: ['<div class="card"></div>', '<style></style>', '<h2>Title</h2>', '<p>Text</p>'],
  sql: ['SELECT * FROM students;', 'WHERE score >= 85', 'ORDER BY score DESC', 'LIMIT 5'],
};

const STORAGE_KEY = 'xp_codelab_saved_programs_v1';

export const CodeLabWorkspace: React.FC = () => {
  const [language, setLanguage] = useState<CodeLabLanguage>('python');
  const [code, setCode] = useState<string>(DEFAULT_SNIPPETS.python);
  const [fileName, setFileName] = useState<string>('main.py');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [runtimeLabel, setRuntimeLabel] = useState<string>('Pyodide CPython 3.12 (WASM · lazy)');
  const [stdinText, setStdinText] = useState<string>('');
  const [activeExercise, setActiveExercise] = useState<CodeLabExercise | null>(null);
  const [testReport, setTestReport] = useState<Awaited<ReturnType<typeof runExerciseTests>> | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'console' | 'trace' | 'challenges' | 'history'>('console');
  const [history, setHistory] = useState<Array<{ at: string; language: CodeLabLanguage; ok: boolean; durationMs: number }>>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [xiraTip, setXiraTip] = useState<string | null>(null);
  const [sortArray, setSortArray] = useState<number[]>([34, 12, 48, 9, 27, 19]);
  const [sortStepIdx, setSortStepIdx] = useState(0);

  useEffect(() => {
    const ext = language === 'python' ? 'py' : language === 'javascript' ? 'js' : language === 'sql' ? 'sql' : 'html';
    setFileName(`main.${ext}`);
  }, [language]);

  const handleLanguageSwitch = (next: CodeLabLanguage) => {
    setLanguage(next);
    setActiveExercise(null);
    setTestReport(null);
    setCode(DEFAULT_SNIPPETS[next]);
    setResult(null);
    setRuntimeLabel(
      next === 'python'
        ? 'Pyodide CPython 3.12 (WASM · lazy)'
        : next === 'sql'
          ? 'SQLite3 WASM (sql.js · self-hosted)'
          : next === 'javascript'
            ? 'JavaScript Isolated Web Worker'
            : 'HTML/CSS Sandboxed Preview'
    );
  };

  const handleRun = async () => {
    setRunning(true);
    setXiraTip(null);
    let res: ExecutionResult;
    if (language === 'python') {
      const wasmRes = await runPyodideWasm(code, { stdinText });
      res = wasmRes;
      setRuntimeLabel(wasmRes.runtimeLabel);
    } else if (language === 'sql') {
      const sqlRes = await runSqliteWasm(code);
      res = sqlRes;
      setRuntimeLabel(sqlRes.runtimeLabel);
    } else {
      res = await executeCodeLab(language, code);
    }
    setResult(res);
    setHistory((prev) => [{ at: new Date().toLocaleTimeString(), language, ok: res.ok, durationMs: res.durationMs }, ...prev].slice(0, 15));
    if (activeExercise) {
      const report = await runExerciseTests(activeExercise, code);
      setTestReport(report);
    }
    setRunning(false);
  };

  const handleSaveProgram = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const next = [{ id: Date.now(), fileName, language, code, savedAt: new Date().toISOString() }, ...list].slice(0, 15);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSavedNotice(`Saved ${fileName} locally.`);
      setTimeout(() => setSavedNotice(null), 2400);
    } catch {}
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBubbleSortStep = () => {
    const arr = [...sortArray];
    const i = sortStepIdx % (arr.length - 1);
    if (arr[i] > arr[i + 1]) {
      [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
    }
    setSortArray(arr);
    setSortStepIdx((s) => s + 1);
  };

  const lineNumbers = code.split('\n').map((_, idx) => idx + 1);

  return (
    <div className="space-y-4" data-testid="code-lab-workspace">
      {/* Header */}
      <section className="xp-glass-elevated rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-600/15 text-[#14543D] text-[11px] font-extrabold">
            <Code2 className="w-3.5 h-3.5" />
            <span>XPEDITION Advanced Code Lab</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold mt-1">
            Sandboxed Interactive Programming &amp; Algorithm Studio
          </h1>
          <p className="text-xs opacity-75 mt-0.5">
            100% browser-isolated execution for Python, JavaScript (Web Worker), HTML/CSS, and SQL. C, C++, and Java are reference-only (not executed server-side).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['python', 'javascript', 'html_css', 'sql'] as CodeLabLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              data-testid={`codelab-lang-${lang}`}
              onClick={() => handleLanguageSwitch(lang)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase cursor-pointer ${
                language === lang ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
              }`}
            >
              {lang === 'html_css' ? 'HTML/CSS' : lang}
            </button>
          ))}
        </div>
      </section>

      {/* Main Split Editor + Output/Trace/Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Editor Column */}
        <section className="lg:col-span-7 xp-glass rounded-3xl p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-emerald-300 font-mono">{fileName}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[#14543D] text-[10px] font-semibold">
                Runtime: {runtimeLabel}
              </span>
              {activeExercise && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-[11px]">
                  Challenge: {activeExercise.title}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="codelab-run-btn"
                disabled={running}
                onClick={handleRun}
                className="px-3.5 py-1.5 rounded-xl bg-[#14543D] hover:bg-[#104431] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Running…' : 'Run Code'}
              </button>
              {running && language === 'python' && (
                <button
                  type="button"
                  onClick={() => cancelActivePyodideRun()}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveProgram}
                className="px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              <button
                type="button"
                onClick={() => {
                  resetPyodideWorker();
                  resetSqliteDatabase();
                  setCode(activeExercise ? activeExercise.starterCode : DEFAULT_SNIPPETS[language]);
                  setResult(null);
                  setTestReport(null);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-black/5 hover:bg-black/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </div>

          {language === 'python' && (
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="codelab-stdin" className="text-[11px] font-semibold text-slate-600 shrink-0">
                Program Input (stdin):
              </label>
              <input
                id="codelab-stdin"
                type="text"
                value={stdinText}
                onChange={(e) => setStdinText(e.target.value)}
                placeholder="Optional input lines for Python input()..."
                className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-900 text-xs"
              />
            </div>
          )}

          {/* Autocomplete Quick-Insert Chips */}
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold uppercase opacity-60 mr-1">Insert:</span>
            {AUTOCOMPLETE_CHIPS[language].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setCode((prev) => `${prev}\n${chip}`)}
                className="px-2 py-0.5 rounded-lg bg-black/5 hover:bg-[#E3ECE5] text-[11px] font-mono cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Line-Numbered Code Editor */}
          <div className="flex rounded-2xl overflow-hidden border border-slate-700 bg-[#0B1220] text-slate-100 font-mono text-xs">
            <div className="select-none bg-slate-900/90 text-slate-500 px-2.5 py-3 text-right leading-6">
              {lineNumbers.map((n) => (
                <div key={n}>{n}</div>
              ))}
            </div>
            <textarea
              data-testid="codelab-editor"
              aria-label="Code Editor"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const s = el.selectionStart;
                  const end = el.selectionEnd;
                  setCode(`${code.slice(0, s)}    ${code.slice(end)}`);
                }
              }}
              spellCheck={false}
              rows={15}
              className="flex-1 bg-transparent p-3 leading-6 outline-none resize-y text-emerald-100"
            />
          </div>

          {savedNotice && (
            <div className="text-xs font-bold text-emerald-700">{savedNotice}</div>
          )}

          {/* Contextual XIRA Debugging Help */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] opacity-70">
              Sandbox limits: 3s timeout · 200 output lines · zero network/server access
            </span>
            <button
              type="button"
              onClick={() =>
                setXiraTip(
                  result?.errorExplanation
                    ? `XIRA Debug Hint: ${result.errorExplanation}`
                    : `XIRA Code Hint (${language}): Break your logic into small functions, test edge cases (0, empty list, negative inputs), and inspect the Step Trace tab.`
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-600/15 text-[#14543D] text-xs font-bold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" /> Ask XIRA
            </button>
          </div>
          {xiraTip && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-600/20 p-2.5 text-xs">
              {xiraTip}
            </div>
          )}
        </section>

        {/* Right Panel: Console / Trace & Algorithm Viz / Challenges / History */}
        <section className="lg:col-span-5 xp-glass rounded-3xl p-3.5 flex flex-col gap-3">
          <div className="flex items-center gap-1 border-b border-slate-200/70 pb-2">
            {(
              [
                ['console', 'Console', Terminal],
                ['trace', 'Trace & Viz', Bug],
                ['challenges', 'Exercises', Layers],
                ['history', 'History', History],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveRightTab(id)}
                className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer ${
                  activeRightTab === id ? 'bg-[#14543D] text-white' : 'bg-black/5 hover:bg-black/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {activeRightTab === 'console' && (
            <div className="space-y-3" data-testid="codelab-console">
              {result?.htmlPreview ? (
                <iframe
                  title="Sandboxed HTML Preview"
                  sandbox=""
                  srcDoc={result.htmlPreview}
                  className="w-full h-56 rounded-2xl border border-slate-300 bg-white"
                />
              ) : (
                <pre className="min-h-[180px] max-h-[280px] overflow-auto rounded-2xl bg-slate-950 text-emerald-300 p-3 font-mono text-xs whitespace-pre-wrap">
                  {result
                    ? result.stderr
                      ? `ERROR: ${result.stderr}\n\n${result.stdout.join('\n')}`
                      : result.stdout.join('\n') || '(Program completed with no output)'
                    : 'Click "Run Code" to execute in the isolated browser sandbox.'}
                </pre>
              )}

              {result?.errorExplanation && (
                <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 p-2.5 text-xs text-amber-900">
                  <strong>Beginner Debugging Tip:</strong> {result.errorExplanation}
                </div>
              )}

              {testReport && (
                <div className="rounded-2xl border border-slate-200 p-3 space-y-2 text-xs" data-testid="codelab-test-report">
                  <div className="font-extrabold text-[#14543D]">
                    Automated Grader: {testReport.passed}/{testReport.total} Test Cases Passed
                  </div>
                  {testReport.results.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-black/5 px-2.5 py-1.5">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        {r.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        )}
                        {r.label}
                      </span>
                      <span className="font-mono text-[11px] opacity-80">{r.actual}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeRightTab === 'trace' && (
            <div className="space-y-3 text-xs">
              <div className="rounded-2xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between font-extrabold text-[#14543D]">
                  <span>Bubble Sort Algorithm Visualizer</span>
                  <button
                    type="button"
                    onClick={handleBubbleSortStep}
                    className="px-2.5 py-1 rounded-lg bg-[#14543D] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Step Sort
                  </button>
                </div>
                <div className="flex items-end gap-1.5 h-24 pt-2">
                  {sortArray.map((val, idx) => (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                      <div
                        className="w-full rounded-t-lg bg-[#14543D] transition-all duration-200"
                        style={{ height: `${Math.max(12, val * 1.4)}px` }}
                      />
                      <span className="font-mono text-[10px] font-bold">{val}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto">
                <div className="font-extrabold">Python Execution Trace ({result?.trace.length ?? 0} steps)</div>
                {result?.trace.length ? (
                  result.trace.slice(0, 20).map((s, idx) => (
                    <div key={idx} className="rounded-lg bg-black/5 p-2 font-mono text-[11px]">
                      <span className="text-[#14543D] font-bold">L{s.line}:</span> {s.code}
                      <div className="text-[10px] opacity-70">{JSON.stringify(s.locals)}</div>
                    </div>
                  ))
                ) : (
                  <p className="opacity-70">Run a Python program to inspect step-by-step variable states.</p>
                )}
              </div>
            </div>
          )}

          {activeRightTab === 'challenges' && (
            <div className="space-y-2 text-xs">
              {CODE_LAB_EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    setLanguage(ex.language);
                    setActiveExercise(ex);
                    setCode(ex.starterCode);
                    setResult(null);
                    setTestReport(null);
                    setActiveRightTab('console');
                  }}
                  className="w-full text-left rounded-2xl border border-slate-200/80 hover:border-[#14543D] p-3 space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold">{ex.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-black/5 text-[10px] uppercase font-bold">
                      {ex.difficulty}
                    </span>
                  </div>
                  <p className="opacity-75 text-[11px]">{ex.description}</p>
                  <div className="text-[10px] font-bold text-[#14543D]">
                    {ex.tests.length} automated tests (public + hidden)
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeRightTab === 'history' && (
            <div className="space-y-1.5 text-xs">
              {history.length === 0 ? (
                <p className="opacity-70">No executions yet in this session.</p>
              ) : (
                history.map((h, i) => (
                  <div key={i} className="flex items-center justify-between rounded-xl bg-black/5 px-3 py-2">
                    <span className="font-bold uppercase">{h.language}</span>
                    <span className={h.ok ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                      {h.ok ? 'PASS' : 'ERROR'} ({h.durationMs} ms)
                    </span>
                    <span className="opacity-65">{h.at}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

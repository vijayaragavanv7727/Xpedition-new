/**
 * XPEDITION Phase 7E.4 — Genuine WASM Runtimes for Code Lab
 *
 * 1. SQLite3 WASM (`sql.js`, MIT License):
 *    - Self-hosted `/wasm/sql-wasm.wasm` (zero external CDN dependency).
 *    - Full SQLite3 engine: CREATE TABLE, INSERT, UPDATE, JOIN, GROUP BY,
 *      HAVING, CTEs, subqueries, window functions, resettable in-memory DB.
 *
 * 2. Pyodide CPython WASM (MPL-2.0 License):
 *    - Dedicated isolated Web Worker (`/workers/pyodideWorker.js`), lazy-loaded
 *      only when the learner executes Python in the browser.
 *    - Supports `stdin` input, hard execution cancellation (`worker.terminate()`),
 *      timeout guard, and resettable runtime.
 *    - Transparently falls back to `runPythonEducational()` if offline or in
 *      non-browser environments, always reporting the exact active runtime label.
 */

import {
  explainBeginnerError,
  runPythonEducational,
  type ExecutionResult,
} from './sandboxRuntime';

export interface WasmExecutionResult extends ExecutionResult {
  runtimeLabel: string;
}

// ============================================================================
// 1. GENUINE SQLITE3 WASM ENGINE (sql.js — MIT License)
// ============================================================================
let sqliteModulePromise: Promise<any> | null = null;
let sqliteDbInstance: any = null;

const SEED_SQLITE_SCHEMA = `
CREATE TABLE students (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT NOT NULL,
  year INTEGER NOT NULL,
  score INTEGER NOT NULL
);
INSERT INTO students VALUES
  (1, 'Aarav', 'AI & DS', 2, 94),
  (2, 'Diya', 'CSE', 3, 89),
  (3, 'Karthik', 'ECE', 2, 78),
  (4, 'Meera', 'AI & DS', 4, 91),
  (5, 'Rohan', 'MECH', 1, 82);

CREATE TABLE courses (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  credits INTEGER NOT NULL
);
INSERT INTO courses VALUES
  (101, 'Python Programming', 4),
  (102, 'SQL & Databases', 3),
  (103, 'AI Fundamentals', 4);

CREATE TABLE enrollments (
  student_id INTEGER NOT NULL,
  course_id INTEGER NOT NULL,
  grade TEXT NOT NULL,
  PRIMARY KEY (student_id, course_id)
);
INSERT INTO enrollments VALUES
  (1, 101, 'A+'),
  (1, 103, 'A'),
  (2, 101, 'A'),
  (2, 102, 'A+'),
  (4, 102, 'A'),
  (4, 103, 'A+');
`;

async function getSqliteDatabase() {
  if (sqliteDbInstance) return sqliteDbInstance;
  if (!sqliteModulePromise) {
    sqliteModulePromise = (async () => {
      const mod = await import('sql.js');
      const initSqlJs = mod.default || mod;
      const isBrowser = typeof window !== 'undefined';
      return initSqlJs(
        isBrowser
          ? { locateFile: () => '/wasm/sql-wasm.wasm' }
          : undefined
      );
    })();
  }
  const SQL = await sqliteModulePromise;
  sqliteDbInstance = new SQL.Database();
  sqliteDbInstance.run(SEED_SQLITE_SCHEMA);
  return sqliteDbInstance;
}

export function resetSqliteDatabase(): void {
  if (sqliteDbInstance) {
    try {
      sqliteDbInstance.close();
    } catch {
      // ignore close error
    }
    sqliteDbInstance = null;
  }
}

export async function runSqliteWasm(sql: string): Promise<WasmExecutionResult> {
  const t0 = Date.now();
  const clean = sql.trim();
  if (!clean) {
    return {
      ok: false,
      language: 'sql',
      stdout: [],
      stderr: 'Empty SQL query.',
      errorExplanation: 'Enter a SQL statement such as: SELECT * FROM students;',
      durationMs: 1,
      trace: [],
      runtimeLabel: 'SQLite3 WASM (sql.js)',
    };
  }

  try {
    const db = await getSqliteDatabase();
    const sets = db.exec(clean);
    if (!sets || sets.length === 0) {
      return {
        ok: true,
        language: 'sql',
        stdout: ['Statement executed successfully (0 rows returned).'],
        stderr: null,
        errorExplanation: null,
        durationMs: Math.max(1, Date.now() - t0),
        trace: [],
        sqlRows: [],
        runtimeLabel: 'SQLite3 WASM (sql.js)',
      };
    }

    const last = sets[sets.length - 1];
    const cols: string[] = last.columns || [];
    const values: unknown[][] = (last.values || []).slice(0, 200);
    const sqlRows = values.map((row) => {
      const obj: Record<string, unknown> = {};
      cols.forEach((c, idx) => {
        obj[c] = row[idx];
      });
      return obj;
    });

    const stdout = [
      cols.join(' | '),
      cols.map(() => '---').join('-|-'),
      ...values.map((r) => r.map((v) => String(v ?? 'NULL')).join(' | ')),
    ];

    return {
      ok: true,
      language: 'sql',
      stdout,
      stderr: null,
      errorExplanation: null,
      durationMs: Math.max(1, Date.now() - t0),
      trace: [],
      sqlRows,
      runtimeLabel: 'SQLite3 WASM (sql.js)',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      language: 'sql',
      stdout: [],
      stderr: msg,
      errorExplanation: explainBeginnerError('sql', msg),
      durationMs: Math.max(1, Date.now() - t0),
      trace: [],
      runtimeLabel: 'SQLite3 WASM (sql.js)',
    };
  }
}

// ============================================================================
// 2. GENUINE PYODIDE CPYTHON WASM WORKER (MPL-2.0 License)
// ============================================================================
let activePyodideWorker: Worker | null = null;
let activeCancelReject: (() => void) | null = null;

export function cancelActivePyodideRun(): void {
  if (activePyodideWorker) {
    activePyodideWorker.terminate();
    activePyodideWorker = null;
  }
  if (activeCancelReject) {
    activeCancelReject();
    activeCancelReject = null;
  }
}

export function resetPyodideWorker(): void {
  cancelActivePyodideRun();
}

export async function runPyodideWasm(
  code: string,
  options?: { stdinText?: string; timeoutMs?: number }
): Promise<WasmExecutionResult> {
  // Block host/network escape tokens defensively before handing to worker
  if (/\b(js\.window|js\.document|pyodide_http)\b/.test(code)) {
    return {
      ok: false,
      language: 'python',
      stdout: [],
      stderr: 'Security sandbox blocked restricted browser bridge identifier.',
      errorExplanation: 'Browser DOM and network bridge modules are disabled inside the Code Lab sandbox.',
      durationMs: 1,
      trace: [],
      runtimeLabel: 'Pyodide CPython 3.12 (WASM)',
    };
  }

  // Non-browser environment (e.g., Node.js test runner) -> deterministic educational interpreter
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    const fallback = runPythonEducational(code);
    return {
      ...fallback,
      runtimeLabel: 'Educational Python Fallback (Node/Offline)',
    };
  }

  const timeoutMs = options?.timeoutMs ?? 25000;
  const runId = `py-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return new Promise<WasmExecutionResult>((resolve) => {
    try {
      if (!activePyodideWorker) {
        activePyodideWorker = new Worker('/workers/pyodideWorker.js');
      }
      const worker = activePyodideWorker;

      let settled = false;
      const finish = (res: WasmExecutionResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        activeCancelReject = null;
        resolve(res);
      };

      activeCancelReject = () => {
        finish({
          ok: false,
          language: 'python',
          stdout: [],
          stderr: 'Execution cancelled by user.',
          errorExplanation: 'You cancelled the running Python program and reset the worker.',
          durationMs: 1,
          trace: [],
          runtimeLabel: 'Pyodide CPython 3.12 (WASM)',
        });
      };

      const timer = setTimeout(() => {
        cancelActivePyodideRun();
        finish({
          ok: false,
          language: 'python',
          stdout: [],
          stderr: `Python execution timed out after ${timeoutMs} ms.`,
          errorExplanation: explainBeginnerError('python', 'timed out'),
          durationMs: timeoutMs,
          trace: [],
          runtimeLabel: 'Pyodide CPython 3.12 (WASM)',
        });
      }, timeoutMs);

      worker.onmessage = (ev) => {
        if (ev.data?.id !== runId) return;
        const { ok, stdout, stderr, durationMs, runtimeLabel } = ev.data;
        // Compute lightweight trace via educational parser for visual step table
        const traceSnap = runPythonEducational(code, 400).trace;
        finish({
          ok: Boolean(ok),
          language: 'python',
          stdout: Array.isArray(stdout) ? stdout : [],
          stderr: stderr || null,
          errorExplanation: stderr ? explainBeginnerError('python', stderr) : null,
          durationMs: typeof durationMs === 'number' ? durationMs : 1,
          trace: traceSnap,
          runtimeLabel: runtimeLabel || 'Pyodide CPython 3.12 (WASM)',
        });
      };

      worker.onerror = () => {
        // Offline / CDN blocked fallback — transparently labeled!
        cancelActivePyodideRun();
        const fallback = runPythonEducational(code);
        finish({
          ...fallback,
          runtimeLabel: 'Educational Python Fallback (Offline)',
        });
      };

      worker.postMessage({
        id: runId,
        code,
        stdinText: options?.stdinText || '',
      });
    } catch {
      const fallback = runPythonEducational(code);
      resolve({
        ...fallback,
        runtimeLabel: 'Educational Python Fallback (Offline)',
      });
    }
  });
}

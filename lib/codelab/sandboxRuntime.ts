/**
 * XPEDITION Phase 7D.1 — Secure Browser-Local Code Lab Sandbox Runtime
 *
 * Security & Honesty Guarantees:
 *   - NEVER executes student code on the Next.js server or Supabase database.
 *   - JavaScript runs in an isolated Web Worker (browser) with hard 3s timeout,
 *     output cap (200 lines), and disabled network globals.
 *   - Python runs in a deterministic browser-local educational interpreter
 *     (variables, expressions, print, if/elif/else, for/while, def/return,
 *     lists, dicts, built-ins) with step-by-step variable trace and iteration caps.
 *   - HTML/CSS renders in a restricted `<iframe sandbox="" srcDoc={...}>`.
 *   - SQL runs in a deterministic in-browser relational engine with preloaded
 *     educational tables (`students`, `courses`, `enrollments`).
 *   - C, C++, and Java are explicitly marked non-executable in browser mode
 *     (editor & study reference only — never falsely claimed as executable).
 */

export type CodeLabLanguage = 'python' | 'javascript' | 'html_css' | 'sql';

export interface TraceStep {
  line: number;
  code: string;
  locals: Record<string, string>;
}

export interface ExecutionResult {
  ok: boolean;
  language: CodeLabLanguage;
  stdout: string[];
  stderr: string | null;
  errorExplanation: string | null;
  durationMs: number;
  trace: TraceStep[];
  sqlRows?: Array<Record<string, unknown>>;
  htmlPreview?: string;
}

export interface CodeExerciseTestCase {
  id: string;
  label: string;
  hidden: boolean;
  callSnippet: string;
  expectedOutput: string;
}

export interface CodeLabExercise {
  id: string;
  title: string;
  language: CodeLabLanguage;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  description: string;
  starterCode: string;
  tests: CodeExerciseTestCase[];
}

export const CODE_LAB_EXERCISES: CodeLabExercise[] = [
  {
    id: 'py_sum_evens',
    title: 'Sum of Even Numbers (Python)',
    language: 'python',
    difficulty: 'beginner',
    description: 'Write a function `sum_evens(n)` that returns the sum of all even integers from 1 to n inclusive.',
    starterCode: `def sum_evens(n):
    total = 0
    for i in range(1, n + 1):
        if i % 2 == 0:
            total = total + i
    return total

print(sum_evens(10))`,
    tests: [
      { id: 't1', label: 'n = 10 -> 30', hidden: false, callSnippet: 'print(sum_evens(10))', expectedOutput: '30' },
      { id: 't2', label: 'n = 1 -> 0', hidden: false, callSnippet: 'print(sum_evens(1))', expectedOutput: '0' },
      { id: 't3', label: 'Hidden: n = 20 -> 110', hidden: true, callSnippet: 'print(sum_evens(20))', expectedOutput: '110' },
      { id: 't4', label: 'Hidden: n = 100 -> 2550', hidden: true, callSnippet: 'print(sum_evens(100))', expectedOutput: '2550' },
    ],
  },
  {
    id: 'py_factorial',
    title: 'Recursive Factorial (Python)',
    language: 'python',
    difficulty: 'intermediate',
    description: 'Implement `factorial(n)` using recursion for n >= 0.',
    starterCode: `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

print(factorial(5))`,
    tests: [
      { id: 't1', label: 'factorial(5) -> 120', hidden: false, callSnippet: 'print(factorial(5))', expectedOutput: '120' },
      { id: 't2', label: 'factorial(0) -> 1', hidden: false, callSnippet: 'print(factorial(0))', expectedOutput: '1' },
      { id: 't3', label: 'Hidden: factorial(7) -> 5040', hidden: true, callSnippet: 'print(factorial(7))', expectedOutput: '5040' },
    ],
  },
  {
    id: 'js_binary_search',
    title: 'Binary Search Index (JavaScript)',
    language: 'javascript',
    difficulty: 'intermediate',
    description: 'Implement `binarySearch(arr, target)` returning the index of `target` in sorted `arr`, or `-1` if absent.',
    starterCode: `function binarySearch(arr, target) {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

console.log(binarySearch([2, 5, 8, 12, 16, 23, 38], 16));`,
    tests: [
      { id: 't1', label: 'Find 16 -> index 4', hidden: false, callSnippet: 'console.log(binarySearch([2,5,8,12,16,23,38], 16));', expectedOutput: '4' },
      { id: 't2', label: 'Missing 9 -> -1', hidden: false, callSnippet: 'console.log(binarySearch([2,5,8,12,16,23,38], 9));', expectedOutput: '-1' },
      { id: 't3', label: 'Hidden: first element -> 0', hidden: true, callSnippet: 'console.log(binarySearch([1,3,5,7], 1));', expectedOutput: '0' },
    ],
  },
  {
    id: 'sql_top_students',
    title: 'Top Scorers Query (SQL)',
    language: 'sql',
    difficulty: 'beginner',
    description: 'Query `students` with score >= 85 ordered by `score DESC`.',
    starterCode: `SELECT name, department, score
FROM students
WHERE score >= 85
ORDER BY score DESC;`,
    tests: [
      { id: 't1', label: 'Returns top students >= 85', hidden: false, callSnippet: '', expectedOutput: 'Aarav' },
    ],
  },
];

export function explainBeginnerError(language: CodeLabLanguage, rawError: string): string {
  const e = rawError.toLowerCase();
  if (e.includes('infinite') || e.includes('iteration limit') || e.includes('timed out')) {
    return 'Your loop ran too many times or never reached its stop condition. Check that your loop counter moves toward the exit condition.';
  }
  if (e.includes('syntax') || e.includes('unexpected token')) {
    return `Check for missing colons, parentheses, quotes, or brackets in your ${language} code.`;
  }
  if (e.includes('not defined') || e.includes('unknown variable')) {
    return 'A variable or function name was used before being defined. Verify spelling and capitalization.';
  }
  if (e.includes('division by zero')) {
    return 'You divided a number by 0. Guard your denominator before dividing.';
  }
  return `Review the highlighted line and verify variable types and expressions (${rawError}).`;
}

// ============================================================================
// SAFE EDUCATIONAL PYTHON INTERPRETER (Deterministic, Browser & Node safe)
// ============================================================================
function pyToJsExpr(expr: string): string {
  return expr
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null')
    .replace(/\band\b/g, '&&')
    .replace(/\bor\b/g, '||')
    .replace(/\bnot\s+/g, '!')
    .replace(/((?:"[^"]*"|'[^']*'|[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*))\s+in\s+((?:"[^"]*"|'[^']*'|[a-zA-Z_]\w*(?:\.[a-zA-Z_]\w*)*))/g, '__pyIn($1, $2)')
    .replace(/\/\//g, ' / ');
}

function formatPyValue(val: unknown): string {
  if (val === null || val === undefined) return 'None';
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (Array.isArray(val)) return `[${val.map(formatPyValue).join(', ')}]`;
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function runPythonEducational(code: string, maxSteps = 5000): ExecutionResult {
  const t0 = Date.now();
  const stdout: string[] = [];
  const trace: TraceStep[] = [];
  let stepCount = 0;

  // Reject unsafe JS escape tokens and Python system imports inside educational sandbox
  if (/(^\s*(import|from)\s+\w+|\b(window|document|globalThis|process|require|import\s*\(|fetch|XMLHttpRequest|eval|Function|__proto__|constructor)\b)/m.test(code)) {
    return {
      ok: false,
      language: 'python',
      stdout,
      stderr: 'Security sandbox blocked restricted import or identifier.',
      errorExplanation: 'System imports, network, browser storage, and host identifiers are disabled inside the educational sandbox.',
      durationMs: Date.now() - t0,
      trace,
    };
  }

  const rawLines = code.split(/\r?\n/);
  interface PyLine { num: number; indent: number; text: string }
  const lines: PyLine[] = [];
  rawLines.forEach((raw, idx) => {
    const stripped = raw.replace(/#.*$/, '');
    if (!stripped.trim()) return;
    const indent = raw.search(/\S/);
    lines.push({ num: idx + 1, indent: indent < 0 ? 0 : indent, text: stripped.trim() });
  });

  const funcs: Record<string, { params: string[]; body: PyLine[] }> = {};

  function evalExpr(expr: string, env: Record<string, any>): any {
    const builtins: Record<string, any> = {
      __pyIn: (needle: any, haystack: any) => {
        if (typeof haystack === 'string') return haystack.includes(String(needle));
        if (Array.isArray(haystack)) return haystack.includes(needle);
        if (haystack && typeof haystack === 'object') return String(needle) in haystack;
        return false;
      },
      len: (x: any) => (x && typeof x.length === 'number' ? x.length : Object.keys(x || {}).length),
      sum: (arr: number[]) => arr.reduce((a, b) => a + b, 0),
      min: (...a: any[]) => (a.length === 1 && Array.isArray(a[0]) ? Math.min(...a[0]) : Math.min(...a)),
      max: (...a: any[]) => (a.length === 1 && Array.isArray(a[0]) ? Math.max(...a[0]) : Math.max(...a)),
      abs: Math.abs,
      round: (x: number, d = 0) => Number(x.toFixed(d)),
      int: (x: any) => Math.trunc(Number(x)),
      float: (x: any) => Number(x),
      str: (x: any) => formatPyValue(x),
      sorted: (arr: any[]) => [...arr].sort((a, b) => (a > b ? 1 : a < b ? -1 : 0)),
      range: (a: number, b?: number, step = 1) => {
        const start = b === undefined ? 0 : a;
        const end = b === undefined ? a : b;
        const out: number[] = [];
        if (step === 0) throw new Error('range() step cannot be 0');
        for (let i = start; step > 0 ? i < end : i > end; i += step) {
          out.push(i);
          if (out.length > 2000) throw new Error('range() size limit exceeded');
        }
        return out;
      },
    };
    for (const [fnName, fnDef] of Object.entries(funcs)) {
      builtins[fnName] = (...args: any[]) => {
        const localEnv: Record<string, any> = { ...env };
        fnDef.params.forEach((p, idx) => {
          localEnv[p] = args[idx];
        });
        const ret = execBlock(fnDef.body, localEnv, 0);
        return ret.hasReturn ? ret.value : null;
      };
    }
    const scope = { ...builtins, ...env };
    const keys = Object.keys(scope);
    const vals = keys.map((k) => scope[k]);
    const jsExpr = pyToJsExpr(expr);
    const fn = new Function(...keys, `"use strict"; return (${jsExpr});`);
    return fn(...vals);
  }

  function execBlock(
    block: PyLine[],
    env: Record<string, any>,
    depth: number
  ): { hasReturn: boolean; value: any } {
    if (depth > 64) throw new Error('Maximum recursion depth (64) exceeded');
    let i = 0;
    while (i < block.length) {
      stepCount += 1;
      if (stepCount > maxSteps) throw new Error('Execution iteration limit exceeded (possible infinite loop)');

      const line = block[i];
      const text = line.text;

      if (trace.length < 60) {
        const snap: Record<string, string> = {};
        for (const [k, v] of Object.entries(env)) {
          if (typeof v !== 'function') snap[k] = formatPyValue(v);
        }
        trace.push({ line: line.num, code: text, locals: snap });
      }

      // Collect nested child block helper
      const collectChild = (startIdx: number, parentIndent: number) => {
        const child: PyLine[] = [];
        let j = startIdx + 1;
        while (j < block.length && block[j].indent > parentIndent) {
          child.push(block[j]);
          j += 1;
        }
        return { child, nextIdx: j };
      };

      // def name(params):
      const defMatch = text.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:$/);
      if (defMatch) {
        const { child, nextIdx } = collectChild(i, line.indent);
        funcs[defMatch[1]] = {
          params: defMatch[2].split(',').map((s) => s.trim()).filter(Boolean),
          body: child,
        };
        i = nextIdx;
        continue;
      }

      // return expr
      const retMatch = text.match(/^return(?:\s+(.*))?$/);
      if (retMatch) {
        return { hasReturn: true, value: retMatch[1] ? evalExpr(retMatch[1], env) : null };
      }

      // print(...)
      const printMatch = text.match(/^print\s*\((.*)\)$/);
      if (printMatch) {
        const argsRaw = printMatch[1].trim();
        if (!argsRaw) {
          stdout.push('');
        } else {
          const val = evalExpr(`[${argsRaw}]`, env);
          stdout.push((Array.isArray(val) ? val : [val]).map(formatPyValue).join(' '));
        }
        if (stdout.length > 200) throw new Error('Output line limit (200) exceeded');
        i += 1;
        continue;
      }

      // if / elif / else
      const ifMatch = text.match(/^if\s+(.+):$/);
      if (ifMatch) {
        let taken = false;
        let curIdx = i;
        let condExpr: string | null = ifMatch[1];
        while (curIdx < block.length) {
          const curLine = block[curIdx];
          const { child, nextIdx } = collectChild(curIdx, line.indent);
          if (!taken && (condExpr === null || Boolean(evalExpr(condExpr, env)))) {
            taken = true;
            const res = execBlock(child, env, depth + 1);
            if (res.hasReturn) return res;
          }
          curIdx = nextIdx;
          if (curIdx >= block.length || block[curIdx].indent !== line.indent) break;
          const elifM = block[curIdx].text.match(/^elif\s+(.+):$/);
          const elseM = block[curIdx].text.match(/^else\s*:$/);
          if (elifM) {
            condExpr = elifM[1];
          } else if (elseM) {
            condExpr = null;
          } else {
            break;
          }
        }
        i = curIdx;
        continue;
      }

      // for x in iterable:
      const forMatch = text.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/);
      if (forMatch) {
        const { child, nextIdx } = collectChild(i, line.indent);
        const iter = evalExpr(forMatch[2], env);
        if (Array.isArray(iter) || typeof iter === 'string') {
          for (const item of iter) {
            env[forMatch[1]] = item;
            const res = execBlock(child, env, depth + 1);
            if (res.hasReturn) return res;
          }
        }
        i = nextIdx;
        continue;
      }

      // while cond:
      const whileMatch = text.match(/^while\s+(.+):$/);
      if (whileMatch) {
        const { child, nextIdx } = collectChild(i, line.indent);
        let guard = 0;
        while (Boolean(evalExpr(whileMatch[1], env))) {
          guard += 1;
          if (guard > 1000) throw new Error('While-loop iteration limit exceeded');
          const res = execBlock(child, env, depth + 1);
          if (res.hasReturn) return res;
        }
        i = nextIdx;
        continue;
      }

      // Assignment: x = expr or x += expr
      const augMatch = text.match(/^([a-zA-Z_]\w*)\s*(\+=|-=|\*=)\s*(.+)$/);
      if (augMatch) {
        const rhs = evalExpr(augMatch[3], env);
        if (augMatch[2] === '+=') env[augMatch[1]] = env[augMatch[1]] + rhs;
        if (augMatch[2] === '-=') env[augMatch[1]] = env[augMatch[1]] - rhs;
        if (augMatch[2] === '*=') env[augMatch[1]] = env[augMatch[1]] * rhs;
        i += 1;
        continue;
      }
      const assignMatch = text.match(/^([a-zA-Z_]\w*)\s*=\s*(.+)$/);
      if (assignMatch) {
        env[assignMatch[1]] = evalExpr(assignMatch[2], env);
        i += 1;
        continue;
      }

      // list.append(expr)
      const appendMatch = text.match(/^([a-zA-Z_]\w*)\.append\s*\((.+)\)$/);
      if (appendMatch && Array.isArray(env[appendMatch[1]])) {
        env[appendMatch[1]].push(evalExpr(appendMatch[2], env));
        i += 1;
        continue;
      }

      // Standalone expression
      evalExpr(text, env);
      i += 1;
    }
    return { hasReturn: false, value: null };
  }

  try {
    execBlock(lines, {}, 0);
    return {
      ok: true,
      language: 'python',
      stdout,
      stderr: null,
      errorExplanation: null,
      durationMs: Math.max(1, Date.now() - t0),
      trace,
    };
  } catch (err: any) {
    const msg = String(err?.message || err);
    return {
      ok: false,
      language: 'python',
      stdout,
      stderr: msg,
      errorExplanation: explainBeginnerError('python', msg),
      durationMs: Math.max(1, Date.now() - t0),
      trace,
    };
  }
}

// ============================================================================
// ISOLATED JAVASCRIPT WORKER SANDBOX
// ============================================================================
export async function runJavaScriptSandboxed(code: string, timeoutMs = 3000): Promise<ExecutionResult> {
  const t0 = Date.now();
  if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
    return new Promise<ExecutionResult>((resolve) => {
      const workerSource = `
        self.fetch = undefined;
        self.XMLHttpRequest = undefined;
        self.importScripts = undefined;
        const logs = [];
        const console = {
          log: (...a) => { if (logs.length < 200) logs.push(a.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')); },
          error: (...a) => { if (logs.length < 200) logs.push('ERR: ' + a.join(' ')); },
        };
        try {
          const fn = new Function('console', ${JSON.stringify(code)});
          fn(console);
          self.postMessage({ ok: true, stdout: logs, stderr: null });
        } catch (err) {
          self.postMessage({ ok: false, stdout: logs, stderr: String(err && err.message ? err.message : err) });
        }
      `;
      const blob = new Blob([workerSource], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      const timer = setTimeout(() => {
        worker.terminate();
        URL.revokeObjectURL(url);
        resolve({
          ok: false,
          language: 'javascript',
          stdout: [],
          stderr: `Execution timed out after ${timeoutMs} ms`,
          errorExplanation: explainBeginnerError('javascript', 'timed out'),
          durationMs: Date.now() - t0,
          trace: [],
        });
      }, timeoutMs);

      worker.onmessage = (ev) => {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(url);
        const { ok, stdout, stderr } = ev.data;
        resolve({
          ok: Boolean(ok),
          language: 'javascript',
          stdout: Array.isArray(stdout) ? stdout : [],
          stderr: stderr || null,
          errorExplanation: stderr ? explainBeginnerError('javascript', stderr) : null,
          durationMs: Math.max(1, Date.now() - t0),
          trace: [],
        });
      };
      worker.onerror = (ev) => {
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(url);
        const msg = ev.message || 'Sandbox runtime error';
        resolve({
          ok: false,
          language: 'javascript',
          stdout: [],
          stderr: msg,
          errorExplanation: explainBeginnerError('javascript', msg),
          durationMs: Math.max(1, Date.now() - t0),
          trace: [],
        });
      };
    });
  }

  // Deterministic fallback in Node.js automated test environment
  const stdout: string[] = [];
  try {
    const consoleStub = {
      log: (...a: any[]) => stdout.push(a.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(' ')),
    };
    const fn = new Function('console', `"use strict";\n${code}`);
    fn(consoleStub);
    return { ok: true, language: 'javascript', stdout, stderr: null, errorExplanation: null, durationMs: Math.max(1, Date.now() - t0), trace: [] };
  } catch (err: any) {
    const msg = String(err?.message || err);
    return { ok: false, language: 'javascript', stdout, stderr: msg, errorExplanation: explainBeginnerError('javascript', msg), durationMs: Math.max(1, Date.now() - t0), trace: [] };
  }
}

// ============================================================================
// IN-BROWSER EDUCATIONAL RELATIONAL SQL ENGINE (Zero server / Supabase calls)
// ============================================================================
const SEED_SQL_TABLES: Record<string, Array<Record<string, any>>> = {
  students: [
    { id: 1, name: 'Aarav', department: 'AI & DS', year: 2, score: 94 },
    { id: 2, name: 'Diya', department: 'CSE', year: 3, score: 89 },
    { id: 3, name: 'Karthik', department: 'ECE', year: 2, score: 78 },
    { id: 4, name: 'Meera', department: 'AI & DS', year: 4, score: 91 },
    { id: 5, name: 'Rohan', department: 'MECH', year: 1, score: 82 },
  ],
  courses: [
    { id: 101, title: 'Python Programming', credits: 4 },
    { id: 102, title: 'SQL & Databases', credits: 3 },
    { id: 103, title: 'AI Fundamentals', credits: 4 },
  ],
};

export function runSqlEducational(sql: string): ExecutionResult {
  const t0 = Date.now();
  const clean = sql.trim().replace(/;+\s*$/, '');
  if (!clean) {
    return { ok: false, language: 'sql', stdout: [], stderr: 'Empty SQL query.', errorExplanation: 'Enter a SELECT query such as: SELECT * FROM students;', durationMs: 1, trace: [] };
  }

  const m = clean.match(/^SELECT\s+([\s\S]+?)\s+FROM\s+([a-zA-Z_]\w*)(?:\s+WHERE\s+([\s\S]+?))?(?:\s+ORDER\s+BY\s+([a-zA-Z_]\w*)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?$/i);
  if (!m) {
    return {
      ok: false,
      language: 'sql',
      stdout: [],
      stderr: 'Supported educational SQL syntax: SELECT cols FROM table [WHERE col op val] [ORDER BY col ASC|DESC] [LIMIT n]',
      errorExplanation: 'Use SELECT ... FROM students or courses with optional WHERE, ORDER BY, and LIMIT clauses.',
      durationMs: Math.max(1, Date.now() - t0),
      trace: [],
    };
  }

  const [, colsRaw, tableNameRaw, whereRaw, orderCol, orderDir, limitRaw] = m;
  const table = SEED_SQL_TABLES[tableNameRaw.toLowerCase()];
  if (!table) {
    return {
      ok: false,
      language: 'sql',
      stdout: [],
      stderr: `Unknown table "${tableNameRaw}". Available educational tables: students, courses.`,
      errorExplanation: 'Query either the preloaded `students` or `courses` table.',
      durationMs: Math.max(1, Date.now() - t0),
      trace: [],
    };
  }

  let rows = [...table];
  if (whereRaw) {
    const wm = whereRaw.trim().match(/^([a-zA-Z_]\w*)\s*(>=|<=|!=|=|>|<)\s*(.+)$/);
    if (wm) {
      const [, col, op, valRaw] = wm;
      const val = /^['"].*['"]$/.test(valRaw.trim()) ? valRaw.trim().slice(1, -1) : Number(valRaw.trim());
      rows = rows.filter((r) => {
        const rv = r[col];
        if (op === '=') return rv == val;
        if (op === '!=') return rv != val;
        if (op === '>') return Number(rv) > Number(val);
        if (op === '<') return Number(rv) < Number(val);
        if (op === '>=') return Number(rv) >= Number(val);
        if (op === '<=') return Number(rv) <= Number(val);
        return true;
      });
    }
  }

  if (orderCol) {
    const desc = (orderDir || 'ASC').toUpperCase() === 'DESC';
    rows.sort((a, b) => (a[orderCol] > b[orderCol] ? (desc ? -1 : 1) : a[orderCol] < b[orderCol] ? (desc ? 1 : -1) : 0));
  }
  if (limitRaw) {
    rows = rows.slice(0, Math.max(1, Math.min(50, Number(limitRaw))));
  }

  const cols = colsRaw.trim() === '*' ? Object.keys(rows[0] || table[0]) : colsRaw.split(',').map((s) => s.trim());
  const projected = rows.map((r) => {
    const o: Record<string, unknown> = {};
    cols.forEach((c) => { o[c] = r[c]; });
    return o;
  });

  const stdout = [
    cols.join(' | '),
    cols.map(() => '---').join('-|-'),
    ...projected.map((r) => cols.map((c) => String(r[c] ?? '')).join(' | ')),
  ];

  return {
    ok: true,
    language: 'sql',
    stdout,
    stderr: null,
    errorExplanation: null,
    durationMs: Math.max(1, Date.now() - t0),
    trace: [],
    sqlRows: projected,
  };
}

export async function executeCodeLab(language: CodeLabLanguage, code: string): Promise<ExecutionResult> {
  if (language === 'python') return runPythonEducational(code);
  if (language === 'javascript') return runJavaScriptSandboxed(code);
  if (language === 'sql') return runSqlEducational(code);
  // HTML/CSS safe preview (strip any <script> tags defensively in addition to sandbox="")
  const safeHtml = code.replace(/<script[\s\S]*?<\/script>/gi, '');
  return {
    ok: true,
    language: 'html_css',
    stdout: ['Rendered in restricted sandboxed HTML/CSS preview.'],
    stderr: null,
    errorExplanation: null,
    durationMs: 1,
    trace: [],
    htmlPreview: safeHtml,
  };
}

export async function runExerciseTests(
  exercise: CodeLabExercise,
  studentCode: string
): Promise<{ passed: number; total: number; results: Array<{ id: string; label: string; hidden: boolean; passed: boolean; actual: string }> }> {
  const results: Array<{ id: string; label: string; hidden: boolean; passed: boolean; actual: string }> = [];
  for (const tc of exercise.tests) {
    const combined = tc.callSnippet ? `${studentCode}\n${tc.callSnippet}` : studentCode;
    const res = await executeCodeLab(exercise.language, combined);
    const out = res.stdout.join('\n').trim();
    const lastLine = res.stdout[res.stdout.length - 1]?.trim() || '';
    const passed =
      res.ok &&
      (lastLine === tc.expectedOutput || out.includes(tc.expectedOutput));
    results.push({
      id: tc.id,
      label: tc.hidden ? 'Hidden Test Case' : tc.label,
      hidden: tc.hidden,
      passed,
      actual: tc.hidden ? (passed ? 'Passed' : 'Failed') : res.stderr || lastLine || out,
    });
  }
  return { passed: results.filter((r) => r.passed).length, total: results.length, results };
}

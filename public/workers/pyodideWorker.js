/**
 * XPEDITION Phase 7E.4 — Isolated Pyodide CPython WebAssembly Worker
 *
 * Security & Isolation:
 *   - Runs inside a dedicated browser Web Worker (never on Next.js server).
 *   - Loads official Pyodide (MPL-2.0) lazily on first Python run.
 *   - Strips network globals (`fetch`, `XMLHttpRequest`) after Pyodide init
 *     so student code cannot exfiltrate data or access external endpoints.
 *   - Enforces 200-line stdout cap and supports instant cancellation via
 *     `worker.terminate()` from the main thread.
 */

let pyodideInstance = null;
let initPromise = null;

async function ensurePyodide() {
  if (pyodideInstance) return pyodideInstance;
  if (!initPromise) {
    initPromise = (async () => {
      importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.js');
      const py = await self.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
      });
      // Lock down network & worker escape globals after Pyodide WASM core has loaded
      const blockedGlobals = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts'];
      for (const key of blockedGlobals) {
        try {
          self[key] = undefined;
        } catch {
          // ignore non-configurable globals
        }
      }
      if (self.navigator && 'sendBeacon' in self.navigator) {
        try {
          Object.defineProperty(self.navigator, 'sendBeacon', { value: undefined });
        } catch {
          // ignore non-configurable navigator property
        }
      }
      pyodideInstance = py;
      return py;
    })();
  }
  return initPromise;
}

self.onmessage = async (event) => {
  const { id, code, stdinText } = event.data || {};
  const t0 = Date.now();
  const stdout = [];

  try {
    const py = await ensurePyodide();
    py.setStdout({
      batched: (line) => {
        if (stdout.length < 200) stdout.push(String(line));
      },
    });
    py.setStderr({
      batched: (line) => {
        if (stdout.length < 200) stdout.push(`STDERR: ${String(line)}`);
      },
    });

    // Provide safe stdin buffer for input() calls
    const lines = String(stdinText || '').split(/\r?\n/);
    let idx = 0;
    py.setStdin({
      stdin: () => (idx < lines.length ? lines[idx++] : ''),
    });

    // Execute user code in an isolated dictionary namespace
    const ns = py.globals.get('dict')();
    await py.runPythonAsync(String(code || ''), { globals: ns });
    ns.destroy();

    self.postMessage({
      id,
      ok: true,
      stdout,
      stderr: null,
      durationMs: Math.max(1, Date.now() - t0),
      runtimeLabel: 'Pyodide CPython 3.12 (WASM)',
    });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      stdout,
      stderr: String(err && err.message ? err.message : err),
      durationMs: Math.max(1, Date.now() - t0),
      runtimeLabel: 'Pyodide CPython 3.12 (WASM)',
    });
  }
};

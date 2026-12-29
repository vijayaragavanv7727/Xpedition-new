# XPEDITION — Phase 7E-FINAL Performance Report

## 1. Verified Next.js Production Build Footprint
- **First Load JS shared by all:** `88.5 kB`
- **`/world`:** `90 kB` (5-stage progressive 3D streaming, `frameloop` paused when tab hidden, safe graphics fallback)
- **`/code-lab`:** `102 kB` (genuine SQLite3 WASM `688 kB` and Pyodide CPython WASM loaded strictly on-demand; zero impact on other routes)
- **`/laboratory`:** `149 kB` (`172 kB` per experiment; local `<Environment>` + `<Lightformer>` panels, zero external HDRI fetches)
- **`/courses`:** `124 kB` (Phase 7D-R production gate active by default)
- **`/campus-ambassador`:** `101 kB`
- **`/admin` & `/admin/entitlements`:** compiled cleanly with minimal static shell

## 2. Live Chromium Runtime Execution Evidence
Executed via Playwright against local compiled `next start`:
- **SQLite3 WASM (`sql.js`):** Executed `JOIN` + `GROUP BY` query in `< 2 s` (`sqlPassed: true`).
- **Pyodide CPython 3.12 (WASM):** Executed `sum([i * i for i in range(1, 6)])` → `55` inside isolated `/workers/pyodideWorker.js` (`pyPassed: true`, `pyRuntimeDetected: "Pyodide CPython 3.12 (WASM)"`, `0` page errors).

## 3. Honest Measurement Boundaries
- Measurements above are from local production build (`next build`) and headless Chromium (`1366×900`).
- Physical Android handset FPS, memory, and battery measurements have **NOT** been performed (no physical device connected via `adb devices`).

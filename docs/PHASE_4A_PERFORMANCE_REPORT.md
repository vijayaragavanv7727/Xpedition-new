# XPEDITION Phase 4A.11 — Real-Hardware Performance Report

- **Date:** 2026-12-27
- **Hardware:** Windows 11 Build `26300`, Intel Core Ultra 5 225U (12c/14t), `15.46 GB` RAM, **`ANGLE (Intel, Intel(R) Graphics (0x00007D41) Direct3D11 vs_5_0 ps_5_0, D3D11)`** (genuine hardware WebGL — NOT SwiftShader)
- **Telemetry Source:** `test/artifacts/phase4a_complete/full_world_qa_results.json` & `test/artifacts/phase4a_r2/world3d_qa_results.json`

---

## 1. Multi-Level GPU Scaling Benchmarks (Medium Quality, `1280×800`)

| Kingdom Level | Avg FPS | Avg Frame | p50 / p95 Frame | Draw Calls | Triangles | Geom / Tex | JS Heap |
|---|---:|---:|---|---:|---:|---|---:|
| **Level 1** (Ch.1 Awakening) | **33 FPS** | 30.3 ms | `27.7 ms / 51.4 ms` | 367 | 292,764 | `131 / 224` | 31.6 MB |
| **Level 10** (Ch.1 Complete) | **34 FPS** | 29.4 ms | `26.3 ms / 60.7 ms` | 419 | 296,940 | `131 / 249` | 31.6 MB |
| **Level 30** (Ch.3 Scholars) | **27 FPS** | 36.8 ms | `29.8 ms / 71.0 ms` | 525 | 315,212 | `177 / 310` | 31.6 MB |
| **Level 50** (Ch.5 Prosperity) | **24 FPS** | 41.1 ms | `31.7 ms / 102.1 ms` | 568 | 321,362 | `202 / 343` | 31.6 MB |
| **Level 75** (Ch.8 Lost Territories) | **19 FPS** | 54.0 ms | `39.7 ms / 169.9 ms` | 609 | 330,746 | `242 / 391` | 31.6 MB |
| **Level 100** (All 22 Landmarks Active) | **9 FPS** | 117.4 ms | `82.4 ms / 345.2 ms` | 663 | 336,652 | `266 / 397` | 31.6 MB |

---

## 2. Graphics Quality Presets & Mobile Simulation

| Mode / Context | Avg FPS | Avg Frame | p50 / p95 Frame | Draw Calls | Triangles | JS Heap |
|---|---:|---:|---|---:|---:|---:|
| **Baseline Settlement LOW (`c1f67b1`)** | **60 FPS** | 16.7 ms | `16.7 ms / 18.0 ms` | 213 | 157,206 | 42.6 MB |
| **Mobile Simulation `390×844` (Fresh LOW 3D)\*** | **60 FPS** | 16.6 ms | `16.4 ms / 22.6 ms` | 272 | 156,518 | 45.2 MB |
| **Post-L100 Session Switch (`LOW / MED / HIGH / ULTRA`)** | `19 / 19 / 24 / 26 FPS` | `52.3–38.3 ms` | `22.8–33.0 ms p50` | `306–428` | `164k–478k` | `31.6 MB` |

> \* **Honest Profiling Finding:** Fresh Level 1–10 sessions hit **33–60 FPS** on Intel integrated graphics with **`10.80 MB`** initial asset payload (`public/world3d/` Ch.1 core), while Chapter 2–10 GLBs (`8.37 MB` across 21 files) lazy-load only when unlocked. However, once all 22 buildings are mounted simultaneously at Level 100 in a single session, `663` draw calls and `397` separate per-GLB WebP textures saturate integrated GPU draw/texture bandwidth (`9 FPS`), and cached `useGLTF` textures remain resident when previewing lower levels. Shared texture atlasing + camera-distance region culling is logged in `PHASE_4A_KNOWN_ISSUES.md` as the top Phase 4B optimization.

---

## 3. Bundle Isolation & Stability

- `/world` initial First Load JS: **`89.7 kB`** (`next/dynamic({ ssr: false })`).
- Zero Three.js leakage into `/class/[conceptId]` (`289 kB`) or `/xira` (`249 kB`).
- Repeated World entry/exit stability: **`2/2` navigation cycles** completed with `0` WebGL errors and `0` page errors (short benchmark — does NOT claim long-hour soak leak-free status).

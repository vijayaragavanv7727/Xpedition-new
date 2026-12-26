# XPEDITION Phase 4A.13 — Real-Hardware Performance Benchmark Report

- **Hardware:** Windows 11, Intel Core Ultra 5 225U, `15.46 GB` RAM, **`ANGLE (Intel, Intel(R) Graphics (0x00007D41) Direct3D11 vs_5_0 ps_5_0, D3D11)`** (genuine hardware WebGL — NOT SwiftShader)
- **Raw Data:** `test/artifacts/phase4a13_premium/full_world_qa_results.json` vs `dd93618` (`test/artifacts/phase4a_complete/full_world_qa_results.json`)

---

## 1. Multi-Level Scaling Comparison (`MEDIUM` Quality, `1280×800`)

| Level | `dd93618` FPS (Avg ms) | **Phase 4A.13 FPS (Avg / p50 / p95 ms)** | Improvement | WebGL Textures (`dd93618` → `4A.13`) |
|---|---:|---|---:|---|
| **Level 1** | 33 FPS (`30.3 ms`) | **59 FPS** (`17.0 / 16.4 / 23.7 ms`) | **+78.8%** | `224 -> 149` (`-33%`) |
| **Level 10** | 34 FPS (`29.4 ms`) | **59 FPS** (`17.0 / 16.5 / 24.6 ms`) | **+73.5%** | `249 -> 174` (`-30%`) |
| **Level 30** | 27 FPS (`36.8 ms`) | **49 FPS** (`20.4 / 18.0 / 37.6 ms`) | **+81.5%** | `310 -> 199` (`-36%`) |
| **Level 50** | 24 FPS (`41.1 ms`) | **50 FPS** (`20.0 / 18.4 / 28.9 ms`) | **+108.3%** | `343 -> 199` (`-42%`) |
| **Level 75** | 19 FPS (`54.0 ms`) | **48 FPS** (`20.8 / 20.5 / 29.3 ms`) | **+152.6%** | `391 -> 199` (`-49%`) |
| **Level 100** | 9 FPS (`117.4 ms`) | **47 FPS** (`21.2 / 21.3 / 32.4 ms`) | **+422.2% (5.2×)** | `397 -> 199` (`-50%` flat!) |

---

## 2. Quality Presets, Mobile Simulation & Bundle Isolation

| Preset / Viewport | Avg FPS | p50 / p95 Frame | Draw Calls | Triangles | WebGL Textures | JS Heap |
|---|---:|---|---:|---:|---:|---:|
| **LOW** (Post-L100 session) | **30 FPS** | `28.4 / 72.6 ms` | 422 | 297,976 | 199 | 33.5 MB |
| **MEDIUM** | **32–59 FPS** | `16.4–21.3 ms p50` | 364–665 | 292k–336k | 149–199 | 33.5 MB |
| **HIGH** | **41 FPS** | `17.1 / 24.1 ms` | 428 | 392,976 | 264 | 33.5 MB |
| **ULTRA** (All 22 landmarks) | **50 FPS** | `16.6 / 22.8 ms` | 430 | 478,372 | 264 | 33.5 MB |
| **Mobile Simulation** `390×844`\* | **59 FPS** | `16.4 / 24.1 ms` | 273 | 156,614 | 121 | 42.6 MB |

- **Initial Load Time:** Improved from `29.2 s` → **`25.1 s`** (`-14.2%`).
- **Bundle Isolation:** `/world` initial First Load JS **`89.7 kB`**; `/class/[conceptId]` **`289 kB`**, `/xira` **`249 kB`** (zero Three.js leakage).
- **Repeated Entry/Exit:** `2/2` navigation cycles passed with `0` WebGL/page errors (short check; multi-hour soak test not claimed).
- **\*Mobile Boundary:** `390×844` is Desktop Chromium simulation on Intel Graphics; physical Android device benchmarking remains a mandatory future release gate.

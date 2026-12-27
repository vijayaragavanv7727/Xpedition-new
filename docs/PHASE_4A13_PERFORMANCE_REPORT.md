# XPEDITION Phase 4A.13 — Actual Intel(R) Graphics GPU Performance Report

- **Test Hardware:** Intel Core Ultra 5 225U, Intel(R) Graphics (`ANGLE Direct3D11 vs_5_0 ps_5_0`), 16 GB RAM, Windows 11.
- **Test Harness:** Real Chromium via Playwright (`scripts/phase4a_full_world_qa.mjs`) against production `next build` (`55/55` pages, `/world` First Load JS = `89.7 kB`).
- **Mobile Note:** `390×844` results are **Desktop Chromium mobile viewport simulation**, NOT physical Android device measurements.

## 1. Multi-Level & Preset GPU Benchmarks (Before `dd93618` vs `3d7f93f` vs Phase 4A.13 Final)

| Benchmark Scenario | `dd93618` (Baseline) | `3d7f93f` (Material Opt) | **Phase 4A.13 Final** (Upgraded Geometry + Fountain + Smoke + Lanterns) | WebGL Textures | Triangles |
|---|---:|---:|---:|---:|---:|
| **Level 1 (Ch.1)** | 33 FPS | 59 FPS | **59 FPS** (`p50 16.5 ms`) | 149 | 305,580 |
| **Level 10 (Ch.1 + Fountain)** | 35 FPS | 58 FPS | **60 FPS** (`p50 16.5 ms`) | 174 | 309,756 |
| **Level 30 (Ch.3)** | 28 FPS | 56 FPS | **58 FPS** (`p50 16.5 ms`) | **199** (flat) | 334,372 |
| **Level 50 (Ch.5)** | 22 FPS | 54 FPS | **58 FPS** (`p50 16.4 ms`) | **199** (flat) | 341,066 |
| **Level 75 (Ch.8)** | 14 FPS | 49 FPS | **18 FPS** (`p50 44.7 ms`, 628 draw calls) | **199** (flat) | 357,062 |
| **Level 100 (Ch.10 — All 21 Families)** | 9 FPS | 47 FPS | **12 FPS** (`p50 76.6 ms`, 679 draw calls) | **199** (flat) | 363,228 |
| **HIGH Preset (1280×800)** | 28 FPS | 48 FPS | **46 FPS** (`p50 18.5 ms`) | 264 | 405,596 |
| **ULTRA Preset (1280×800)** | 26 FPS | 50 FPS | **46 FPS** (`p50 18.4 ms`) | 264 | 490,944 |
| **Mobile Sim (390×844, LOW)** | 44 FPS | 59 FPS | **59 FPS** (`p50 16.5 ms`, `0` overflow) | **121** | 167,994 |

## 2. Key Takeaways
- **Shared Stylized-PBR Material Discipline Preserved:** Adding the handcrafted `knowledge_fountain.glb` (`1,656` tris) and upgrading all 21 building families added **0 extra WebGL textures** (`199` flat from L30 to L100).
- **L1–L50 & Mobile Sim:** Locked at **58–60 FPS** (`p50 <= 16.5 ms`), well above the 30 FPS target.
- **Known Trade-off at L75–L100:** Higher draw-call count (`628–679`) when all 21 upgraded buildings + tier kits are simultaneously active in MEDIUM mode drops Intel iGPU FPS to `12–18 FPS`; documented in `docs/PHASE_4A13_KNOWN_ISSUES.md` for future spatial instancing/region culling optimization.

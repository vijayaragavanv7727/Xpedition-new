# XPEDITION Phase 4.1 — Comprehensive Baseline Performance Audit

> **Measured Checkpoint:** `ae1565c` (`phase-3a2/generative-image-intelligence` -> branched to `phase-4/performance-optimization`)  
> **Test Environment:** Local Windows 11 (16 GB RAM, integrated Intel graphics), Next.js `14.2.35` production build (`next start -p 3140`), Headless Chromium (`1920x1080` desktop & `390x844` mobile), **3 runs per route** (1 cold + 2 warm).  
> **Raw Evidence:** `test/artifacts/phase4/baseline/perf_report_baseline.json` + baseline screenshots (`1920x1080` & `390x844`).  
> **Scope Disclosure:** Laboratory local production-build measurements (not real-user field Core Web Vitals).

---

## 1. Baseline Next.js Production Build Bundle Inventory (`ae1565c`)

| Route | Route JS | First Load JS (gzipped) | Notes |
|---|---:|---:|---|
| Shared by all routes | — | **87.8 kB** | Framework + React + shared runtime |
| Middleware | — | **81.2 kB** | Auth/route middleware |
| `/class` | `535 B` | **619 kB** | Heavy client bundle (Three.js barrel leak + eager visual/tool renderers) |
| `/class/[conceptId]` | `470 B` | **619 kB** | Same shared classroom runtime bloat |
| `/learn/[conceptId]` | `9.65 kB` | **571 kB** | Eager `jspdf` (`@/lib/pdf`) + Three.js via `@/components/ui` barrel |
| `/teach` | `21 kB` | **703 kB** | Eager `BuddySpeech`/`Three.js` + teaching components |
| `/quest` | `19.4 kB` | **682 kB** | Eager `Three.js` via UI barrel |
| `/experience/heart` | `1.46 kB` | **643 kB** | Interactive 3D heart scene |
| `/xira` | `4.39 kB` | **443 kB** | Eager `Three.js` via `@/components/ui` barrel |
| `/learn` | `18.9 kB` | **324 kB** | Concept catalog + UI barrel |
| `/home` | `6.6 kB` | **311 kB** | Dashboard shell |
| `/passport` | `13.7 kB` | **315 kB** | Passport & progress snapshot |
| `/session-summary` | `5.14 kB` | **237 kB** | Eager `jspdf` import (`@/lib/pdf`) |
| `/login` | `10.1 kB` | **189 kB** | Auth screen |
| `/profile` | `7.54 kB` | **183 kB** | Learner profile |
| `/premium` | `3.14 kB` | **105 kB** | Lightweight route (runtime JS bloated by shared chunks/layout) |
| `/world` | `4.87 kB` | **96.7 kB** | Existing COC World stage (2.5D layered PNGs) |

---

## 2. Baseline Chromium Runtime Performance (Cold vs. Warm Median, `n = 3`)

| Route | Final Path | Cold FCP (ms) | Warm FCP (ms) | Warm LCP (ms) | Warm CLS | Warm TBT (ms) | Warm Script (ms) | JS Transfer (KB) | Img Transfer (KB) | Total Transfer (KB) | JS Heap (MB) | DOM Nodes | Reqs |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | `/login` | 1132 | 440 | 440 | 0.01 | 26.5 | 165 | 658.5 | **1057.0** | 2103.6 | 3.29 | 230 | 22 |
| `/login` | `/login` | 484 | 402 | 402 | 0.01 | 22.5 | 162.5 | 658.5 | **1057.0** | 2103.6 | 3.29 | 230 | 21 |
| `/home` | `/login` | 428 | 414 | 414 | 0.02 | 24.5 | 176 | 658.5 | **1057.0** | 2106.6 | 3.40 | 237 | 23 |
| `/learn` | `/learn` | 264 | 214 | 1104 | 0.00 | 114.0 | 318 | 1191.8 | 1141.4 | 2696.1 | 5.40 | 938 | 57 |
| `/learn/neural_network_basics` | `/learn/neural_network_basics` | 1028 | 434 | 434 | 0.00 | 110.0 | 162 | **2113.2** | 999.0 | 3480.0 | 6.16 | 184 | 49 |
| `/class/neural_network_basics` | `/class/neural_network_basics` | 1620 | **1158** | **1382** | 0.00 | **116.0** | 214.5 | **2528.7** | **3806.3** | **6762.2** | **6.97** | 774 | 47 |
| `/class/quadratic_equations` | `/class/quadratic_equations` | 420 | **1158** | **1158** | 0.00 | 52.5 | 205.5 | **2528.7** | 2805.9 | 5763.6 | **6.92** | 810 | 46 |
| `/xira` | `/xira` | 480 | 436 | 476 | 0.03 | 36.5 | 199.5 | **1988.7** | 1689.7 | 4063.3 | 6.05 | 342 | 51 |
| `/world` | `/world` | 668 | 672 | 706 | 0.00 | 41.5 | 204.5 | 1191.8 | 2130.4 | 3704.1 | 4.38 | 268 | 46 |
| `/profile` | `/login` | 400 | 414 | 414 | 0.02 | 26.5 | 173 | 658.5 | **1057.0** | 2106.6 | 3.37 | 237 | 23 |
| `/experience` | `/onboarding` | 524 | 390 | 984 | 0.01 | **464.5** | **513** | **2004.5** | 1689.7 | 4083.2 | **7.39** | 393 | 55 |
| `/premium` | `/premium` | 556 | 498 | 498 | 0.00 | 36.5 | 164 | **1947.7** | 1086.2 | 3366.7 | 5.30 | 165 | 45 |

- **Classroom Next-Step Interaction Latency (Baseline Cold):** `475 ms` (`/class/neural_network_basics`).
- **Baseline API Latency (Unauthenticated Fast-Path / Health):**
  - `GET /api/health` (`200`): cold `49.84 ms`, warm median `32.01 ms`
  - `POST /api/xira/v1/vision-gen` (`503` unconfigured/auth guard): cold `196.51 ms`, warm median `30.01 ms`
  - `POST /api/classroom/generate` (`503`): cold `29.98 ms`, warm median `17.51 ms`

---

## 3. Root-Cause Performance Bottlenecks Identified

1. **Global Unconditional Image Preload in `app/layout.tsx` (~1,057 KB wasted per page):** `<link rel="preload" href="/world/buildings/learning-camp.png" as="image" />` forced EVERY non-World page (`/login`, `/learn`, `/class/*`, `/xira`, `/premium`) to download a ~1 MB PNG never rendered on those routes.
2. **Barrel Re-Export Pulling `Three.js` (~160 kB gzipped / ~650 kB raw) Into Nearly Every Route:** `components/ui/BuddySpeech.tsx` statically imported `BuddyScene` (`three`), and `components/ui/index.ts` re-exported `BuddySpeech`. Every route importing `Button`/`Drawer`/`Card` from `@/components/ui` (including `/class/*`, `/learn/*`, `/xira`, `/quest`, `/teach`, `/premium`) eagerly shipped Three.js!
3. **Eager `jsPDF` Import (~250+ kB raw) on `/learn/[conceptId]` & `/session-summary`:** Static `import { downloadNotesPdf, downloadFlashcardsPdf } from '@/lib/pdf'` loaded `jspdf` on initial page load even when learners never exported a PDF.
4. **Monolithic Eager Imports in Classroom (`SmartBoard.tsx`, `ClassroomLayout.tsx`, `ProgrammaticVisualStage.tsx`, `SmartBoardVisualRenderer.tsx`):**
   - `ClassroomToolsModal` (`1,125 lines`) loaded eagerly on mount even though the drawer is closed until clicked.
   - `SmartBoardVisualRenderer` (`1,493 lines` + 6 domain renderers) and `ProgrammaticVisualStage` (`1,023 lines` + 19 simulations + math charts + 3D + KaTeX) loaded eagerly even on curated Neural Networks steps that render only `NeuralReferenceVisual`.
5. **Missing `optimizePackageImports: ['lucide-react']`** in `next.config.mjs`.
6. **React, World, AI & PostgreSQL Hotspots to Address in Phases 4.3–4.10:**
   - Unmemoized `WorldStage` entity computations, eager non-lazy World `<img>` decoding, missing hidden-tab animation suspension in World CSS/loops, and `useMemo` dependency fix in `WorldStage.tsx`.
   - `XiraCoreEngine` / `UniversalLessonPipeline` / `MultimediaOrchestrator` in-flight request deduplication & fast cache paths.
   - PostgreSQL `EXPLAIN ANALYZE` audit across Migrations `001`–`006` for composite/partial indexes on high-frequency adaptive mastery, evidence, multimedia cache, and generative job queries.

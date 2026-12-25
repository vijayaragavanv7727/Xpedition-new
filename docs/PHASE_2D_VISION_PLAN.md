# XPEDITION — Phase 2D Detailed Implementation Plan: Dynamic Educational Visual Intelligence

**Date:** 2026-12-26  
**Scope:** Detailed implementation blueprint ONLY — **Phase 2D implementation is NOT started until this Phase 2C audit report is reviewed and approved.**  
**Strict Constraints:** ₹0 additional expenditure, zero UI/UX redesign of the classroom/Smart Board container/World page/COC theme, compatible with a Windows laptop (16 GB RAM, Intel integrated graphics), zero local image-model training.

---

## 1. Read-Only Audit of Existing Visual Engine

Inspection of `components/classroom/SmartBoard.tsx`, `components/classroom/visuals/ProgrammaticVisualStage.tsx`, `lib/xira/vision/visualPlanner.ts`, `lib/xira/vision/visualOrchestrator.ts`, `lib/xira/vision/wikimediaProvider.ts`, `lib/xira/vision/imageGenAdapter.ts`, and `components/experience/3d/*` confirmed:

### Strengths Already Built (Reuse Directly — Do Not Rebuild)
1. **Curated Neural Networks Protection:** `SmartBoard.tsx` renders all 10 immutable `/images/neural-network/step-01..10` reference visuals inside the existing holographic display bezel with `Explore →` modal expansion.
2. **12 Validated Programmatic Visual Renderers (`ProgrammaticVisualStage.tsx`):** `flowchart`, `process_diagram`, `hierarchy`, `timeline`, `comparison`, `math_graph`, `network_diagram`, `decision_tree`, `data_structure`, `layered_architecture`, `labeled_component`, and `step_transformation` — all pure React/SVG/CSS/KaTeX with zero `eval()` or arbitrary JS execution.
3. **Intelligent Planner & Priority Orchestrator (`visualPlanner.ts`, `visualOrchestrator.ts`):** Priority hierarchy is already wired (`Curated` → `Cache` → `Programmatic SVG` → `Wikimedia Commons CC/PD` → `Optional Disabled AI Image` → `Safe Fallback`), with curated-asset overwrite protection and SSRF-safe Wikimedia filtering.
4. **Existing 3D Interactive Primitives (`components/experience/3d/`):** Three.js / React Three Fiber scenes already exist (`MoleculeScene3D`, `ProjectileScene3D`, `ObjectManipulationScene3D`, plus heart experience), proving Three.js compatibility without adding heavy dependencies.

### Identified Gaps Phase 2D Will Close
1. **Keyword-Only Visual Routing (`visualPlanner.ts`):** `inferBestProgrammaticKind()` relies on static regex lists (and currently contains a duplicate `layered_architecture` regex block at lines 94 and 140). Arbitrary concepts outside those regexes default generically instead of using structured visual metadata from the active lesson step.
2. **Static Math Plotting & Limited Interactivity (`ProgrammaticVisualStage.tsx`):** `math_graph` plots static point arrays without interactive parameter sliders (e.g., changing learning rate η, slope m, spring constant k, or frequency f) or deterministic equation sampling powered by `XIRA Reason`.
3. **Animation & Step-Synchronized Highlighting:** Buddy narration cues (`XiraVoiceNarrationPlan.cues[].highlightTarget`) are generated in `lib/xira/voice.ts` but not yet coupled to live progressive node/stage highlighting inside all 12 SVG renderers (with pause/resume & `prefers-reduced-motion` compliance).
4. **No Unified Parametric Simulation Library:** Physics, algorithms (sorting/binary search/graph traversal), circuits, and chemistry equilibrium lack safe, JSON-parameterized interactive micro-simulations inside the existing Smart Board viewport.
5. **Wikimedia Reference Overlay Integration:** Wikimedia Commons open-licensed diagrams/photos are fetched cleanly, but lack deterministic interactive callout pins (rendering accurate text labels as SVG/DOM overlays rather than relying on image text).

---

## 2. Phase 2D Visual Modality Evaluation (Scientifically Accurate First, Laptop-Safe)

| Modality | Accuracy | Interactivity | RAM / GPU Cost (16 GB Intel iGPU) | Free / License | Phase 2D Priority |
|---|---|---|---|---|---|
| **Deterministic SVG Diagrams (12 Renderers Upgraded)** | **Very High** | Clickable nodes, stage stepping, Buddy highlight sync | Minimal (< 20 MB RAM, 0 GPU) | ₹0 (React + SVG) | **Tier 1 (Primary)** |
| **Deterministic Mathematical Graphs + Parameter Sliders** | **Exact** (via `XIRA Reason` safe parser) | Sliders (`a, b, c, η, f`), live tangent/area/intercept readouts | Minimal (pure SVG/Canvas 2D) | ₹0 (existing `mathEngine.ts` + KaTeX) | **Tier 1 (Primary)** |
| **Interactive Data Charts (Histograms, ROC/PR, Distributions)** | **Exact** | Hover tooltips, threshold slider | Minimal (SVG/Canvas) | ₹0 (lightweight SVG/existing libs) | **Tier 1 (Primary)** |
| **Lightweight Parametric Scientific & CS Simulations** | **Exact** (predefined deterministic physics/algo engines) | Play/pause/step/reset (e.g. Binary Search pointers, Pendulum/Projectile, Ohm Circuit, Chemical Equilibrium) | Low (60 FPS Canvas 2D / SVG) | ₹0 (safe typed JSON params, zero AI code exec) | **Tier 2 (High Impact)** |
| **Animated Concept Demonstrations** | **High** | CSS/SVG keyframe & step-driven transitions respecting `prefers-reduced-motion` | Minimal | ₹0 | **Tier 2** |
| **Three.js / R3F Parametric 3D Models (Lazy-Loaded)** | **High** (molecules, solar orbits, 3D geometry, vector fields) | Orbit/zoom/toggle labels; strict WebGL context disposal on step change | Moderate (~80–150 MB VRAM/shared RAM; must be `next/dynamic` lazy-loaded + WebGL fallback) | ₹0 (already installed) | **Tier 3 (Targeted Concepts Only)** |
| **Verified Wikimedia Commons OER + Deterministic Label Overlays** | **High** (curated scientific photos/anatomy/history) | Zoom + SVG callout pins + mandatory CC/PD attribution badge | Minimal (cached remote thumbnails) | ₹0 (CC0 / CC-BY / CC-BY-SA / PD) | **Tier 3 (Real-World Reference)** |
| **Optional AI-Generated Text-Free Illustrations** | **Low–Medium** (illustrative only; never scientific proof) | Static backdrop + deterministic SVG overlays | High if local (**DO NOT run locally on Intel iGPU**); remote adapter remains `COMFYUI_ENABLED=false` | Disabled by default (₹0) | **Tier 4 (Optional / Off by Default)** |
| **Structured Text + Key-Formula Concept Card Fallback** | **High** | Accessible, keyboard-navigable | Zero | ₹0 | **Guaranteed Safe Fallback** |

---

## 3. Strict UI/UX Preservation Boundary

- **UNCHANGED:** Classroom 3-column shell (Buddy left, Smart Board center, XIRA right), existing toolbar, step navigation bar, colors, typography, holographic bezel in `SmartBoard.tsx`, all 10 original Neural Networks images, all 12 curated lessons, World page, and COC theme.
- **DYNAMIC SURFACE ONLY:** All Phase 2D upgrades render strictly **inside the existing Smart Board inner visual stage** (`ProgrammaticVisualStage` / `SmartBoardVisualRenderer`), preserving exact aspect ratio, responsive desktop/mobile bounds, and zero horizontal overflow.

---

## 4. Phased Phase 2D Work Breakdown (Pending User Approval)

### Milestone 2D.1 — Visual Spec & Planner Hardening (`lib/xira/vision/`, `lib/visualEngine/`)
- Remove duplicate regex rule in `visualPlanner.ts`, enrich subject-agnostic modality scoring using structured lesson metadata (`visualHint`, formulas, entities, process steps), and enforce strict JSON schema validation + deterministic quality checks (`validateVisualQuality`).
- Add `VisualSpecV2` backward-compatible optional fields (`interactiveControls`, `simulationPreset`, `overlayPins`, `narrationSyncIds`) while keeping every v1 spec 100% valid.

### Milestone 2D.2 — Upgraded Deterministic SVG, Interactive Math Graphs & Charts
- Connect `math_graph` renderer to `lib/xira/reason/mathEngine.ts` safe recursive-descent evaluator so arbitrary mathematical expressions (`sin(x)`, `x^2 - 3x + 2`, `e^(-0.3x)*cos(2x)`, sigmoid/ReLU) plot accurately with interactive parameter sliders and zero `eval()`.
- Add interactive chart primitives (bar/distribution/scatter/loss curve) and Buddy cue-synchronized node highlighting with Play/Pause/Reset + `prefers-reduced-motion` support.

### Milestone 2D.3 — Safe Predefined Parametric Simulations & Lazy 3D Registry
- Implement 4–6 reusable, JSON-parameterized simulation templates (zero AI-generated JS!):
  1. `algorithm_stepper` (arrays, binary search, sorting, BFS/DFS pointers)
  2. `physics_kinematics_force` (forces, projectile/pendulum/spring energy bars)
  3. `circuit_flow` (series/parallel Ohm's law voltage/current live readout)
  4. `wave_interference` (frequency, wavelength, Doppler/harmonic wave visualization)
  5. `lazy_3d_viewer` (reusing existing `MoleculeScene3D` / `ObjectManipulationScene3D` via `next/dynamic({ ssr: false })` with automatic WebGL disposal and 2D SVG fallback if WebGL is unavailable).

### Milestone 2D.4 — Wikimedia OER Overlay Pins, Caching & Visual QA Suite
- Add deterministic SVG label callout overlays on verified Wikimedia Commons images with visible CC/PD license & author attribution.
- Persist validated visual plans in `xira_visual_assets` cache (strictly blocking curated overwrites via `xp_upsert_xira_visual_asset`).
- Add automated unit tests + headless Chromium desktop (1920×1080) and mobile (390×844) visual regression checks verifying zero clipping, zero overlap, zero horizontal scroll, WebGL cleanup, and 100% Neural Networks + curated lesson preservation.

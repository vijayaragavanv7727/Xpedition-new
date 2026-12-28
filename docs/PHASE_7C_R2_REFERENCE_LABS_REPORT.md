# XPEDITION — Phase 7C-R2 Gate 1: Six Interactive Reference Laboratories Report

**Date:** 2026-12-29  
**Branch:** `phase-4b/audit-and-precision`  
**Rollback Tag:** `rollback-pre-phase-7cr2` (`77e7351`)  
**Status:** **Gate 1 Ready for Owner Approval** (expansion to remaining 94 experiments paused pending owner review of these 6 reference labs).  
**Expenditure:** ₹0 · Zero external HDRI/CDN dependencies · CSP & local Lightformer IBL preserved · `main` untouched.

---

## 1. Universal Interaction Engine & Realistic Equipment Upgrades

- **`lib/labs/interactionEngine.ts`:**
  - Magnetic snap-point solver (`resolveSnapPoint`), benchtop collision clamping (`clampToBench`), Undo/Reset history stack, per-experiment Camera Inspection Presets (`Overview`, `Close-Up`, `Scale / Meter`), and deterministic OLS metrics (`computeLinearRegressionMetrics`).
- **`lib/labs/instrumentTextures.ts`:**
  - High-resolution offscreen HTML5 `CanvasTexture` generators rendered directly onto 3D instruments (100% CSP-safe, zero external fetches):
    - Vertical Meter Ruler (`0.0 m–2.5 m` with cm ticks)
    - Semicircular Brass Protractor (`-45°..+45°` with 5°/15° ticks)
    - Graduated Burette Scale (`0–50 mL` with 1 mL & 5 mL laboratory markings)
    - Digital Scientific LCD Displays (Stopwatch, Digital pH Meter, DC Power Supply, Digital Ammeter, Torque & RPM Gauge)
    - Live 3D Workstation Monitor Plot (Linear Regression scatter, residuals, OLS line, MSE & R²)
- **Conflict-Free Camera & Dragging (`components/labs3d/VirtualLabScene3D.tsx`):**
  - `OrbitControls` automatically disables (`enabled={!isDraggingObject}`) while dragging any 3D instrument and re-enables on release, supporting Orbit, Pan, Zoom, mobile pinch-to-zoom, and 1-click Close-Up / Scale Inspection camera presets.
- **10-Section Practical Workflow (`components/labs3d/LabWorkspace.tsx` + `ReferenceDepartmentPanels.tsx`):**
  - Aim, Required Apparatus, Scientific Theory, Interactive Procedure, Measurement Tools, Observation Table, Calculations, Live Results, Viva & Practical Check, Undo & Reset, plus Buddy step guidance & contextual XIRA support.

---

## 2. Six Interactive Reference Experiments — Real Playwright Verification

*(Tested in Chromium with real pointer drags, button/instrument clicks, camera close-up presets, observation recording, Lab Manual tab check, and Reset — NOT physical Android hardware.)*

| # | Department | Experiment | Route | Interactive Features Verified | Page Errors | Result |
|---:|---|---|---|---|---:|---|
| 1 | Physics | Simple Pendulum | `/laboratory/phys_01` | 3D draggable brass bob, readable 3D meter ruler & protractor, Release/Hold, 3D & panel Stopwatch (`stopwatchRan: true`), `Table (1)`, Lab Manual, Reset | 0 | **PASS** |
| 2 | Chemistry | Acid-Base Titration | `/laboratory/chem_01` | Draggable borosilicate flask + glowing snap ring (`flaskPositioned: true`), readable `0–50 mL` burette scale, interactive stopcock (`+1 Drop`), phenolphthalein colour change, 3D Digital pH Meter LCD, `Table (1)`, Lab Manual, Reset | 0 | **PASS** |
| 3 | Biology | Compound Microscope Operation | `/laboratory/bio_01` | Draggable glass specimen slide + mechanical stage snap (`slidePlaced: true`), 4 color-coded objective lenses on rotating turret, Live Optical Eyepiece (`400×`, Onion/Cheek/Chloroplast specimens, `25 µm` scale bar, Coarse/Fine Focus, Stage X/Y), `Table (1)`, Lab Manual, Reset | 0 | **PASS** |
| 4 | Electronics | Ohm's Law | `/laboratory/elec_01` | Clickable `R→Ammeter` jumper wire, 3D toggle switch (`circuitClosed: true`), clickable DC Supply voltage dial, readable 3D DC Power Supply & Digital Ammeter LCD (`40.0 mA | R=250Ω | CLOSED`), `Table (1)`, Lab Manual, Reset | 0 | **PASS** |
| 5 | Engineering & Robotics | Gear Ratio Analysis | `/laboratory/eng_01` | Procedural meshed 3D bronze driver & blue driven spur gears counter-rotating at exact `N₂/N₁` ratio (`meshRunning: true`), shaft mount toggle, motor toggle, 3D Torque & RPM LCD Gauge, `Table (1)`, Lab Manual, Reset | 0 | **PASS** |
| 6 | AI & Computer Science | Linear Regression | `/laboratory/ai_01` | Computational-first interactive scatter plot (click to add points, `pointAdded: true`, `n = 7`), live residual bars, `Auto-Fit OLS` (`R² = 0.9941`), synchronized 1:1 onto the 3D ML workstation monitor, `Table (1)`, Lab Manual, Reset | 0 | **PASS** |

---

## 3. Gate 1 Approval & Next Steps

- **Physical Android Verification:** Still required on owner's physical phone via the updated Preview deployment (`https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app/laboratory`).
- **Stopped at Gate 1:** Awaiting owner approval of these 6 reference experiments before expanding the interactive apparatus architecture across the remaining 94 experiments.

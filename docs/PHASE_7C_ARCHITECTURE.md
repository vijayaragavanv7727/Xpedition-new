# XPEDITION — Phase 7C Architecture & Hardware Audit

**Date:** 2026-12-28  
**Branch:** `phase-7c/virtual-labs-digital-twins`  
**Rollback Tag:** `rollback-pre-phase-7c` (`49b13f7`)  
**Expenditure:** ₹0

## 1. Hardware & Toolchain Audit
- **Host OS:** Windows 11 Home (`10.0.26300`), Intel Core Ultra 5 225U (12 cores), 15.46 GB RAM, 171 GB free storage.
- **3D Web Stack:** Three.js `0.185.1`, React Three Fiber `8.17.10`, `@react-three/drei` `9.122.0`, WebGL 2 primary path (maximum compatibility across desktop, mobile web, and Android Capacitor WebView; WebGPU evaluated and deferred until Android WebView WebGPU support stabilizes universally).
- **Asset Pipeline:** Python `3.14.10` + NumPy `2.5.5` deterministic PBR glTF 2.0 binary (`.glb`) exporter (`tools/labs3d/generate_lab_glbs.py`) generating 12 multi-part metric-scale apparatus assets (`3,572` tris, `189,780` bytes total).

## 2. Modular Laboratory Architecture
- **Environment Engine (`components/labs3d/VirtualLabScene3D.tsx`):** Bright modern university research facility with 6 department palettes, stainless-steel workbenches, epoxy tops, glass partitions, linear daylight LEDs, ContactShadows, and WebGL context-loss recovery.
- **Instrument Registry (`lib/labs/instrumentRegistry.ts`):** 60+ reusable interactive scientific instruments across 6 departments.
- **Experiment Catalogue (`lib/labs/experimentCatalog.ts`):** Complete 100-experiment curriculum (25 Physics, 20 Chemistry, 15 Biology, 15 Electronics, 15 Engineering & Robotics, 10 AI & CS).
- **Deterministic Scientific Engine (`lib/labs/scientificEngine.ts`):** Pure equation-driven simulation decoupled from 3D graphics; rejects invalid parameter bounds; zero AI-fabricated numbers.
- **Engineering Digital Twins (`lib/labs/digitalTwinEngine.ts`):** 6 virtual engineering systems with live telemetry, virtual sensors, fault simulation, and scenario comparison.
- **Practical Assessment & PDF Records (`lib/labs/labAssessmentAndReport.ts` + `app/api/labs/evidence/route.ts`):** Requires ≥2 logged observations and ≥70% score; exports virtual lab records via `jsPDF`.
- **Offline & AR/VR Readiness (`lib/labs/labOfflineAndArVr.ts`):** Local observation/pack storage with integrity checks + metric glTF 2.0 right-handed Y-up metadata for Phase 7D.

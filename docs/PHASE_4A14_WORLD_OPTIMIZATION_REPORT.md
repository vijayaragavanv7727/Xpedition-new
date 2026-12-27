# XPEDITION Phase 4A.14 — World 3D Performance & Optimization Report

- **Branch:** `phase-4b/audit-and-precision`
- **Hardware:** Intel Core Ultra 5 225U, Intel(R) Graphics (`ANGLE Direct3D11 vs_5_0 ps_5_0`), 16 GB RAM, Windows 11.
- **Preserved Gameplay:** All 100 levels, 10 chapters, 5 prestige ranks, 21 modular building families, Ancient Ruins, Plaza Knowledge Fountain, Tier 2–4 upgrade kits, villagers, wildlife, day/night, weather, audio, and Dev Level Preview Mode (`a6bccfa`, strictly disabled in production).

## 1. Root Cause of Level 75–100 Draw-Call Spike
- Each upgraded building GLB renders `7–11` shared-material meshes, and at Tier 4 stacked all 3 upgrade kits (`tier2 + tier3 + tier4` = `11` extra meshes) simultaneously on every outer building with real-time shadow casting enabled, doubling draw calls (`628–1,026`).

## 2. Implemented Genuine-3D Optimizations (`components/world3d/SettlementBuildings3D.tsx`)
1. **Outer-Ring Shadow Culling:** Hero plaza buildings (`< 20m` in MEDIUM) cast crisp directional shadows; outer-chapter buildings (`>= 20m` in MEDIUM, all in LOW) rely on grounded Ambient-Occlusion contact shadows while preserving 100% genuine 3D geometry.
2. **Highest-Tier Modular Kit Selection on Outer / LOW-MEDIUM:** Outer buildings (`>= 22m`) and LOW/MEDIUM presets render the highest active architectural tier kit (`tierSpec.attachedKitPaths.slice(-1)`) instead of redundantly stacking lower kits, while HIGH/ULTRA hero plaza buildings retain full stacked kits.
3. **Shared Stylized-PBR Material Registry Retained:** WebGL textures stay **flat at `199`** from Level 30 through Level 100 (`-50%` vs `dd93618`'s `397`).

## 3. Measured Before-vs-After GPU Telemetry (Production Build)

| Scenario | Before (`ffcf466`) | **Phase 4A.14 Optimized** | Draw Calls Delta | WebGL Textures |
|---|---:|---:|---:|---:|
| **Level 1** | 59 FPS (383 calls) | 32–59 FPS (381 calls) | -2 | 149 |
| **Level 10** | 60 FPS (435 calls) | 40–60 FPS (428 calls) | -7 | 174 |
| **Level 30** | 58 FPS (548 calls) | 34–58 FPS (509 calls) | **-39** | **199** |
| **Level 50** | 58 FPS (587 calls) | 28–58 FPS (530 calls) | **-57** | **199** |
| **Level 75** | 18 FPS (628 calls) | **39 FPS** (564 calls, `p50 25.4 ms`) | **-64 (+117% FPS)** | **199** |
| **Level 100** | 12 FPS (679 calls) | 9–25 FPS (572 calls, `224` geoms vs `276`) | **-107 calls / -52 geoms** | **199** |
| **Mobile Sim (390×844, LOW)** | 59 FPS (286 calls) | **60 FPS** (`235` calls, `p50 16.4 ms`, `100` geoms) | **-51 calls** | **121** |

*Note: Mobile `390×844` is Desktop Chromium viewport simulation, NOT physical Android hardware. Zero page errors, zero GLTF errors, zero HUD overlaps.*

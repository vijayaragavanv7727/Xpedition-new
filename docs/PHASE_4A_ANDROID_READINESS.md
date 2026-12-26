# XPEDITION Phase 4A.11 — Android Readiness Assessment

- **Date:** 2026-12-27
- **Product Architecture:** Unified XPEDITION Android educational application (World is an integrated route `/world` — NOT a standalone game, NOT a separate Godot app, NOT a separate Play Store listing).

---

## 1. Verified Mobile Capabilities (Desktop Chromium `390×844` Simulation)

> **Explicit Testing Boundary:** All mobile metrics below were captured in **Desktop Chromium `390×844` touch-viewport simulation** running on Intel(R) Graphics. **Physical Android device testing remains a mandatory later release gate** and has NOT been executed yet.

- **Viewport & Layout:** `0` horizontal overflow (`mobileOverflowX: false`), `0` mobile page errors, single-row bottom toolbar (`LOW/MED/HIGH/ULT` + Missions + Atmosphere/Audio + View cycler) cleanly positioned at `bottom-16` above the XPEDITION mobile bottom navigation bar.
- **Simulated Mobile 3D Performance (`LOW` genuine 3D):** **`60 FPS`** (`avg 16.6 ms`, `p50 16.4 ms`, `p95 22.6 ms`, `272` draw calls, `156,518` triangles, `45.2 MB` JS heap).
- **Constrained-Network Readiness:** Chapter 1 core payload is `10.80 MB`; Chapter 2–10 buildings (`8.37 MB` total) lazy-load via React `Suspense` only as chapters unlock.
- **Offline Exploration:** `lib/world3d/syncStore.ts` caches kingdom snapshots for read-only offline viewing without allowing unverified offline reward minting.

---

## 2. Pending Physical Android Release Gates (Phase 4B / Mobile QA)

1. Test on a physical mid-range Android device (e.g., Snapdragon 6/7 series, 4–6 GB RAM) over WebView / Capacitor / TWA to measure real Adreno/Mali GPU FPS, thermal throttling, and battery impact.
2. Implement shared texture atlasing & camera-distance region culling before shipping Level 75–100 kingdoms on budget mobile GPUs (see `docs/PHASE_4A_KNOWN_ISSUES.md`).

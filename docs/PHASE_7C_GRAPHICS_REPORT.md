# XPEDITION — Phase 7C Graphics Optimization Report

- **Four Presets (`lib/labs/labOfflineAndArVr.ts`):**
  - **Low:** Genuine 3D, `maxDpr: 1.0`, shadows off, antialias off, `16` particles, no Studio HDRI overhead.
  - **Medium:** `maxDpr: 1.5`, 1024px shadow maps, antialias on, `36` particles.
  - **High:** `maxDpr: 1.75`, 2048px shadow maps, PBR glass transmission, `64` particles.
  - **Ultra:** `maxDpr: 2.0`, 2048px shadow maps, maximum reflections & `96` particles.
- **Asset Efficiency:** All 12 shared GLB apparatus models total only `3,572` triangles and `189.8 KB`, lazy-loaded via `next/dynamic` (`ssr: false`) so `/labs` adds zero weight to Home/Login/Classroom First Load JS.
- **Battery & Stability:** Automatic `frameloop="demand"` suspension on `document.visibilitychange` and `ANDROID_LIFECYCLE_EVENT`, plus `webglcontextlost`/`webglcontextrestored` recovery banner.

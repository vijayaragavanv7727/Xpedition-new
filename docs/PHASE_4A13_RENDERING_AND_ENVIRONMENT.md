# XPEDITION Phase 4A.13.9 — Next-Generation Environment, Horizon & Rendering Polish

- **Terrain & Cobblestone Polish (`components/world3d/TerrainAndWater3D.tsx`):**
  - Boosted cobblestone pathway contrast (`0.82, 0.80, 0.76`) so central plazas and village roads read crisply from both aerial and ground perspectives.
  - Added a **360° Distant Alpine Mountain Silhouette Ring** (`DistantMountains3D`) framing the valley horizon in genuine 3D so the kingdom sits naturally within a mountain basin rather than terminating at a flat terrain border.
  - Preserved 4-layer rotated anti-tiled CC0 PBR splatting, upward-facing cliff moss blending, forest-reflecting emerald-teal river, seamless frothy waterfall, and delicate airy mist.
- **Lighting & Atmosphere:** Preserves the owner-approved warm golden-afternoon daylight (`c1f67b1`), balanced ACESFilmic tone mapping (`0.94`), CC0 1K sky HDRI IBL, smooth Morning/Day/Evening/Night transitions with candlelit windows, and Clear/Cloudy/Rain/Mist weather.
- **Rendering Engine:** Retained Three.js + React Three Fiber (WebGL2 standard path; zero mandatory WebGPU requirement) with camera-distance shadow culling for outer chapter districts (`radialFromPlaza >= 24m` on `LOW`) and shared PBR material binding.

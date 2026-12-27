# XPEDITION Phase 4B — Complete Application Performance Report

## 1. Production Build Bundle Sizes (`next build` — `55/55` Routes)
- **Shared First Load JS:** `88.3 kB` (`chunks/2117` `31.9 kB` + `chunks/fd9d1056` `53.6 kB`)
- **Middleware:** `81.2 kB`
- **Key Route First Load JS:**
  - `/world`: **`89.7 kB`** (3D runtime lazy-loaded via dynamic import)
  - `/login`: `193 kB` | `/profile`: `184 kB` | `/history`: `186 kB`
  - `/xira`: `249 kB` | `/class/[conceptId]`: `289 kB` | `/home`: `312 kB` | `/passport`: `315 kB` | `/learn`: `324 kB`

## 2. World 3D Runtime & Memory Lifecycle
- **WebGL Resource Disposal (`test/runThreeDisposalTest.js`):** **4/4 PASS** (materials, textures, geometries, context loss).
- **World Entry/Exit Cycles (`scripts/phase4a_full_world_qa.mjs`):** `2` full mount/unmount cycles completed with `0` errors and flat `17.4 MB` JS heap across Levels 1–100 (`45.2 MB` on mobile simulation).
- **World FPS (Intel(R) Graphics):** Mobile LOW `60 FPS` (`235` calls, `121` textures), Level 75 improved `18 -> 39 FPS` (`-64` calls), Level 100 draw calls cut `679 -> 572` (`-107` calls), textures flat at `199`.

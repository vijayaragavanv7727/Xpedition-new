# XPEDITION Phase 4A.2 — Realistic 3D Game Architecture

## 1. Selected Browser Runtime Architecture

- **Framework:** Next.js 14 (`app/(app)/world/page.tsx` via `next/dynamic({ ssr: false })` for strict route-level code splitting — zero Three.js leakage into Home, Login, Learn, Classroom, or XIRA!).
- **3D Engine:** Three.js `0.185.1` + React Three Fiber `8.17.10` + `@react-three/drei` `9.122.0` (already installed in `package.json`; zero duplicate 3D engines introduced).
- **3D Asset Pipeline:** Blender `4.5.10 LTS` headless Python (`bmesh` + procedural PBR + WebP-embedded glTF 2.0 / GLB + automated LOD1 decimation + SHA-256 manifest).
- **Future Native Compatibility:** All generated GLB assets (`public/world3d/models/*.glb`) use standard glTF 2.0 + Principled BSDF PBR + standard skeletal Armature animations so **Godot 4** can import the exact same GLBs directly in future Android/Desktop builds while sharing the same canonical **XPEDITION ID** (`auth.users.id`) and Supabase PostgreSQL state.

---

## 2. Modular World Subsystem Layout

| Subsystem | Module Path | Responsibility |
|---|---|---|
| **Core Types** | `lib/world3d/types.ts` | Quality presets, building specs, camera presets, diagnostics types |
| **Deterministic Terrain & World Math** | `lib/world3d/terrain.ts` | Sculpted heightfield, central settlement plateau, carved river gorge, waterfall cliff, stone pathways, collision exclusion zones, bridge-aware walkable elevation, deterministic forest placements |
| **Settlement & Quality Config** | `lib/world3d/config.ts` | `LOW`/`MEDIUM`/`HIGH`/`ULTRA` genuine 3D presets, 4 interactive landmark specs, camera viewpoints, hardware quality auto-detection |
| **Terrain, River & Waterfall Renderer** | `components/world3d/TerrainAndWater3D.tsx` | Vertex-colored sculpted 3D terrain mesh, custom GLSL flowing river shader, curved animated 3D waterfall sheet, plunge-pool mist & chimney smoke instanced particles |
| **GPU-Instanced Forest & Flora** | `components/world3d/ForestInstanced3D.tsx` | Multi-material GLB extraction into GPU `InstancedMesh` for oak trees, alpine pines, mossy boulders (automatic LOD1 switching on `LOW`), plus 3D swaying multi-blade meadow grass tufts |
| **Interactive 3D Buildings** | `components/world3d/SettlementBuildings3D.tsx` | Grounded Blender GLB landmarks with shadows, hover cursor, click-to-select, golden selection ring, warm courtyard/forge accent lighting |
| **Animated Villagers** | `components/world3d/AnimatedVillagers3D.tsx` | `SkeletonUtils.clone` + `THREE.AnimationMixer` playing Blender-exported `Walk` and `Idle` skeletal animations along the cobblestone path & over the Stone Arch Bridge |
| **Camera Controller & Telemetry** | `components/world3d/CameraRig3D.tsx` | Damped `OrbitControls` (360° orbit, zoom, pan, mouse + touch), smooth preset/building focus transitions, rolling 120-frame p50/p95/FPS/draw-call/triangle diagnostics |
| **World Shell, HUD & Resilience** | `components/world3d/KingdomWorld3D.tsx` | WebGL capability check (honest error if unavailable — never 2.5D fallback), `webglcontextlost` recovery, hidden-tab `frameloop="demand"` suspension, compact HUD, Building Info Panel |

---

## 3. Planned Post-Review Expansion Modules (Gated on Owner Approval)

Stages 4A.4–4A.12 (full 20-family 4-tier modular building catalog, day/night/weather/audio, verified learning-to-reward engine, daily streaks, 100 levels / 10 chapters, Migration 009 server-authoritative ledger, and 500-student simulation lab) are intentionally deferred until the owner approves the First Realistic 3D Settlement milestone.

# XPEDITION Phase 4A.13.6 — Premium Blender & Shared Runtime PBR Pipeline

- **Blender Version:** `4.5.10 LTS` (`tools/blender/generate_settlement_assets.py`, `tools/blender/generate_kingdom_buildings.py`, `tools/blender/lib/{materials,geometry_utils}.py`)
- **Shared Runtime Material Registry:** `lib/world3d/sharedMaterials.ts` (9 shared `512×512` CC0 architectural WebP maps = `311.0 KB` total)
- **Production Stages Supported:** Concept reference (`xira/world-graphics-lab/references/`) → Modular Blender bmesh construction → Orphan datablock purge → Static material mesh joining → Automated LOD1 decimation → Binary glTF 2.0 WebP GLB export → SHA-256 manifest validation → Runtime shared-material binding with Stylized Ground-Base AO + Fresnel Rim Lift.

## Key Breakthrough: Shared Runtime Material & Texture Atlas Discipline
Instead of uploading separate embedded texture copies per building GLB (which previously caused `397` WebGL textures and `9 FPS` at Level 100 in `dd93618`), `bindSceneToSharedMaterials()` in `SettlementBuildings3D.tsx` maps every building's Blender material slots onto 17 shared GPU `MeshStandardMaterial` instances backed by 9 shared CC0 WebP textures. WebGL texture count stays **flat at `199`** from Level 30 all the way to Level 100 (`-50%` texture overhead) and pushes Level 100 frame rate from `9 FPS` to **`47 FPS` (`+422%`)**!

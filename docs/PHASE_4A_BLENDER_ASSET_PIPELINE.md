# XPEDITION Phase 4A.2 — Automated Blender Python Asset Pipeline

## 1. Pipeline Overview

Every 3D model in **XPEDITION World — The Kingdom of Knowledge** is generated deterministically from reproducible Python scripts executed by **Blender 4.5.10 LTS** in headless background mode (`blender --background --python ...`) with **zero manual UI clicking** and **₹0 cost**.

```text
tools/blender/lib/materials.py         -> Deterministic procedural PBR textures (128x128 WebP) & Principled BSDF palette
tools/blender/lib/geometry_utils.py    -> Reusable beveled architecture helpers, UVs, LOD1 Decimate & GLB/SHA-256 exporter
tools/blender/generate_settlement_assets.py -> Builds all 8 First Settlement assets + writes public/world3d/manifest.json
```

### Separation of Source vs. Runtime Assets
- **Editable Source Files:** `assets-src/world3d/<asset_id>.blend` (preserved outside `public/`, excluded from browser downloads).
- **Optimized Runtime Assets:** `public/world3d/models/<asset_id>.glb` (LOD0) + `<asset_id>_lod1.glb` (decimated LOD1 for `LOW` quality / distant forest).
- **Versioned Manifest:** `public/world3d/manifest.json` (triangle counts, dimensions, byte sizes, SHA-256 checksums, LOD1 links, animation clip inventory, validation status).

---

## 2. Key Technical Features

1. **Zero Primitive Box Look:** Every wall, roof slab, lintel, timber beam, buttress, arch, window frame, and stone step uses chamfered edges (`bmesh.ops.bevel`), recessed apertures, overhanging eaves, and box-projected UVs.
2. **Embedded Lightweight Procedural PBR Textures:** Deterministic FBM/hash noise generates tiled ashlar masonry, mossy foundation stone, oak & dark timber grain, warm lime stucco, royal-blue & slate glazed roof shingles, furrowed tree bark, and sunlit emerald/pine foliage packed cleanly as WebP inside each GLB (`~35–160 KB` per model!).
3. **Real Skeletal Armature & Animations:** `villager_scholar.glb` uses a 7-bone Blender Armature (`Root`, `Torso`, `Head`, `Arm_L`, `Arm_R`, `Leg_L`, `Leg_R`) with NLA-pushed `Walk` (24-frame loop) and `Idle` (48-frame breathing/look loop) tracks exported as glTF 2.0 animations.
4. **Automated Validation:** `test/phase4aSettlement3d.test.ts` verifies binary glTF 2.0 headers (`glTF` magic + version `2`), SHA-256 checksums against `manifest.json`, LOD1 triangle reduction, and source `.blend` preservation.

---

## 3. Reproducible Regeneration Command

```powershell
& "C:\Users\VIJAYA RAGAVAN\Tools\blender-4.5.10-windows-x64\blender.exe" `
  --background `
  --python tools/blender/generate_settlement_assets.py -- `
  --out-dir public/world3d/models `
  --src-dir assets-src/world3d `
  --manifest public/world3d/manifest.json `
  --seed 42041
```

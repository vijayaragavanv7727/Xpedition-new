# XPEDITION Phase 4A — Asset Ownership & Licensing Register

- **Date:** 2026-12-27
- **Milestone:** Stage 4A.3-R — Realistic 3D Visual Quality Refinement
- **External Third-Party 3D Models Used:** **0** (all 11 3D geometries & skeletal rigs are 100% original Blender Python creations)
- **External CC0 PBR Textures & Sky HDRI Used:** **11 verified Poly Haven CC0 1.0 Universal assets** (`1` Sky HDRI + `10` photogrammetric PBR texture sets, SHA-256 verified in `assets-src/world3d/cc0_manifest.json`)
- **Additional Financial Expenditure:** **₹0**

---

## 1. Original Project-Created 3D Models & Botanical Textures

| Asset ID | Category | Creation Method | Source File | Runtime File(s) | Ownership / License | Commercial Rights |
|---|---|---|---|---|---|---|
| `academy_hall` | Building | Blender 4.5 LTS Python (`bmesh`) + CC0 PBR | `assets-src/world3d/academy_hall.blend` | `academy_hall.glb`, `academy_hall_lod1.glb` | Original Geometry + CC0 1.0 Textures | Full |
| `craftsman_workshop` | Building | Blender 4.5 LTS Python (`bmesh`) + CC0 PBR | `assets-src/world3d/craftsman_workshop.blend` | `craftsman_workshop.glb`, `craftsman_workshop_lod1.glb` | Original Geometry + CC0 1.0 Textures | Full |
| `scholar_cottage` | Building | Blender 4.5 LTS Python (`bmesh`) + CC0 PBR | `assets-src/world3d/scholar_cottage.blend` | `scholar_cottage.glb`, `scholar_cottage_lod1.glb` | Original Geometry + CC0 1.0 Textures | Full |
| `stone_arch_bridge` | Infrastructure | Blender 4.5 LTS Python (`bmesh`) + CC0 PBR | `assets-src/world3d/stone_arch_bridge.blend` | `stone_arch_bridge.glb`, `stone_arch_bridge_lod1.glb` | Original Geometry + CC0 1.0 Textures | Full |
| `tree_oak_broadleaf` | Vegetation | Blender 4.5 LTS Python (`bmesh`) + CC0 Bark + Original Alpha Cards | `assets-src/world3d/tree_oak_broadleaf.blend` | `tree_oak_broadleaf.glb`, `tree_oak_broadleaf_lod1.glb` | Original Geometry/Foliage + CC0 1.0 Bark | Full |
| `tree_birch_golden` | Vegetation | Blender 4.5 LTS Python (`bmesh`) + Original Alpha Cards | `assets-src/world3d/tree_birch_golden.blend` | `tree_birch_golden.glb`, `tree_birch_golden_lod1.glb` | Original Project Asset | Full |
| `tree_alpine_pine` | Vegetation | Blender 4.5 LTS Python (`bmesh`) + CC0 Bark + Original Alpha Cards | `assets-src/world3d/tree_alpine_pine.blend` | `tree_alpine_pine.glb`, `tree_alpine_pine_lod1.glb` | Original Geometry/Foliage + CC0 1.0 Bark | Full |
| `forest_bush_flowering` | Vegetation | Blender 4.5 LTS Python (`bmesh`) + Original Alpha Cards | `assets-src/world3d/forest_bush_flowering.blend` | `forest_bush_flowering.glb` | Original Project Asset | Full |
| `forest_fern_cluster` | Vegetation | Blender 4.5 LTS Python (`bmesh`) + Original Alpha Cards | `assets-src/world3d/forest_fern_cluster.blend` | `forest_fern_cluster.glb` | Original Project Asset | Full |
| `mossy_boulder_cluster` | Environment | Blender 4.5 LTS Python (`bmesh`) + CC0 Rock PBR | `assets-src/world3d/mossy_boulder_cluster.blend` | `mossy_boulder_cluster.glb`, `mossy_boulder_cluster_lod1.glb` | Original Geometry + CC0 1.0 Textures | Full |
| `villager_scholar` | Character | Blender 4.5 LTS Python (lathe `bmesh` + Armature + `Walk`/`Idle`) | `assets-src/world3d/villager_scholar.blend` | `villager_scholar.glb` | Original Project Asset | Full |
| `foliage_*.png` & `fx_soft_mist.webp` (6 files) | Botanical & VFX Textures | Original SVG → `sharp` rasterizer (`tools/blender/fetch_cc0_pbr_assets.mjs`) | `tools/blender/fetch_cc0_pbr_assets.mjs` | Embedded in GLBs + `/world3d/textures/fx_soft_mist.webp` | Original Project Asset | Full |

---

## 2. Verified External CC0 1.0 Universal Assets (Poly Haven)

All external assets below were fetched programmatically from the official Poly Haven API (`https://api.polyhaven.com`) and verified under **CC0 1.0 Universal (Public Domain Dedication — no attribution legally required, commercial use & modification unrestricted)**. Full download URLs and SHA-256 digests are recorded in `assets-src/world3d/cc0_manifest.json`.

| Poly Haven ID | Type | Original Author(s) | Source URL | Usage in XPEDITION World | License | SHA-256 (Primary Map / HDRI) |
|---|---|---|---|---|---|---|
| `kloofendal_48d_partly_cloudy_puresky` | 1K Sky HDRI | Greg Zaal, Jarod Guest | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | `/world3d/env/kingdom_daylight_1k.hdr` (Sky IBL) | CC0 1.0 Universal | `fd94c84997b8...2a02d798` |
| `leafy_grass` | PBR Set (Diff/Nor/Rough) | Charlotte Baglioni | https://polyhaven.com/a/leafy_grass | Terrain meadow grass splat layer | CC0 1.0 Universal | `500713e87024...bd01a962` |
| `cobblestone_02` | PBR Set (Diff/Nor/Rough) | Amal Kumar | https://polyhaven.com/a/cobblestone_02 | Terrain plaza & village cobblestone paths | CC0 1.0 Universal | `51d7065f8b1a...ad9d00d3` |
| `forest_ground_04` | PBR Set (Diff/Nor/Rough) | Rob Tuytel, Rico Cilliers | https://polyhaven.com/a/forest_ground_04 | Forest floor humus & riverbank soil layer | CC0 1.0 Universal | `958e661d878c...0cb4f7a` |
| `cliff_side` | PBR Set (Diff/Nor/Rough) | James Ray Cock, Jenelle van Heerden, Dario Barresi | https://polyhaven.com/a/cliff_side | Waterfall cliffs, steep hills & boulders | CC0 1.0 Universal | `60ee262b8ddb...34f91593` |
| `castle_brick_07` | PBR Set (Diff/Nor/Rough) | Rob Tuytel | https://polyhaven.com/a/castle_brick_07 | Academy, Workshop, Cottage & Bridge stonework | CC0 1.0 Universal | `225be93b8ca3...b43972f7` |
| `oak_wood_planks` | PBR Set (Diff/Nor/Rough) | Dimitrios Savva | https://polyhaven.com/a/oak_wood_planks | Doors, porches, mill wheel & timber trim | CC0 1.0 Universal | `4db2efd5380b...59e4337d1` |
| `dark_wood` | PBR Set (Diff/Nor/Rough) | Dario Barresi, Dimitrios Savva, Rico Cilliers | https://polyhaven.com/a/dark_wood | Half-timber beams, columns & rafters | CC0 1.0 Universal | `7fe037d06108...08a40c3` |
| `clay_plaster` | PBR Set (Diff/Nor/Rough) | Amal Kumar | https://polyhaven.com/a/clay_plaster | Upper-story Tudor stucco walls (warm cream tint) | CC0 1.0 Universal | `c96022dd619d...4651db55` |
| `grey_roof_tiles_02` | PBR Set (Diff/Nor/Rough) | Rob Tuytel | https://polyhaven.com/a/grey_roof_tiles_02 | Royal-blue & weathered-slate medieval roof tiles | CC0 1.0 Universal | `207160745206...55107543` |
| `bark_brown_02` | PBR Set (Diff/Nor/Rough) | Rob Tuytel | https://polyhaven.com/a/bark_brown_02 | Oak & alpine pine furrowed bark trunks/boughs | CC0 1.0 Universal | `aa1e60770b19...f5a9752` |

---

## 3. Software Tool Licenses (Used for Creation & Runtime)

| Tool / Library | License | Output Ownership / Commercial Note |
|---|---|---|
| Blender 4.5.10 LTS | GPL-3.0-or-later | Per Blender Foundation FAQ, `.blend` and exported `.glb` output files are 100% owned by their creator and NOT bound by GPL |
| Three.js (`0.185.1`) | MIT | Commercial use & distribution permitted with copyright notice |
| `@react-three/fiber` (`8.17.10`) & `@react-three/drei` (`9.122.0`) | MIT | Commercial use & distribution permitted with copyright notice |
| `sharp` (dev/build image pipeline) | Apache-2.0 | Used locally to convert CC0 textures to optimized `512×512` WebP & rasterize original botanical SVG cards |

---

## 4. Owner Commercial Distribution & Team IP Checklist (Before Public Release)

- [ ] Execute contributor IP assignment / project ownership agreement among college team members if planning commercial distribution.
- [ ] Keep `tools/blender/*.py`, `tools/blender/fetch_cc0_pbr_assets.mjs`, `assets-src/world3d/cc0_manifest.json`, and `assets-src/world3d/*.blend` versioned as reproducible proof of independent original creation and CC0 provenance.
- [ ] Any future sound, wildlife, or architecture assets added in Stages 4A.4–4A.6 must be audited and appended here before bundling.

# XPEDITION Phase 4A.3-R — Realistic 3D Settlement Asset Manifest

- **Machine-Readable Manifests:** `public/world3d/manifest.json` (`schemaVersion: 2.0.0`, 11 Ch.1 core assets) + `public/world3d/kingdom_manifest.json` (`schemaVersion: 2.1.0`, 21 Ch.1–10 modular building families & 3 tier-upgrade kits, `8.37 MB` lazy-loaded)
- **CC0 PBR & HDRI Provenance Manifest:** `assets-src/world3d/cc0_manifest.json`
- **Generator Pipeline:** `tools/blender/fetch_cc0_pbr_assets.mjs` + `tools/blender/generate_settlement_assets.py` (Seed `42041`)
- **Blender Version:** `4.5.10 LTS`
- **Total 3D GLB Assets:** **11** (`+ 8` decimated LOD1 variants)
- **Total Runtime LOD0 GLB Size:** **`5,502,596 bytes` (`5,373.6 KB` / `5.25 MB`)**
- **Total Runtime `public/world3d/` Payload (All 19 GLBs + 13 WebP Textures + 1K Sky HDRI + Manifest):** **`10.80 MB`** (smaller than the legacy `13.1 MB` 2.5D PNG sprites)
- **Total Base LOD0 Triangles:** **`24,248`**
- **Validation Status:** **11/11 `VALID`** (binary glTF 2.0 header + SHA-256 checksums + HDRI + 13 runtime WebP textures verified by `test/phase4aSettlement3d.test.ts`)

---

## 1. Upgraded 3D Model Inventory (Phase 4A.3-R)

| Asset ID | Category | Meshes (Merged) | LOD0 Tris | LOD0 Size | LOD1 Tris / Size | Dimensions (`X × Y × Z` m) | Animations | Source File |
|---|---|---:|---:|---:|---:|---|---|---|
| `academy_hall` | Building | 11 | 9,464 | 1,432.2 KB | 4,536 / 942.7 KB | `9.96 × 7.34 × 12.03` | — | `assets-src/world3d/academy_hall.blend` |
| `craftsman_workshop` | Building | 14 | 3,280 | 1,199.0 KB | 1,682 / 826.8 KB | `9.18 × 4.76 × 5.96` | — | `assets-src/world3d/craftsman_workshop.blend` |
| `scholar_cottage` | Building | 11 | 2,668 | 940.6 KB | 1,338 / 642.7 KB | `6.01 × 5.47 × 5.60` | — | `assets-src/world3d/scholar_cottage.blend` |
| `stone_arch_bridge` | Infrastructure | 6 | 4,140 | 906.1 KB | 1,982 / 622.8 KB | `9.53 × 3.72 × 7.35` | — | `assets-src/world3d/stone_arch_bridge.blend` |
| `tree_oak_broadleaf` | Vegetation | 2 | 670 | 242.6 KB | 520 / 184.2 KB | `6.59 × 6.79 × 7.05` | — | `assets-src/world3d/tree_oak_broadleaf.blend` |
| `tree_birch_golden` | Vegetation | 2 | 437 | 164.8 KB | 366 / 128.0 KB | `5.02 × 5.70 × 7.72` | — | `assets-src/world3d/tree_birch_golden.blend` |
| `tree_alpine_pine` | Vegetation | 2 | 397 | 230.4 KB | 397 / 178.8 KB | `5.11 × 5.32 × 7.90` | — | `assets-src/world3d/tree_alpine_pine.blend` |
| `forest_bush_flowering` | Vegetation | 1 | 96 | 33.6 KB | — | `2.06 × 1.99 × 1.32` | — | `assets-src/world3d/forest_bush_flowering.blend` |
| `forest_fern_cluster` | Vegetation | 1 | 72 | 23.4 KB | — | `1.59 × 1.69 × 0.99` | — | `assets-src/world3d/forest_fern_cluster.blend` |
| `mossy_boulder_cluster` | Environment | 1 | 960 | 145.6 KB | 460 / 95.9 KB | `2.97 × 2.23 × 1.31` | — | `assets-src/world3d/mossy_boulder_cluster.blend` |
| `villager_scholar` | Character | 25 (Skinned) | 2,064 | 153.5 KB | N/A (Rigged) | `0.63 × 0.50 × 1.81` | `Walk`, `Idle` | `assets-src/world3d/villager_scholar.blend` |

---

## 2. Standalone Runtime PBR Terrain, Environment & VFX Assets

| Runtime Path | Type | Resolution / Format | Purpose |
|---|---|---|---|
| `/world3d/env/kingdom_daylight_1k.hdr` | CC0 Sky HDRI (`1,401.5 KB`) | `1024×512` Radiance HDR | Physically based sky IBL lighting (`<Environment>`) lifting shadow-side color & roof reflections |
| `/world3d/textures/terrain_grass_{diff,nor,rough}.webp` | CC0 PBR Splat Layer 1 | `512×512` WebP | Meadow & hill grass color, normal, and roughness maps |
| `/world3d/textures/terrain_cobble_{diff,nor,rough}.webp` | CC0 PBR Splat Layer 2 | `512×512` WebP | Plaza and village stone pathway cobblestones |
| `/world3d/textures/terrain_soil_{diff,nor,rough}.webp` | CC0 PBR Splat Layer 3 | `512×512` WebP | Woodland forest floor soil, humus & riverbanks |
| `/world3d/textures/terrain_rock_{diff,nor,rough}.webp` | CC0 PBR Splat Layer 4 | `512×512` WebP | Stratified cliff faces, waterfall ledges & rocky outcrops |
| `/world3d/textures/fx_soft_mist.webp` | Original VFX Texture | `256×256` RGBA WebP | Feathered radial waterfall plunge mist & forge chimney smoke billboards |

---

## 3. Architectural & Botanical Upgrades Over Stage 4A.3 Baseline (`e962bf5`)

- **Zero Faceted Low-Poly Blob Trees:** Replaced icosphere/cone crowns with smooth tapered bark trunks, spreading boughs, and 38–46 curved **512×512 botanical alpha-cutout leaf cards** across 3 distinct tree species (`oak`, `golden birch`, `alpine pine`) plus flowering woodland bushes and arching fern clusters.
- **Photogrammetric PBR Materials (`512×512` WebP):** Replaced flat `128×128` procedural textures with verified CC0 Poly Haven photogrammetric albedo + OpenGL normal + roughness maps (`castle_brick_07`, `oak_wood_planks`, `dark_wood`, `clay_plaster`, `grey_roof_tiles_02`, `bark_brown_02`, `cliff_side`, `leafy_grass`, `cobblestone_02`, `forest_ground_04`).
- **Architectural Depth & Bug Fixes:** Added columned cloister porch & rose-window library wing to `academy_hall.glb` (eliminating the Stage 4A.3 diagonal Tudor brace window overlap), asymmetric forge annex + riverstone chimney + workyard to `craftsman_workshop.glb`, L-wing porch & flowerboxes to `scholar_cottage.glb`, and smooth parabolic masonry arches to `stone_arch_bridge.glb`.
- **Proportional Sculpted Villager:** Upgraded `villager_scholar.glb` from `632` blocky tris to `2,064` lathe-sculpted smooth tris with flared scholar coat, shoulder mantle, gold collar, belt & satchel, leather boots, proportional head/hair, aligned beret, gilded book, and smooth skeletal `Walk` / `Idle` animations.

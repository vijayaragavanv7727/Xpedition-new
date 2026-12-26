# XPEDITION Phase 4A.3 — First Settlement 3D Asset Manifest

- **Machine-Readable Manifest:** `public/world3d/manifest.json`
- **Generator Script:** `tools/blender/generate_settlement_assets.py` (Seed `42041`)
- **Blender Version:** `4.5.10 LTS`
- **Total Original Assets:** **8** (`+ 7` decimated LOD1 variants)
- **Total Runtime LOD0 Bundle Size:** **`1,443,048 bytes` (`1,409.2 KB` / `1.38 MB`)**
- **Total Base LOD0 Triangles:** **`17,084`**
- **Validation Status:** **8/8 `VALID`** (binary glTF 2.0 header + SHA-256 checksums verified by `test/phase4aSettlement3d.test.ts`)

---

## Asset Inventory Table

| Asset ID | Category | Meshes (Merged) | LOD0 Tris | LOD0 Size | LOD1 Tris / Size | Dimensions (`X × Y × Z` m) | Animations | Source File |
|---|---|---:|---:|---:|---:|---|---|---|
| `academy_hall` | Building | 10 | 7,772 | 589.7 KB | 3,720 / 377.5 KB | `9.80 × 5.67 × 11.46` | — | `assets-src/world3d/academy_hall.blend` |
| `craftsman_workshop` | Building | 13 | 2,884 | 232.3 KB | 1,392 / 151.4 KB | `7.53 × 4.44 × 7.42` | — | `assets-src/world3d/craftsman_workshop.blend` |
| `scholar_cottage` | Building | 10 | 2,316 | 189.3 KB | 1,104 / 126.7 KB | `5.06 × 4.50 × 5.26` | — | `assets-src/world3d/scholar_cottage.blend` |
| `stone_arch_bridge` | Infrastructure | 5 | 2,228 | 174.7 KB | 1,066 / 115.3 KB | `8.60 × 3.35 × 6.62` | — | `assets-src/world3d/stone_arch_bridge.blend` |
| `tree_oak_broadleaf` | Vegetation | 2 | 720 | 70.4 KB | 344 / 38.4 KB | `4.84 × 5.68 × 7.02` | — | `assets-src/world3d/tree_oak_broadleaf.blend` |
| `tree_alpine_pine` | Vegetation | 2 | 292 | 24.3 KB | 154 / 18.2 KB | `3.63 × 3.83 × 6.70` | — | `assets-src/world3d/tree_alpine_pine.blend` |
| `mossy_boulder_cluster` | Environment | 1 | 240 | 27.5 KB | 114 / 14.5 KB | `2.83 × 2.18 × 1.44` | — | `assets-src/world3d/mossy_boulder_cluster.blend` |
| `villager_scholar` | Character | 17 (Skinned) | 632 | 101.0 KB | N/A (Rigged) | `0.71 × 0.52 × 1.79` | `Walk`, `Idle` | `assets-src/world3d/villager_scholar.blend` |

### Notes
- Static models are joined by material prior to export (`_join_static_meshes_by_material()`), cutting Three.js runtime draw calls from `848` down to **`162`** (`-80.9%`) while preserving editable multi-part objects inside each `assets-src/world3d/*.blend` source file.
- Embedded textures use `128×128` deterministic procedural WebP PBR maps (ashlar stone, mossy granite, oak & dark timber, lime plaster, royal-blue glazed roof tiles, slate shingles, forest bark, emerald oak leaves, alpine pine needles).

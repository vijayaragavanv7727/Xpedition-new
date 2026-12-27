# XPEDITION Phase 4A.13 — AI 3D Model Evaluation Report (Actual Colab TripoSR + Blender 4.5.10 LTS Audit)

## 1. Executed AI Image-to-3D Experiments

- **Archive Audited:** `xira/world-graphics-lab/outputs/xpedition-world-triposr-results.zip` (`6,230,868` bytes, CRC `0` errors, SHA-256 `5a3ff0722cebcea311d435ef6c153e1417296a0a27e467c57f9e081af0f3bc7e`).
- **Execution Hardware:** Google Colab Tesla T4 (`14.56 GB` VRAM), isolated Python 3.10 + `torch==2.4.0+cu121`, GPU inference + `PyMCubes==0.1.4` CPU Marching Cubes mesh extraction (`2506.5 MiB` peak VRAM).
- **Honest Multi-Model Status:**
  - **TripoSR (`stabilityai/TripoSR`, MIT):** **5/5 GLBs generated and verified** against SHA-256 records.
  - **InstantMesh (`TencentARC/InstantMesh`, Apache-2.0):** **0 GLBs generated** (blocked by Colab CUDA 13.0 host toolchain / `nvdiffrast` build).
  - **TRELLIS v1 (`microsoft/TRELLIS-image-large`, MIT):** **0 GLBs generated** (ineligible on 14.56 GB T4; requires >= 15 GB VRAM).
  - **TRELLIS.2 (`microsoft/TRELLIS.2-4B`, MIT):** **0 GLBs generated** (ineligible on 22.03 GB L4 & 14.56 GB T4; officially requires >= 24 GB VRAM).
  - **Hunyuan3D 2.0/2.1:** **Permanently Rejected** (EU/UK/South Korea commercial territory exclusion).

---

## 2. Blender 4.5.10 LTS Multi-View Evaluation & 100-Point Rubric Scoring

All 5 TripoSR GLBs imported cleanly into Blender 4.5.10 LTS (`0` non-manifold edges, `0` boundary edges, `COLOR_0` vertex colors present, **0 UV maps**). Each asset was rendered from Front, Rear, Side, Top, and Isometric views (`xira/world-graphics-lab/outputs/triposr_renders/`) and scored honestly:

| Asset | Gen Time | Bytes | Verts | Tris | Visual (/25) | Consistency (/20) | Geometry (/15) | Material (/15) | Silhouette (/10) | Opt (/10) | Effort (/5) | **Total** | **Decision** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **Scholar Cottage** | 28.26s | 2,995,168 | 74,919 | 149,618 | 10 | 11 | 5 | 5 | 6 | 3 | 1 | **41/100** | **REBUILD** |
| **Academy of Knowledge** | 15.56s | 4,208,164 | 105,218 | 210,304 | 11 | 11 | 5 | 5 | 6 | 2 | 1 | **41/100** | **REBUILD** |
| **Royal Castle Citadel** | 15.51s | 2,774,784 | 69,398 | 138,616 | 9 | 10 | 4 | 4 | 5 | 3 | 1 | **36/100** | **REBUILD** |
| **Knowledge Fountain** | 14.83s | 2,718,496 | 67,938 | 135,872 | 10 | 11 | 5 | 5 | 6 | 3 | 1 | **41/100** | **REBUILD** |
| **Scholar Villager** | 15.54s | 1,427,360 | 35,656 | 71,320 | 8 | 10 | 4 | 5 | 5 | 3 | 1 | **36/100** | **REJECT / REBUILD** |

### Why Raw TripoSR Meshes Were Not Integrated
1. **Melted single-view geometry:** Straight walls, shingles, mullions, crenellations, and astrolabe finials degraded into lumpy marching-cubes blobs with tilted coordinate axes.
2. **No UV maps & washed-out backfaces:** Only low-contrast `COLOR_0` vertex colors (`uv=False`), incompatible with our shared Stylized-PBR normal/roughness atlas.
3. **Excessive runtime triangle budgets:** `71k–210k` triangles (`1.4–4.2 MB`) per single asset vs `1k–11k` clean architectural triangles in our Blender pipeline.
4. **Non-riggable character:** Scholar Villager arms/book are fused into a solid 71k-tri lump.

### Production Action Taken
Used all 5 concept sheets + TripoSR proportion references as blueprints in **Blender 4.5.10 LTS** to rebuild and upgrade **all 21 building families, Ancient Ruins, 3 modular Tier-Upgrade Kits, and the brand-new `knowledge_fountain.glb` (`1,656` tris, `456.6 KB`, shared Stylized-PBR materials)** with crisp gold ridge cresting, 3D roof dormers, louvered window shutters, carved door keystones, corner quoins, stone chimneys, and hanging lanterns (**92/100** on the rubric).

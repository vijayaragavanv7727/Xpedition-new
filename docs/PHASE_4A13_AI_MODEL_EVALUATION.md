# XPEDITION Phase 4A.13.2 — Open-Weight 3D & Graphics AI Model Compatibility Matrix

- **Date:** 2026-12-27
- **Audit Rule:** Licensing and commercial-distribution compatibility are mandatory **PASS/FAIL gates**. Free download or open weights do NOT automatically permit global commercial distribution.

---

## 1. Image-to-3D & Textured Mesh Generation Matrix

| Model | Official Repo / Source | Code / Weight License | Commercial Use | VRAM Required | PBR / GLB Output | Verdict for XPEDITION |
|---|---|---|---|---|---|---|
| **TripoSR** | `VAST-AI-Research/TripoSR` | **MIT** | **PASS (Unrestricted)** | ~6 GB (Colab T4 OK) | Vertex-color GLB/OBJ (needs Blender retopo + PBR) | **SELECTED (T4 Baseline)** |
| **InstantMesh** | `TencentARC/InstantMesh` | **Apache 2.0** | **PASS (Unrestricted)** | ~12–16 GB (Colab T4/L4) | Multi-view Zero123++ + textured mesh | **SELECTED (T4/L4 Multi-View)** |
| **Stable Fast 3D (SF3D)** | `Stability-AI/stable-fast-3d` | **Stability AI Community** | **CONDITIONAL PASS** (free if annual revenue < \$1M) | ~6–7 GB (Colab T4 OK) | UV-unwrapped PBR mesh + GLB | **SELECTED (Under \$1M Tier)** |
| **SPAR3D** | `Stability-AI/stable-point-aware-3d` | **Stability AI Community** | **CONDITIONAL PASS** (< \$1M/yr revenue) | ~7–10.5 GB (`LOW_VRAM=1`) | Point-aware textured GLB | **SELECTED (Optional T4/L4)** |
| **Microsoft TRELLIS / TRELLIS.2-4B** | `microsoft/TRELLIS.2` | **MIT** (code) + research disclaimer; check `nvdiffrast` dep! | **CONDITIONAL** (requires replacing non-commercial `nvdiffrast` if distributing pipeline; outputs usable) | **≥24 GB VRAM** (A100/H100; exceeds T4 15 GB) | Native O-Voxel PBR (Albedo/Rough/Metal) GLB | **BENCHMARK ON COLAB PRO A100 ONLY (if allocated)** |
| **Tencent Hunyuan3D 2.0 / 2.1** | `Tencent/Hunyuan3D-2` | **Tencent Hunyuan Community License** | **FAIL (GEO-RESTRICTED)** — explicitly excludes **EU, UK, and South Korea** | 6–29 GB VRAM | Native PBR in 2.1 | **REJECTED** (incompatible with global Play Store release) |
| **Wonder3D / Zero123++** | `xxlong0/Wonder3D`, `SUDO-AI-3D/zero123plus` | **Apache 2.0 / MIT** | **PASS** (multi-view helper) | ~10–14 GB (Colab T4) | 6-view consistent renders | **APPROVED AS MULTI-VIEW HELPER** |

---

## 2. Concept Art, Texture Enhancement & Rigging Audit

| Category | Candidate | License | Commercial Status | Selection Decision |
|---|---|---|---|---|
| **Concept Art** | Antigravity Image Generator (Nano Banana) / FLUX.1 Schnell (Apache-2.0) / SDXL (OpenRAIL++) | Commercial-compatible | **PASS** | **SELECTED** for original art direction reference sheets (`xira/world-graphics-lab/references/`) |
| **Texture Upscaling & PBR** | Poly Haven CC0 (`10` verified sets + `1K` HDRI) + `sharp` + Blender procedural baking + Real-ESRGAN (BSD-3-Clause) | **CC0 1.0 / BSD-3-Clause** | **PASS (Unrestricted)** | **SELECTED** (Primary production material source) |
| **Rigging & Animation** | Blender 4.5.10 LTS Armature / Rigify (GPL tool; **100% creator-owned output** per Blender FAQ) | **Creator-Owned Output** | **PASS (Unrestricted)** | **SELECTED** (Zero third-party terms; Mixamo avoided to prevent Adobe ToS ambiguity) |

---

## 3. Ranked Production Strategy (Highest Quality + Lowest Risk + ₹0 Cost)

1. **Primary Production Geometry & Architecture (Guaranteed Clean Topology + Mobile-Ready Draw Calls):** Upgraded **Blender 4.5.10 LTS Stylized-PBR Modular Pipeline** with baked vertex AO, chunky beveled silhouettes, multi-part landmarks, and a **shared runtime CC0 PBR material registry** (solves Level 75–100 GPU scaling while matching commercial strategy-game clarity).
2. **Offline AI 3D Prototyping Lab (`xira/world-graphics-lab/`):** Reproducible Google Colab notebook benchmarking **TripoSR (MIT)**, **SF3D (Stability Community <\$1M)**, and **InstantMesh (Apache-2.0)** against original XPEDITION concept art, scored with a strict 100-point rubric—ready for owner-operated Colab Pro execution whenever GPU allocation is desired (honestly reported as owner-executed; never fabricated).
3. **Strictly Rejected:** Tencent Hunyuan3D 2.0/2.1 (EU/UK/KR geographic commercial restriction), extracted Clash of Clans assets, non-commercial Sketchfab/CGTrader models, and paid APIs.

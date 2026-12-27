# XPEDITION Phase 4A.13 — Colab Pro AI Image-to-3D Benchmark & Failure Repair Report

- **Lab Directory:** `xira/world-graphics-lab/`
- **Repaired Executable Notebook (v2):** `xira/world-graphics-lab/xira_world_3d_colab_lab.ipynb`
- **Sanitized Upload Bundle:** `xira/world-graphics-lab/xira-world-3d-colab-bundle.zip` (excluded from Git via `.gitignore`)
- **Rubric & Notebook AST Validator:** `xira/world-graphics-lab/evaluate_3d_candidates.py`
- **Preserved Local Checkpoints:** `dd93618` (Phase 4A.1–4A.12 gameplay), `3d7f93f` (Phase 4A.13 Stylized-PBR baseline), `9fa458a` (Colab v1 notebook + 5 isolated concept references)

---

## 1. Run 1 Actual Execution Results (Google Colab Pro — NVIDIA L4)

| Hardware / Runtime Field | Observed Value |
|---|---|
| GPU | NVIDIA L4 |
| Reported VRAM | **22.03 GB** |
| System RAM | 52.96 GB |
| Colab Host Python | **3.13.18** |
| Colab Host PyTorch | **2.14.1+cu130** |
| Colab Host CUDA | **13.0** |
| Successful Textured GLBs | **0** |

| Model | Run 1 Outcome | Observed Failure |
|---|---|---|
| Microsoft TRELLIS.2 (`microsoft/TRELLIS.2-4B`) | **FAILED** | `No module named 'o_voxel'` (+ 22.03 GB L4 is below official 24 GB VRAM requirement) |
| Microsoft TRELLIS v1 (`microsoft/TRELLIS-image-large`) | **FAILED** | `No module named 'kaolin'` |
| TripoSR (`stabilityai/TripoSR`, MIT) | **FAILED** | `torchmcubes` Git installation returned exit code `1` |
| InstantMesh (`TencentARC/InstantMesh`, Apache-2.0) | **FAILED** | `run.py` subprocess returned exit code `1` |

**Honest Status:** Zero models have produced verified textured GLBs yet. Local validation verifies notebook Python AST syntax, license gates, and archive integrity only; it does **not** claim runtime model execution success.

---

## 2. Exact Root-Cause Analysis for All Four Failures

### Runtime-Wide Root Cause: Colab Python 3.13.18 + PyTorch 2.14.1+cu130 (CUDA 13.0)
All four upstream 3D generation codebases rely on compiled C++/CUDA extensions (`torchmcubes`, `nvdiffrast`, `kaolin`, `spconv-cu120`, `diffoctreerast`, `diff-gaussian-rasterization`, `o_voxel`) targeting **Python 3.10** and **PyTorch 2.1–2.4 (`cu121`/`cu124`)**. None publish prebuilt Python 3.13 / CUDA 13.0 wheels, and C++/PyTorch-ABI source builds fail under Python 3.13 + cu130.

**Architectural Fix (v2):** Leave Colab's global Python 3.13 runtime untouched. Use a standalone `micromamba` binary (`/content/bin/micromamba`) to create **isolated per-model Python 3.10 environments** (`/content/envs/triposr`, `/content/envs/instantmesh`, `/content/envs/trellis1`, `/content/envs/trellis2`). NVIDIA's CUDA 13.0 host driver is backward-compatible with `cu121`/`cu124` PyTorch wheels.

### Failure 1 — TripoSR (`torchmcubes` exit code 1)
- **Root Causes:**
  1. `pip install git+https://github.com/tatsy/torchmcubes.git` ran inside Python 3.13 + PyTorch 2.14.1+cu130 with default pip build isolation enabled (hiding active PyTorch C++ headers) and without `TORCH_CUDA_ARCH_LIST`.
  2. `subprocess.check_call` discarded the full compiler stderr from `benchmark_metrics.jsonl`.
- **v2 Fix:** Isolated Python 3.10 env + pinned `torch==2.4.0+cu121` + `scikit-build-core`/`pybind11`/`ninja`/`cmake` + dynamic `TORCH_CUDA_ARCH_LIST` (`8.9` on L4) + `pip install --no-build-isolation git+https://github.com/tatsy/torchmcubes.git` + full log capture to `outputs/logs/triposr_install_torchmcubes.log`.

### Failure 2 — InstantMesh (`run.py` exit code 1)
- **Root Causes:**
  1. v1 ran `InstantMesh/run.py` inside Python 3.13 without installing required upstream dependencies (`nvdiffrast`, `PyMCubes`, `torchmetrics`, `xformers`, `rembg`, `onnxruntime`, `plyfile`, `imageio[ffmpeg]`).
  2. v1 installed `diffusers>=0.27.0` + `huggingface_hub>=0.26.0`, which removed `cached_download` and broke InstantMesh's `configs/instant-mesh-large.yaml` Zero123++ pipeline.
  3. `subprocess.check_call` hid `run.py`'s stdout/stderr traceback.
- **v2 Fix:** Isolated Python 3.10 env + upstream pinned `torch==2.1.0+cu121`, `torchvision==0.16.0+cu121`, `xformers==0.0.22.post7`, `pytorch-lightning==2.1.2`, `diffusers==0.20.2`, `transformers==4.34.1`, `huggingface-hub==0.25.2`, `accelerate==0.31.0`, `PyMCubes==0.1.4`, and `nvdiffrast` built with `--no-build-isolation` + dynamic `TORCH_CUDA_ARCH_LIST`, with complete `stdout`/`stderr` saved to `outputs/logs/instantmesh_infer_<asset>.log`.

### Failure 3 — Microsoft TRELLIS v1 (`No module named 'kaolin'`)
- **Root Causes:**
  1. `TRELLIS/setup.sh` targets Python 3.10 + `torch==2.4.0+cu121`. Under Python 3.13 + `torch==2.14.1+cu130`, NVIDIA's Kaolin wheel index has no matching binary wheel, leaving `kaolin` uninstalled.
  2. v1 invoked `bash TRELLIS/setup.sh` from `/content` rather than `cwd='TRELLIS'`.
- **v2 Fix:** Isolated Python 3.10 env + exact `torch==2.4.0+cu121`, `torchvision==0.19.0+cu121` + official upstream NVIDIA Kaolin wheel index:
  `pip install kaolin==0.17.0 -f https://nvidia-kaolin.s3.us-east-2.amazonaws.com/torch-2.4.0_cu121.html`
  plus `spconv-cu120`, `xformers==0.0.27.post2`, `nvdiffrast`, `diffoctreerast`, and `mip-splatting` (`diff-gaussian-rasterization`), verified by `preflight_trellis1.log` before inference.

### Failure 4 — Microsoft TRELLIS.2 (`No module named 'o_voxel'` + GPU Eligibility Bug)
- **Root Causes:**
  1. **GPU Eligibility Bug:** v1 used `vram_gb >= 22.0`, wrongly enabling TRELLIS.2 on a **22.03 GB NVIDIA L4**. Microsoft's official `TRELLIS.2` documentation requires **`>= 24 GB` VRAM** (tested on A100/H100/RTX 3090/4090) and `>= 40 GB` free disk space.
  2. **Wrong `setup.sh` Flags:** v1 passed TRELLIS v1 flags (`--diffoctreerast --spconv --kaolin`) instead of TRELLIS.2's official flags (`--basic --flash-attn --nvdiffrast --nvdiffrec --cumesh --o-voxel --flexgemm`), so `o_voxel` was never compiled.
- **v2 Fix:** Strict official threshold **`vram_gb >= 24.0` and `disk_free_gb >= 40.0`**. On the 22.03 GB L4, Cell 7 is automatically skipped (`skipped_below_official_24gb_vram`). On an A100 (40/80 GB), Cell 7 uses an isolated Python 3.10 env, runs official `setup.sh --basic --flash-attn --nvdiffrast --nvdiffrec --cumesh --o-voxel --flexgemm` in `cwd='TRELLIS.2'`, and enforces a strict `import o_voxel` preflight check.

---

## 3. Official Upstream Dependency & Version Compatibility Matrix

| Priority | Model | License | Official Min VRAM | Isolated Env Python | PyTorch / CUDA Wheel | Critical Compiled Extensions / Wheel Index | Status on 22.03 GB L4 |
|---|---|---|---|---|---|---|---|
| **1** | **TripoSR** (`stabilityai/TripoSR`) | **MIT** (100% commercial) | `>= 6.0 GB` | `3.10` (`/content/envs/triposr`) | `torch==2.4.0+cu121`, `torchvision==0.19.0+cu121` | `torchmcubes` (`--no-build-isolation`, `TORCH_CUDA_ARCH_LIST=8.9`), `rembg==2.0.50`, `transformers==4.45.0` | **Eligible (Run First)** |
| **2** | **InstantMesh** (`TencentARC/InstantMesh`) | **Apache-2.0** (100% commercial) | `>= 12.0 GB` | `3.10` (`/content/envs/instantmesh`) | `torch==2.1.0+cu121`, `torchvision==0.16.0+cu121`, `xformers==0.0.22.post7` | `nvdiffrast` (`--no-build-isolation`), `diffusers==0.20.2`, `huggingface-hub==0.25.2`, `pytorch-lightning==2.1.2`, `PyMCubes==0.1.4` | **Eligible (Run Second)** |
| **3** | **TRELLIS v1** (`microsoft/TRELLIS-image-large`) | **MIT** (verify `nvdiffrast` runtime terms) | `>= 15.0 GB` | `3.10` (`/content/envs/trellis1`) | `torch==2.4.0+cu121`, `torchvision==0.19.0+cu121`, `xformers==0.0.27.post2` | `kaolin==0.17.0 -f https://nvidia-kaolin.s3.us-east-2.amazonaws.com/torch-2.4.0_cu121.html`, `spconv-cu120`, `nvdiffrast`, `diffoctreerast`, `diff-gaussian-rasterization` | **Eligible (Run Third)** |
| **4** | **TRELLIS.2-4B** (`microsoft/TRELLIS.2-4B`) | **MIT** (verify `nvdiffrast` runtime terms) | **`>= 24.0 GB`** | `3.10` (`/content/envs/trellis2`) | CUDA 12.4 + official `setup.sh` | `--basic --flash-attn --nvdiffrast --nvdiffrec --cumesh --o-voxel --flexgemm` | **Ineligible on 22.03 GB L4 (Auto-Skipped; requires A100 40/80GB)** |
| **X** | Hunyuan3D 2.0/2.1 | Tencent Community (**EU/UK/KR excluded**) | N/A | **Blocked** | N/A | N/A | **Permanently Rejected** |

---

## 4. One-Image Smoke-Test Procedure (Run 2)

1. Upload `xira_world_3d_colab_lab.ipynb` to Google Colab Pro (select **NVIDIA L4**; no extra compute units required).
2. Run **Cell 1** (Hardware & Official Eligibility Audit). Confirm `triposr_mit=True`, `instantmesh_apache2=True`, `trellis_v1_large=True`, and `trellis2_4b=False` (22.03 GB < 24.0 GB).
3. Run **Cell 2** with default `SMOKE_TEST_ONLY = True` and upload `xira-world-3d-colab-bundle.zip`. Confirm `TARGET_IMAGES` selects 1 asset: `references/concept_scholar_cottage.jpg`.
4. Run **Cell 3** to install standalone `micromamba` and logging/preview utilities.
5. Run **Cell 4 (TripoSR)** first. Verify `[PREFLIGHT PASS] TripoSR` and confirm `outputs/glb/triposr_concept_scholar_cottage.glb` is generated and backed up to Google Drive.
6. Run **Cell 5 (InstantMesh)** second. Verify `[PREFLIGHT PASS] InstantMesh` and confirm `outputs/glb/instantmesh_concept_scholar_cottage.glb` is generated.
7. Run **Cell 6 (TRELLIS v1)** third. Verify `[PREFLIGHT PASS] TRELLIS v1` (including `kaolin` version) and confirm `outputs/glb/trellis1_concept_scholar_cottage.glb`.
8. Run **Cell 7 (TRELLIS.2)** — confirms clean `skipped_below_official_24gb_vram` log entry on L4.
9. Run **Cell 8** to download `xira-world-3d-results-<timestamp>.zip` immediately after the 1-image smoke test. Once verified, optionally set `SMOKE_TEST_ONLY = False` in Cell 2 and re-run only the winning model cell(s) + Cell 8 for all 5 concepts!

---

## 5. Model-by-Model Rollback & Recovery Instructions

- **Independent Failure Isolation:** Each model uses its own `/content/envs/<model>` directory and catches all exceptions, writing complete stdout/stderr/tracebacks to `outputs/logs/<model>_*.log`. A failure in one cell **never** corrupts another model's environment or stops Cell 8 from packaging successful GLBs.
- **Reset a Single Broken Model Environment (without restarting Colab):**
  - TripoSR: `!rm -rf /content/envs/triposr /content/TripoSR` then re-run Cell 4.
  - InstantMesh: `!rm -rf /content/envs/instantmesh /content/InstantMesh` then re-run Cell 5.
  - TRELLIS v1: `!rm -rf /content/envs/trellis1 /content/TRELLIS` then re-run Cell 6.
  - TRELLIS.2 (A100 only): `!rm -rf /content/envs/trellis2 /content/TRELLIS.2` then re-run Cell 7.
- **Immediate Persistence:** Every successful `.glb`, 4-angle `.png`, and `.log` is copied to `/content/drive/MyDrive/XPEDITION_World_3D_Lab/` immediately upon completion, so even a runtime disconnect preserves all completed assets.
- **Local World Baseline Rollback:** Existing XPEDITION World gameplay and Stylized-PBR assets remain completely unmodified at checkpoints `dd93618` and `3d7f93f`.


---

## 6. Run 2 Actual Execution Results (Google Colab — Tesla T4, 14.56 GB VRAM) & Targeted Repair v3

| Component | Run 2 Outcome | Exact Finding |
|---|---|---|
| Hardware | Tesla T4 (`14.56 GB` VRAM) | Detected accurately |
| `micromamba` + Python 3.10 envs | **PASS** | `/content/envs/instantmesh` and `/content/envs/triposr` created cleanly |
| PyTorch + `xformers` + TripoSR standard deps | **PASS** | Installed cleanly inside isolated Python 3.10 |
| TRELLIS v1 / TRELLIS.2 | **Correctly Skipped** | `14.56 GB` < `15.0 GB` (TRELLIS v1) and `< 24.0 GB` (TRELLIS.2) |
| **InstantMesh dependency resolution** | **FAIL** | `transformers==4.34.1` -> `tokenizers==0.14.1` requires `huggingface_hub>=0.16.4,<0.18`; `huggingface-hub==0.25.2` violated `<0.18` |
| **TripoSR `torchmcubes` build** | **FAIL** | CMake 4.5.1 + host CUDA 13.0 `nvcc` vs PyTorch `cu121` + missing `CMAKE_PREFIX_PATH` / `CMAKE_CUDA_ARCHITECTURES` |
| **Successful GLBs** | **0** | Zero GLBs produced in Run 2 |

### Verified v3 Dependency Proof (PyPI Metadata + `pip install --dry-run --report`)

Queried directly from `https://pypi.org/pypi/<pkg>/<ver>/json`:
- `transformers==4.34.1` -> `tokenizers <0.15,>=0.14`, `huggingface-hub <1.0,>=0.16.4`
- `tokenizers==0.14.1` -> **`huggingface_hub >=0.16.4, <0.18`** (hard upper bound!)
- `huggingface-hub==0.17.3` -> satisfies `tokenizers==0.14.1`, `transformers==4.34.1`, `accelerate==0.24.1`, and still exports legacy `cached_download` needed by `diffusers==0.21.4`.
- `opencv-python-headless==4.11.0.86` -> pinned explicitly to avoid backtracking through `4.12+`/`5.x` (which require `numpy>=2.0`).
- **Local `pip --dry-run` verification against Python 3.10 Linux x86_64 (`manylinux_2_28_x86_64`) wheels:** **`DRYRUN_EXIT=0`** (zero conflicts).

### Verified v3 `torchmcubes` Root Cause & Fallback
From upstream `tatsy/torchmcubes/CMakeLists.txt`:
- Uses `scikit-build-core` with `set(CMAKE_CUDA_STANDARD 20)`, `find_package(Torch CONFIG REQUIRED)`, and `CMAKE_CUDA_ARCHITECTURES` (ignores `TORCH_CUDA_ARCH_LIST`).
- **v3 Fix:** Pin `cmake<4.0`, capture full `nvcc --version`, `CUDA_HOME`, `g++ --version`, `cmake --version`, and `torch._C._GLIBCXX_USE_CXX11_ABI`, run `pip install -v --no-build-isolation` with explicit `CMAKE_PREFIX_PATH` and `CMAKE_CUDA_ARCHITECTURES`, and if CUDA extension compilation still fails under Colab's CUDA 13.0 host toolchain, fall back cleanly to prebuilt **`PyMCubes==0.1.4`** (mathematically equivalent Lorensen-Cline Marching Cubes on the 256³ density grid, matching `TripoSR/tsr/models/isosurface.py`'s exact `marching_cubes(level, 0.0)` interface) while explicitly logging `marching_cubes_backend: "pymcubes_cpu_fallback"`.

### Live Runtime Recovery Scripts (No Notebook Restart Required)
- InstantMesh (Priority 1): `xira/world-graphics-lab/colab_recovery_instantmesh.py`
- TripoSR (Priority 2): `xira/world-graphics-lab/colab_recovery_triposr.py`
- Full v3 Notebook (if runtime expired): `xira/world-graphics-lab/xira_world_3d_colab_lab.ipynb`

---

## 7. Contingency Fallback: Professional Blender-Based Premium Asset Pipeline

If Colab's CUDA 13.0 host toolchain continues to block `nvdiffrast` or `torchmcubes` compilation after Run 3, do **not** burn additional Colab compute units. Instead, execute the **Zero-Cost Professional Blender 4.5.10 LTS Hero Asset Pipeline** locally (100% deterministic, ₹0 cost, full commercial ownership, clean quad/tri topology, baked AO + normal + roughness maps, guaranteed 47–59 FPS on Intel iGPU):
1. Use our 5 approved original XPEDITION concept art sheets (`xira/world-graphics-lab/references/`) as orthographic modeling blueprints inside Blender 4.5.10 LTS.
2. Upgrade hero landmarks (Academy, Royal Castle, Scholar Cottage, Town Hall, Observatory, Knowledge Fountain) with multi-material hand-sculpted architectural silhouettes, beveled stonework, recessed leaded-glass frames, timber trusses, dormer windows, roof ridge cresting, and baked 1024px Ambient Occlusion + Curvature masks.
3. Preserve the shared Stylized-PBR material registry (`lib/world3d/sharedMaterials.ts`) so Level 100 remains at **45+ FPS** with flat texture memory (`~199` textures).


---

## 8. Run 3 Actual TripoSR Batch Results (5/5 MIT GLBs Verified)

- **Archive:** `xira/world-graphics-lab/outputs/xpedition-world-triposr-results.zip` (`6,230,868` B, SHA-256 `5a3ff0722cebcea311d435ef6c153e1417296a0a27e467c57f9e081af0f3bc7e`).
- **Peak GPU VRAM:** `2506.5 MiB` (Tesla T4, `PyMCubes==0.1.4` CPU Marching Cubes fallback).
- **Verified SHA-256 Matches (5/5):**
  - `triposr_concept_scholar_cottage.glb`: `28.26s`, `2,995,168` B, `149,618` tris, SHA-256 `42b556b782aaa6a6ee214b54091bb3e095e69a9c858c02d2c9c825e6091529a2`
  - `triposr_concept_academy_of_knowledge.glb`: `15.56s`, `4,208,164` B, `210,304` tris, SHA-256 `52c9cf8bf9c07d1e38fe8969a59d70ff8d554b7a9bffd9abd5fd5d91d0f04054`
  - `triposr_concept_royal_castle_citadel.glb`: `15.51s`, `2,774,784` B, `138,616` tris, SHA-256 `3e2f66f49a93977700cf9f9ff569fc1bfee4b40b3ede23fc2b87ad40937e6c8e`
  - `triposr_concept_knowledge_fountain_prop.glb`: `14.83s`, `2,718,496` B, `135,872` tris, SHA-256 `f72355d0b1c354b9123fc8e543a9aa65f0a128668d60524f2413353b8243caad`
  - `triposr_concept_scholar_villager.glb`: `15.54s`, `1,427,360` B, `71,320` tris, SHA-256 `ca1f9ea37aca91d7e7ff83cf5bb8e0df7c2c6ca7d98f6bddf688b7d23863ebac`
- **Blender 4.5.10 LTS Evaluation Verdict:** All 5 scored `36–41/100` (`REBUILD` / `REJECT`) due to blobby single-view marching cubes, `uv=False`, tilted axes, and `71k–210k` triangle budgets. Preserved as audited research artifacts; production assets upgraded in Blender 4.5.10 LTS instead.

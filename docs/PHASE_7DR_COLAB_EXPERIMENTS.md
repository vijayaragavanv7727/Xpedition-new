# XPEDITION — Phase 7D-R.2 Google Colab Experiments Guide

- **Executable Notebook:** `xira/professor-lab/xpedition_professor_colab_lab.ipynb`
- **Canonical Identity Manifest:** `xira/professor-lab/professor_manifest.json`
- **Recommended Colab Pro Runtime:** **NVIDIA L4 (22 GB VRAM)** (required for Exp 4 EchoMimicV2; T4 15 GB supports Exp 1–3 & 5–6).

## Step-by-Step Owner Execution Instructions (Gates 2 & 3)
1. Upload `xira/professor-lab/xpedition_professor_colab_lab.ipynb` to Google Colab.
2. Select **Runtime → Change runtime type → L4 GPU** (preferred) or **T4 GPU**.
3. Run **Cell 1** (GPU/VRAM/Disk audit) and **Cell 2** (pinned Apache-2.0/MIT dependency install).
4. Run **Cell 3 (Experiment 1 — Identity):** Generates 4 consistent canonical Professor poses (`front_portrait`, `three_quarter`, `standing_explaining`, `pointing_board`) using `FLUX.1-schnell` (Apache-2.0).
5. Run **Cell 4 (Experiment 2 — Voice):** Generates `for_loops_intro.wav` using `Kokoro-82M` (Apache-2.0) and logs actual duration & Real-Time Factor.
6. Run **Cell 5 (Experiment 3 — Lip Sync):** Prepares base video & MuseTalk 1.5 inference workspace.
7. Run **Cell 6 (Experiment 4 — Gestures):** Runs VRAM eligibility check (≥16 GB) and clones `antgroup/echomimic_v2`.
8. Run **Cell 7 (Experiment 5 & 6 — Composition, Profiling & ZIP Export):** Encodes web-optimized 720p H.264 clip, computes real bitrate + 5-course storage projection, and exports `/content/xpedition-professor-lab-results.zip`.
9. Download `xpedition-professor-lab-results.zip` into `xira/professor-lab/outputs/` so we can evaluate Gates 2 & 3 with measured evidence.

*Honest Status: Colab GPU inference has NOT yet been executed by this local environment; Gates 2 & 3 remain `PENDING_OWNER_COLAB_EXECUTION`.*

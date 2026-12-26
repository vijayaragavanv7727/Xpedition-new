# XPEDITION Phase 3A.2 — Hardened Colab / Kaggle T4 GPU Execution Guide (Stage C.5 Updated)

> **Status:** Updated with all Stage C.5 runner & notebook corrections (isolated single-model subprocesses, pinned Hugging Face commit SHAs, `low_cpu_mem_usage=True`, safety checker enabled, PNG-verified resume, and complete contact sheet rebuild).  
> **Important:** Stage B smoke experiments are **already complete** and audited in `docs/PHASE_3A2_ACTUAL_GPU_RESULTS.md`. **No Colab rerun is requested during Phase 3A.2.** Keep this regenerated bundle ready for any future optional evaluation phase.

---

## 1. Regenerated Sanitized Artifacts (Stage C.5 Hardened)

| Artifact | Exact Local Path | Verified Size | Verified SHA-256 |
|---|---|---|---|
| **Hardened Colab Notebook** | `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\vision-lab\notebooks\xira_vision_baseline_colab.ipynb` | 12 code cells + intro | AST-validated (`test_vision_runner_cpu.py`) |
| **Regenerated Sanitized Bundle** | `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\vision-lab\bundles\xira-vision-baseline-colab-bundle.zip` | **19,718 bytes (19.26 KB)** | `2bdf0c5a7a591516beb5153cce83f7796003aa6f482258634c6fb93e34e818ac` |

### Bundle Hygiene Guarantee (6 Files Only)
- `requirements-colab-t4.txt`
- `scripts/run_vision_baseline.py` (Stage C.5 hardened single-model runner)
- `benchmarks/frozen_75_tasks.json`
- `benchmarks/dev_smoke_tasks.json`
- `notebooks/xira_vision_baseline_colab.ipynb`
- `MANIFEST.json`

Zero API keys, zero `.env` files, zero credentials, zero Git history, zero SLM archives, zero pretrained weights.

---

## 2. Key Improvements Over Stage A Notebook

1. **One Isolated Subprocess Per Model (`run_isolated_model_stage`):** Eliminates cross-model host RAM accumulation between `sdxl-turbo` and `sdxl-base-1.0`.
2. **Exact Pinned Revisions:** Every `from_pretrained()` call pins the exact Stage B verified Hugging Face SHA (`71153311d3db...`, `462165984030...`, `31519b5cb02a...`, `eb115a19a10d...`) with `low_cpu_mem_usage=True`.
3. **Accurate Non-Zero / `-9` Termination Logging:** Captures abnormal subprocess exits as `subprocess_terminated` JSONL events and derives `partial_success_with_subprocess_termination` whenever earlier images were validly saved on disk.
4. **PNG-Verified Resume:** Never skips a task unless the output PNG exists and passes binary PNG magic-byte + `IHDR` dimension validation.
5. **Safety & Honesty:** Keeps InstructPix2Pix's built-in `safety_checker` enabled by default, marks unimplemented `flux-1-schnell-nf4` and `real-esrgan-x2plus` as explicit `unsupported`, and regenerates `contact_sheet.png` across **all** verified outputs.
6. **Optional Drive Backup Disabled by Default:** `ENABLE_DRIVE_BACKUP = False`.

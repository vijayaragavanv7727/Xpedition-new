# XIRA AI — Phase 2B SLM Training & Model Lab Report (`XIRA-SLM-0.1`)

**Date:** 2026-12-21  
**Experimental Model:** `XIRA-SLM-0.1`  
**Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (**Apache 2.0** — verified commercial & modification rights)  
**Honest Description:** `XIRA-SLM-0.1` is an educational small language model pipeline fine-tuned via QLoRA/LoRA from Apache 2.0 `Qwen/Qwen2.5-1.5B-Instruct` — **not** a foundation model trained from scratch.

---

## 1. Training Status Classification
- **Phase 2B Gate Status:** **PIPELINE-READY, TRAINING-BLOCKED ON LOCAL HARDWARE (`BLK-06`)**
- **Actual GPU Used Locally:** None (`16 GB RAM`, Intel integrated graphics, Python `3.14.10`, `torch=False`, `cuda=False`).
- **Actual Training Executed:** **No** (`--dry-run` verified cleanly; zero fake weights or fabricated training loss curves were generated).
- **Model Artifact Location:** None created yet (will be saved to `xira/model-lab/checkpoints/xira-slm-0.1/` with SHA-256 checksums once run on free Colab T4 or Kaggle T4).

## 2. Stage B Dataset Expansion (`xira-edu-dataset-v0.2`)
- Preserved all **34** Stage A seed records verbatim and expanded to **258 quality-controlled verified records** (`CC0-1.0`, zero PII, zero third-party LLM distillation):
  - `train.jsonl`: **192 records**
  - `val.jsonl`: **36 records**
  - `test_frozen.jsonl`: **30 strictly frozen held-out records** (SHA-256: `4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60`)
- Passed **all 14 automated quality gates** (`validate_dataset.py --version v0.2`): 10 STEM domains, 3 difficulty levels, 129 deterministically verified math problems, 16 `ast.parse`-verified Python programs, 31 verified JSON records, 0 exact duplicates, 0 cross-split near-duplicates, 0 concept leakage.

## 3. Reproducible GPU Training Pipeline Prepared
- **Config:** `xira/model-lab/configs/slm_lora_v0.2.yaml` (Experiment A 6-step smoke + Experiment B 3-epoch 4-bit NF4 QLoRA, `r=16`, `alpha=32`, `lr=1.5e-4`, `seq_len=1024`, resumable checkpoints).
- **Pinned Python 3.10–3.12 Dependencies:** `xira/model-lab/requirements.txt` (`torch==2.4.1`, `transformers==4.45.2`, `datasets==3.0.1`, `peft==0.13.2`, `trl==0.11.4`, `accelerate==1.0.1`, `bitsandbytes==0.44.1`), explicitly noting Python 3.14 incompatibility for CUDA wheels.
- **Ready Free-GPU Notebooks:**
  - Google Colab T4: `xira/model-lab/notebooks/xira_slm_colab_t4.ipynb` (runs pre-training base model benchmark → Experiment A smoke → Experiment B full LoRA → post-training frozen test benchmark → SHA-256 checksums).
  - Kaggle T4: `xira/model-lab/notebooks/xira_slm_kaggle_t4.ipynb` (exports resumable adapter archive to `/kaggle/working/xira-slm-0.1-adapter.tar.gz`).
- **Inference Integration:** `lib/xira/slmAdapter.ts` remains safely disabled (`XIRA_SLM_ENABLED=false`) until actual trained weights are evaluated and verified; Groq → Gemini fallback stays primary.

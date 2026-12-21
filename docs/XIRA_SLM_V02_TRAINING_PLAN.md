# XIRA-SLM-0.2 — Controlled Training Optimization Plan

**Date:** 2026-12-21  
**Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (`Apache-2.0`, 1.54B parameters)  
**Training Script:** `xira/model-lab/scripts/train_lora.py`  
**Colab Notebook:** `xira/model-lab/notebooks/xira_slm_v02_colab_t4.ipynb`  
**Sanitized Bundle:** `xira/model-lab/bundles/xira-slm-0.2-colab-bundle.zip` (`122.2 KB`, 17 files, SHA-256 `17771fee7ff0fe8de5a8480578c5810bb889f2438ec307ffcd36e955939092b4`)

---

## 1. Architectural Training Upgrades (`train_lora.py`)

Every modification directly targets an evidence-backed root cause from `PHASE_2C_ROOT_CAUSE_ANALYSIS.md`:

1. **Assistant-Only Completion Loss Masking (`-100` on prompt tokens):**
   - Uses Hugging Face `Trainer` with a deterministic custom collator (`collate_masked`) that masks every system + user prompt token (`labels = -100`) and computes cross-entropy loss **strictly on assistant completion tokens + EOS**.
   - Version-agnostic across TRL/Transformers releases on Colab (avoids TRL API breakage across Python 3.11–3.13 runtimes).
2. **Validation-Driven Early Stopping & Best Checkpoint Selection:**
   - Evaluates on `val_dev.jsonl` (120 strictly concept-disjoint items) at regular intervals (`eval_steps=20`, `save_steps=20`) with `EarlyStoppingCallback(early_stopping_patience=2)` and `load_best_model_at_end=True` (`metric_for_best_model="eval_loss"`).
   - Never consults `test_independent_v03.jsonl` during training or experiment selection.
3. **Full Reproducibility Telemetry:**
   - Records exact Python, PyTorch, CUDA, Transformers, PEFT, BitsAndBytes versions, Hugging Face base model commit revision SHA, seed (`42`), full `eval_loss_history`, peak VRAM, and wall-clock duration in `training_metrics.json`.

---

## 2. Controlled Experiment Grid (T4 Free-Tier Budget Aware)

Rather than wasting free T4 GPU quota on an exhaustive brute-force grid, Phase 2C defines **3 RCA-justified experiments** (2 primary executed by default in Colab + 1 optional ultra-conservative floor):

| Experiment | Config File | LR | LoRA `r` / `alpha` | Dropout | Epochs | Rationale |
|---|---|---:|---:|---:|---:|---|
| **Exp 1 (Primary)** | `configs/slm_v02_exp1_lr2e5_r8.yaml` | **`2e-5`** | **`8 / 16`** | **`0.10`** | `2.0` | ~7.5× gentler than v0.1's `1.5e-4`; lower rank + higher dropout strongly preserves pretrained STEM reasoning while learning XIRA structure & JSON formatting. |
| **Exp 2 (Balanced)** | `configs/slm_v02_exp2_lr5e5_r16.yaml` | **`5e-5`** | **`16 / 32`** | **`0.10`** | `2.0` | Moderate capacity & step size to test whether richer multi-step `XIRA EDU v0.3` (944 rows) benefits from `r=16` under assistant-only masking. |
| **Exp 3 (Optional Floor)** | `configs/slm_v02_exp3_lr1e5_r8.yaml` | **`1e-5`** | **`8 / 16`** | **`0.05`** | `2.0` | Toggleable (`RUN_EXP3_FLOOR=True`) ultra-safe fallback if Exp 1/Exp 2 still show any factual drift. |

**Shared Controlled Settings:**
- Quantization: `4-bit NF4 QLoRA` (`bnb_4bit_use_double_quant=True`, `fp16` compute on T4; peak VRAM ~3.2–4.0 GB on 15.6 GB T4).
- Batching: `per_device_train_batch_size=2`, `gradient_accumulation_steps=8` (effective batch = 16; ~118 total optimizer steps over 2 epochs on 944 train records).
- Scheduler: `cosine` with `warmup_ratio=0.10`, `weight_decay=0.01`, `max_grad_norm=0.5`, `gradient_checkpointing=True`, `max_seq_length=1024`, `seed=42`.
- Target modules: `q_proj, k_proj, v_proj, o_proj, gate_proj, up_proj, down_proj`.

---

## 3. Local Dry-Run Verification Status

All 3 experiment configs passed `python xira/model-lab/scripts/train_lora.py --config <cfg> --dry-run` both inside the workspace and inside an isolated temporary extraction of `xira-slm-0.2-colab-bundle.zip`:
- Confirmed `Splits: train=944, val=120`
- Confirmed `Loss Masking: assistant_completion_only (-100 on system+user prompt)`
- Confirmed local Windows laptop has `torch=False | cuda=False` (16 GB RAM, Intel iGPU) — **no local GPU training was executed or fabricated**.

---

## 4. Exact Execution Protocol on Google Colab Free T4

1. Open [Google Colab](https://colab.research.google.com) → **Upload notebook** → select `xira/model-lab/notebooks/xira_slm_v02_colab_t4.ipynb`.
2. Set runtime: **Runtime → Change runtime type → T4 GPU** (Free tier; ₹0).
3. Run **Stages 1–12 sequentially**. In **Stage 3**, upload `xira/model-lab/bundles/xira-slm-0.2-colab-bundle.zip` (`122.2 KB`) when prompted.
4. Estimated total T4 wall-clock time: ~25–35 minutes (Base pre-eval + 6-step smoke + Exp 1 + Exp 2 + dev selection + final 70-item & 30-item evaluations).
5. All subprocess calls use `check=True` (fail-fast). Completed checkpoints are immediately backed up non-destructively to Google Drive (`MyDrive/XIRA_Model_Lab_v02/<run_tag>/`) and packaged in Stage 12 into `xira-slm-0.2-trained-artifacts-<run_tag>.zip`.

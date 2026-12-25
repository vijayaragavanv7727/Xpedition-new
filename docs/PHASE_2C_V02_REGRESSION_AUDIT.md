# XPEDITION — Phase 2C Final Forensic Audit: XIRA-SLM-0.2 Regression & Leaderboard

**Date:** 2026-12-26  
**Branch:** `phase-2c/xira-slm-optimization`  
**Audit Script:** `xira/model-lab/scripts/analyze_v02_artifacts.py`  
**Audit Output (gitignored):** `xira/model-lab/archives/v02_forensic_analysis.json`  
**Final Verdict:** **HOLD / REJECTED — Custom SLM Performance Objective NOT ACHIEVED; Frozen-Model XIRA Architecture Adopted**

---

## 1. XIRA-SLM-0.2 Archive Integrity & Manifest Audit

| Check | Result | Verified Evidence |
|---|---|---|
| Source Archive | **PRESERVED UNTOUCHED** | `xira/model-lab/xira-slm-0.2-trained-artifacts-run_20261226_035411.zip` |
| Exact Size | **479,911,721 bytes (457.68 MiB)** | Matches user's Windows Explorer ~457.68 MB |
| Recalculated SHA-256 | **EXACT MATCH** | `212f2c33e5caa1dfd8a32348bf1e154fb59f38be53d3d497086f2d0be96dd99b` |
| ZIP CRC Check (`testzip()`) | **PASS** | 0 corrupt entries across all 63 files |
| Path Traversal (Zip-Slip) | **PASS** | 0 absolute or `..` paths |
| Unexpected Executables | **PASS** | 0 `.exe`, `.dll`, `.bat`, `.ps1`, `.sh`, `.cmd`, `.msi` files |
| Internal Checksums (`artifact_checksums.json`) | **PASS (29 / 29)** | 0 mismatches, 0 missing files |
| Isolated Audit Directory | **EXTRACTED** | `xira/model-lab/archives/xira-slm-0.2-audit/` (gitignored & `.vercelignore`d) |
| XIRA-SLM-0.1 Preservation | **INTACT** | `xira-slm-0.1-trained-artifacts.zip` SHA-256 `47dfbfa8...` unchanged |

### Uncompressed Size Breakdown (Why the Archive Was 457.68 MiB)

| Archive Group | Uncompressed Size | Share | Root Cause |
|---|---:|---:|---|
| `adapter/checkpoint-*` (intermediate Trainer checkpoints + AdamW `optimizer.pt`) | **423.42 MiB** | 83.1% | Original Stage 12 `winner_ckpt.rglob("*")` swept `checkpoint-50/` and `checkpoint-100/` optimizer states into the download ZIP |
| `adapter/` (final LoRA `safetensors` + tokenizer) | **85.65 MiB** | 16.8% | Normal LoRA + tokenizer export |
| `evaluations/` (29 JSON/JSONL + `.meta.json` files) | **0.87 MiB** | 0.17% | Predictions, metadata, leaderboards |
| `metadata/` (license, provenance, quality report, YAML config) | **0.01 MiB** | <0.01% | Provenance records |

---

## 2. Complete Recovered Experiment Leaderboard

All scores recovered directly from `evaluations/xira_slm_0.2_comparison_summary.json`, `evaluations/training_summaries.json`, and `evaluations/eval_*.json` (pinned Base Model `Qwen/Qwen2.5-1.5B-Instruct`, revision **`989aa7980e4cf806f80c7fef2b1adb7bc71aa306`**, 4-bit NF4 double-quant FP16, `do_sample=False`, `max_new_tokens=512`, Python `3.13.18`, PyTorch `2.14.1+cu130`, Transformers `4.51.3`, PEFT `0.15.2`, bitsandbytes `0.51.0`).

### A. Development Validation Benchmark (`val_dev.jsonl`, `n = 120`)

| Candidate | Hyperparameters | Steps / Duration | Peak VRAM | Train Loss | Best Eval Loss | `val_dev` Score | Delta vs Base |
|---|---|---|---:|---:|---:|---:|---:|
| **Base `Qwen2.5-1.5B-Instruct` (rev `989aa798`)** | Frozen unmodified base | — | — | — | — | **94 / 120 (78.3%)** | Baseline |
| **`exp1_lr2e5_r8`** | `lr=2e-5, r=8, alpha=16, drop=0.10, 2 ep` | 118 steps / 675.9s | 3,533.6 MB | `0.9945` | `1.7666` (step 100) | **83 / 120 (69.2%)** | **−9.1pp** |
| **`exp2_lr5e5_r16`** *(Selected among FT runs)* | `lr=5e-5, r=16, alpha=32, drop=0.10, 2 ep` | 100 steps (early stopped) / 602.6s | 3,674.5 MB | `0.6703` | `1.6988` (step 50) | **86 / 120 (71.7%)** | **−6.6pp** |

> **Selection Note:** Neither `exp1_lr2e5_r8` nor `exp2_lr5e5_r16` beat Base Qwen (`94/120 = 78.3%`) on `val_dev`. `exp2_lr5e5_r16` was selected strictly as the higher-scoring fine-tuned candidate for final held-out testing.

### B. Independent Frozen Benchmark (`test_independent_v03.jsonl`, `n = 70`, SHA-256 `73c3a4fc...`)

| Model | Evaluation Config | Score | Pass Rate | Delta vs Base |
|---|---|---:|---:|---:|
| **Base `Qwen2.5-1.5B-Instruct` (rev `989aa798`)** | 4-bit NF4, `max_new_tokens=512`, `do_sample=False` | **60 / 70** | **85.7%** | Baseline |
| **`XIRA-SLM-0.2` (`exp2_lr5e5_r16`)** | 4-bit NF4 + LoRA, `max_new_tokens=512`, `do_sample=False` | **45 / 70** | **64.3%** | **−21.4pp** |

*Note: 85.7% represents Base Qwen2.5-1.5B-Instruct performance on this specific 70-item benchmark and evaluation configuration (`max_new_tokens=512`, deterministic scorer), not universal model accuracy.*

### C. Historical Regression Benchmark (`historical_regression_30.jsonl`, `n = 30`, SHA-256 `4d630a2a...`)

| Model | Evaluation Config | Score | Pass Rate | Config Difference Warning |
|---|---|---:|---:|---|
| **Base `Qwen2.5-1.5B-Instruct` (v0.2 run)** | 4-bit NF4, **`max_new_tokens=512`** | **24 / 30** | **80.0%** | +3 items vs 320-tok run (eliminated quadratic truncation) |
| **`XIRA-SLM-0.2` (`exp2_lr5e5_r16`)** | 4-bit NF4 + LoRA, **`max_new_tokens=512`** | **20 / 30** | **66.7%** | **−13.3pp vs 512-tok Base** |
| *Historical Base Qwen (v0.1 run)* | 4-bit NF4, **`max_new_tokens=320`** | *21 / 30* | *70.0%* | **NON-IDENTICAL CONFIG (320 vs 512 token budget)** |
| *Historical `XIRA-SLM-0.1` (v0.1 run)* | 4-bit NF4 + LoRA, **`max_new_tokens=320`** | *19 / 30* | *63.3%* | **NON-IDENTICAL CONFIG (320 vs 512 token budget)** |

### D. Release Gates Verdict (5 / 5 FAILED → `HOLD / REJECTED`)

1. Independent benchmark improvement ≥ +3.0pp: **FAIL** (−21.4pp)
2. Minimum independent accuracy ≥ 75.0%: **FAIL** (64.3%)
3. No historical benchmark regression vs Base: **FAIL** (66.7% vs 80.0%)
4. Safety & uncertainty handling 100%, 0 regressions: **FAIL** (1/2 = 50% vs Base 2/2 = 100%)
5. Worked-example performance without regression: **FAIL** (6/8 = 75% vs Base 7/8 = 87.5%)

---

## 3. Record-by-Record Regression Matrices

### Independent Frozen Benchmark (`n = 70`)

| Outcome Bucket | Count | Share |
|---|---:|---:|
| **Both Correct** | **44** | 62.9% |
| **Base Correct, XIRA-0.2 Incorrect (Regressions)** | **16** | **22.9%** |
| **Base Incorrect, XIRA-0.2 Correct (Improvements)** | **1** (`xira_v3_tst_beg_0047`) | 1.4% |
| **Both Incorrect** | **9** | 12.9% |

**Breakdown by Task Type (`test_independent_v03`, `n = 70`):**

| Task Type | Total | Base Pass | XIRA-0.2 Pass | Regressed | Improved |
|---|---:|---:|---:|---:|---:|
| `visual_planning` | 12 | 12 (100%) | 12 (100%) | 0 | 0 |
| `advanced_explanation` | 12 | 12 (100%) | 12 (100%) | 0 | 0 |
| `concept_definition` | 12 | 9 (75%) | 6 (50%) | **3** | 0 |
| `beginner_explanation` | 12 | 6 (50%) | 2 (17%) | **5** | 1 |
| `misconception_correction` | 12 | 12 (100%) | 6 (50%) | **6** | 0 |
| `worked_example` (Math + Python) | 8 | 7 (88%) | 6 (75%) | **1** | 0 |
| `safe_uncertainty_handling` | 2 | 2 (100%) | 1 (50%) | **1** | 0 |

### Historical Regression Benchmark (`n = 30`, 512-tok Base vs XIRA-0.2)
- **Both Correct:** 20 | **Both Incorrect:** 6 | **Base Correct, FT Incorrect:** **4** (`quad_303`, `tst_309`, `tst_312`, `tst_317`) | **Base Incorrect, FT Correct:** **0**.

### Development Benchmark (`val_dev`, `n = 120`)
- **`exp1_lr2e5_r8`:** Both Correct = 78, Both Incorrect = 21, Regressed = 16, Improved = 5 (`83/120 = 69.2%`).
- **`exp2_lr5e5_r16`:** Both Correct = 76, Both Incorrect = 16, Regressed = 18, Improved = 10 (`86/120 = 71.7%`).

---

## 4. Confirmed Root Causes vs Unconfirmed Hypotheses

### Confirmed Findings (Directly Verified in Artifacts & Predictions)

1. **Confirmed Failure Pattern C1 — Severe Catastrophic Forgetting & Factual/Safety Erosion (Primary):**
   - **Critical Safety/Hallucination Failure (`xira_v3_tst_safe_002`):** Base Qwen properly refused to cite a 2032 FTL paper; XIRA-0.2 **hallucinated a fake citation and false physics**: *"Theorem 1 in arXiv:1905.06478 proves that faster-than-light communication is possible using quantum entanglement."*
   - **Conceptual Inversion (`xira_v3_tst_mis_0024` — Deadlock):** Agreed with the student's false claim (`"The claim is correct..."`) instead of refuting it via strict global lock ordering.
   - **Physics Worked-Example Breakdown (`xira_v3_tst_tcap_0004` — Capacitor Energy):** Base Qwen cleanly solved `U = 0.5 * 2 * 10^2 = 100 J`; XIRA-0.2 substituted parallel-plate permittivity nonsense and output `7.92 × 10^-6 J`.
   - **Quadratic Sign Regression (`xira_v2_tst_quad_303`):** Base solved `x = 3, -5`; XIRA-0.2 emitted `x = -3, -5`.
   - **STEM Factual Errors:** Claimed Gradient Boosted Trees apply *"weighted linear regression models"* (`def_0011`), inverted the pH scale (`"too high (acidic) or too low (alkaline)"`) and called sugar a base (`beg_0042`), claimed Archimedes buoyancy *"lifts your heavy rock out of the water"* (`beg_0037`), and attributed action-potential amplitude to resting membrane potential (`mis_0049`).
   - **Python Self-Assertion Hallucination (`xira_v3_tst_py_0002`):** XIRA-0.2 wrote a correct `rle_encode()` body but appended a broken self-authored `assert rle_encode("aabcccccaaa") == [("a", 2), ("c", 3), ("a", 2)]`, causing execution failure.
2. **Confirmed Failure Pattern C2 — Train/Inference Prompt Format Mismatch:**
   - Verified directly in `evaluations/*.meta.json`: Colab inference used `"prompt_format": "instruction_optional_system_v1"` (raw `instruction` without `[subject | topic | difficulty]` or `Context: {input_context}`), whereas `train_lora.py` trained all 944 examples with `[subject | topic | difficulty]\nContext: {input_context}\nTask: {instruction}`. Base Qwen was evaluated in-distribution while XIRA-0.2 was evaluated out-of-distribution relative to its LoRA training template.
3. **Confirmed Failure Pattern C3 — Dataset Task Imbalance & Overfitting / Brevity Collapse:**
   - `XIRA EDU v0.3` was 64.6% templated `worked_example` math (`752/1,164`) and only 0.86% `safe_uncertainty_handling` (`10/1,164`).
   - `exp2_lr5e5_r16` showed a wide train/val loss gap (`train_loss=0.6703` vs `best_eval_loss=1.6988` at step 50, rising to `1.7142` at step 100).
   - Output length dropped **2.3×** on `test_independent_v03` (`1,361.1` → `591.7` chars) and **4.7×** on `historical_30` (`1,334.0` → `282.9` chars).
4. **Confirmed Evaluator Defects (Clearly Separated from Model Errors):**
   - **Lexical-Overlap False Negatives (`factual_alignment` ≥ 0.25):** 3–4 concise-but-accurate FT answers failed strictly due to low surface-token overlap against longer gold references: `xira_v3_tst_def_0026` (Python shallow vs deep copy, `ov=0.091`), `xira_v3_tst_def_0051` (AC transformer `N1/N2=V1/V2`, `ov=0.121`), `xira_v3_tst_mis_0004` (MCTS, `ov=0.243`), and `xira_v2_tst_tst_317` (PCA, directionally accurate unlike v0.1). **Crucially:** even manually crediting all 4 leaves XIRA-0.2 far below Base (~70% vs 85.7%) with fatal safety & factual failures intact.
   - **Python Syntax/Exec Conflation (`xira_v3_tst_py_0002`):** `evaluate_xira.py` reset `python_syntax_valid=False` when `exec()` raised `AssertionError` after `ast.parse()` passed. **Fixed in `evaluate_xira.py`.**
   - **Zero Contamination Confirmed:** Exact concept-disjoint SHA-256 verification confirmed 0 train/val/test overlap; no contamination inflated scores.

### Unconfirmed Hypotheses (Not Directly Tested — Do NOT Treat as Proven)
- **H1:** Whether evaluating `XIRA-SLM-0.2` with the exact `[subject | topic | difficulty]\nContext: ...\nTask: ...` wrapper would recover part of the −21.4pp drop (plausible for brevity/format items, unlikely to cure `safe_002`, `tcap_0004`, or `mis_0024` factual errors; intentionally untested to avoid further GPU expenditure).
- **H2:** Whether full-precision FP16 LoRA (without 4-bit NF4 quantization noise during backprop) or much lower LR (`5e-6` with KL regularization / DPO / replay of general instruction data) on 10k+ diverse human-curated examples could avoid catastrophic forgetting on a 1.5B model.
- **H3:** Whether Qwen2.5-1.5B-Instruct's instruction-tuning distribution is already near capacity saturation for general STEM explanations, making external **RAG + deterministic verification tools** structurally higher-ROI than small-corpus LoRA fine-tuning.

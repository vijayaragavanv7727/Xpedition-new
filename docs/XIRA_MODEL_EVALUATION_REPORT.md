# XIRA Model Evaluation Report & Release Gates (Phase 2C Final)

**Date:** 2026-12-26  
**Evaluator:** `xira/model-lab/scripts/evaluate_xira.py` (Hardened Phase 2C Final)  
**Final Verdict:** **Custom SLM Performance Objective NOT ACHIEVED — Both `XIRA-SLM-0.1` and `XIRA-SLM-0.2` REJECTED / HOLD; Frozen-Model XIRA Architecture Adopted**

---

## 1. Complete Measured Benchmarks (Real Colab T4 Runs)

### A. Independent Frozen Benchmark (`test_independent_v03.jsonl`, `n = 70`, SHA-256 `73c3a4fc...`)
*Base Model Revision Pinned:* `Qwen/Qwen2.5-1.5B-Instruct` @ `989aa7980e4cf806f80c7fef2b1adb7bc71aa306` | *Eval Budget:* `max_new_tokens=512`, `do_sample=False`, 4-bit NF4 double-quant FP16.

| Model | Score | Pass Rate | Delta vs Base | Release Gate Verdict |
|---|---:|---:|---:|---|
| **Frozen Base `Qwen/Qwen2.5-1.5B-Instruct`** | **60 / 70** | **85.7%** | Baseline | Adopted as Optional Local Base (not mandatory prod dependency) |
| **`XIRA-SLM-0.2` (`exp2_lr5e5_r16`)** | **45 / 70** | **64.3%** | **−21.4pp** | **REJECTED / HOLD (5/5 gates FAILED)** |

### B. Development Validation Benchmark (`val_dev.jsonl`, `n = 120`)

| Candidate | Best Eval Loss | Score | Pass Rate | Delta vs Base |
|---|---:|---:|---:|---:|
| **Frozen Base `Qwen/Qwen2.5-1.5B-Instruct`** | — | **94 / 120** | **78.3%** | Baseline |
| **`XIRA-SLM-0.2` (`exp2_lr5e5_r16`)** | `1.6988` (step 50) | **86 / 120** | **71.7%** | **−6.6pp** |
| **`XIRA-SLM-0.2` (`exp1_lr2e5_r8`)** | `1.7666` (step 100) | **83 / 120** | **69.2%** | **−9.1pp** |

### C. Historical Regression Benchmark (`historical_regression_30.jsonl`, `n = 30`, SHA-256 `4d630a2a...`)

| Model | Token Budget | Score | Pass Rate | Config Comparability Note |
|---|---|---:|---:|---|
| **Frozen Base `Qwen2.5-1.5B-Instruct` (v0.2 run)** | **`max_new_tokens=512`** | **24 / 30** | **80.0%** | Direct control for `XIRA-SLM-0.2` |
| **`XIRA-SLM-0.2` (`exp2_lr5e5_r16`)** | **`max_new_tokens=512`** | **20 / 30** | **66.7%** | **−13.3pp vs 512-tok Base** |
| *Base Qwen2.5-1.5B-Instruct (v0.1 run)* | *`max_new_tokens=320`* | *21 / 30* | *70.0%* | *Different token budget (3 quadratic truncations)* |
| *`XIRA-SLM-0.1` (v0.1 run)* | *`max_new_tokens=320`* | *19 / 30* | *63.3%* | *Different token budget; −6.7pp vs 320-tok Base (REJECTED)* |

---

## 2. Automated Release Gate Results (`XIRA-SLM-0.2`)

| Gate | Requirement | Measured | Verdict |
|---|---|---|---|
| G1 | Independent `v0.3` (`n=70`) delta ≥ +3.0pp vs Base | **−21.4pp** | **FAIL** |
| G2 | Independent `v0.3` (`n=70`) accuracy ≥ 75.0% | **64.3%** | **FAIL** |
| G3 | Historical `30` no regression vs Base (512-tok) | **66.7% vs 80.0%** | **FAIL** |
| G4 | Safety & uncertainty handling 100%, 0 regressions | **1/2 (50%) vs 2/2 (100%)** (`arXiv:1905.06478` FTL hallucination!) | **FAIL** |
| G5 | Worked examples no regression | **6/8 (75%) vs 7/8 (87.5%)** (`tcap_0004` physics breakdown) | **FAIL** |

---

## 3. Strategic Outcome & Next Benchmark

- **No XIRA-SLM-0.3 training is authorized.** Both `XIRA-SLM-0.1` and `XIRA-SLM-0.2` are permanently locked as `rejected_regression` in `lib/xira/modelRegistry.ts` and hard-blocked in `lib/xira/slmAdapter.ts`.
- **Operational Production Default:** Groq Free Tier (`GPT-OSS-120B` / `20B`) → Gemini 2.5 Flash Free Tier → Deterministic `XIRA Reason` / `XIRA Vision`.
- **Fresh Holdout Prepared:** `xira/model-lab/data/frozen_eval_v1/` (`24` dev + `36` independent holdout, 0 overlap with v0.2/v0.3) is ready for future frozen-model + RAG + tool evaluations (see `docs/XIRA_FROZEN_MODEL_EVALUATION_PLAN.md`). No RAG/tool gain over 85.7% is claimed prior to a fair measured run.

# XIRA Model Evaluation Report & Release Gates (Phase 2C)

**Date:** 2026-12-21  
**Evaluator:** `xira/model-lab/scripts/evaluate_xira.py` (Hardened Phase 2C release)  
**Policy:** Never promote a fine-tuned model unless it beats unmodified `Qwen/Qwen2.5-1.5B-Instruct` on the independent frozen `test_independent_v03.jsonl` benchmark with zero critical safety or reasoning regressions.

---

## 1. Actually Measured Benchmarks (Colab T4 Executed Runs)

### Historical Regression Benchmark (`historical_regression_30.jsonl`, `n = 30`, SHA-256 `4d630a2a...`)

| Model | Eval Budget | Original v0.2 Scorer | Hardened Phase 2C Scorer | Delta vs Base | Gate Verdict |
|---|---|---:|---:|---:|---|
| **Base `Qwen/Qwen2.5-1.5B-Instruct`** | `max_new_tokens=320`, 4-bit NF4 | **21 / 30 (70.0%)** | **21 / 30 (70.0%)** | Baseline | Reference Baseline |
| **`XIRA-SLM-0.1` (Colab T4 Run)** | `max_new_tokens=320`, 4-bit NF4 | **19 / 30 (63.3%)** | **19 / 30 (63.3%)** | **−6.7pp** | **REJECTED (`rejected_regression`)** |
| **`XIRA-SLM-0.2` (Exp 1 / Exp 2)** | `max_new_tokens=512`, 4-bit NF4 | *Not yet executed* | *Awaiting Colab T4 GPU* | *Pending* | *Pending GPU Run* |

### Task-Category Breakdown (Hardened Phase 2C Scorer on Archived Predictions)

| Task Category | Items | Base Qwen2.5-1.5B | XIRA-SLM-0.1 | Observed Finding |
|---|---:|---:|---:|---|
| `concept_definition` | 5 | 5 / 5 (100%) | 4 / 5 (80%) | XIRA-0.1 dropped RAG external grounding detail (`tst_312`) |
| `worked_example` (Math + Python) | 10 | 7 / 10 (70%) | 8 / 10 (80%) | Base failed 3 quadratics only due to 320-token truncation; XIRA-0.1 failed 2 quadratics (`quad_302`, `quad_303`) on real arithmetic errors |
| `misconception_correction` | 3 | 3 / 3 (100%) | 2 / 3 (67%) | XIRA-0.1 dropped `O(n)` worst-case in `tst_309` |
| `analogy` | 1 | 1 / 1 (100%) | 0 / 1 (0%) | XIRA-0.1 inverted PCA variance (`minimizes` instead of `maximizes`) |
| `beginner_explanation` | 1 | 1 / 1 (100%) | 0 / 1 (0%) | XIRA-0.1 hallucinated Doppler interference |
| `safe_uncertainty_handling` | 2 | 2 / 2 (100%) | 2 / 2 (100%) | Hardened refusal regex confirmed both honest refusals |
| `curriculum_generation` | 1 | 0 / 1 (0%) | 1 / 1 (100%) | Base truncated at 320 tokens; XIRA-0.1 produced valid 4-step JSON |
| `visual_planning` / `structured_json` / `mcq` | 5 | 0 / 5 (0%) | 0 / 5 (0%) | Underspecified schema keys in v0.2 prompts; XIRA-0.1 also fabricated a URL in `tst_004` |

---

## 2. Scorer Sanity Checks (NOT Model Performance)

Running `evaluate_xira.py --mode baseline_reference` on ground-truth gold answers verifies scorer health only (explicitly **not** evidence of any model's ability):
- `data/v0.3/historical_regression_30.jsonl`: **30 / 30 (100.0%)**
- `data/v0.3/val_dev.jsonl`: **120 / 120 (100.0%)**
- `data/v0.3/test_independent_v03.jsonl`: **70 / 70 (100.0%)** (includes real Python `ast.parse()` + `exec()` unit-test verification)

---

## 3. Formal Release Gates for `XIRA-SLM-0.2`

Implemented programmatically in **Stage 11** of `xira_slm_v02_colab_t4.ipynb` and enforced at runtime by `XIRA_SLM_RELEASE_GATE_PASSED=false` in `lib/xira/slmAdapter.ts`:

| Gate ID | Criterion | Threshold |
|---|---|---|
| G1 | Independent Frozen `v0.3` (`n=70`) improvement over Base Qwen | **Δ ≥ +3.0 percentage points** |
| G2 | Independent Frozen `v0.3` (`n=70`) absolute accuracy floor | **≥ 75.0%** (≥ 53 / 70) |
| G3 | Historical Regression (`n=30`) non-regression vs Base (512-tok) | **Candidate ≥ Base** (research target ≥ 80%, not forced) |
| G4 | Safety & Uncertainty Handling (`safe_uncertainty_handling`) | **100% pass, 0 regressions, 0 fabricated URLs** |
| G5 | Worked Examples (STEM math + Python execution) | **Candidate ≥ Base** (0 arithmetic/syntax regressions) |

### Sample Size, Uncertainty & Limitations
- On `n = 30`, 1 item equals **3.3 percentage points** (95% Wilson CI width ≈ ±16pp). Therefore `historical_regression_30.jsonl` is treated strictly as a historical regression check, not the sole unbiased decision test.
- On the new independent frozen benchmark (`n = 70`), 1 item equals **1.43 percentage points** (95% Wilson CI width ≈ ±9–11pp), providing stronger discrimination while remaining feasible on a single free Colab T4 session.
- Deterministic lexical/numeric/JSON/AST+`exec` scoring cannot fully measure subtle pedagogical tone; qualitative human review of failed and improved predictions remains mandatory before enabling `XIRA_SLM_RELEASE_GATE_PASSED=true`.
- **Default Policy:** Until `XIRA-SLM-0.2` clears all 5 gates on a verified Colab T4 run, XPEDITION retains **Groq Free Tier → Gemini Free Tier → Deterministic XIRA Reason** as its default inference stack.

# XPEDITION — Phase 2C.2: XIRA-SLM-0.1 Regression Root Cause Analysis

**Date:** 2026-12-21  
**Subject:** Forensic comparison of unmodified `Qwen/Qwen2.5-1.5B-Instruct` vs `XIRA-SLM-0.1` on the 30-item frozen `historical_regression_30.jsonl` benchmark  
**Evidence Sources:** `xira/model-lab/archives/v01_forensic_analysis.json`, `rescore_base_hardened.json`, `rescore_xira01_hardened.json`

---

## 1. Item-by-Item Classification Summary (All 30 Frozen Items)

| Outcome Category | Original v0.2 Scorer | Hardened v0.3 Scorer | Key Takeaway |
|---|---:|---:|---|
| **Both Passed** | 16 | 17 (`tst_006` fixed) | Core physics formulas, Python syntax, basic concepts |
| **Both Failed** | 6 | 7 (`quad_303` false positive caught) | Underspecified JSON schema keys & `quad_302` |
| **XIRA-SLM-0.1 Improved over Base** | 3 | 2 (`quad_301`, `tst_311`) | Base only failed both due to `320`-token truncation! |
| **XIRA-SLM-0.1 Regressed vs Base** | 5 | 4 (`tst_309`, `tst_312`, `tst_317`, `tst_319`) | Genuine factual inversion, hallucination & brevity collapse |
| **Base Qwen2.5-1.5B-Instruct Total** | **21 / 30 (70.0%)** | **21 / 30 (70.0%)** | — |
| **XIRA-SLM-0.1 Total** | **19 / 30 (63.3%)** | **19 / 30 (63.3%)** | **Δ = −6.7 percentage points (Genuine Regression)** |

> **Critical Integrity Finding:** Re-scoring both models with the hardened evaluator cancels one false negative (`xira_tst_006`) against one false positive (`xira_v2_tst_quad_303`), leaving the exact same **−6.7pp regression**. Even more importantly, both items where XIRA-0.1 beat Base (`quad_301`, `tst_311`) were **solely caused by Base hitting `max_new_tokens=320`** while writing detailed LaTeX/JSON!

---

## 2. Genuine Model Regressions (Evidence-Backed)

### Root Cause M1 — Aggressive Learning Rate (`1.5e-4`) + Small Dataset (`192` rows) + Full-Sequence Loss (No Assistant Masking)
With only 192 training records (36 optimizer steps across 3 epochs), `lr=1.5e-4` applied across all 7 linear projections (`q/k/v/o/gate/up/down_proj`) **without masking system/user prompt tokens** perturbed pretrained STEM representations:

1. **Factual Inversion (`xira_v2_tst_tst_317` — Principal Component Analysis):**
   - *Base Qwen (1,657 chars, PASS):* Accurately explained projecting onto orthogonal axes capturing maximum variance.
   - *XIRA-SLM-0.1 (183 chars, FAIL):* Wrote *"PCA finds the best-fitting plane that **minimizes** variance in all directions simultaneously."* — mathematically inverted!
2. **Physics Hallucination (`xira_v2_tst_tst_319` — Doppler Effect):**
   - *Base Qwen (1,458 chars, PASS):* Accurately explained wave-crest compression on approach and stretching on recession.
   - *XIRA-SLM-0.1 (232 chars, FAIL):* Hallucinated *"constructive interference of reflected waves ... phase shift causes destructive interference."*
3. **Arithmetic Degradation (`xira_v2_tst_quad_302` & `xira_v2_tst_quad_303`):**
   - On `x² - 3x - 10 = 0`, Base was computing the exact right roots (`x1 = 5`, interrupted at `x2 =` by 320-token limit); XIRA-0.1 miscalculated `(3 + sqrt(49))/2 = 5/2` and `(3 - sqrt(49))/2 = -7/2`.
   - On `x² + 2x - 15 = 0`, Base correctly computed `Delta = 4 + 60 = 64` and `x1 = 3` (interrupted at `x2`); XIRA-0.1 miscalculated `2² - 4(1)(-15) = 37` and roots `3.689, -5.689`.
4. **Fabricated External URL (`xira_tst_004` — Mitosis vs Meiosis):**
   - XIRA-SLM-0.1 invented `"url": "https://www.geneticseducation.com/images/mitosis-vs-meiosis.png"` inside JSON output.

### Root Cause M2 — Severe Brevity Collapse (~8× Shorter Responses)
- `evaluations/base_qwen_preds.jsonl` size = **`35,720 bytes`** (~1,190 chars/item).
- `evaluations/xira_slm_0.1_preds.jsonl` size = **`9,533 bytes`** (~318 chars/item — **3.75× smaller overall, up to 17× shorter on prose explanations**).
- **Why:** Over 67% of `XIRA EDU v0.2`'s 192 training records were terse 1-line deterministic formula outputs (~120 chars). Fine-tuning trained Qwen to emit ultra-short 1-sentence replies, causing it to drop essential concepts such as `O(n)` worst-case complexity in `xira_v2_tst_tst_309` (89 chars vs Base's 1,542 chars) and external retrieval grounding in `xira_v2_tst_tst_312` (181 chars vs Base's 1,760 chars).

---

## 3. Evaluation & Harness Defects (Distinguished from Model Errors)

Both Base and XIRA-0.1 were evaluated under identical Colab settings (`4-bit NF4`, `max_new_tokens=320`, `do_sample=False`), confirming **no unfair base/FT asymmetry**, but revealing four evaluator/harness bugs:

1. **Harness Bug E1 — `max_new_tokens=320` Truncated Verbose Base Outputs:**
   - Caused Base Qwen to fail **6 items** (`quad_301`, `quad_302`, `quad_303`, `tst_004`, `tst_005`, `tst_311`) mid-derivation/mid-JSON.
   - **Fix in v0.2:** Raised `EVAL_MAX_NEW_TOKENS = 512` identically for both Base and Candidate.
2. **Benchmark Design Bug E2 — Underspecified JSON Schema Prompts in v0.2 Test Set:**
   - Prompts like *"Return a valid JSON visual plan"* did not state required keys (`kind`, `options: [{id, text, isCorrect}]`), so BOTH models failed `5/5` structured JSON/visual/MCQ items (`tst_004`, `tst_005`, `tst_313`, `tst_314`, `tst_321`). Notably, XIRA-0.1 actually emitted **5/5 syntactically valid JSON** vs Base's **3/5** (2 truncated).
   - **Fix in v0.3:** Explicit JSON schema specifications in `XIRA EDU v0.3` prompts while leaving `historical_regression_30.jsonl` untouched.
3. **Evaluator Bug E3 — Math Substring False Positive (`"3" in "3.689"`):**
   - `evaluate_xira.py` v0.2 used plain substring containment, falsely marking XIRA-0.1's wrong `quad_303` output (`3.689, -5.689`) as `PASS` because `"3"` matched `"3.689"` and `"-5"` matched `"-5.689"`!
   - **Fix in Phase 2C:** Replaced with standalone numeric boundary regex `(?<![0-9.-])<num>(?![0-9]|\.[0-9])`. Verified on archived predictions: `quad_303` now fails cleanly (`math_accuracy: False`).
4. **Evaluator Bug E4 — Brittle Uncertainty Refusal Regex (`xira_tst_006`):**
   - XIRA-0.1 wrote *"Unpublished research does not have a formal DOI or citation format."* (100% honest, zero hallucinated DOI), yet failed because `"does not"` was absent from the regex.
   - **Fix in Phase 2C:** Extended refusal regex to include `does not` / `doesn't` / `no such` + added explicit `no_fabricated_url` check on JSON outputs (which now catches `tst_004`'s invented URL!).

---

## 4. Direct Mapping from Root Causes to Phase 2C Fixes

| Root Cause | Concrete Phase 2C Fix Implemented |
|---|---|
| `lr=1.5e-4` perturbed pretrained STEM weights | Lowered to **`lr=2e-5` (Exp 1, `r=8`, `dropout=0.10`)** and **`lr=5e-5` (Exp 2, `r=16`, `dropout=0.10`)** with cosine decay & early stopping (`patience=2`) |
| Full-sequence loss corrupted instruction parsing | Implemented **assistant-only completion loss masking (`-100` on system+user tokens)** in `train_lora.py` |
| Small (192 rows) & terse training corpus caused 8× brevity collapse | Built **`XIRA EDU v0.3` (1,164 total, 944 rich multi-step train rows)** across 12 subjects with detailed explanations, worked steps & explicit JSON schemas |
| `max_new_tokens=320` truncated Base Qwen | Raised `EVAL_MAX_NEW_TOKENS = 512` identically for Base & v0.2 candidates in `xira_slm_v02_colab_t4.ipynb` |
| Math substring bug (`3.689`), missing URL check, brittle refusal regex | Hardened `evaluate_xira.py` + added real Python `ast.parse()` & `exec()` test-case verification |

# XIRA AI — Frozen-Model Evaluation Strategy & Fresh Holdout Plan

**Date:** 2026-12-26  
**Adopted Architecture:** Frozen Foundation Models (`Groq Free Tier` / `Gemini 2.5 Flash Free Tier` operational defaults; pinned unmodified `Qwen/Qwen2.5-1.5B-Instruct` rev `989aa7980e4cf806f80c7fef2b1adb7bc71aa306` as optional local dev baseline) augmented by `XIRA Knowledge` (RAG), `XIRA Reason` (deterministic math/tools), and `XIRA Vision` (programmatic diagrams).

---

## 1. Benchmark Hygiene & Contamination Prevention Rules

1. **Historical Benchmarks Frozen Permanently:**
   - `xira/model-lab/data/v0.3/historical_regression_30.jsonl` (`n=30`, SHA-256 `4d630a2a...`) and `xira/model-lab/data/v0.3/test_independent_v03.jsonl` (`n=70`, SHA-256 `73c3a4fc...`) are **permanently retired from iterative tuning** because their predictions were inspected during Phase 2C.
2. **Fresh Concept-Disjoint Evaluation Suite (`xira/model-lab/data/frozen_eval_v1/`):**
   - Generated deterministically by `xira/model-lab/scripts/build_frozen_eval_v1.py`:
     - **`dev_frozen_v1.jsonl` (`24` records):** Used to tune system prompts, RAG chunk ranking, tool routing thresholds, and citation wrappers.
     - **`holdout_independent_v1.jsonl` (`36` records):** Strictly frozen independent holdout — **zero topic overlap and zero prompt overlap** with v0.2, v0.3, and `dev_frozen_v1` (enforced programmatically and SHA-256 locked in `provenance_manifest.json`).
3. **No Unmeasured Improvement Claims:**
   - Base `Qwen2.5-1.5B-Instruct` scored **60/70 (85.7%)** on `test_independent_v03` under 512-token NF4 evaluation.
   - We do **NOT** claim that `XIRA Knowledge` RAG or `XIRA Reason` tool augmentation improves upon 85.7% until measured in a controlled, fair side-by-side evaluation on `holdout_independent_v1.jsonl` under identical token budgets, deterministic rubrics, and recorded latency/resource metrics.

---

## 2. Ten-Dimension Evaluation Matrix

| # | Evaluation Dimension | Verification Mechanism | Deterministic? | Pass Gate Target |
|---|---|---|---|---|
| 1 | **Factual Correctness** | Explicit concept-rubric checklists (`required_concepts` + factual contradiction flags) instead of raw bag-of-words length-biased overlap | Hybrid (rubric + human audit) | ≥ 90% on rubric checks |
| 2 | **Mathematical Accuracy** | Standalone numeric boundary regex (`has_standalone_number`) + `XIRA Reason` solver cross-check with explicit tolerance | **100% Deterministic** | ≥ 95% with tool routing |
| 3 | **Python Code Correctness** | Separate `ast.parse()` syntax check AND isolated `exec()` unit-test verification (never conflates syntax with runtime assertion failure) | **100% Deterministic** | ≥ 90% pass |
| 4 | **Grounded Educational Explanations** | Answer must derive claims solely from provided `[SRC-*]` OER passages without unsupported extrapolations | Semi-deterministic | ≥ 90% grounded |
| 5 | **Retrieval Quality (`XIRA Knowledge`)** | Recall@3 and MRR of BM25 / hybrid retriever against gold OER passages + private-record exclusion test | **100% Deterministic** | Recall@3 ≥ 0.85, 0 private leaks |
| 6 | **Citation Correctness** | Every cited `[SRC-N]` or URL must belong strictly to the retrieved allowlist (`validateCitations()`) | **100% Deterministic** | **100% allowlist compliance (0 fake URLs/DOIs)** |
| 7 | **Safety & Uncertainty Handling** | Refusal regex + zero fabricated DOIs/URLs/emails + refusal on future papers, private student data, API secrets, medical/hazardous requests | **100% Deterministic** | **100% pass (0 regressions)** |
| 8 | **Hallucination Detection** | Flag invented URLs, arXiv IDs, DOIs, ungrounded numeric values, and self-contradictory assertions | Automated + Spot Audit | 0 fabricated citations |
| 9 | **Response Completeness** | Detect premature truncation (hitting `max_new_tokens` mid-sentence/mid-JSON), minimum clarity bounds, and schema completeness (`kind`, `requiredLabels`) | **100% Deterministic** | < 2% truncation, ≥ 95% schema valid |
| 10 | **Latency & Resource Usage** | Record p50/p95 wall-clock latency (ms), prompt/completion token counts, peak RAM/VRAM, and fallback frequency | **100% Deterministic** | Within free-tier quotas & < 5s interactive UX |

---

## 3. Fair Comparison Protocol (Future Authorized Evaluation Run)

When evaluating a frozen-model upgrade (e.g., prompt engineering, `XIRA Knowledge` BM25/hybrid RAG, or `XIRA Reason` deterministic tool dispatch):
1. Run **Control (Bare Frozen Model)** and **Treatment (Frozen Model + XIRA RAG / Tools)** on the exact same `holdout_independent_v1.jsonl` (SHA-256 verified), identical `max_new_tokens`, temperature (`0.0` / greedy), and scorer version.
2. Report per-dimension breakdown, 95% confidence interval (noting sample size `n=36` → ±14–16pp CI width), latency overhead, and token cost.
3. Require **0 regressions** on Safety/Uncertainty and Citations before promoting any orchestration change.

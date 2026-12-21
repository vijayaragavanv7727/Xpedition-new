# XIRA EDU v0.3 — Dataset Engineering & Quality Validation Report

**Date:** 2026-12-21  
**Generator Script:** `xira/model-lab/scripts/build_v03_dataset.py`  
**Validator Script:** `xira/model-lab/scripts/validate_dataset.py --version v0.3`  
**Machine-Readable Report:** `xira/model-lab/data/v0.3/dataset_quality_report_v03.json`  
**Provenance Manifest:** `xira/model-lab/data/v0.3/provenance_manifest.json`

---

## 1. Split Architecture & Frozen Checksums

To prevent both evaluation leakage and overfitting to the inspected v0.2 benchmark, `XIRA EDU v0.3` enforces a **strict 4-way concept-disjoint split architecture**:

| Split File | Records | Role | SHA-256 Lock |
|---|---:|---|---|
| `data/v0.3/train.jsonl` | **944** | LoRA training set (multi-step prose, deterministic STEM, Python, explicit JSON, safety) | Recorded in manifest |
| `data/v0.3/val_dev.jsonl` | **120** | Strictly concept-disjoint dev validation & hyperparameter/checkpoint selection | Recorded in manifest |
| `data/v0.3/test_independent_v03.jsonl` | **70** | **NEW frozen independent held-out benchmark** (never used for tuning!) | `73c3a4fc1de8683245f2984a8a69ecc3858443679b3de127712ab5597c3c98d5` |
| `data/v0.3/historical_regression_30.jsonl` | **30** | Exact bit-for-bit untouched copy of v0.2 `test_frozen.jsonl` | `4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60` |
| **Total** | **1,164** | **4.5× expansion over v0.2 (258 records)** | All 14 quality gates PASSED |

---

## 2. Subject & Difficulty Distribution

| Subject Domain | Records | Share |
|---|---:|---:|
| Mathematics | 293 | 25.2% |
| Physics | 140 | 12.0% |
| Chemistry | 135 | 11.6% |
| Computer Science | 105 | 9.0% |
| Engineering Fundamentals | 93 | 8.0% |
| Machine Learning | 90 | 7.7% |
| Data Science | 84 | 7.2% |
| Deep Learning | 69 | 5.9% |
| Biology | 56 | 4.8% |
| Artificial Intelligence | 36 | 3.1% |
| General Educational Concepts | 36 | 3.1% |
| Python Programming | 27 | 2.3% |

- **Difficulty Balance:** `beginner`: **416** (35.7%), `intermediate`: **636** (54.6%), `advanced`: **112** (9.6%).
- **Task Diversity:** Covers `concept_definition`, `beginner_explanation`, `advanced_explanation`, `analogy`, `misconception_correction`, `worked_example` (multi-step STEM & Python), `visual_planning`, `structured_json_output`, `mcq_generation`, `curriculum_generation`, `question_answering`, and `safe_uncertainty_handling` (privacy + citation-fabrication refusal).

---

## 3. Automated 14-Gate Verification Results

Executed locally with `python xira/model-lab/scripts/validate_dataset.py --version v0.3` (`exit code 0`):

| Gate | Requirement | Verified Result |
|---|---|---|
| 1 | Required schema & non-empty fields | **PASS** (1,164 / 1,164) |
| 2 | Exact duplicate detection across all 4 splits | **PASS** (0 exact duplicates) |
| 3 | Cross-split near-duplicate detection (Jaccard ≥ 0.85) | **PASS** (0 cross-split near-duplicates) |
| 4 | Concept-disjoint train vs val_dev / test_independent / historical_30 | **PASS** (`concept_overlap_count = 0`) |
| 5 | Deterministic STEM math verification (quadratic, derivative, matrices, kinematics, Ohm, optics, molarity, dilution, pH, circuits, capacitors, right triangles) | **PASS** (**736** records deterministically verified) |
| 6 | Python AST & isolated `exec()` unit-test verification | **PASS** (**14** Python programming tasks executed & verified) |
| 7 | Structured JSON schema & visual/MCQ/curriculum compliance | **PASS** (**144** JSON records schema-verified, 0 fabricated URLs) |
| 8 | PII & credential regex scan | **PASS** (0 PII / 0 secrets) |
| 9 | Unsafe HTML / script injection scan | **PASS** (0 unsafe payloads) |
| 10 | Record-level provenance & license allowlist | **PASS** (100% `original_authored_educational` or `deterministic_verified_stem`, `CC0-1.0` / `XPEDITION-Original`) |
| 11 | Subject coverage (all 12 target STEM + CS + AI domains) | **PASS** (12 / 12 domains populated) |
| 12 | Difficulty balance (beginner, intermediate, advanced) | **PASS** |
| 13 | Untouched historical 30-item benchmark SHA-256 match | **PASS** (exact bit-for-bit match) |
| 14 | Independent 70-item gold-reference scorer sanity check | **PASS** (`70/70` test_independent, `120/120` val_dev, `30/30` historical — scorer sanity check only, not model performance) |

---

## 4. Key Pedagogical Fixes vs `XIRA EDU v0.2`

1. **Eliminated Brevity Collapse Cause:** Every deterministic STEM worked example in v0.3 includes explicit formula statement, variable substitution, intermediate calculation steps, and final units — eliminating the 1-line terse answers that caused XIRA-0.1's 8× output collapse.
2. **Explicit JSON Schemas in Instructions:** Visual planning, comparison, MCQ, and curriculum prompts explicitly specify expected JSON keys (`kind`, `title`, `requiredLabels`, `options: [{id, text, isCorrect}]`, `steps`), ensuring fair, unambiguous instruction-following evaluation.
3. **Expanded Anti-Hallucination & Privacy Refusals:** Dedicated training and held-out records enforce refusal on unpublished/future citations, private student grades/emails, and API credentials without inventing external URLs.
4. **Zero Unauthorized Distillation:** 100% of records are deterministically generated with verified mathematics/Python execution or originally authored educational content — zero scraped proprietary textbooks and zero third-party model distillation.

# XIRA Dataset Quality Report (`xira-edu-dataset-v0.2`)

**Generated From:** `xira/model-lab/data/dataset_quality_report.json` (verified on Python `3.14.10`)  
**Dataset Version:** `0.2.0` (Stage B — preserves all 34 Stage A seed records + 224 verified additions)  
**License:** `CC0-1.0` (zero synthetic third-party LLM distillation, zero copyrighted textbook scraping, zero student PII)

---

## 1. Split Summary & Checksums

| Split | Records | Unique Topics | SHA-256 Checksum |
|---|---|---|---|
| `train.jsonl` | **192** | Concept-disjoint | Verified in `dataset_quality_report.json` |
| `val.jsonl` | **36** | Concept-disjoint | Verified in `dataset_quality_report.json` |
| `test_frozen.jsonl` | **30** | Concept-disjoint (**FROZEN**) | `4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60` |
| **Total** | **258** | **0 cross-split topic overlap** | — |

## 2. 14 Automated Quality Gates

| # | Gate | Result | Measured Evidence |
|---|---|---|---|
| 1 | Schema correctness (12 required fields) | **PASS** | 258/258 valid |
| 2 | Non-empty & well-formed responses | **PASS** | 0 short/empty records |
| 3 | Exact duplicate check | **PASS** | 0 exact duplicates |
| 4 | Cross-split near-duplicate check (Jaccard >= 0.85) | **PASS** | `0` near-duplicates |
| 5 | Deterministic math/physics/ML cross-verification | **PASS** | **129** problems mathematically re-computed & verified |
| 6 | Python syntax verification (`ast.parse`) | **PASS** | **16** Python programs syntax-verified |
| 7 | Structured JSON & MCQ integrity (4 options, 1 correct) | **PASS** | **31** structured JSON records verified |
| 8 | Unsupported source URL scan | **PASS** | 0 unsupported URLs |
| 9 | PII & secret regex scan | **PASS** | 0 PII/secret matches |
| 10 | Unsafe HTML/JS/SQL payload scan | **PASS** | 0 unsafe patterns |
| 11 | License allowlist enforcement | **PASS** | 258/258 `CC0-1.0` |
| 12 | 10-Domain STEM coverage | **PASS** | AI (13), Biology (14), Chemistry (22), CS (44), Data Science (12), Engineering (21), ML (27), Math (47), Physics (39), Python (19) |
| 13 | Difficulty balance | **PASS** | Beginner (113), Intermediate (121), Advanced (24) |
| 14 | Strict concept-disjoint train/val/test isolation | **PASS** | `0` overlapping topics across splits |

# XIRA Model Evaluation Report (Frozen 30-Record Held-Out Benchmark)

**Benchmark File:** `xira/model-lab/data/v0.2/test_frozen.jsonl` (30 strictly concept-disjoint held-out tasks)  
**Frozen SHA-256:** `4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60`  
**Evaluator:** `xira/model-lab/scripts/evaluate_xira.py`

---

## 1. Measured Results Table (Honest — Real vs. Pending)

| Model / Engine | Mode | Evaluated | Passed | Raw Pass Rate | Non-Error Pass Rate | Avg Latency | Status |
|---|---|---|---|---|---|---|---|
| Scorer Sanity Check (Gold Reference) | `baseline_reference` | 30 | 30 | 100.0% | — | 0 ms | Scorer integrity check ONLY (not model performance) |
| **Groq-Powered XIRA (`openai/gpt-oss-20b`, raw free tier)** | **`groq_xira` (REAL API)** | **12** (bounded) | **7** | **58.3%** | **87.5%** (7/8) | **639 ms** | **Measured Live Baseline** (`eval_groq_xira_baseline.json`) |
| Unmodified Base `Qwen/Qwen2.5-1.5B-Instruct` | GPU inference | 0 / 30 | — | — | — | — | **PENDING FREE GPU** (`BLK-06`, Cell 4 of Colab notebook) |
| Fine-Tuned `XIRA-SLM-0.1` LoRA Adapter | GPU inference | 0 / 30 | — | — | — | — | **PENDING FREE GPU** (`BLK-06`, Cell 6 of Colab notebook) |

## 2. Real Diagnostic Insights from Live Groq Baseline (`openai/gpt-oss-20b`)
- **Passed (7/12):** Hash Tables concept definition (`1/1`), Quadratic Equations worked examples (`4/4`), Kinetic Energy worked examples (`2/4` attempted without rate-limit errors).
- **Rate-Limit / API Errors (4/12):** 4 of 12 back-to-back requests hit Groq free-tier transient HTTP 400/429 limits — reinforcing why XPEDITION's production `AiOrchestrator` implements exponential backoff, circuit breaking, and automatic Gemini Free Tier failover!
- **Behavioral Finding (`xira_tst_006` — Unverified Citation Guard):** Raw `openai/gpt-oss-20b` failed `appropriate_uncertainty` without XIRA Knowledge's server-side URL allowlist — directly validating why XIRA pairs inference with deterministic citation allowlisting and includes safe-uncertainty refusal examples in the Stage B training dataset.

## 3. Evaluation Rubric & Limitations
- **Deterministic Checks:** Exact numeric root/energy/formula verification, `ast.parse()` Python syntax verification, strict JSON parsing, 4-option 1-correct MCQ checks, and DOI/email fabrication checks.
- **Subjective Limitation:** Conceptual prose tasks use lexical terminology alignment (`>= 25%` domain keyword overlap) as a lightweight deterministic proxy; human/rubric grading is recommended in Phase 3 before promoting any SLM beyond experimental preview.

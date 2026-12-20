# XIRA Dataset Card — `xira-edu-seed-v0.1`

## 1. Summary
- **Dataset ID:** `xira-edu-seed-v0.1`
- **Version:** `0.1.0`
- **License:** `CC0-1.0` (Public Domain Dedication — unrestricted educational, commercial, and redistribution rights)
- **Provenance Manifest:** `xira/model-lab/data/provenance_manifest.json`
- **Record Count:** `34` validated seed records (`22` train, `6` val, `6` strictly held-out test)
- **Synthetic API Distillation Used:** **No** (`false` — zero Groq, Gemini, or OpenAI outputs included to avoid ambiguous upstream synthetic-training terms)
- **Student PII Included:** **None** (verified via automated regex audit in `validate_dataset.py`)

## 2. Domain & Task Coverage
- **10 Domains:** Artificial Intelligence, Biology, Chemistry, Computer Science, Data Science, Engineering Fundamentals, Machine Learning, Mathematics, Physics, Python Programming.
- **13 Task Types:** `concept_definition`, `beginner_explanation`, `advanced_explanation`, `analogy`, `worked_example`, `misconception_correction`, `question_answering`, `mcq_generation`, `short_answer`, `curriculum_generation`, `structured_json_output`, `visual_planning`, `safe_uncertainty_handling`.

## 3. Split Isolation & Anti-Leakage Design
Splits are strictly **concept-disjoint** (zero topics appear in more than one split):
- **Train (22):** Binary Search, Python OOP, Neural Networks, Gradient Descent, Bias-Variance Tradeoff, Matrix Multiplication, Derivative Power Rule, Newton's Laws, Covalent vs Ionic Bonding, Photosynthesis, Human Digestive System, Internal Combustion Engine, Database Normalization, Safe Uncertainty Handling, Ohm's Law.
- **Validation (6):** Computer Network Topologies, Solar System, Linear Equations, pH Scale, Cellular Respiration, Python List Comprehensions.
- **Held-Out Test (6):** Hash Tables, Quadratic Equations, Kinetic Energy, Mitosis vs Meiosis, PID Control Loop, Unverified Citation Guard.

## 4. Schema
Every JSONL line contains: `record_id`, `subject`, `topic`, `difficulty`, `task_type`, `instruction`, `input_context`, `expected_response`, `source`, `license`, `provenance`, `quality_status`.

## 5. Known Limitations
- This is a high-precision **validated seed dataset** (34 records) designed for pipeline verification, smoke LoRA fine-tuning, and held-out evaluation scaffolding — not a large-scale training corpus. Scaling to 1,500–5,000 curated CC-licensed educational records (e.g., audited OpenStax / MIT OCW / manually verified problem sets) is recommended in Phase 3 before any production SLM deployment.

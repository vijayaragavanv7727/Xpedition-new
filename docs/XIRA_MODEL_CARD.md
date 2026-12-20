# XIRA Model Card — `xira-edu-qwen2.5-1.5b-lora-v0.1` (Template / Pre-Training)

## 1. Model Details
- **Model Name:** XIRA Experimental Educational SLM Adapter (`v0.1.0-untrained-template`)
- **Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (1.54B parameters, 32K context)
- **Base Model License:** Apache 2.0
- **Adapter Method:** QLoRA (4-bit NF4 base + LoRA rank `r=16`, `alpha=32` on attention + MLP projections)
- **Target Quantization for Serving:** `GGUF Q4_K_M` (~1.0 GB RAM footprint for optional `llama.cpp` / Ollama serving)
- **Current Training Status:** **NOT YET TRAINED** (`pipeline_ready_untrained` — awaiting free Colab/Kaggle T4 GPU execution)

## 2. Intended Use & Out-of-Scope Use
- **Intended Use (Once Trained & Evaluated):** Lightweight educational tutoring, beginner explanations, misconception clarification, structured JSON visual planning, and quiz drafting inside XPEDITION / XIRA API.
- **Out-of-Scope Use:** Medical diagnosis, legal/financial advice, grading high-stakes exams without human oversight, or authoritative citation generation without XIRA Knowledge grounding.
- **Clear Product Distinction:** XIRA AI is **not** a foundation model trained from scratch. It builds on open-weight Apache 2.0 base weights (`Qwen/Qwen2.5-1.5B-Instruct`) plus proprietary XIRA orchestration, deterministic math reasoning (`XIRA Reason`), programmatic visuals (`XIRA Vision`), and educational RAG (`XIRA Knowledge`).

## 3. Evaluation Status
- **Held-Out Split:** `xira/model-lab/data/seed_test.jsonl` (6 concept-disjoint tasks across CS, Math, Physics, Biology, Engineering, and Safe Uncertainty).
- **Scorer Verification:** `6/6` passed on gold references (`evaluate_xira.py --mode baseline_reference`).
- **Base Model vs Fine-Tuned Adapter Scores:** **Pending GPU execution** (do not report synthetic or fabricated benchmark deltas).
- **Current Live Runtime Fallback:** Groq Free Tier (`openai/gpt-oss-120b` / `openai/gpt-oss-20b`) → Gemini Free Tier (`gemini-2.5-flash`), with deterministic XIRA Reason verified independently.

## 4. Safety, Privacy & Bias Considerations
- Seed training data contains zero student PII and explicitly includes safe uncertainty/refusal examples against fabricated citations and private student record requests.
- Production runtime wraps all learner/web inputs with prompt-injection boundary delimiters and never executes model-generated code.

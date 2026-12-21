# XIRA Model Card — `XIRA-SLM-0.1` (`Qwen2.5-1.5B-Instruct` LoRA Pipeline)

## 1. Model Identity & Attribution
- **Model Identifier:** `XIRA-SLM-0.1` (`xira-edu-qwen2.5-1.5b-lora-v0.1`)
- **Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (1.54B parameters, 32K context)
- **Base Model License:** **Apache 2.0** (verified commercial use, modification, and redistribution permitted with attribution notice)
- **Honest Description:** An educational small language model fine-tuning pipeline built atop Apache 2.0 `Qwen/Qwen2.5-1.5B-Instruct` — **not** a foundation model trained from scratch.
- **Training Dataset:** `xira-edu-dataset-v0.2` (`258` verified CC0-1.0 records: `192` train, `36` val, `30` strictly frozen concept-disjoint test; 0 synthetic API distillation, 0 PII).
- **Current Training Status:** **NOT YET TRAINED** (`pipeline_ready_untrained` — awaiting free Colab/Kaggle T4 GPU execution per `BLK-06`).

## 2. Architecture & Packaging Target
- **Fine-Tuning Method:** 4-bit NF4 QLoRA (`r=16`, `alpha=32`, dropout `0.05`, attention + MLP targets, `seq_len=1024`, `lr=1.5e-4`, 3 epochs, resumable checkpoints).
- **Packaging Checklist (Post-GPU Training):** LoRA adapter + `adapter_config.json`, tokenizer files, `slm_lora_v0.2.yaml`, `provenance_manifest.json`, evaluation JSONs (base vs fine-tuned), Apache 2.0 & CC0 notices, and SHA-256 `artifact_checksums.json`. Optional `GGUF Q4_K_M` (~1.0 GB RAM) for local `llama.cpp` / Ollama testing.

## 3. Benchmarks & Safety Posture
- **Frozen Held-Out Test Set (`30` records, SHA-256 `4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60`):**
  - Live Groq Free-Tier Reference (`openai/gpt-oss-20b`, 12-item bounded run): **7/12 (58.3% raw; 7/8 = 87.5% excluding 4 transient Groq rate-limit errors, 639 ms avg)**.
  - Unmodified Base `Qwen/Qwen2.5-1.5B-Instruct`: **Pending GPU execution**.
  - Fine-Tuned `XIRA-SLM-0.1`: **Pending GPU execution**.
- **Production Integration Guard:** `XIRA_SLM_ENABLED=false` by default until real held-out evaluation proves quality without regressions. XPEDITION runtime continues using Groq → Gemini Free Tier + deterministic `XIRA Reason` + `XIRA Knowledge`.

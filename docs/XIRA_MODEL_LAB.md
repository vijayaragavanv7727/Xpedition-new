# XIRA Model Lab — Technical Documentation

**Directory:** `xira/model-lab/` (100% isolated from Next.js `package.json` and production bundles)  
**Primary Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (**Apache 2.0**)  
**Current Training Status:** `pipeline_ready_untrained` (all Python scripts, dataset validation, `--dry-run`, and held-out evaluator verified locally on Python `3.14.10`; GPU QLoRA fine-tuning not yet executed due to 16 GB Intel iGPU local hardware).

---

## 1. Base Model Selection Rationale

| Candidate | Params | Context | License | Commercial Use | Decision |
|---|---|---|---|---|---|
| **`Qwen/Qwen2.5-1.5B-Instruct`** | **1.54B** | **32K** | **Apache 2.0** | **Permitted** | **Selected Primary** — best STEM/math/JSON instruction following in 0.5B–3B tier, clean Apache 2.0 license, fits free 16 GB T4 GPU in 4-bit QLoRA, native GGUF/llama.cpp/Ollama export. |
| `HuggingFaceTB/SmolLM2-1.7B-Instruct` | 1.7B | 8K | Apache 2.0 | Permitted | Secondary lightweight comparison baseline. |
| `google/gemma-2-2b-it` | 2.6B | 8K | Gemma Terms | Conditional (gated) | Rejected as primary due to gated license terms & 8K context. |
| `meta-llama/Llama-3.2-1B-Instruct` | 1.2B | 128K | Llama 3.2 Community | Conditional (<700M MAU + AUP) | Rejected as primary due to weaker structured JSON/math at 1.2B. |
| `microsoft/Phi-3.5-mini-instruct` | 3.8B | 128K | MIT | Permitted | Above 0.5B–3B target parameter envelope for initial free-T4 experiments. |

---

## 2. Directory Layout

```
xira/model-lab/
├── README.md
├── requirements.txt                  # Isolated GPU-only deps (NEVER installed into Next.js)
├── configs/
│   └── slm_lora_v0.1.yaml            # Full QLoRA + smoke_override + GGUF Q4_K_M config
├── data/
│   ├── provenance_manifest.json      # License, split strategy & zero-synthetic attestation
│   ├── seed_train.jsonl              # 22 records (concept-disjoint)
│   ├── seed_val.jsonl                # 6 records (concept-disjoint)
│   └── seed_test.jsonl               # 6 held-out records (NEVER trained on)
├── scripts/
│   ├── build_seed_dataset.py         # Deterministic seed dataset builder
│   ├── validate_dataset.py           # Schema, PII, duplicate, license & leakage audit
│   ├── train_lora.py                 # PyTorch/Transformers/PEFT/TRL script + --dry-run
│   └── evaluate_xira.py              # Held-out deterministic evaluation harness
└── notebooks/
    └── xira_slm_colab_kaggle.ipynb   # Ready-to-run free Google Colab / Kaggle T4 notebook
```

---

## 3. Local Verification Results (Python 3.14.10, CPU-Only)

- `python xira/model-lab/scripts/build_seed_dataset.py` → `train=22, val=6, test=6, total=34` (exit `0`).
- `python xira/model-lab/scripts/validate_dataset.py` → `10` domains, `13` task types, `0` errors, `0` PII hits, `0` duplicates, `0` concept-disjoint split leakage (exit `0`).
- `python xira/model-lab/scripts/train_lora.py --config xira/model-lab/configs/slm_lora_v0.1.yaml --dry-run` → config, chat templating, and splits validated cleanly; honestly reports `TRAINING STATUS: NOT EXECUTED` (exit `0`).
- `python xira/model-lab/scripts/evaluate_xira.py --mode baseline_reference` → `6/6` deterministic scorer checks verified; honestly reports `SLM ADAPTER EVALUATION: PENDING` (exit `0`).

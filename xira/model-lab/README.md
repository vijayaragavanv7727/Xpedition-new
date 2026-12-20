# XIRA Model Lab (Isolated ML Pipeline)

**Status:** `pipeline_ready_untrained` (seed dataset validated, LoRA/QLoRA scripts & free-GPU notebook verified; GPU fine-tuning has **not** yet been executed on this 16 GB Intel iGPU laptop).

## Isolation Boundary
- Completely separated from the Next.js production runtime (`package.json` has zero Python/PyTorch/CUDA dependencies).
- Never commit `.venv/`, `checkpoints/`, `outputs/`, `*.gguf`, or `*.safetensors` (enforced via `.gitignore`).
- XPEDITION production always runs via Groq Free Tier → Gemini Free Tier when no fine-tuned XIRA SLM endpoint is configured.

## Selected Base Model: `Qwen/Qwen2.5-1.5B-Instruct`
| Model | Params | Context | License | Commercial Use | Verdict |
|---|---|---|---|---|---|
| **Qwen/Qwen2.5-1.5B-Instruct** | **1.54B** | **32K** | **Apache 2.0** | **Yes (unrestricted)** | **SELECTED PRIMARY** — strongest STEM/math/JSON instruction following in 1–2B class; native QLoRA, Unsloth & llama.cpp GGUF support. |
| HuggingFaceTB/SmolLM2-1.7B-Instruct | 1.7B | 8K | Apache 2.0 | Yes | Secondary lightweight comparison baseline. |
| google/gemma-2-2b-it | 2.6B | 8K | Gemma Terms | Conditional (gated) | Excluded as primary due to gated terms & shorter 8K context. |
| meta-llama/Llama-3.2-1B-Instruct | 1.2B | 128K | Llama 3.2 Community | Conditional (<700M MAU + AUP) | Excluded as primary due to weaker math/JSON at 1.2B & custom terms. |
| microsoft/Phi-3.5-mini-instruct | 3.8B | 128K | MIT | Yes | Exceeds 0.5B–3B target range for first free-T4 experiment. |

## Quickstart (Local Validation — Zero GPU Required)
```powershell
python xira/model-lab/scripts/build_seed_dataset.py
python xira/model-lab/scripts/validate_dataset.py
python xira/model-lab/scripts/train_lora.py --config xira/model-lab/configs/slm_lora_v0.1.yaml --dry-run
python xira/model-lab/scripts/evaluate_xira.py --mode baseline_reference
```

## Free-GPU Fine-Tuning
Open `xira/model-lab/notebooks/xira_slm_colab_kaggle.ipynb` in **Google Colab (T4 16GB free tier)** or **Kaggle Notebooks (T4 x2 free tier)** to execute real QLoRA fine-tuning and export `Q4_K_M` GGUF for optional `llama.cpp` / Ollama serving.

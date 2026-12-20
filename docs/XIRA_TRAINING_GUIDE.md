# XIRA SLM Training Guide (Free GPU — Google Colab / Kaggle T4)

This guide runs the isolated XIRA Model Lab pipeline at **\$0 cost** on a free **Google Colab T4 (16 GB VRAM)** or **Kaggle T4** GPU without installing PyTorch or checkpoints onto your local 16 GB Intel iGPU laptop.

---

## 1. Local Pre-Flight Checks (Already Verified on Python 3.14.10)
```powershell
python xira/model-lab/scripts/build_seed_dataset.py
python xira/model-lab/scripts/validate_dataset.py
python xira/model-lab/scripts/train_lora.py --config xira/model-lab/configs/slm_lora_v0.1.yaml --dry-run
python xira/model-lab/scripts/evaluate_xira.py --mode baseline_reference
```

## 2. Executing Free-GPU QLoRA Fine-Tuning
1. Upload or open `xira/model-lab/notebooks/xira_slm_colab_kaggle.ipynb` in Google Colab (`Runtime → Change runtime type → T4 GPU`) or Kaggle Notebooks (`Accelerator → GPU T4`).
2. Run Cells 1–3 to verify CUDA T4 availability, clone `vijayaragavanv7727/Xpedition-new` (`phase-2/xira-multimodal-intelligence`), install `xira/model-lab/requirements.txt`, and validate the seed dataset.
3. Run Cell 4 (`--smoke`) first to verify end-to-end 6-step QLoRA convergence on `Qwen/Qwen2.5-1.5B-Instruct` (~2 minutes on T4).
4. Remove `--smoke` for the full 3-epoch training run (`configs/slm_lora_v0.1.yaml`).
5. Run Cell 5 to evaluate the trained LoRA adapter strictly on held-out `seed_test.jsonl` via `evaluate_xira.py --mode predictions`, and compare against base `Qwen/Qwen2.5-1.5B-Instruct` and Groq orchestration.

## 3. Optional GGUF Quantization & Connecting to XIRA Core
1. Merge the LoRA adapter into FP16 weights using PEFT `merge_and_unload()`, then convert to `GGUF Q4_K_M` using `llama.cpp` (`convert_hf_to_gguf.py` + `llama-quantize`).
2. Serve locally or remotely via `llama-server` or Ollama exposing an OpenAI-compatible `/v1/chat/completions` endpoint.
3. Enable in `.env.local` (optional — XPEDITION always falls back cleanly to Groq → Gemini if offline):
   ```env
   XIRA_SLM_ENABLED=true
   XIRA_SLM_ENDPOINT=http://127.0.0.1:11434
   XIRA_SLM_MODEL=xira-edu-qwen2.5-1.5b-lora-v0.1
   ```
4. Never commit `.gguf`, `.safetensors`, or `checkpoints/` to Git (enforced by `.gitignore`).

# XIRA-SLM-0.1 — Free GPU Execution Guide (Google Colab T4 & Kaggle T4)

Because the local development machine has **16 GB RAM and Intel integrated graphics (no CUDA GPU)** and runs **Python 3.14.10** (unsupported by PyTorch CUDA wheels), execute real QLoRA fine-tuning at **\$0 cost** on Google Colab Free Tier or Kaggle Free Tier (Python 3.10–3.12 + CUDA 12.1 + T4 16 GB VRAM).

---

## Option A: Google Colab Free T4 (Recommended)
1. Open `https://colab.research.google.com` → Upload `xira/model-lab/notebooks/xira_slm_colab_t4.ipynb`.
2. Go to **Runtime → Change runtime type → Hardware accelerator: T4 GPU** (never activate paid Compute Units).
3. Run cells in order:
   - **Cell 1:** Confirms T4 16 GB VRAM and Python `3.10/3.11`.
   - **Cell 2:** Clones `vijayaragavanv7727/Xpedition-new` (`phase-2-completion/xira-training-and-verification`) and installs pinned `xira/model-lab/requirements.txt`.
   - **Cell 3:** Runs all 14 dataset quality gates (`validate_dataset.py --version v0.2`).
   - **Cell 4 (Base Benchmark):** Evaluates unmodified `Qwen/Qwen2.5-1.5B-Instruct` on the 30-record frozen `test_frozen.jsonl` → saves `eval_base_qwen.json`.
   - **Cell 5 (Experiment A Smoke → Experiment B Full):** Runs 6-step smoke verification (`--smoke`), then full 3-epoch QLoRA training with resumable checkpoints.
   - **Cell 6 (Post-Training Benchmark & Checksums):** Evaluates fine-tuned `XIRA-SLM-0.1` on the exact same frozen `test_frozen.jsonl` → saves `eval_xira_slm_0.1.json` + SHA-256 `artifact_checksums.json`.
4. Download `eval_base_qwen.json`, `eval_xira_slm_0.1.json`, and `xira/model-lab/checkpoints/xira-slm-0.1/` (do **not** commit binary checkpoints to Git).

## Option B: Kaggle Free T4 (30 hrs/week free quota)
1. Upload `xira/model-lab/notebooks/xira_slm_kaggle_t4.ipynb` to Kaggle Notebooks.
2. Enable **Settings → Accelerator: GPU T4 x2** and **Internet: ON**.
3. Run all cells and download `/kaggle/working/xira-slm-0.1-adapter.tar.gz` + evaluation JSON outputs.

## Post-Training Promotion Gate
Only set `XIRA_SLM_ENABLED=true` in an isolated test environment if `eval_xira_slm_0.1.json` matches or beats `eval_base_qwen.json` with zero regressions on math accuracy, JSON validity, or safety/uncertainty handling.

# XPEDITION — Phase 2C.1: XIRA-SLM-0.1 Artifact Verification Report

**Date:** 2026-12-21  
**Branch:** `phase-2c/xira-slm-optimization`  
**Verification Script:** `xira/model-lab/scripts/analyze_v01_artifacts.py`  
**Forensic Output:** `xira/model-lab/archives/v01_forensic_analysis.json` (gitignored, local immutable archive)

---

## 1. Executive Verdict

| Check | Result | Evidence |
|---|---|---|
| Archive integrity (`ZipFile.testzip()`) | **PASS** | 0 CRC errors across 19 entries |
| Safe extraction (Zip-Slip / traversal check) | **PASS** | All 19 archive paths strictly relative (`adapter/`, `evaluations/`, `metadata/`) |
| Adapter SHA-256 checksums (`artifact_checksums.json`) | **PASS (11/11)** | 0 mismatches; `adapter_model.safetensors` verified (`73,911,112 bytes`) |
| Base model & license provenance | **PASS** | `Qwen/Qwen2.5-1.5B-Instruct` (`Apache-2.0`), PEFT `LORA`, `r=16`, `alpha=32`, `dropout=0.05` |
| Immutable local archive created | **PASS** | `xira/model-lab/archives/xira-slm-0.1-immutable/` (original ZIP untouched) |
| Git & Vercel exclusion | **PASS** | Protected by `.gitignore` and `.vercelignore` (0 weights/archives committed or deployed) |
| Production promotion eligibility | **REJECTED** | Measured −6.7pp regression vs Base (`19/30 = 63.3%` vs `21/30 = 70.0%`) |

---

## 2. Original Archive Identity

- **Source Archive Path:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production\xira\model-lab\xira-slm-0.1-trained-artifacts.zip`
- **Actual File Size:** `72,011,726 bytes` (`68.68 MiB` — matches Explorer ~68.6 MB)
- **Archive SHA-256:** `47dfbfa857010df1bbc6f433f4e51b7b5bfc420d21e7ffbf2fbcd13368039dc8`
- **Immutable Archive Copy:** `xira/model-lab/archives/xira-slm-0.1-immutable/original_archive_copy.zip` (identical SHA-256; original source untouched)

---

## 3. Verified Archive Contents (All 19 Files)

| Archive Entry | Size (bytes) | SHA-256 (Prefix) | Integrity |
|---|---:|---|---|
| `adapter/adapter_model.safetensors` | 73,911,112 | `e0f93efc9b173694...` | Verified in `artifact_checksums.json` |
| `adapter/tokenizer.json` | 11,421,896 | `9c5ae00e602b8860...` | Verified in `artifact_checksums.json` |
| `adapter/vocab.json` | 2,776,833 | `ca10d7e9fb3ed185...` | Verified in `artifact_checksums.json` |
| `adapter/merges.txt` | 1,671,853 | `8831e4f1a0444713...` | Verified in `artifact_checksums.json` |
| `adapter/tokenizer_config.json` | 7,336 | `57fea41fa99fce34...` | Verified in `artifact_checksums.json` |
| `adapter/training_args.bin` | 6,097 | `20ef1ba8ff390159...` | Verified in `artifact_checksums.json` |
| `adapter/README.md` | 5,100 | `94e2d5b1b97dfc3d...` | Verified in `artifact_checksums.json` |
| `adapter/training_metrics.json` | 1,199 | `f4ab876a13cfcbc2...` | Verified in `artifact_checksums.json` |
| `adapter/artifact_checksums.json` | 1,003 | `8b79b5330ff0c4dd...` | Manifest root |
| `adapter/adapter_config.json` | 859 | `7ad52bd0e4d332d6...` | Verified in `artifact_checksums.json` |
| `adapter/special_tokens_map.json` | 613 | `76862e765266b85a...` | Verified in `artifact_checksums.json` |
| `adapter/added_tokens.json` | 605 | `58b54bbe36fc752f...` | Verified in `artifact_checksums.json` |
| `evaluations/base_qwen_preds.jsonl` | 35,720 | `5e6caccd490d2b60...` | 30 base Qwen predictions |
| `evaluations/eval_base_qwen.json` | 10,421 | `d5b676b97e5229df...` | 21/30 (70.0%) |
| `evaluations/eval_xira_slm_0.1.json` | 10,530 | `a99243f9d9e1f3dd...` | 19/30 (63.3%) |
| `evaluations/xira_slm_0.1_preds.jsonl` | 9,533 | `8f09051937e18b66...` | 30 XIRA-SLM-0.1 predictions |
| `metadata/slm_lora_v0.2.yaml` | 1,641 | `e62d9c0bb07d7050...` | Training config used |
| `metadata/provenance_manifest.json` | 1,326 | `b9ded882b4e99067...` | XIRA EDU v0.2 provenance |
| `metadata/LICENSE_NOTICES.txt` | 893 | `cb142da4690d1ac2...` | Apache 2.0 + CC0/original notices |

---

## 4. Verified Training Configuration & Telemetry

Extracted directly from `adapter/adapter_config.json` and `adapter/training_metrics.json`:

- **Experiment:** `xira-slm-0.1-qwen2.5-1.5b-stageB` (`mode: experiment_b_full`)
- **Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (`revision: null` — recorded as unpinned; fixed in v0.2 notebook to log exact HF commit SHA)
- **Quantization & Method:** **`4bit_nf4_qlora`** (confirmed — not full-precision LoRA)
- **LoRA Config:** `peft_type=LORA`, `r=16`, `lora_alpha=32`, `lora_dropout=0.05`, `bias=none`, target modules `q_proj, k_proj, v_proj, o_proj, gate_proj, up_proj, down_proj`
- **Training Hyperparameters:** `seed=42`, `learning_rate=1.5e-4`, `batch_size=2`, `gradient_accumulation_steps=8` (effective batch = 16), `epochs=3.0`, `max_seq_length=1024`, `global_step=36`
- **Colab Runtime Hardware:** Python `3.13.18`, PyTorch `2.14.1+cu130`, CUDA `13.0`, `Tesla T4` (`15.64 GB` VRAM)
- **Measured Training Cost & Loss:** Duration `184.61s` (~3.1 min), Peak VRAM `3,222.8 MB`, final `train_loss=1.2186`, `eval_loss=0.9220`
- **Dataset Provenance:** `XIRA EDU v0.2.0` (`192` train / `36` val / `30` frozen test; frozen test SHA-256 `4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60`)

---

## 5. Security, Hygiene & Licensing

- **Zero Secrets/PII:** Verified no API keys, `.env` files, or student records exist inside the archive.
- **Git & Deployment Protection:** Added `.vercelignore` excluding `xira/model-lab/`, `*.zip`, `*.safetensors`, `*.gguf`, `*.pt`, and extended `.gitignore` with `xira/model-lab/archives/` and `xira/model-lab/*.zip`.
- **Licensing & Attribution:** Base weights (`Qwen/Qwen2.5-1.5B-Instruct`) are Apache 2.0; `metadata/LICENSE_NOTICES.txt` preserved intact. XIRA-SLM-0.1 is accurately documented as a QLoRA fine-tune of Qwen2.5-1.5B-Instruct and is marked `rejected_regression` in `lib/xira/modelRegistry.ts`.

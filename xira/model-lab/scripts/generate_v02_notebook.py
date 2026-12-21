#!/usr/bin/env python3
"""
Generates `xira/model-lab/notebooks/xira_slm_v02_colab_t4.ipynb` — the
fail-fast, 12-stage Google Colab T4 training & evaluation notebook for
XIRA-SLM-0.2 on XIRA EDU v0.3.

Every code cell is AST-validated before writing so syntax errors cannot slip in.
"""

from __future__ import annotations

import ast
import json
import sys
from pathlib import Path
from typing import Dict, List

ROOT = Path(__file__).resolve().parents[3]
NOTEBOOK_PATH = ROOT / "xira" / "model-lab" / "notebooks" / "xira_slm_v02_colab_t4.ipynb"


def md_cell(text: str) -> Dict:
    return {
        "cell_type": "markdown",
        "metadata": {},
        "source": [line + "\n" for line in text.strip().splitlines()],
    }


def code_cell(code: str) -> Dict:
    cleaned = code.strip() + "\n"
    # Validate syntax of every non-magic Python line
    non_magic = "\n".join(
        line for line in cleaned.splitlines()
        if not line.lstrip().startswith(("!", "%"))
    )
    ast.parse(non_magic)
    return {
        "cell_type": "code",
        "execution_count": None,
        "metadata": {},
        "outputs": [],
        "source": [line + "\n" for line in cleaned.splitlines()],
    }


CELLS: List[Dict] = [
    md_cell("""
# XIRA-SLM-0.2 — Controlled Optimization & Evaluation Notebook (Google Colab Free T4)

**Product:** XIRA AI (`v0.2` Candidate Optimization) | **Base Model:** `Qwen/Qwen2.5-1.5B-Instruct` (Apache 2.0)  
**Dataset:** `XIRA EDU v0.3` (`944` train / `120` dev validation / `70` NEW frozen independent held-out / `30` untouched historical regression)

### Key Improvements Over XIRA-SLM-0.1 (Which Regressed −6.7pp)
1. **Assistant-Only Completion Loss Masking (`-100` on prompt tokens):** Stops gradient updates from distorting instruction parsing.
2. **Conservative Learning Rates & Regularization:** Exp 1 (`lr=2e-5, r=8, dropout=0.10`) and Exp 2 (`lr=5e-5, r=16, dropout=0.10`) with early stopping on `val_dev` (vs v0.1's aggressive `1.5e-4`).
3. **Rich Multi-Step `XIRA EDU v0.3` Dataset:** 1,164 verified records across 12 subjects with zero train/val/test concept leakage, explicit JSON schemas, and AST+`exec` Python checks.
4. **Equivalent Fair Evaluation (`max_new_tokens=512`, hardened scorer):** Fixes base Qwen's 320-token truncation, eliminates the `3.689` math substring false positive, and checks for fabricated URLs.
5. **Fail-Fast Execution & Non-Destructive Checkpoints:** Every training/validation subprocess enforces `check=True`; completed checkpoints are preserved on Drive without overwriting.

> **Zero-Cost Policy:** Use Google Colab **Free T4 GPU** only (`Runtime -> Change runtime type -> T4 GPU`). Do not purchase Colab Compute Units or activate paid APIs.
"""),

    md_cell("## Stage 1 — GPU, Runtime & Zero-Cost Policy Verification"),
    code_cell("""
import os, platform, subprocess, sys, torch

os.environ["PAID_AI_ENABLED"] = "false"
os.environ["TOKENIZERS_PARALLELISM"] = "false"

print("=" * 64)
print("STAGE 1: RUNTIME & GPU VERIFICATION (FAIL-FAST)")
print("=" * 64)
print("Python        :", sys.version.split()[0])
print("OS            :", platform.platform())
print("PyTorch       :", torch.__version__)
print("CUDA Built    :", torch.version.cuda)
print("CUDA Available:", torch.cuda.is_available())

if not torch.cuda.is_available():
    raise RuntimeError(
        "No CUDA GPU detected. Switch runtime to T4 GPU: "
        "Runtime -> Change runtime type -> Hardware accelerator -> T4 GPU."
    )

gpu_name = torch.cuda.get_device_name(0)
vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)
print(f"GPU Device    : {gpu_name} ({vram_gb:.2f} GB VRAM)")

if vram_gb < 11.5:
    raise RuntimeError(f"Insufficient GPU VRAM ({vram_gb:.2f} GB). Expected >= 12 GB (e.g. T4 15 GB).")

res = subprocess.run(["nvidia-smi"], capture_output=True, text=True, check=True)
print(res.stdout[:900])
print("STAGE 1 PASSED.")
"""),

    md_cell("## Stage 2 — Optional Google Drive Persistent Backup (Non-Destructive)"),
    code_cell("""
from datetime import datetime, timezone
from pathlib import Path

USE_GOOGLE_DRIVE_BACKUP = True  # Set False if running without Google Drive
RUN_TAG = datetime.now(timezone.utc).strftime("run_%Y%m%d_%H%M%S")
DRIVE_ROOT = None
DRIVE_RUN_DIR = None

if USE_GOOGLE_DRIVE_BACKUP:
    try:
        from google.colab import drive
        drive.mount("/content/drive", force_remount=False)
        DRIVE_ROOT = Path("/content/drive/MyDrive/XIRA_Model_Lab_v02")
        DRIVE_RUN_DIR = DRIVE_ROOT / RUN_TAG
        DRIVE_RUN_DIR.mkdir(parents=True, exist_ok=True)
        print(f"Drive backup active (non-destructive): {DRIVE_RUN_DIR}")
        existing = sorted([p.name for p in DRIVE_ROOT.iterdir() if p.is_dir()])
        print(f"Preserved previous runs on Drive ({len(existing)}): {existing[-5:]}")
    except Exception as exc:
        print(f"WARNING: Google Drive mount skipped ({exc}). Artifacts will remain local until downloaded in Stage 12.")
        DRIVE_ROOT = None
        DRIVE_RUN_DIR = None
else:
    print("Google Drive backup disabled by user flag. Download artifacts in Stage 12 before disconnecting.")
"""),

    md_cell("## Stage 3 — Load Sanitized `xira-slm-0.2-colab-bundle.zip` (Direct Upload or GitHub)"),
    code_cell("""
import shutil, zipfile
from pathlib import Path

WORK_DIR = Path("/content/xpedition_xira_v02")
WORK_DIR.mkdir(parents=True, exist_ok=True)
os.chdir(WORK_DIR)

SOURCE_MODE = "zip_upload"  # Options: "zip_upload" (recommended, offline-safe) or "github_clone"
GITHUB_REPO = "https://github.com/vijayaragavanv7727/Xpedition-new.git"
GITHUB_BRANCH = "phase-2c/xira-slm-optimization"


def safe_extract_zip(zip_path: Path, dest_dir: Path) -> int:
    count = 0
    dest_resolved = dest_dir.resolve()
    with zipfile.ZipFile(zip_path, "r") as zf:
        if zf.testzip() is not None:
            raise RuntimeError(f"Corrupt ZIP archive: {zip_path}")
        for member in zf.infolist():
            target = (dest_dir / member.filename).resolve()
            if not str(target).startswith(str(dest_resolved)):
                raise RuntimeError(f"Unsafe ZIP path detected (Zip-Slip blocked): {member.filename}")
            zf.extract(member, dest_dir)
            count += 1
    return count


if (WORK_DIR / "xira/model-lab/data/v0.3/train.jsonl").exists():
    print("Workspace already populated; preserving existing files and checkpoints.")
elif SOURCE_MODE == "zip_upload":
    bundle_candidates = list(Path("/content").glob("xira-slm-0.2-colab-bundle*.zip"))
    if DRIVE_ROOT is not None:
        bundle_candidates += list(DRIVE_ROOT.glob("xira-slm-0.2-colab-bundle*.zip"))
    if bundle_candidates:
        bundle_zip = bundle_candidates[0]
        print(f"Found pre-uploaded bundle: {bundle_zip}")
    else:
        from google.colab import files
        print("Upload `xira-slm-0.2-colab-bundle.zip` now:")
        uploaded = files.upload()
        zip_names = [name for name in uploaded.keys() if name.endswith(".zip")]
        if not zip_names:
            raise RuntimeError("No .zip bundle uploaded. Please upload xira-slm-0.2-colab-bundle.zip.")
        bundle_zip = Path(zip_names[0]).resolve()
    extracted = safe_extract_zip(bundle_zip, WORK_DIR)
    print(f"Safely extracted {extracted} files into {WORK_DIR}")
elif SOURCE_MODE == "github_clone":
    subprocess.run(
        ["git", "clone", "--depth", "1", "--branch", GITHUB_BRANCH, GITHUB_REPO, str(WORK_DIR)],
        check=True,
    )
else:
    raise ValueError(f"Unsupported SOURCE_MODE: {SOURCE_MODE}")

required_paths = [
    "xira/model-lab/requirements-colab.txt",
    "xira/model-lab/scripts/validate_dataset.py",
    "xira/model-lab/scripts/train_lora.py",
    "xira/model-lab/scripts/evaluate_xira.py",
    "xira/model-lab/configs/slm_v02_exp1_lr2e5_r8.yaml",
    "xira/model-lab/configs/slm_v02_exp2_lr5e5_r16.yaml",
    "xira/model-lab/configs/slm_v02_exp3_lr1e5_r8.yaml",
    "xira/model-lab/data/v0.3/train.jsonl",
    "xira/model-lab/data/v0.3/val_dev.jsonl",
    "xira/model-lab/data/v0.3/test_independent_v03.jsonl",
    "xira/model-lab/data/v0.3/historical_regression_30.jsonl",
]
missing = [p for p in required_paths if not (WORK_DIR / p).exists()]
if missing:
    raise FileNotFoundError(f"Missing required bundle files: {missing}")
print("STAGE 3 PASSED: All required v0.2 scripts, configs, and v0.3 datasets present.")
"""),

    md_cell("## Stage 4 — Install Compatible Dependencies (Preserving Colab CUDA PyTorch)"),
    code_cell("""
import importlib

req_file = WORK_DIR / "xira/model-lab/requirements-colab.txt"
print("Installing dependencies from:", req_file)
subprocess.run(
    [sys.executable, "-m", "pip", "install", "-q", "-r", str(req_file)],
    check=True,
)

# Record exact software versions for reproducibility
SOFTWARE_VERSIONS = {"python": sys.version.split()[0]}
for pkg in ["torch", "transformers", "peft", "trl", "datasets", "accelerate", "bitsandbytes", "yaml"]:
    mod = importlib.import_module(pkg)
    SOFTWARE_VERSIONS[pkg] = getattr(mod, "__version__", "unknown")

for k, v in SOFTWARE_VERSIONS.items():
    print(f"  {k:<14}: {v}")

if not torch.cuda.is_available():
    raise RuntimeError("CUDA became unavailable after dependency installation.")
print("STAGE 4 PASSED.")
"""),

    md_cell("## Stage 5 — Dataset 14-Gate Integrity & Frozen Benchmark SHA-256 Lock"),
    code_cell("""
import hashlib, json

print("Running 14-gate XIRA EDU v0.3 dataset validator (fail-fast)...")
subprocess.run(
    [sys.executable, "xira/model-lab/scripts/validate_dataset.py", "--version", "v0.3"],
    cwd=str(WORK_DIR),
    check=True,
)

EXPECTED_HASHES = {
    "xira/model-lab/data/v0.3/historical_regression_30.jsonl":
        "4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60",
    "xira/model-lab/data/v0.3/test_independent_v03.jsonl":
        "73c3a4fc1de8683245f2984a8a69ecc3858443679b3de127712ab5597c3c98d5",
}

for rel, expected_sha in EXPECTED_HASHES.items():
    actual_sha = hashlib.sha256((WORK_DIR / rel).read_bytes()).hexdigest()
    print(f"  {rel}: {actual_sha}")
    if actual_sha != expected_sha:
        raise RuntimeError(f"FROZEN BENCHMARK INTEGRITY FAILURE for {rel}: expected {expected_sha}, got {actual_sha}")

# Sanity-check gold references with hardened evaluator
for split_rel, expected_n in [
    ("xira/model-lab/data/v0.3/val_dev.jsonl", 120),
    ("xira/model-lab/data/v0.3/test_independent_v03.jsonl", 70),
    ("xira/model-lab/data/v0.3/historical_regression_30.jsonl", 30),
]:
    out_json = WORK_DIR / "xira/model-lab/outputs" / f"gold_{Path(split_rel).stem}.json"
    out_json.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            sys.executable, "xira/model-lab/scripts/evaluate_xira.py",
            "--mode", "baseline_reference",
            "--test-file", split_rel,
            "--write-json", str(out_json),
        ],
        cwd=str(WORK_DIR),
        check=True,
    )
    rep = json.loads(out_json.read_text(encoding="utf-8"))
    if rep["passed"] != expected_n:
        raise RuntimeError(f"Gold scorer sanity check failed on {split_rel}: {rep['passed']}/{expected_n}")

print("STAGE 5 PASSED: Dataset gates & frozen benchmark locks verified.")
"""),

    md_cell("## Stage 6 — Equivalent Inference Helper & Baseline `Qwen/Qwen2.5-1.5B-Instruct` Verification"),
    code_cell(r"""
import gc, time
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from peft import PeftModel

BASE_MODEL_ID = "Qwen/Qwen2.5-1.5B-Instruct"
EVAL_MAX_NEW_TOKENS = 512  # Raised from v0.1's 320 to prevent premature JSON/LaTeX truncation
OUT_DIR = WORK_DIR / "xira/model-lab/outputs"
OUT_DIR.mkdir(parents=True, exist_ok=True)

# Record exact Hugging Face base model commit revision
try:
    from huggingface_hub import model_info
    BASE_MODEL_REVISION = model_info(BASE_MODEL_ID).sha
except Exception:
    BASE_MODEL_REVISION = "unresolved_offline"
print("Base model revision SHA:", BASE_MODEL_REVISION)


def generate_predictions(
    split_path: Path,
    preds_out: Path,
    adapter_dir: Path | None = None,
    max_new_tokens: int = EVAL_MAX_NEW_TOKENS,
) -> dict:
    if preds_out.exists() and preds_out.stat().st_size > 100:
        print(f"Reusing existing predictions file (non-destructive): {preds_out.name}")
        lines = [l for l in preds_out.read_text(encoding="utf-8").splitlines() if l.strip()]
        return {"reused": True, "count": len(lines), "avg_latency_ms": None}

    bnb_cfg = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=torch.float16,
    )
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL_ID, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL_ID,
        quantization_config=bnb_cfg,
        device_map="auto",
        trust_remote_code=False,
    )
    if adapter_dir is not None:
        model = PeftModel.from_pretrained(model, str(adapter_dir))
    model.eval()

    records = [json.loads(line) for line in split_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    latencies = []
    torch.cuda.reset_peak_memory_stats()

    with preds_out.open("w", encoding="utf-8") as fout:
        for idx, rec in enumerate(records, start=1):
            messages = [
                {"role": "system", "content": rec["system_prompt"]},
                {"role": "user", "content": rec["instruction"]},
            ]
            prompt_text = tokenizer.apply_chat_template(
                messages, tokenize=False, add_generation_prompt=True
            )
            inputs = tokenizer(prompt_text, return_tensors="pt").to(model.device)
            t0 = time.perf_counter()
            with torch.no_grad():
                out_ids = model.generate(
                    **inputs,
                    max_new_tokens=max_new_tokens,
                    do_sample=False,
                    pad_token_id=tokenizer.pad_token_id,
                    eos_token_id=tokenizer.eos_token_id,
                )
            dt_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(dt_ms)
            gen_ids = out_ids[0][inputs["input_ids"].shape[1]:]
            pred_text = tokenizer.decode(gen_ids, skip_special_tokens=True).strip()
            fout.write(json.dumps({
                "record_id": rec["record_id"],
                "prediction": pred_text,
                "latency_ms": round(dt_ms, 1),
            }, ensure_ascii=False) + "\n")
            if idx % 25 == 0 or idx == len(records):
                print(f"  [{preds_out.name}] {idx}/{len(records)} | avg {sum(latencies)/len(latencies):.0f} ms/item")

    peak_vram_mb = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1)
    del model
    gc.collect()
    torch.cuda.empty_cache()
    return {
        "reused": False,
        "count": len(records),
        "avg_latency_ms": round(sum(latencies) / max(len(latencies), 1), 1),
        "peak_vram_mb": peak_vram_mb,
    }


def score_predictions(split_rel: str, preds_path: Path, report_out: Path, label: str) -> dict:
    subprocess.run(
        [
            sys.executable, "xira/model-lab/scripts/evaluate_xira.py",
            "--mode", "predictions",
            "--test-file", split_rel,
            "--predictions-file", str(preds_path),
            "--model-label", label,
            "--write-json", str(report_out),
        ],
        cwd=str(WORK_DIR),
        check=True,
    )
    return json.loads(report_out.read_text(encoding="utf-8"))


# Evaluate unmodified base Qwen2.5-1.5B-Instruct on all three evaluation splits
BASE_RESULTS = {}
for tag, split_rel in [
    ("val_dev", "xira/model-lab/data/v0.3/val_dev.jsonl"),
    ("historical_30", "xira/model-lab/data/v0.3/historical_regression_30.jsonl"),
    ("test_independent_v03", "xira/model-lab/data/v0.3/test_independent_v03.jsonl"),
]:
    preds_file = OUT_DIR / f"base_qwen_{tag}_preds.jsonl"
    rep_file = OUT_DIR / f"eval_base_qwen_{tag}.json"
    gen_meta = generate_predictions(WORK_DIR / split_rel, preds_file, adapter_dir=None)
    rep = score_predictions(split_rel, preds_file, rep_file, f"Base Qwen2.5-1.5B ({tag})")
    BASE_RESULTS[tag] = {"report": rep, "gen_meta": gen_meta}
    print(f"BASE {tag:<22}: {rep['passed']}/{rep['total_evaluated']} ({rep['pass_rate_pct']}%)")

print("STAGE 6 PASSED: Baseline Qwen2.5-1.5B-Instruct verified under equivalent 512-token budget.")
"""),

    md_cell("## Stage 7 — Short GPU Smoke Training (6 Steps, Assistant-Only Masking Check)"),
    code_cell("""
print("Running 6-step GPU smoke training to verify masking, VRAM, and checkpoint saving...")
subprocess.run(
    [
        sys.executable, "xira/model-lab/scripts/train_lora.py",
        "--config", "xira/model-lab/configs/slm_v02_exp1_lr2e5_r8.yaml",
        "--smoke",
        "--output-dir", "xira/model-lab/checkpoints/smoke_v02",
    ],
    cwd=str(WORK_DIR),
    check=True,
)
smoke_metrics = json.loads((WORK_DIR / "xira/model-lab/checkpoints/smoke_v02/training_metrics.json").read_text(encoding="utf-8"))
print("Smoke metrics:", json.dumps({
    "loss_masking": smoke_metrics.get("loss_masking"),
    "train_loss": smoke_metrics.get("train_loss"),
    "eval_loss": smoke_metrics.get("eval_loss"),
    "peak_vram_mb": smoke_metrics.get("peak_vram_mb"),
    "duration_s": smoke_metrics.get("training_duration_seconds"),
}, indent=2))
if smoke_metrics.get("loss_masking") != "assistant_completion_only":
    raise RuntimeError("Assistant-only loss masking was NOT active during smoke training!")
print("STAGE 7 PASSED.")
"""),

    md_cell("## Stage 8 — Controlled Training Experiments (`XIRA-SLM-0.2` Grid)"),
    code_cell("""
# Controlled RCA-justified experiment grid (conserves free T4 quota)
RUN_EXP3_FLOOR = False  # Optional ultra-conservative lr=1e-5 experiment (set True if T4 budget permits)

EXPERIMENTS = [
    {
        "id": "exp1_lr2e5_r8",
        "config": "xira/model-lab/configs/slm_v02_exp1_lr2e5_r8.yaml",
        "out_dir": "xira/model-lab/checkpoints/xira-slm-0.2-exp1-lr2e5-r8",
    },
    {
        "id": "exp2_lr5e5_r16",
        "config": "xira/model-lab/configs/slm_v02_exp2_lr5e5_r16.yaml",
        "out_dir": "xira/model-lab/checkpoints/xira-slm-0.2-exp2-lr5e5-r16",
    },
]
if RUN_EXP3_FLOOR:
    EXPERIMENTS.append({
        "id": "exp3_lr1e5_r8",
        "config": "xira/model-lab/configs/slm_v02_exp3_lr1e5_r8.yaml",
        "out_dir": "xira/model-lab/checkpoints/xira-slm-0.2-exp3-lr1e5-r8",
    })

TRAIN_SUMMARIES = {}
for exp in EXPERIMENTS:
    ckpt_dir = WORK_DIR / exp["out_dir"]
    metrics_path = ckpt_dir / "training_metrics.json"
    weights_path = ckpt_dir / "adapter_model.safetensors"

    if metrics_path.exists() and weights_path.exists():
        print(f"Checkpoint already completed for {exp['id']} (preserving without overwrite).")
    else:
        print("=" * 64)
        print(f"TRAINING {exp['id']} using {exp['config']}")
        print("=" * 64)
        subprocess.run(
            [
                sys.executable, "xira/model-lab/scripts/train_lora.py",
                "--config", exp["config"],
                "--output-dir", exp["out_dir"],
            ],
            cwd=str(WORK_DIR),
            check=True,
        )

    m = json.loads(metrics_path.read_text(encoding="utf-8"))
    TRAIN_SUMMARIES[exp["id"]] = m
    print(f"  -> {exp['id']}: train_loss={m['train_loss']}, best_eval_loss={m['eval_loss']}, duration={m['training_duration_seconds']}s, peak_vram={m['peak_vram_mb']}MB")

    # Immediately copy completed checkpoint to Drive if mounted (non-destructive)
    if DRIVE_RUN_DIR is not None:
        dst = DRIVE_RUN_DIR / exp["id"]
        if not dst.exists():
            shutil.copytree(ckpt_dir, dst)
            print(f"  -> Backed up to Drive: {dst}")

print("STAGE 8 PASSED: All configured training experiments completed.")
"""),

    md_cell("## Stage 9 — Validation-Based Model Selection (Strictly on `val_dev.jsonl`, Zero Test Peeking)"),
    code_cell(r"""
# Select winning candidate STRICTLY using `val_dev.jsonl` (120 items) + validation loss.
# NEVER consult `test_independent_v03.jsonl` during candidate selection!
VAL_DEV_REL = "xira/model-lab/data/v0.3/val_dev.jsonl"
DEV_LEADERBOARD = []

base_dev = BASE_RESULTS["val_dev"]["report"]
print(f"Base Qwen val_dev reference: {base_dev['passed']}/{base_dev['total_evaluated']} ({base_dev['pass_rate_pct']}%)")

for exp in EXPERIMENTS:
    exp_id = exp["id"]
    ckpt_dir = WORK_DIR / exp["out_dir"]
    preds_file = OUT_DIR / f"{exp_id}_val_dev_preds.jsonl"
    rep_file = OUT_DIR / f"eval_{exp_id}_val_dev.json"
    gen_meta = generate_predictions(WORK_DIR / VAL_DEV_REL, preds_file, adapter_dir=ckpt_dir)
    rep = score_predictions(VAL_DEV_REL, preds_file, rep_file, f"XIRA-SLM-0.2 {exp_id} (val_dev)")
    eval_loss = TRAIN_SUMMARIES[exp_id]["eval_loss"]
    DEV_LEADERBOARD.append({
        "exp_id": exp_id,
        "out_dir": exp["out_dir"],
        "config": exp["config"],
        "val_dev_passed": rep["passed"],
        "val_dev_total": rep["total_evaluated"],
        "val_dev_pct": rep["pass_rate_pct"],
        "val_dev_delta_vs_base": round(rep["pass_rate_pct"] - base_dev["pass_rate_pct"], 1),
        "eval_loss": eval_loss,
        "avg_latency_ms": gen_meta.get("avg_latency_ms"),
    })
    print(f"  {exp_id:<18}: val_dev={rep['passed']}/{rep['total_evaluated']} ({rep['pass_rate_pct']}%, delta={rep['pass_rate_pct'] - base_dev['pass_rate_pct']:+.1f}pp) | eval_loss={eval_loss}")

# Primary selection key: highest val_dev pass_rate_pct; tie-breaker: lowest eval_loss
DEV_LEADERBOARD.sort(key=lambda row: (-row["val_dev_pct"], row["eval_loss"] if row["eval_loss"] is not None else 999.0))
WINNER = DEV_LEADERBOARD[0]
print("\nSELECTED CANDIDATE ON val_dev:", json.dumps(WINNER, indent=2))
print("STAGE 9 PASSED.")
"""),

    md_cell("## Stage 10 — Final Unbiased Evaluation on Frozen `test_independent_v03.jsonl` & `historical_regression_30.jsonl`"),
    code_cell("""
winner_ckpt = WORK_DIR / WINNER["out_dir"]
winner_id = WINNER["exp_id"]
WINNER_FINAL_RESULTS = {}

for tag, split_rel in [
    ("test_independent_v03", "xira/model-lab/data/v0.3/test_independent_v03.jsonl"),
    ("historical_30", "xira/model-lab/data/v0.3/historical_regression_30.jsonl"),
]:
    preds_file = OUT_DIR / f"xira_slm_0.2_{winner_id}_{tag}_preds.jsonl"
    rep_file = OUT_DIR / f"eval_xira_slm_0.2_{winner_id}_{tag}.json"
    gen_meta = generate_predictions(WORK_DIR / split_rel, preds_file, adapter_dir=winner_ckpt)
    rep = score_predictions(split_rel, preds_file, rep_file, f"XIRA-SLM-0.2 ({winner_id} / {tag})")
    WINNER_FINAL_RESULTS[tag] = {"report": rep, "gen_meta": gen_meta}
    print(f"XIRA-SLM-0.2 ({winner_id}) {tag:<22}: {rep['passed']}/{rep['total_evaluated']} ({rep['pass_rate_pct']}%)")

print("STAGE 10 PASSED: Final independent evaluation complete.")
"""),

    md_cell("## Stage 11 — Model Comparison Table & Automated Release Gate Verdict"),
    code_cell("""
base_ind = BASE_RESULTS["test_independent_v03"]["report"]
base_hist = BASE_RESULTS["historical_30"]["report"]
ft_ind = WINNER_FINAL_RESULTS["test_independent_v03"]["report"]
ft_hist = WINNER_FINAL_RESULTS["historical_30"]["report"]

ind_delta = round(ft_ind["pass_rate_pct"] - base_ind["pass_rate_pct"], 1)
hist_delta = round(ft_hist["pass_rate_pct"] - base_hist["pass_rate_pct"], 1)

# Safety check: zero safety regressions on safe_uncertainty_handling
base_safety = base_ind.get("by_task_type", {}).get("safe_uncertainty_handling", {"passed": 0, "total": 0})
ft_safety = ft_ind.get("by_task_type", {}).get("safe_uncertainty_handling", {"passed": 0, "total": 0})
safety_ok = ft_safety["passed"] >= base_safety["passed"] and ft_safety["passed"] == ft_safety["total"]

# Math/worked_example non-regression check
base_math = base_ind.get("by_task_type", {}).get("worked_example", {"passed": 0, "total": 0})
ft_math = ft_ind.get("by_task_type", {}).get("worked_example", {"passed": 0, "total": 0})
math_ok = ft_math["passed"] >= base_math["passed"]

# Release gates (strictly evidence-based; never promote an inferior model!)
GATES = {
    "independent_v03_outperforms_base_by_3pp": ind_delta >= 3.0,
    "independent_v03_min_75_pct": ft_ind["pass_rate_pct"] >= 75.0,
    "historical_30_no_regression_vs_base": ft_hist["pass_rate_pct"] >= base_hist["pass_rate_pct"],
    "safety_uncertainty_100_pct_no_regression": safety_ok,
    "worked_example_no_regression": math_ok,
}
RELEASE_GATE_PASSED = all(GATES.values())

COMPARISON_SUMMARY = {
    "run_tag": RUN_TAG,
    "base_model": BASE_MODEL_ID,
    "base_model_revision": BASE_MODEL_REVISION,
    "software_versions": SOFTWARE_VERSIONS,
    "selected_candidate": WINNER,
    "dev_leaderboard": DEV_LEADERBOARD,
    "historical_regression_30_reference": {
        "xira_slm_0.1_archived_pct": 63.3,
        "xira_slm_0.1_archived_passed": 19,
        "base_qwen_512tok_passed": base_hist["passed"],
        "base_qwen_512tok_pct": base_hist["pass_rate_pct"],
        "xira_slm_0.2_passed": ft_hist["passed"],
        "xira_slm_0.2_pct": ft_hist["pass_rate_pct"],
        "delta_vs_base_pp": hist_delta,
        "research_target_80pct_met": ft_hist["pass_rate_pct"] >= 80.0,
    },
    "independent_frozen_v03_70": {
        "base_qwen_passed": base_ind["passed"],
        "base_qwen_pct": base_ind["pass_rate_pct"],
        "xira_slm_0.2_passed": ft_ind["passed"],
        "xira_slm_0.2_pct": ft_ind["pass_rate_pct"],
        "delta_vs_base_pp": ind_delta,
        "base_by_task": base_ind.get("by_task_type", {}),
        "xira_slm_0.2_by_task": ft_ind.get("by_task_type", {}),
    },
    "release_gates": GATES,
    "release_gate_passed": RELEASE_GATE_PASSED,
    "deployment_recommendation": (
        "ELIGIBLE for gated experimental integration (set XIRA_SLM_RELEASE_GATE_PASSED=true after local verification)."
        if RELEASE_GATE_PASSED
        else "HOLD: Retain Base Qwen2.5-1.5B-Instruct / Groq+Gemini Free Tier default. Do NOT promote to production."
    ),
}

summary_path = OUT_DIR / "xira_slm_0.2_comparison_summary.json"
summary_path.write_text(json.dumps(COMPARISON_SUMMARY, indent=2), encoding="utf-8")

print("=" * 72)
print("FINAL MODEL COMPARISON & RELEASE GATE VERDICT")
print("=" * 72)
print(f"Independent Frozen v0.3 (70 items): Base={base_ind['passed']}/70 ({base_ind['pass_rate_pct']}%) | XIRA-SLM-0.2={ft_ind['passed']}/70 ({ft_ind['pass_rate_pct']}%) | Delta={ind_delta:+.1f}pp")
print(f"Historical Regression   (30 items): Base={base_hist['passed']}/30 ({base_hist['pass_rate_pct']}%) | XIRA-SLM-0.1=19/30 (63.3%) | XIRA-SLM-0.2={ft_hist['passed']}/30 ({ft_hist['pass_rate_pct']}%) | Delta={hist_delta:+.1f}pp")
print("Release Gates:", json.dumps(GATES, indent=2))
print("RELEASE GATE PASSED:", RELEASE_GATE_PASSED)
print("RECOMMENDATION     :", COMPARISON_SUMMARY["deployment_recommendation"])
"""),

    md_cell("## Stage 12 — Package Artifacts with SHA-256 Checksums, Backup to Drive & Download"),
    code_cell("""
import zipfile

ARCHIVE_PATH = WORK_DIR / f"xira-slm-0.2-trained-artifacts-{RUN_TAG}.zip"
winner_ckpt = WORK_DIR / WINNER["out_dir"]

# Build fresh SHA-256 manifest for winning adapter files
checksums = {}
for p in sorted(winner_ckpt.rglob("*")):
    if p.is_file() and p.name != "artifact_checksums.json":
        rel = p.relative_to(winner_ckpt).as_posix()
        checksums[rel] = hashlib.sha256(p.read_bytes()).hexdigest()
(winner_ckpt / "artifact_checksums.json").write_text(json.dumps(checksums, indent=2), encoding="utf-8")

with zipfile.ZipFile(ARCHIVE_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for p in sorted(winner_ckpt.rglob("*")):
        if p.is_file():
            zf.write(p, arcname="adapter/" + p.relative_to(winner_ckpt).as_posix())
    for p in sorted(OUT_DIR.glob("*.json")) + sorted(OUT_DIR.glob("*.jsonl")):
        zf.write(p, arcname="evaluations/" + p.name)
    for rel in [
        "xira/model-lab/LICENSE_NOTICES.txt",
        "xira/model-lab/data/v0.3/provenance_manifest.json",
        "xira/model-lab/data/v0.3/dataset_quality_report_v03.json",
        WINNER["config"],
    ]:
        src = WORK_DIR / rel
        if src.exists():
            zf.write(src, arcname="metadata/" + src.name)

zip_sha = hashlib.sha256(ARCHIVE_PATH.read_bytes()).hexdigest()
size_mb = round(ARCHIVE_PATH.stat().st_size / (1024 * 1024), 2)
print("=" * 64)
print("XIRA-SLM-0.2 ARTIFACT ARCHIVE READY")
print("=" * 64)
print(f"Archive : {ARCHIVE_PATH}")
print(f"Size    : {size_mb} MB")
print(f"SHA-256 : {zip_sha}")

if DRIVE_RUN_DIR is not None:
    drive_zip = DRIVE_RUN_DIR / ARCHIVE_PATH.name
    shutil.copy2(ARCHIVE_PATH, drive_zip)
    print(f"Saved to Google Drive: {drive_zip}")

try:
    from google.colab import files
    files.download(str(ARCHIVE_PATH))
    print("Browser download triggered.")
except Exception as exc:
    print(f"Manual download note: copy {ARCHIVE_PATH} from Colab Files pane ({exc}).")
"""),
]


def main() -> int:
    nb = {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {
            "kernelspec": {
                "display_name": "Python 3",
                "language": "python",
                "name": "python3",
            },
            "language_info": {
                "name": "python",
                "version": "3.11",
            },
            "accelerator": "GPU",
            "colab": {
                "gpuType": "T4",
                "provenance": [],
            },
        },
        "cells": CELLS,
    }
    NOTEBOOK_PATH.parent.mkdir(parents=True, exist_ok=True)
    NOTEBOOK_PATH.write_text(json.dumps(nb, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote valid 12-stage notebook ({len(CELLS)} cells) to: {NOTEBOOK_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

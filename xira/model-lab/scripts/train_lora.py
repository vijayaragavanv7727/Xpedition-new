#!/usr/bin/env python3
"""
XIRA Model Lab — Bulletproof Reproducible QLoRA / LoRA Fine-Tuning Script (Colab / Kaggle T4 Ready).

Features:
  - Works seamlessly both inside the full XPEDITION repository AND inside an extracted
    standalone Colab ZIP bundle.
  - Adapts automatically to modern & legacy TRL/Transformers signatures
    (max_length vs max_seq_length, processing_class vs tokenizer, eval_strategy vs evaluation_strategy).
  - Pre-renders Qwen2.5 chat templates cleanly into a "text" column.
  - Uses 4-bit NF4 QLoRA when bitsandbytes is compatible with the active Colab CUDA stack,
    or falls back cleanly to FP16 LoRA (Qwen2.5-1.5B uses ~3.1 GB weights in FP16 — fits 16 GB T4 easily).
  - Supports --dry-run (zero-GPU verification), --smoke (Experiment A 6-step verification),
    --output-dir override, resumable checkpoints, and writes real training_metrics.json + SHA-256 checksums.
"""

from __future__ import annotations

import argparse
import hashlib
import inspect
import json
import platform
import sys
import time
from pathlib import Path
from typing import Any, Dict, List


def load_simple_yaml(path: Path) -> Dict[str, Any]:
    """Loads YAML via PyYAML if installed, or parses key fields safely for zero-dep dry-runs."""
    try:
        import yaml  # type: ignore

        return yaml.safe_load(path.read_text(encoding="utf-8"))
    except ImportError:
        text = path.read_text(encoding="utf-8")
        data: Dict[str, Any] = {"_raw_lines": len(text.splitlines())}
        for line in text.splitlines():
            s = line.strip()
            if not s or s.startswith("#") or ":" not in s:
                continue
            k, v = s.split(":", 1)
            v = v.strip().strip('"').strip("'")
            if k in {
                "experiment_name",
                "model_version",
                "base_model",
                "base_model_license",
                "train_path",
                "val_path",
                "test_path",
                "checkpoint_dir",
            }:
                data[k] = v
        return data


def resolve_project_root() -> Path:
    """Resolves the root directory containing `xira/model-lab/` reliably in repo or extracted ZIP."""
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "xira" / "model-lab" / "scripts" / "train_lora.py").exists():
            return parent
    return here.parents[3]


def format_chat_example(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are XIRA AI, a precise, encouraging educational intelligence assistant. "
                    "Never fabricate citations or private student records."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"[{row['subject']} | {row['topic']} | {row['difficulty']}]\n"
                    f"Context: {row['input_context']}\n"
                    f"Task: {row['instruction']}"
                ),
            },
            {
                "role": "assistant",
                "content": row["expected_response"],
            },
        ]
    }


def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def detect_hardware() -> Dict[str, Any]:
    info: Dict[str, Any] = {
        "python": platform.python_version(),
        "os": platform.platform(),
        "torch_installed": False,
        "torch_version": None,
        "cuda_available": False,
        "cuda_version": None,
        "gpu_name": None,
        "vram_gb": None,
    }
    try:
        import torch  # type: ignore

        info["torch_installed"] = True
        info["torch_version"] = torch.__version__
        info["cuda_available"] = bool(torch.cuda.is_available())
        info["cuda_version"] = torch.version.cuda
        if info["cuda_available"]:
            info["gpu_name"] = torch.cuda.get_device_name(0)
            info["vram_gb"] = round(torch.cuda.get_device_properties(0).total_memory / 1e9, 2)
    except ImportError:
        pass
    return info


def filter_kwargs_for_callable(fn: Any, raw_kwargs: Dict[str, Any]) -> Dict[str, Any]:
    sig = inspect.signature(fn)
    params = sig.parameters
    if any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values()):
        return raw_kwargs
    return {k: v for k, v in raw_kwargs.items() if k in params}


def find_latest_checkpoint(out_dir: Path) -> str | None:
    if not out_dir.exists():
        return None
    ckpts = sorted(
        [p for p in out_dir.glob("checkpoint-*") if p.is_dir()],
        key=lambda p: int(p.name.split("-")[-1]) if p.name.split("-")[-1].isdigit() else -1,
    )
    return str(ckpts[-1]) if ckpts else None


def main() -> int:
    parser = argparse.ArgumentParser(description="XIRA SLM QLoRA/LoRA fine-tuning pipeline")
    parser.add_argument("--config", default="xira/model-lab/configs/slm_lora_v0.2.yaml")
    parser.add_argument("--dry-run", action="store_true", help="Validate pipeline, dataset formatting, and config without GPU")
    parser.add_argument("--smoke", action="store_true", help="Run minimal Experiment A 6-step smoke fine-tune (requires GPU)")
    parser.add_argument("--output-dir", default="", help="Optional override checkpoint/adapter output directory")
    parser.add_argument("--no-resume", action="store_true", help="Start fresh instead of resuming existing checkpoint-*")
    args = parser.parse_args()

    repo_root = resolve_project_root()
    cfg_path = (repo_root / args.config) if not Path(args.config).is_absolute() else Path(args.config)
    if not cfg_path.exists():
        print(f"ERROR: Config not found at {cfg_path}")
        return 1

    cfg = load_simple_yaml(cfg_path)
    hw = detect_hardware()

    ds_cfg = cfg.get("dataset", {}) if isinstance(cfg.get("dataset"), dict) else {}
    train_rel = ds_cfg.get("train_path") or cfg.get("train_path", "xira/model-lab/data/v0.2/train.jsonl")
    val_rel = ds_cfg.get("val_path") or cfg.get("val_path", "xira/model-lab/data/v0.2/val.jsonl")
    test_rel = ds_cfg.get("test_path") or cfg.get("test_path", "xira/model-lab/data/v0.2/test_frozen.jsonl")

    train_path = repo_root / train_rel
    val_path = repo_root / val_rel
    test_path = repo_root / test_rel

    train_rows = load_jsonl(train_path)
    val_rows = load_jsonl(val_path)
    formatted_train = [format_chat_example(r) for r in train_rows]
    formatted_val = [format_chat_example(r) for r in val_rows]

    print("==========================================================")
    print("XIRA MODEL LAB — LORA TRAINING PIPELINE")
    print("==========================================================")
    print(f"Project Root: {repo_root}")
    print(f"Experiment:   {cfg.get('experiment_name')}")
    print(f"Base Model:   {cfg.get('base_model')} (License: {cfg.get('base_model_license')})")
    print(f"Splits:       train={len(formatted_train)}, val={len(formatted_val)}")
    print(
        f"Hardware:     Python {hw['python']} | torch={hw['torch_version'] or hw['torch_installed']} "
        f"| cuda={hw['cuda_version'] or hw['cuda_available']} | gpu={hw['gpu_name']} ({hw['vram_gb']} GB)"
    )

    if args.dry_run:
        assert len(formatted_train) >= 15, "Training split too small"
        assert len(formatted_val) >= 4, "Validation split too small"
        assert all(len(x["messages"]) == 3 for x in formatted_train), "Malformed chat template"
        print("DRY-RUN PASSED: Config, chat templating, paths, and splits are valid.")
        print("TRAINING STATUS: NOT EXECUTED (dry-run only; requires T4/L4 GPU via Colab/Kaggle notebook).")
        return 0

    if not hw["torch_installed"] or not hw["cuda_available"]:
        print("BLOCKED: CUDA GPU & PyTorch/Transformers environment not available on this host.")
        print("Use xira/model-lab/notebooks/xira_slm_colab_t4.ipynb on Google Colab T4 or Kaggle T4.")
        return 2

    # Real GPU QLoRA / FP16 LoRA Training Path (Colab / Kaggle T4)
    import torch  # type: ignore
    from datasets import Dataset  # type: ignore
    from peft import LoraConfig  # type: ignore
    from transformers import AutoModelForCausalLM, AutoTokenizer  # type: ignore
    from trl import SFTConfig, SFTTrainer  # type: ignore

    base_model = cfg["base_model"]
    t_cfg = dict(cfg["training"])
    l_cfg = dict(cfg["lora"])

    if args.smoke:
        smoke_block = cfg.get("experiment_a_smoke") or cfg.get("smoke_override") or {}
        t_cfg.update(smoke_block)
        print(f"MODE: Experiment A SMOKE ({t_cfg.get('max_steps', 6)} steps)")
    else:
        print(f"MODE: Experiment B FULL FINE-TUNING ({t_cfg.get('num_train_epochs', 3)} epochs)")

    out_dir = Path(args.output_dir) if args.output_dir else (repo_root / t_cfg["checkpoint_dir"])
    if args.smoke and not args.output_dir:
        out_dir = out_dir.parent / f"{out_dir.name}-smoke"
    out_dir.mkdir(parents=True, exist_ok=True)

    tokenizer = AutoTokenizer.from_pretrained(base_model, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    # Attempt 4-bit NF4 QLoRA first; fall back seamlessly to FP16 LoRA (fits 16 GB T4 easily for 1.5B)
    quant_mode = "fp16_lora"
    model_kwargs: Dict[str, Any] = {
        "device_map": "auto",
        "trust_remote_code": False,
        "torch_dtype": torch.float16,
    }
    if bool(t_cfg.get("use_4bit_qlora", True)):
        try:
            import bitsandbytes  # type: ignore  # noqa: F401
            from transformers import BitsAndBytesConfig  # type: ignore

            model_kwargs["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_quant_type=t_cfg.get("bnb_4bit_quant_type", "nf4"),
                bnb_4bit_use_double_quant=bool(t_cfg.get("bnb_4bit_use_double_quant", True)),
                bnb_4bit_compute_dtype=torch.float16,
            )
            quant_mode = "4bit_nf4_qlora"
        except Exception as e:
            print(f"WARNING: bitsandbytes 4-bit unavailable ({e}); falling back cleanly to FP16 LoRA.")

    print(f"Loading base model '{base_model}' in {quant_mode} mode...")
    model = AutoModelForCausalLM.from_pretrained(base_model, **model_kwargs)
    model.config.use_cache = False

    # Pre-render chat template into "text" so all TRL versions tokenize identically
    train_texts = [
        {"text": tokenizer.apply_chat_template(ex["messages"], tokenize=False, add_generation_prompt=False)}
        for ex in formatted_train
    ]
    val_texts = [
        {"text": tokenizer.apply_chat_template(ex["messages"], tokenize=False, add_generation_prompt=False)}
        for ex in formatted_val
    ]
    train_ds = Dataset.from_list(train_texts)
    val_ds = Dataset.from_list(val_texts)

    lora_config = LoraConfig(
        r=int(l_cfg["r"]),
        lora_alpha=int(l_cfg["lora_alpha"]),
        lora_dropout=float(l_cfg["lora_dropout"]),
        bias=l_cfg["bias"],
        task_type=l_cfg["task_type"],
        target_modules=l_cfg["target_modules"],
    )

    max_len = int(t_cfg.get("max_seq_length", 1024))
    raw_sft_kwargs: Dict[str, Any] = {
        "output_dir": str(out_dir),
        "max_length": max_len,
        "max_seq_length": max_len,
        "dataset_text_field": "text",
        "learning_rate": float(t_cfg["learning_rate"]),
        "num_train_epochs": float(t_cfg["num_train_epochs"]),
        "max_steps": int(t_cfg.get("max_steps", -1)),
        "per_device_train_batch_size": int(t_cfg["per_device_train_batch_size"]),
        "per_device_eval_batch_size": int(t_cfg["per_device_eval_batch_size"]),
        "gradient_accumulation_steps": int(t_cfg["gradient_accumulation_steps"]),
        "warmup_ratio": float(t_cfg.get("warmup_ratio", 0.05)),
        "weight_decay": float(t_cfg.get("weight_decay", 0.01)),
        "lr_scheduler_type": str(t_cfg.get("lr_scheduler_type", "cosine")),
        "seed": int(t_cfg["seed"]),
        "fp16": bool(t_cfg.get("fp16", True)),
        "bf16": bool(t_cfg.get("bf16", False)),
        "gradient_checkpointing": True,
        "logging_steps": int(t_cfg["logging_steps"]),
        "eval_strategy": "steps",
        "evaluation_strategy": "steps",
        "eval_steps": int(t_cfg["eval_steps"]),
        "save_strategy": "steps",
        "save_steps": int(t_cfg["save_steps"]),
        "save_total_limit": int(t_cfg.get("save_total_limit", 2)),
        "report_to": "none",
    }
    sft_args = SFTConfig(**filter_kwargs_for_callable(SFTConfig.__init__, raw_sft_kwargs))

    trainer_sig = inspect.signature(SFTTrainer.__init__).parameters
    trainer_kwargs: Dict[str, Any] = {
        "model": model,
        "train_dataset": train_ds,
        "eval_dataset": val_ds,
        "peft_config": lora_config,
        "args": sft_args,
    }
    if "processing_class" in trainer_sig:
        trainer_kwargs["processing_class"] = tokenizer
    elif "tokenizer" in trainer_sig:
        trainer_kwargs["tokenizer"] = tokenizer
    if "dataset_text_field" in trainer_sig:
        trainer_kwargs["dataset_text_field"] = "text"
    if "max_seq_length" in trainer_sig:
        trainer_kwargs["max_seq_length"] = max_len

    trainer = SFTTrainer(**trainer_kwargs)

    resume_ckpt = None
    if not args.no_resume and not args.smoke and bool(t_cfg.get("resume_from_checkpoint", True)):
        resume_ckpt = find_latest_checkpoint(out_dir)
        if resume_ckpt:
            print(f"Resuming training from checkpoint: {resume_ckpt}")

    torch.cuda.reset_peak_memory_stats()
    t0 = time.time()
    train_output = trainer.train(resume_from_checkpoint=resume_ckpt)
    duration_sec = round(time.time() - t0, 2)
    eval_metrics = trainer.evaluate()
    peak_vram_mb = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1)

    trainer.save_model(str(out_dir))
    tokenizer.save_pretrained(str(out_dir))

    # Write real training metrics & SHA-256 artifact checksums
    metrics = {
        "experiment_name": cfg.get("experiment_name"),
        "mode": "experiment_a_smoke" if args.smoke else "experiment_b_full",
        "base_model": base_model,
        "base_model_license": cfg.get("base_model_license", "Apache-2.0"),
        "dataset_version": ds_cfg.get("version", "0.2.0"),
        "frozen_test_sha256": hashlib.sha256(test_path.read_bytes()).hexdigest() if test_path.exists() else None,
        "quantization_mode": quant_mode,
        "hardware": hw,
        "hyperparameters": {
            "seed": int(t_cfg["seed"]),
            "learning_rate": float(t_cfg["learning_rate"]),
            "batch_size": int(t_cfg["per_device_train_batch_size"]),
            "gradient_accumulation_steps": int(t_cfg["gradient_accumulation_steps"]),
            "epochs": float(t_cfg["num_train_epochs"]),
            "max_steps": int(t_cfg.get("max_steps", -1)),
            "max_seq_length": max_len,
            "lora_r": int(l_cfg["r"]),
            "lora_alpha": int(l_cfg["lora_alpha"]),
        },
        "training_duration_seconds": duration_sec,
        "peak_vram_mb": peak_vram_mb,
        "global_step": int(getattr(train_output, "global_step", 0)),
        "train_loss": round(float(getattr(train_output, "training_loss", 0.0)), 4),
        "eval_loss": round(float(eval_metrics.get("eval_loss", 0.0)), 4) if "eval_loss" in eval_metrics else None,
        "eval_metrics": eval_metrics,
        "saved_dir": str(out_dir),
    }
    (out_dir / "training_metrics.json").write_text(json.dumps(metrics, indent=2) + "\n", encoding="utf-8")

    checksums = {
        p.name: hashlib.sha256(p.read_bytes()).hexdigest()
        for p in sorted(out_dir.glob("*"))
        if p.is_file() and p.name != "artifact_checksums.json"
    }
    (out_dir / "artifact_checksums.json").write_text(json.dumps(checksums, indent=2) + "\n", encoding="utf-8")

    print("==========================================================")
    print(f"TRAINING COMPLETED in {duration_sec}s | Peak VRAM: {peak_vram_mb} MB")
    print(f"Train Loss: {metrics['train_loss']} | Eval Loss: {metrics['eval_loss']}")
    print(f"Adapter, tokenizer, metrics & SHA-256 checksums saved to: {out_dir}")
    print("==========================================================")
    return 0


if __name__ == "__main__":
    sys.exit(main())

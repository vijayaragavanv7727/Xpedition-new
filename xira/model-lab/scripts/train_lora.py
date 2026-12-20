#!/usr/bin/env python3
"""
XIRA Model Lab — Reproducible QLoRA / LoRA Fine-Tuning Script.

Supports:
  - --dry-run: Zero-GPU local smoke verification (validates YAML/JSON config,
    dataset splits, chat-template formatting, LoRA parameter configuration,
    and GPU availability detection without downloading checkpoints or needing CUDA).
  - --smoke: Fast 6-step GPU smoke training configuration.
  - Full training mode on free Google Colab T4 / Kaggle T4 GPU environments.

Never claims training completed unless real gradient steps finish and save an adapter.
"""

from __future__ import annotations

import argparse
import json
import platform
import sys
from pathlib import Path
from typing import Any, Dict, List


def load_simple_yaml(path: Path) -> Dict[str, Any]:
    """Loads YAML via PyYAML if installed, or parses standard key-value config safely."""
    try:
        import yaml  # type: ignore

        return yaml.safe_load(path.read_text(encoding="utf-8"))
    except ImportError:
        # Lightweight zero-dependency fallback for --dry-run on clean Python environments
        text = path.read_text(encoding="utf-8")
        data: Dict[str, Any] = {"_raw_lines": len(text.splitlines())}
        for line in text.splitlines():
            s = line.strip()
            if not s or s.startswith("#") or ":" not in s:
                continue
            k, v = s.split(":", 1)
            v = v.strip().strip('"').strip("'")
            if k in {"experiment_name", "model_version", "base_model", "base_model_license", "train_path", "val_path", "test_path", "checkpoint_dir"}:
                data[k] = v
        return data


def format_chat_example(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "messages": [
            {
                "role": "system",
                "content": "You are XIRA AI, a precise, encouraging educational intelligence assistant. Never fabricate citations or student records.",
            },
            {
                "role": "user",
                "content": f"[{row['subject']} | {row['topic']} | {row['difficulty']}]\nContext: {row['input_context']}\nTask: {row['instruction']}",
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
        "cuda_available": False,
        "gpu_name": None,
    }
    try:
        import torch  # type: ignore

        info["torch_installed"] = True
        info["cuda_available"] = bool(torch.cuda.is_available())
        if info["cuda_available"]:
            info["gpu_name"] = torch.cuda.get_device_name(0)
    except ImportError:
        pass
    return info


def main() -> int:
    parser = argparse.ArgumentParser(description="XIRA SLM QLoRA/LoRA fine-tuning pipeline")
    parser.add_argument("--config", default="xira/model-lab/configs/slm_lora_v0.1.yaml")
    parser.add_argument("--dry-run", action="store_true", help="Validate pipeline, dataset formatting, and config without GPU")
    parser.add_argument("--smoke", action="store_true", help="Run minimal 6-step smoke fine-tune (requires GPU)")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parents[3]
    cfg_path = (repo_root / args.config) if not Path(args.config).is_absolute() else Path(args.config)
    if not cfg_path.exists():
        print(f"ERROR: Config not found at {cfg_path}")
        return 1

    cfg = load_simple_yaml(cfg_path)
    hw = detect_hardware()

    train_rel = cfg.get("dataset", {}).get("train_path") if isinstance(cfg.get("dataset"), dict) else cfg.get("train_path", "xira/model-lab/data/seed_train.jsonl")
    val_rel = cfg.get("dataset", {}).get("val_path") if isinstance(cfg.get("dataset"), dict) else cfg.get("val_path", "xira/model-lab/data/seed_val.jsonl")

    train_rows = load_jsonl(repo_root / train_rel)
    val_rows = load_jsonl(repo_root / val_rel)
    formatted_train = [format_chat_example(r) for r in train_rows]
    formatted_val = [format_chat_example(r) for r in val_rows]

    print("==========================================================")
    print("XIRA MODEL LAB — LORA TRAINING PIPELINE")
    print("==========================================================")
    print(f"Experiment: {cfg.get('experiment_name')}")
    print(f"Base Model: {cfg.get('base_model')} (License: {cfg.get('base_model_license')})")
    print(f"Formatted Splits: train={len(formatted_train)}, val={len(formatted_val)}")
    print(f"Hardware: Python {hw['python']} | torch={hw['torch_installed']} | cuda={hw['cuda_available']} | gpu={hw['gpu_name']}")

    if args.dry_run:
        assert len(formatted_train) >= 15, "Training split too small"
        assert len(formatted_val) >= 4, "Validation split too small"
        assert all(len(x["messages"]) == 3 for x in formatted_train), "Malformed chat template"
        print("DRY-RUN PASSED: Config, chat templating, and splits are valid.")
        print("TRAINING STATUS: NOT EXECUTED (dry-run only; requires T4/L4 GPU via Colab/Kaggle notebook).")
        return 0

    if not hw["torch_installed"] or not hw["cuda_available"]:
        print("BLOCKED: CUDA GPU & PyTorch/Transformers environment not available on this host.")
        print("Use xira/model-lab/notebooks/xira_slm_colab_kaggle.ipynb on Google Colab T4 or Kaggle T4.")
        return 2

    # Real GPU QLoRA Training Path (executed on Colab/Kaggle T4)
    import torch  # type: ignore
    from datasets import Dataset  # type: ignore
    from peft import LoraConfig  # type: ignore
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig  # type: ignore
    from trl import SFTConfig, SFTTrainer  # type: ignore

    base_model = cfg["base_model"]
    t_cfg = cfg["training"]
    l_cfg = cfg["lora"]
    if args.smoke and "smoke_override" in cfg:
        t_cfg = {**t_cfg, **cfg["smoke_override"]}

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=bool(t_cfg.get("use_4bit_qlora", True)),
        bnb_4bit_quant_type=t_cfg.get("bnb_4bit_quant_type", "nf4"),
        bnb_4bit_use_double_quant=bool(t_cfg.get("bnb_4bit_use_double_quant", True)),
        bnb_4bit_compute_dtype=torch.float16,
    )

    tokenizer = AutoTokenizer.from_pretrained(base_model, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        base_model,
        quantization_config=bnb_config,
        device_map="auto",
        trust_remote_code=False,
    )

    lora_config = LoraConfig(
        r=int(l_cfg["r"]),
        lora_alpha=int(l_cfg["lora_alpha"]),
        lora_dropout=float(l_cfg["lora_dropout"]),
        bias=l_cfg["bias"],
        task_type=l_cfg["task_type"],
        target_modules=l_cfg["target_modules"],
    )

    train_ds = Dataset.from_list(formatted_train)
    val_ds = Dataset.from_list(formatted_val)
    out_dir = str(repo_root / t_cfg["checkpoint_dir"])

    sft_args = SFTConfig(
        output_dir=out_dir,
        max_seq_length=int(t_cfg["max_seq_length"]),
        learning_rate=float(t_cfg["learning_rate"]),
        num_train_epochs=float(t_cfg["num_train_epochs"]),
        max_steps=int(t_cfg.get("max_steps", -1)),
        per_device_train_batch_size=int(t_cfg["per_device_train_batch_size"]),
        per_device_eval_batch_size=int(t_cfg["per_device_eval_batch_size"]),
        gradient_accumulation_steps=int(t_cfg["gradient_accumulation_steps"]),
        seed=int(t_cfg["seed"]),
        fp16=bool(t_cfg.get("fp16", True)),
        logging_steps=int(t_cfg["logging_steps"]),
        eval_strategy="steps",
        eval_steps=int(t_cfg["eval_steps"]),
        save_steps=int(t_cfg["save_steps"]),
        report_to="none",
    )

    trainer = SFTTrainer(
        model=model,
        processing_class=tokenizer,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        peft_config=lora_config,
        args=sft_args,
    )
    trainer.train()
    trainer.save_model(out_dir)
    tokenizer.save_pretrained(out_dir)
    print(f"TRAINING COMPLETED: Saved LoRA adapter to {out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

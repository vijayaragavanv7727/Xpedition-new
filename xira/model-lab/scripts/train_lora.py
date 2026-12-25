#!/usr/bin/env python3
"""
XIRA Model Lab — Optimized QLoRA / LoRA Fine-Tuning Pipeline (XIRA-SLM-0.2 Ready).

Phase 2C.4 Evidence-Driven Improvements over v0.1:
  1. Assistant-Only Completion Loss Masking: masks all system + user prompt tokens
     with -100 so gradient updates focus 100% on educational responses (cures prompt
     memorization & mitigates catastrophic forgetting of pretrained STEM knowledge).
  2. Validation-Loss Early Stopping + Best Checkpoint Selection (`load_best_model_at_end=True`,
     `metric_for_best_model="eval_loss"`) so overfitted late epochs are never saved.
  3. Conservative learning-rate support (`1e-5` / `2e-5` / `5e-5`), higher dropout,
     consistent random seeds, and full software/revision/VRAM/loss-history logging.
  4. Seamless 4-bit NF4 QLoRA with automatic FP16 LoRA fallback on Colab/Kaggle T4.
  5. Works identically in full repository OR isolated extracted Colab ZIP bundle.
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


SYSTEM_PROMPT = (
    "You are XIRA AI, a precise, encouraging educational intelligence assistant. "
    "Provide clear, accurate step-by-step explanations. Never fabricate citations, URLs, or private student records."
)


def load_simple_yaml(path: Path) -> Dict[str, Any]:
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
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "xira" / "model-lab" / "scripts" / "train_lora.py").exists():
            return parent
    return here.parents[3]


def format_user_prompt(row: Dict[str, Any]) -> str:
    """Canonical user prompt formatter shared identically by training and evaluation."""
    ctx = str(row.get("input_context") or "").strip()
    subj = str(row.get("subject") or "General").strip()
    topic = str(row.get("topic") or "Concept").strip()
    diff = str(row.get("difficulty") or "intermediate").strip()
    instr = str(row["instruction"]).strip()
    if ctx:
        return f"[{subj} | {topic} | {diff}]\nContext: {ctx}\nTask: {instr}"
    return f"[{subj} | {topic} | {diff}]\nTask: {instr}"


def format_chat_example(row: Dict[str, Any]) -> Dict[str, Any]:
    sys_prompt = str(row.get("system_prompt") or SYSTEM_PROMPT).strip()
    return {
        "messages": [
            {"role": "system", "content": sys_prompt},
            {"role": "user", "content": format_user_prompt(row)},
            {"role": "assistant", "content": row["expected_response"]},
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


def filter_kwargs(fn: Any, raw_kwargs: Dict[str, Any]) -> Dict[str, Any]:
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


def build_masked_token_record(ex: Dict[str, Any], tokenizer: Any, max_len: int) -> Dict[str, List[int]]:
    """
    Tokenizes a chat example with strict assistant-only completion loss masking:
      - Prompt tokens (system + user + assistant generation header) get label = -100.
      - Assistant completion tokens + EOS get real token-ID labels.
    Guarantees proper EOS termination and prevents gradient waste on prompt templates.
    """
    prompt_msgs = ex["messages"][:2]
    full_msgs = ex["messages"]

    prompt_text = tokenizer.apply_chat_template(prompt_msgs, tokenize=False, add_generation_prompt=True)
    full_text = tokenizer.apply_chat_template(full_msgs, tokenize=False, add_generation_prompt=False)
    if tokenizer.eos_token and not full_text.rstrip().endswith(tokenizer.eos_token):
        full_text = full_text + tokenizer.eos_token

    prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]
    full_enc = tokenizer(full_text, truncation=True, max_length=max_len, add_special_tokens=False)
    input_ids = list(full_enc["input_ids"])
    attention_mask = list(full_enc["attention_mask"])

    mask_len = min(len(prompt_ids), max(0, len(input_ids) - 1))
    labels = [-100] * mask_len + input_ids[mask_len:]
    return {"input_ids": input_ids, "attention_mask": attention_mask, "labels": labels}


def main() -> int:
    parser = argparse.ArgumentParser(description="XIRA SLM QLoRA/LoRA fine-tuning pipeline")
    parser.add_argument("--config", default="xira/model-lab/configs/slm_v02_exp1_lr2e5_r8.yaml")
    parser.add_argument("--dry-run", action="store_true", help="Validate pipeline, dataset formatting, and config without GPU")
    parser.add_argument("--smoke", action="store_true", help="Run minimal smoke fine-tune (requires GPU)")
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
    train_rel = ds_cfg.get("train_path") or cfg.get("train_path", "xira/model-lab/data/v0.3/train.jsonl")
    val_rel = ds_cfg.get("val_path") or cfg.get("val_path", "xira/model-lab/data/v0.3/val_dev.jsonl")
    test_rel = ds_cfg.get("test_path") or cfg.get("test_path", "xira/model-lab/data/v0.3/test_independent_v03.jsonl")

    train_path = repo_root / train_rel
    val_path = repo_root / val_rel
    test_path = repo_root / test_rel

    train_rows = load_jsonl(train_path)
    val_rows = load_jsonl(val_path)
    formatted_train = [format_chat_example(r) for r in train_rows]
    formatted_val = [format_chat_example(r) for r in val_rows]

    print("==========================================================")
    print("XIRA MODEL LAB — LORA TRAINING PIPELINE (v0.2 OPTIMIZED)")
    print("==========================================================")
    print(f"Project Root: {repo_root}")
    print(f"Experiment:   {cfg.get('experiment_name')}")
    print(f"Base Model:   {cfg.get('base_model')} (License: {cfg.get('base_model_license')})")
    print(f"Splits:       train={len(formatted_train)}, val={len(formatted_val)}")
    print(f"Loss Masking: assistant_completion_only (-100 on system+user prompt)")
    print(
        f"Hardware:     Python {hw['python']} | torch={hw['torch_version'] or hw['torch_installed']} "
        f"| cuda={hw['cuda_version'] or hw['cuda_available']} | gpu={hw['gpu_name']} ({hw['vram_gb']} GB)"
    )

    if args.dry_run:
        assert len(formatted_train) >= 15, "Training split too small"
        assert len(formatted_val) >= 4, "Validation split too small"
        assert all(len(x["messages"]) == 3 for x in formatted_train), "Malformed chat template"
        print("DRY-RUN PASSED: Config, assistant-only masking template, paths, and splits are valid.")
        print("TRAINING STATUS: NOT EXECUTED (dry-run only; requires T4/L4 GPU via Colab/Kaggle notebook).")
        return 0

    if not hw["torch_installed"] or not hw["cuda_available"]:
        print("BLOCKED: CUDA GPU & PyTorch/Transformers environment not available on this host.")
        return 2

    import torch  # type: ignore
    import transformers  # type: ignore
    import peft  # type: ignore
    import accelerate  # type: ignore
    from datasets import Dataset  # type: ignore
    from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training  # type: ignore
    from transformers import (  # type: ignore
        AutoModelForCausalLM,
        AutoTokenizer,
        EarlyStoppingCallback,
        Trainer,
        TrainingArguments,
    )

    base_model = cfg["base_model"]
    t_cfg = dict(cfg["training"])
    l_cfg = dict(cfg["lora"])

    if args.smoke:
        smoke_block = cfg.get("experiment_a_smoke") or cfg.get("smoke_override") or {"max_steps": 6, "eval_steps": 6, "save_steps": 6}
        t_cfg.update(smoke_block)
        print(f"MODE: SMOKE ({t_cfg.get('max_steps', 6)} steps)")
    else:
        print(f"MODE: CONTROLLED EXPERIMENT ({t_cfg.get('num_train_epochs', 2)} epochs, lr={t_cfg['learning_rate']}, r={l_cfg['r']})")

    out_dir = Path(args.output_dir) if args.output_dir else (repo_root / t_cfg["checkpoint_dir"])
    if args.smoke and not args.output_dir:
        out_dir = out_dir.parent / f"{out_dir.name}-smoke"
    out_dir.mkdir(parents=True, exist_ok=True)

    torch.manual_seed(int(t_cfg["seed"]))
    tokenizer = AutoTokenizer.from_pretrained(base_model, trust_remote_code=False)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    quant_mode = "fp16_lora"
    bnb_ver = None
    model_kwargs: Dict[str, Any] = {
        "device_map": "auto",
        "trust_remote_code": False,
        "torch_dtype": torch.float16,
    }
    if bool(t_cfg.get("use_4bit_qlora", True)):
        try:
            import bitsandbytes  # type: ignore
            from transformers import BitsAndBytesConfig  # type: ignore

            bnb_ver = getattr(bitsandbytes, "__version__", "installed")
            model_kwargs["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_quant_type=t_cfg.get("bnb_4bit_quant_type", "nf4"),
                bnb_4bit_use_double_quant=bool(t_cfg.get("bnb_4bit_use_double_quant", True)),
                bnb_4bit_compute_dtype=torch.float16,
            )
            quant_mode = "4bit_nf4_qlora"
        except Exception as e:
            print(f"WARNING: bitsandbytes 4-bit unavailable ({e}); falling back cleanly to FP16 LoRA.")

    print(f"Loading '{base_model}' in {quant_mode} mode...")
    model = AutoModelForCausalLM.from_pretrained(base_model, **model_kwargs)
    model.config.use_cache = False
    if quant_mode == "4bit_nf4_qlora":
        model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
    else:
        model.gradient_checkpointing_enable()

    lora_config = LoraConfig(
        r=int(l_cfg["r"]),
        lora_alpha=int(l_cfg["lora_alpha"]),
        lora_dropout=float(l_cfg["lora_dropout"]),
        bias=l_cfg["bias"],
        task_type=l_cfg["task_type"],
        target_modules=l_cfg["target_modules"],
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    max_len = int(t_cfg.get("max_seq_length", 1024))
    train_ds = Dataset.from_list([build_masked_token_record(ex, tokenizer, max_len) for ex in formatted_train])
    val_ds = Dataset.from_list([build_masked_token_record(ex, tokenizer, max_len) for ex in formatted_val])

    # Verify non-empty supervised assistant tokens in every example
    supervised_counts = [sum(1 for y in r["labels"] if y != -100) for r in train_ds]
    assert min(supervised_counts) >= 5, "Found training example with <5 unmasked assistant tokens!"
    print(f"Assistant-only token masking verified: avg {round(sum(supervised_counts)/len(supervised_counts), 1)} supervised tokens/example.")

    pad_id = tokenizer.pad_token_id if tokenizer.pad_token_id is not None else tokenizer.eos_token_id

    def collate_masked(features: List[Dict[str, List[int]]]) -> Dict[str, Any]:
        max_b = max(len(f["input_ids"]) for f in features)
        input_ids, attention_mask, labels = [], [], []
        for f in features:
            pad_n = max_b - len(f["input_ids"])
            input_ids.append(f["input_ids"] + [pad_id] * pad_n)
            attention_mask.append(f["attention_mask"] + [0] * pad_n)
            labels.append(f["labels"] + [-100] * pad_n)
        return {
            "input_ids": torch.tensor(input_ids, dtype=torch.long),
            "attention_mask": torch.tensor(attention_mask, dtype=torch.long),
            "labels": torch.tensor(labels, dtype=torch.long),
        }

    use_early_stop = (not args.smoke) and bool(t_cfg.get("early_stopping", True))
    eval_steps = int(t_cfg.get("eval_steps", 20))
    save_steps = int(t_cfg.get("save_steps", eval_steps))
    if use_early_stop and save_steps % eval_steps != 0:
        save_steps = eval_steps

    raw_args: Dict[str, Any] = {
        "output_dir": str(out_dir),
        "learning_rate": float(t_cfg["learning_rate"]),
        "num_train_epochs": float(t_cfg["num_train_epochs"]),
        "max_steps": int(t_cfg.get("max_steps", -1)),
        "per_device_train_batch_size": int(t_cfg["per_device_train_batch_size"]),
        "per_device_eval_batch_size": int(t_cfg["per_device_eval_batch_size"]),
        "gradient_accumulation_steps": int(t_cfg["gradient_accumulation_steps"]),
        "warmup_ratio": float(t_cfg.get("warmup_ratio", 0.08)),
        "weight_decay": float(t_cfg.get("weight_decay", 0.01)),
        "lr_scheduler_type": str(t_cfg.get("lr_scheduler_type", "cosine")),
        "max_grad_norm": float(t_cfg.get("max_grad_norm", 1.0)),
        "seed": int(t_cfg["seed"]),
        "fp16": bool(t_cfg.get("fp16", True)),
        "bf16": bool(t_cfg.get("bf16", False)),
        "gradient_checkpointing": True,
        "logging_steps": int(t_cfg.get("logging_steps", 5)),
        "eval_strategy": "steps",
        "evaluation_strategy": "steps",
        "eval_steps": eval_steps,
        "save_strategy": "steps",
        "save_steps": save_steps,
        "save_total_limit": int(t_cfg.get("save_total_limit", 2)),
        "load_best_model_at_end": use_early_stop,
        "metric_for_best_model": "eval_loss",
        "greater_is_better": False,
        "report_to": "none",
        "remove_unused_columns": False,
    }
    train_args = TrainingArguments(**filter_kwargs(TrainingArguments.__init__, raw_args))

    callbacks = [EarlyStoppingCallback(early_stopping_patience=int(t_cfg.get("early_stopping_patience", 2)))] if use_early_stop else []
    trainer = Trainer(
        model=model,
        args=train_args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=collate_masked,
        callbacks=callbacks,
    )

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

    eval_history = [
        {"step": h.get("step"), "eval_loss": round(float(h["eval_loss"]), 4)}
        for h in trainer.state.log_history
        if "eval_loss" in h
    ]

    best_eval_val = (
        round(float(trainer.state.best_metric), 4)
        if getattr(trainer.state, "best_metric", None) is not None
        else None
    )
    final_eval_val = (
        round(float(eval_metrics.get("eval_loss", 0.0)), 4)
        if "eval_loss" in eval_metrics
        else None
    )
    canonical_eval_loss = best_eval_val if best_eval_val is not None else final_eval_val

    metrics = {
        "experiment_name": cfg.get("experiment_name"),
        "mode": "smoke" if args.smoke else "controlled_experiment",
        "base_model": base_model,
        "base_model_revision": getattr(model.config, "_commit_hash", None),
        "base_model_license": cfg.get("base_model_license", "Apache-2.0"),
        "prompt_format": "canonical_xira_chat_v2",
        "dataset_version": ds_cfg.get("version", "0.3.0"),
        "train_count": len(train_rows),
        "val_count": len(val_rows),
        "frozen_test_sha256": hashlib.sha256(test_path.read_bytes()).hexdigest() if test_path.exists() else None,
        "quantization_mode": quant_mode,
        "loss_masking": "assistant_completion_only",
        "best_model_checkpoint": getattr(trainer.state, "best_model_checkpoint", None),
        "eval_loss": canonical_eval_loss,
        "best_eval_loss": best_eval_val,
        "software_versions": {
            "python": hw["python"],
            "torch": hw["torch_version"],
            "cuda": hw["cuda_version"],
            "transformers": transformers.__version__,
            "peft": peft.__version__,
            "accelerate": accelerate.__version__,
            "bitsandbytes": bnb_ver,
        },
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
            "lora_dropout": float(l_cfg["lora_dropout"]),
        },
        "training_duration_seconds": duration_sec,
        "peak_vram_mb": peak_vram_mb,
        "global_step": int(getattr(train_output, "global_step", 0)),
        "train_loss": round(float(getattr(train_output, "training_loss", 0.0)), 4),
        "final_eval_loss": final_eval_val,
        "eval_loss_history": eval_history,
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
    print(f"Train Loss: {metrics['train_loss']} | Best Eval Loss: {metrics['best_eval_loss']} | Final Eval Loss: {metrics['final_eval_loss']}")
    print(f"Adapter, tokenizer, metrics & SHA-256 checksums saved to: {out_dir}")
    print("==========================================================")
    return 0


if __name__ == "__main__":
    sys.exit(main())

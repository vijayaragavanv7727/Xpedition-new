#!/usr/bin/env python3
"""
XPEDITION Phase 3A.2 (Stage C.5 Hardened) — XIRA Vision T4 (16 GB VRAM) Single-Model Runner

Fixes all weaknesses discovered during Stage B Colab T4 execution:
  1. Single-model execution (`--model <id>`) so each heavy model runs in an isolated subprocess.
  2. Pinned Hugging Face commit revisions passed directly to `from_pretrained(..., revision=...)`.
  3. Explicit low-memory loading (`low_cpu_mem_usage=True`, FP16, attention slicing, VAE tiling, CPU offload).
  4. Unbuffered structured progress logging (`flush=True`) & explicit `model_load_failed` capture.
  5. Safe resumable execution: verifies output PNG exists, is non-empty, and has valid PNG magic + IHDR dims.
  6. Accurate status derivation: `success`, `partial_success_with_subprocess_termination`, `failed`, `skipped`, `unsupported`.
  7. Complete contact-sheet regeneration from ALL verified outputs across `experiment_metrics.jsonl`.
  8. Accurate benchmark coverage reporting (`benchmark_coverage.json`): `--mode full` covers all 75 tasks (or explicitly reports bounded `--max-tasks`).
  9. Explicit `unsupported` reporting for unimplemented models (`flux-1-schnell-nf4`, `real-esrgan-x2plus`).
 10. Safety checker kept ENABLED by default on InstructPix2Pix (never silently disabled).
 11. Proportional synthetic base-image geometry (fixes 256px cropping) & honest `2x`/`4x` Lanczos scaling.
"""

from __future__ import annotations

import argparse
import csv
import gc
import hashlib
import json
import os
import platform
import struct
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

# Exact verified Hugging Face revisions captured during Stage B Colab T4 execution
PINNED_MODEL_REVISIONS: Dict[str, str] = {
    "stabilityai/sdxl-turbo": "71153311d3dbb46851df1931d3ca6e939de83304",
    "stabilityai/stable-diffusion-xl-base-1.0": "462165984030d82259a11f4367a4eed129e94a7b",
    "black-forest-labs/FLUX.1-schnell": "169573f54945f633efbe126a40a5676b4228363c",
    "timbrooks/instruct-pix2pix": "31519b5cb02a7fd89b906d88731cd4d6a7bbf88d",
    "diffusers/controlnet-canny-sdxl-1.0": "eb115a19a10d14909256db740ed109532ab1483c",
}

MODEL_RESOURCE_SPECS: Dict[str, Dict[str, Any]] = {
    "sdxl-turbo": {
        "repo_id": "stabilityai/sdxl-turbo",
        "capability": "text_to_image",
        "license": "Stability AI Community License (<$1M annual revenue)",
        "implemented": True,
        "min_vram_gb": 8.0,
        "min_ram_gb": 12.0,
        "safety_gate": "requires_external_output_safety_classifier_before_user_facing",
    },
    "sdxl-base-1.0": {
        "repo_id": "stabilityai/stable-diffusion-xl-base-1.0",
        "capability": "text_to_image",
        "license": "CreativeML Open RAIL++-M",
        "implemented": True,
        "min_vram_gb": 10.0,
        "min_ram_gb": 14.0,
        "safety_gate": "requires_external_output_safety_classifier_before_user_facing",
    },
    "flux-1-schnell-nf4": {
        "repo_id": "black-forest-labs/FLUX.1-schnell",
        "capability": "text_to_image",
        "license": "Apache 2.0",
        "implemented": False,
        "unsupported_reason": "4-bit NF4 bitsandbytes FluxPipeline transformer quantization not yet implemented/verified on T4 12.7 GB Colab CPU RAM.",
        "min_vram_gb": 15.0,
        "min_ram_gb": 18.0,
    },
    "instruct-pix2pix": {
        "repo_id": "timbrooks/instruct-pix2pix",
        "capability": "image_editing",
        "license": "MIT (inherits SD 1.5 CreativeML Open RAIL-M)",
        "implemented": True,
        "min_vram_gb": 6.0,
        "min_ram_gb": 10.0,
        "safety_gate": "builtin_safety_checker_enabled_by_default",
    },
    "controlnet-canny-sdxl": {
        "repo_id": "diffusers/controlnet-canny-sdxl-1.0",
        "base_repo_id": "stabilityai/stable-diffusion-xl-base-1.0",
        "capability": "reference_control",
        "license": "CreativeML Open RAIL++-M",
        "implemented": True,
        "min_vram_gb": 12.0,
        "min_ram_gb": 15.0,
        "safety_gate": "requires_external_output_safety_classifier_before_user_facing",
    },
    "enhance-lanczos-baseline": {
        "repo_id": "local_pillow_lanczos_reference",
        "capability": "enhancement",
        "license": "HPND (Pillow)",
        "implemented": True,
        "min_vram_gb": 0.0,
        "min_ram_gb": 2.0,
        "safety_gate": "deterministic_cpu_interpolation_only",
    },
    "real-esrgan-x2plus": {
        "repo_id": "xinntao/Real-ESRGAN",
        "capability": "enhancement",
        "license": "BSD 3-Clause",
        "implemented": False,
        "unsupported_reason": "Real-ESRGAN neural super-resolution pipeline is not implemented in this runner; use enhance-lanczos-baseline only as conventional CPU reference.",
        "min_vram_gb": 3.0,
        "min_ram_gb": 6.0,
    },
}


def log(msg: str) -> None:
    print(f"[{utc_now()}] {msg}", flush=True)


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def cleanup_gpu() -> None:
    gc.collect()
    try:
        import torch
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass


def validate_png_file(path: Path, min_dim: int = 64) -> Tuple[bool, int, int, str]:
    """Verifies output PNG exists, is non-empty, has valid PNG magic bytes & IHDR dimensions."""
    if not path.exists() or not path.is_file():
        return False, 0, 0, "file_missing"
    data = path.read_bytes()
    if len(data) < 24:
        return False, 0, 0, "file_truncated"
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        return False, 0, 0, "invalid_png_signature"
    w, h = struct.unpack(">II", data[16:24])
    if w < min_dim or h < min_dim:
        return False, int(w), int(h), "dimensions_below_minimum"
    return True, int(w), int(h), "ok"


def read_jsonl_records(jsonl_path: Path) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    if not jsonl_path.exists():
        return records
    for line in jsonl_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            records.append(json.loads(line))
        except Exception:
            continue
    return records


def load_verified_completed_keys(jsonl_path: Path, out_dir: Path) -> set[str]:
    """
    Safe resume logic: ONLY considers a run_key completed when BOTH:
      1. `experiment_metrics.jsonl` has a `status == "success"` record, AND
      2. Its referenced `output_image` exists on disk and passes binary PNG signature + dimension checks.
    """
    done: set[str] = set()
    for rec in read_jsonl_records(jsonl_path):
        if rec.get("status") != "success":
            continue
        rk = rec.get("run_key")
        rel = rec.get("output_image")
        if not rk or not rel:
            continue
        img_path = out_dir / str(rel).replace("\\", "/")
        ok, _, _, _ = validate_png_file(img_path)
        if ok:
            done.add(str(rk))
    return done


def append_jsonl(jsonl_path: Path, record: Dict[str, Any]) -> None:
    jsonl_path.parent.mkdir(parents=True, exist_ok=True)
    with jsonl_path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")
        f.flush()


def derive_stage_status(
    model_id: str,
    expected_task_ids: List[str],
    jsonl_path: Path,
    out_dir: Path,
    subprocess_exit_code: int = 0,
    skipped_reason: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Computes exact, evidence-based stage status without hiding subprocess terminations or partial outputs.
    """
    spec = MODEL_RESOURCE_SPECS.get(model_id, {})
    if spec and not spec.get("implemented", True):
        return {
            "model_id": model_id,
            "status": "unsupported",
            "reason": spec.get("unsupported_reason", "Not implemented in runner"),
            "expected_tasks": len(expected_task_ids),
            "verified_completed_tasks": 0,
            "completed_task_ids": [],
            "failed_records": 0,
            "subprocess_exit_code": subprocess_exit_code,
            "timestamp": utc_now(),
        }

    if skipped_reason:
        return {
            "model_id": model_id,
            "status": "skipped",
            "reason": skipped_reason,
            "expected_tasks": len(expected_task_ids),
            "verified_completed_tasks": 0,
            "completed_task_ids": [],
            "failed_records": 0,
            "subprocess_exit_code": subprocess_exit_code,
            "timestamp": utc_now(),
        }

    verified_keys = load_verified_completed_keys(jsonl_path, out_dir)
    completed_ids = [tid for tid in expected_task_ids if f"{model_id}::{tid}" in verified_keys]
    recs = [r for r in read_jsonl_records(jsonl_path) if r.get("model_id") == model_id]
    failed_count = sum(1 for r in recs if r.get("status") in ("failed", "model_load_failed", "subprocess_terminated"))

    if subprocess_exit_code != 0:
        if len(completed_ids) > 0:
            status = "partial_success_with_subprocess_termination"
        else:
            status = "failed"
    elif len(expected_task_ids) > 0 and len(completed_ids) == len(expected_task_ids):
        status = "success"
    elif len(completed_ids) > 0:
        status = "partial"
    else:
        status = "failed"

    return {
        "model_id": model_id,
        "status": status,
        "expected_tasks": len(expected_task_ids),
        "verified_completed_tasks": len(completed_ids),
        "completed_task_ids": completed_ids,
        "failed_records": failed_count,
        "subprocess_exit_code": subprocess_exit_code,
        "timestamp": utc_now(),
    }


def make_synthetic_edit_base(out_path: Path, size: int = 512) -> Path:
    """Creates a proportionally scaled deterministic geometric test input image (never cropped at 256px)."""
    from PIL import Image, ImageDraw
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGB", (size, size), (24, 38, 66))
    draw = ImageDraw.Draw(img)
    s = size / 512.0
    draw.rectangle([0, int(size * 0.65), size, size], fill=(64, 54, 46))
    draw.ellipse(
        [int(110 * s), int(210 * s), int(250 * s), int(350 * s)],
        fill=(210, 95, 72),
        outline=(250, 230, 215),
        width=max(1, int(3 * s)),
    )
    draw.rectangle(
        [int(285 * s), int(225 * s), int(405 * s), int(345 * s)],
        fill=(74, 152, 205),
        outline=(220, 240, 255),
        width=max(1, int(3 * s)),
    )
    img.save(out_path)
    return out_path


def rebuild_complete_contact_sheet(jsonl_path: Path, out_dir: Path, sheet_path: Path, thumb_size: int = 256, cols: int = 4) -> Optional[Path]:
    """
    Rebuilds contact_sheet.png from ALL verified successful outputs recorded across the entire
    experiment_metrics.jsonl (never overwritten with only the last stage's images).
    """
    from PIL import Image, ImageDraw

    seen: set[str] = set()
    valid_entries: List[Tuple[str, Path]] = []
    for rec in read_jsonl_records(jsonl_path):
        if rec.get("status") != "success":
            continue
        rel = rec.get("output_image")
        if not rel or rel in seen:
            continue
        img_p = out_dir / str(rel).replace("\\", "/")
        ok, _, _, _ = validate_png_file(img_p)
        if ok:
            seen.add(rel)
            label = f"{rec.get('model_id', '')}:{rec.get('task_id', img_p.stem)}"
            valid_entries.append((label, img_p))

    if not valid_entries:
        return None

    rows = (len(valid_entries) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb_size, rows * (thumb_size + 26)), (10, 16, 30))
    draw = ImageDraw.Draw(sheet)
    for idx, (label, p) in enumerate(valid_entries):
        r, c = divmod(idx, cols)
        im = Image.open(p).convert("RGB").resize((thumb_size, thumb_size), Image.Resampling.LANCZOS)
        x, y = c * thumb_size, r * (thumb_size + 26)
        sheet.paste(im, (x, y))
        draw.text((x + 6, y + thumb_size + 6), label[:34], fill=(220, 235, 255))
    sheet_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(sheet_path)
    return sheet_path


def write_human_rubric_csv(jsonl_path: Path, out_dir: Path, csv_path: Path) -> int:
    """Exports a blank human-review scoring sheet for ALL verified outputs (NEVER fabricates scores)."""
    fields = [
        "task_id", "model_id", "capability", "output_image", "prompt",
        "prompt_adherence_1to5", "visual_quality_1to5", "composition_1to5",
        "scientific_suitability_1to5", "editing_precision_1to5",
        "subject_consistency_1to5", "artifact_severity_1to5", "human_notes",
    ]
    seen: set[str] = set()
    rows: List[Dict[str, str]] = []
    for rec in read_jsonl_records(jsonl_path):
        if rec.get("status") != "success":
            continue
        rk = str(rec.get("run_key", ""))
        rel = str(rec.get("output_image", ""))
        if not rk or rk in seen:
            continue
        ok, _, _, _ = validate_png_file(out_dir / rel.replace("\\", "/"))
        if not ok:
            continue
        seen.add(rk)
        rows.append({
            "task_id": str(rec.get("task_id", "")),
            "model_id": str(rec.get("model_id", "")),
            "capability": str(rec.get("capability", "")),
            "output_image": rel,
            "prompt": str(rec.get("prompt", ""))[:180],
            "prompt_adherence_1to5": "",
            "visual_quality_1to5": "",
            "composition_1to5": "",
            "scientific_suitability_1to5": "",
            "editing_precision_1to5": "",
            "subject_consistency_1to5": "",
            "artifact_severity_1to5": "",
            "human_notes": "",
        })
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    with csv_path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    return len(rows)


def select_tasks_for_model(
    model_id: str,
    mode: str,
    bench: Dict[str, Any],
    smoke: Dict[str, Any],
    max_tasks: Optional[int],
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    Returns exact task list and honest benchmark coverage metadata.
    In `full` mode, covers ALL tasks in the frozen 75-task benchmark unless `--max-tasks` explicitly bounds it.
    """
    cap = MODEL_RESOURCE_SPECS[model_id]["capability"]
    if cap == "text_to_image":
        full_pool = smoke["text_to_image"] if mode == "smoke" else bench["text_to_image"]
        default_limit = 2 if (mode == "smoke" and model_id == "sdxl-turbo") else (4 if mode == "smoke" else len(bench["text_to_image"]))
    elif cap == "image_editing":
        full_pool = bench["image_editing"]
        default_limit = 2 if mode == "smoke" else len(bench["image_editing"])
    elif cap == "reference_control":
        full_pool = bench["reference_control"]
        default_limit = 2 if mode == "smoke" else len(bench["reference_control"])
    else:
        full_pool = bench["enhancement"]
        default_limit = 2 if mode == "smoke" else len(bench["enhancement"])

    limit = max_tasks if (max_tasks is not None and max_tasks > 0) else default_limit
    selected = full_pool[:limit]
    total_frozen_for_cap = len(bench.get(cap, []))
    coverage = {
        "model_id": model_id,
        "capability": cap,
        "mode": mode,
        "selected_task_count": len(selected),
        "frozen_suite_total": total_frozen_for_cap,
        "is_full_frozen_coverage": mode == "full" and len(selected) == total_frozen_for_cap,
    }
    return selected, coverage


def run_single_t2i_model(
    model_id: str,
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> None:
    import torch
    from diffusers import AutoPipelineForText2Image

    spec = MODEL_RESOURCE_SPECS[model_id]
    repo_id = spec["repo_id"]
    revision = PINNED_MODEL_REVISIONS[repo_id]
    gpu_name = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"
    pending = [t for t in tasks if f"{model_id}::{t['id']}" not in completed]
    if not pending:
        log(f"[{model_id}] All {len(tasks)} requested tasks already verified on disk; skipping.")
        return

    is_turbo = model_id == "sdxl-turbo"
    steps, width, height, guidance = (4, 512, 512, 0.0) if is_turbo else (25, 1024, 1024, 7.0)
    log(f"[{model_id}] Loading {repo_id}@{revision[:12]} (FP16, low_cpu_mem_usage=True)...")
    try:
        pipe = AutoPipelineForText2Image.from_pretrained(
            repo_id,
            revision=revision,
            torch_dtype=torch.float16,
            variant="fp16",
            use_safetensors=True,
            low_cpu_mem_usage=True,
        )
        if hasattr(pipe, "enable_attention_slicing"):
            pipe.enable_attention_slicing()
        if hasattr(pipe, "enable_vae_tiling"):
            pipe.enable_vae_tiling()
        if torch.cuda.is_available():
            pipe.enable_model_cpu_offload()
    except Exception as exc:
        log(f"[{model_id}] MODEL LOAD FAILED: {exc}")
        append_jsonl(jsonl_path, {
            "run_key": f"{model_id}::MODEL_LOAD",
            "timestamp": utc_now(),
            "status": "model_load_failed",
            "capability": "text_to_image",
            "model_id": model_id,
            "repo_id": repo_id,
            "model_revision": revision,
            "error": str(exc)[:400],
        })
        raise

    for t in pending:
        run_key = f"{model_id}::{t['id']}"
        seed = int(t.get("seed", 42))
        log(f"[{model_id}] Running {t['id']} ({width}x{height}, steps={steps}, seed={seed})...")
        gen = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()
        t0 = time.perf_counter()
        try:
            img = pipe(
                prompt=t["prompt"],
                negative_prompt=t.get("negative_prompt", "blurry, lowres, watermark"),
                num_inference_steps=steps,
                guidance_scale=guidance,
                width=width,
                height=height,
                generator=gen,
            ).images[0]
            elapsed = round(time.perf_counter() - t0, 3)
            peak_mib = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0
            img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
            img_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(img_path)
            ok, w_chk, h_chk, reason = validate_png_file(img_path)
            if not ok:
                raise RuntimeError(f"Output PNG validation failed: {reason}")
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "success",
                "capability": "text_to_image",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": repo_id,
                "model_revision": revision,
                "license": spec["license"],
                "prompt": t["prompt"],
                "seed": seed,
                "resolution": f"{w_chk}x{h_chk}",
                "steps": steps,
                "quantization": "fp16_low_cpu_mem_model_offload_vae_tiling",
                "safety_gate": spec["safety_gate"],
                "gpu_model": gpu_name,
                "peak_vram_mib": peak_mib,
                "generation_seconds": elapsed,
                "output_image": str(img_path.relative_to(out_dir)).replace("\\", "/"),
            })
            log(f"[{model_id}] Saved {t['id']} in {elapsed}s (peak={peak_mib} MiB).")
        except Exception as exc:
            log(f"[{model_id}] Failed {t['id']}: {exc}")
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "failed",
                "capability": "text_to_image",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": repo_id,
                "model_revision": revision,
                "error": str(exc)[:400],
            })

    del pipe
    cleanup_gpu()


def run_edit_instruct_pix2pix(
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> None:
    import torch
    from PIL import Image
    from diffusers import StableDiffusionInstructPix2PixPipeline

    model_id = "instruct-pix2pix"
    spec = MODEL_RESOURCE_SPECS[model_id]
    repo_id = spec["repo_id"]
    revision = PINNED_MODEL_REVISIONS[repo_id]
    gpu_name = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"
    base_img_path = make_synthetic_edit_base(out_dir / "inputs" / "edit_base_512.png", 512)
    base_img = Image.open(base_img_path).convert("RGB")
    pending = [t for t in tasks if f"{model_id}::{t['id']}" not in completed]
    if not pending:
        log(f"[{model_id}] All {len(tasks)} edit tasks verified on disk; skipping.")
        return

    log(f"[{model_id}] Loading {repo_id}@{revision[:12]} (safety_checker ENABLED, low_cpu_mem_usage=True)...")
    try:
        pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(
            repo_id,
            revision=revision,
            torch_dtype=torch.float16,
            low_cpu_mem_usage=True,
        )
        if hasattr(pipe, "enable_attention_slicing"):
            pipe.enable_attention_slicing()
        if torch.cuda.is_available():
            pipe.enable_model_cpu_offload()
    except Exception as exc:
        append_jsonl(jsonl_path, {
            "run_key": f"{model_id}::MODEL_LOAD",
            "timestamp": utc_now(),
            "status": "model_load_failed",
            "capability": "image_editing",
            "model_id": model_id,
            "repo_id": repo_id,
            "model_revision": revision,
            "error": str(exc)[:400],
        })
        raise

    for t in pending:
        run_key = f"{model_id}::{t['id']}"
        seed = int(t.get("seed", 2001))
        log(f"[{model_id}] Editing {t['id']} (seed={seed})...")
        gen = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()
        t0 = time.perf_counter()
        try:
            res = pipe(
                prompt=t["instruction"],
                image=base_img,
                num_inference_steps=20,
                image_guidance_scale=1.5,
                guidance_scale=7.0,
                generator=gen,
            )
            img = res.images[0]
            nsfw_flagged = bool(getattr(res, "nsfw_content_detected", [False])[0]) if getattr(res, "nsfw_content_detected", None) else False
            elapsed = round(time.perf_counter() - t0, 3)
            peak_mib = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0
            img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
            img_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(img_path)
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "success",
                "capability": "image_editing",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": repo_id,
                "model_revision": revision,
                "license": spec["license"],
                "prompt": t["instruction"],
                "seed": seed,
                "resolution": "512x512",
                "steps": 20,
                "quantization": "fp16_low_cpu_mem_model_offload",
                "safety_checker_enabled": True,
                "nsfw_flagged": nsfw_flagged,
                "gpu_model": gpu_name,
                "peak_vram_mib": peak_mib,
                "generation_seconds": elapsed,
                "output_image": str(img_path.relative_to(out_dir)).replace("\\", "/"),
            })
            log(f"[{model_id}] Saved {t['id']} in {elapsed}s (peak={peak_mib} MiB).")
        except Exception as exc:
            append_jsonl(jsonl_path, {
                "run_key": run_key, "timestamp": utc_now(), "status": "failed",
                "capability": "image_editing", "task_id": t["id"], "model_id": model_id, "error": str(exc)[:400],
            })

    del pipe
    cleanup_gpu()


def run_control_canny_sdxl(
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> None:
    import cv2
    import numpy as np
    import torch
    from PIL import Image
    from diffusers import ControlNetModel, StableDiffusionXLControlNetPipeline

    model_id = "controlnet-canny-sdxl"
    spec = MODEL_RESOURCE_SPECS[model_id]
    ctrl_repo = spec["repo_id"]
    base_repo = spec["base_repo_id"]
    ctrl_rev = PINNED_MODEL_REVISIONS[ctrl_repo]
    base_rev = PINNED_MODEL_REVISIONS[base_repo]
    gpu_name = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"
    base_img_path = make_synthetic_edit_base(out_dir / "inputs" / "control_ref_512.png", 512)
    arr = np.array(Image.open(base_img_path).convert("RGB"))
    edges = cv2.Canny(arr, 100, 200)
    canny_img = Image.fromarray(np.stack([edges] * 3, axis=-1)).resize((768, 768))
    canny_out = out_dir / "inputs" / "control_canny_768.png"
    canny_img.save(canny_out)

    pending = [t for t in tasks if f"{model_id}::{t['id']}" not in completed]
    if not pending:
        log(f"[{model_id}] All {len(tasks)} control tasks verified on disk; skipping.")
        return

    log(f"[{model_id}] Loading ControlNet {ctrl_repo}@{ctrl_rev[:12]} + SDXL@{base_rev[:12]} (low_cpu_mem_usage=True)...")
    try:
        controlnet = ControlNetModel.from_pretrained(
            ctrl_repo, revision=ctrl_rev, torch_dtype=torch.float16, use_safetensors=True, low_cpu_mem_usage=True
        )
        pipe = StableDiffusionXLControlNetPipeline.from_pretrained(
            base_repo, revision=base_rev, controlnet=controlnet, torch_dtype=torch.float16,
            variant="fp16", use_safetensors=True, low_cpu_mem_usage=True
        )
        if hasattr(pipe, "enable_attention_slicing"):
            pipe.enable_attention_slicing()
        pipe.enable_vae_tiling()
        if torch.cuda.is_available():
            pipe.enable_model_cpu_offload()
    except Exception as exc:
        append_jsonl(jsonl_path, {
            "run_key": f"{model_id}::MODEL_LOAD",
            "timestamp": utc_now(),
            "status": "model_load_failed",
            "capability": "reference_control",
            "model_id": model_id,
            "repo_id": ctrl_repo,
            "model_revision": ctrl_rev,
            "error": str(exc)[:400],
        })
        raise

    for t in pending:
        run_key = f"{model_id}::{t['id']}"
        seed = int(t.get("seed", 3001))
        log(f"[{model_id}] Running {t['id']} (768x768, seed={seed})...")
        gen = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()
        t0 = time.perf_counter()
        try:
            img = pipe(
                prompt=t["prompt"],
                image=canny_img,
                controlnet_conditioning_scale=0.65,
                num_inference_steps=20,
                width=768,
                height=768,
                generator=gen,
            ).images[0]
            elapsed = round(time.perf_counter() - t0, 3)
            peak_mib = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0
            img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
            img_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(img_path)
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "success",
                "capability": "reference_control",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": ctrl_repo,
                "model_revision": ctrl_rev,
                "base_model_revision": base_rev,
                "license": spec["license"],
                "prompt": t["prompt"],
                "seed": seed,
                "resolution": "768x768",
                "steps": 20,
                "quantization": "fp16_low_cpu_mem_model_offload_vae_tiling",
                "conditioning_image": str(canny_out.relative_to(out_dir)).replace("\\", "/"),
                "gpu_model": gpu_name,
                "peak_vram_mib": peak_mib,
                "generation_seconds": elapsed,
                "output_image": str(img_path.relative_to(out_dir)).replace("\\", "/"),
            })
            log(f"[{model_id}] Saved {t['id']} in {elapsed}s (peak={peak_mib} MiB).")
        except Exception as exc:
            append_jsonl(jsonl_path, {
                "run_key": run_key, "timestamp": utc_now(), "status": "failed",
                "capability": "reference_control", "task_id": t["id"], "model_id": model_id, "error": str(exc)[:400],
            })

    del pipe, controlnet
    cleanup_gpu()


def run_enhance_lanczos(
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> None:
    """Conventional CPU Lanczos interpolation & unsharp-mask reference (honestly labeled as non-neural)."""
    from PIL import Image, ImageFilter

    model_id = "enhance-lanczos-baseline"
    base_low = make_synthetic_edit_base(out_dir / "inputs" / "enhance_lowres_256.png", 256)
    for t in tasks:
        run_key = f"{model_id}::{t['id']}"
        if run_key in completed:
            continue
        op = t.get("operation", "upscale_2x")
        target_dim = 1024 if op == "upscale_4x" else 512
        t0 = time.perf_counter()
        im = Image.open(base_low).convert("RGB")
        up = im.resize((target_dim, target_dim), Image.Resampling.LANCZOS).filter(
            ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=2)
        )
        elapsed = round(time.perf_counter() - t0, 4)
        img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
        img_path.parent.mkdir(parents=True, exist_ok=True)
        up.save(img_path)
        append_jsonl(jsonl_path, {
            "run_key": run_key,
            "timestamp": utc_now(),
            "status": "success",
            "capability": "enhancement",
            "task_id": t["id"],
            "operation": op,
            "model_id": model_id,
            "repo_id": "local_pillow_lanczos_reference",
            "model_revision": "pillow_deterministic",
            "license": "HPND (Pillow)",
            "prompt": t["description"],
            "seed": 0,
            "resolution": f"256x256->{target_dim}x{target_dim}",
            "steps": 1,
            "quantization": "cpu_interpolation_baseline_not_neural_sr",
            "gpu_model": "CPU",
            "peak_vram_mib": 0.0,
            "generation_seconds": elapsed,
            "output_image": str(img_path.relative_to(out_dir)).replace("\\", "/"),
        })
        log(f"[{model_id}] Saved {t['id']} (256->{target_dim}) in {elapsed}s.")


def main() -> None:
    parser = argparse.ArgumentParser(description="XIRA Vision Single-Model Hardened T4 Benchmark Runner")
    parser.add_argument("--benchmarks-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--mode", choices=["smoke", "full"], default="smoke")
    parser.add_argument(
        "--model",
        choices=sorted(MODEL_RESOURCE_SPECS.keys()),
        default="sdxl-turbo",
        help="Explicit single model to execute in this isolated subprocess",
    )
    parser.add_argument("--max-tasks", type=int, default=None, help="Optional explicit task bound (recorded honestly)")
    parser.add_argument("--dry-run", action="store_true", help="CPU-only validation without downloading/loading models")
    parser.add_argument("--rebuild-summary-only", action="store_true", help="Regenerate complete contact sheet & rubric from existing verified outputs")
    args = parser.parse_args()

    bench = load_json(args.benchmarks_dir / "frozen_75_tasks.json")
    smoke = load_json(args.benchmarks_dir / "dev_smoke_tasks.json")
    assert len(bench["text_to_image"]) == 40
    assert len(bench["image_editing"]) == 15
    assert len(bench["reference_control"]) == 10
    assert len(bench["enhancement"]) == 10

    args.output_dir.mkdir(parents=True, exist_ok=True)
    jsonl_path = args.output_dir / "experiment_metrics.jsonl"

    if args.rebuild_summary_only:
        try:
            rebuild_complete_contact_sheet(jsonl_path, args.output_dir, args.output_dir / "contact_sheet.png")
        except ImportError:
            log("Pillow not installed in this CPU environment; skipping contact sheet PNG generation.")
        row_count = write_human_rubric_csv(jsonl_path, args.output_dir, args.output_dir / "human_review_rubric.csv")
        log(f"Rebuilt rubric ({row_count} verified outputs) from {jsonl_path}")
        return

    tasks, coverage = select_tasks_for_model(args.model, args.mode, bench, smoke, args.max_tasks)
    spec = MODEL_RESOURCE_SPECS[args.model]

    if args.dry_run:
        print(json.dumps({
            "dry_run": True,
            "model": args.model,
            "implemented": spec["implemented"],
            "pinned_revision": PINNED_MODEL_REVISIONS.get(spec["repo_id"], "deterministic_cpu"),
            "coverage": coverage,
            "frozen_total_tasks": 75,
            "dev_smoke_tasks": len(smoke["text_to_image"]),
            "python": platform.python_version(),
        }, indent=2))
        return

    if not spec["implemented"]:
        status_doc = derive_stage_status(args.model, [t["id"] for t in tasks], jsonl_path, args.output_dir)
        (args.output_dir / f"stage_status_{args.model}.json").write_text(json.dumps(status_doc, indent=2), encoding="utf-8")
        log(f"[{args.model}] UNSUPPORTED: {spec.get('unsupported_reason')}")
        return

    completed = load_verified_completed_keys(jsonl_path, args.output_dir)

    if args.model in ("sdxl-turbo", "sdxl-base-1.0"):
        run_single_t2i_model(args.model, tasks, args.output_dir, jsonl_path, completed)
    elif args.model == "instruct-pix2pix":
        run_edit_instruct_pix2pix(tasks, args.output_dir, jsonl_path, completed)
    elif args.model == "controlnet-canny-sdxl":
        run_control_canny_sdxl(tasks, args.output_dir, jsonl_path, completed)
    elif args.model == "enhance-lanczos-baseline":
        run_enhance_lanczos(tasks, args.output_dir, jsonl_path, completed)

    status_doc = derive_stage_status(args.model, [t["id"] for t in tasks], jsonl_path, args.output_dir, subprocess_exit_code=0)
    status_doc["coverage"] = coverage
    (args.output_dir / f"stage_status_{args.model}.json").write_text(json.dumps(status_doc, indent=2), encoding="utf-8")
    try:
        rebuild_complete_contact_sheet(jsonl_path, args.output_dir, args.output_dir / "contact_sheet.png")
    except ImportError:
        pass
    write_human_rubric_csv(jsonl_path, args.output_dir, args.output_dir / "human_review_rubric.csv")
    log(f"[{args.model}] Done -> status={status_doc['status']} ({status_doc['verified_completed_tasks']}/{status_doc['expected_tasks']}).")


if __name__ == "__main__":
    main()

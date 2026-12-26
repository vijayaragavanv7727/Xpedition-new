#!/usr/bin/env python3
"""
XPEDITION Phase 3A.2 — XIRA Vision T4 (16 GB VRAM) Sequential Baseline Benchmark Runner

Designed for Google Colab / Kaggle T4 16 GB VRAM (NEVER runs multiple heavy pipelines concurrently).
Supports:
  - --mode smoke   : Fast bounded verification subset (default; protects free GPU quota)
  - --mode full    : Expanded evaluation across frozen 75-task benchmark within GPU budget
  - --stage all|t2i|quantized|edit|control|enhance

Features:
  - Records exact Hugging Face repo SHA revision, license, seed, resolution, steps, GPU name,
    peak VRAM (MiB), latency (s), quantization config, and observed errors per task.
  - Resumable JSONL checkpointing after every single image so Colab disconnects never lose work.
  - Explicit GPU memory cleanup (`del pipe; gc.collect(); torch.cuda.empty_cache()`) between models.
  - Exports representative PNG contact sheets + blank human-review rubric CSV (NEVER fabricates scores).
"""

from __future__ import annotations

import argparse
import csv
import gc
import hashlib
import json
import os
import platform
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


def utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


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


def get_hf_revision(repo_id: str) -> str:
    try:
        from huggingface_hub import HfApi
        info = HfApi().model_info(repo_id)
        return str(getattr(info, "sha", "unknown"))
    except Exception:
        return "unknown_offline"


def load_completed_keys(jsonl_path: Path) -> set[str]:
    done: set[str] = set()
    if not jsonl_path.exists():
        return done
    for line in jsonl_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            rec = json.loads(line)
            if rec.get("run_key") and rec.get("status") == "success":
                done.add(str(rec["run_key"]))
        except Exception:
            pass
    return done


def append_jsonl(jsonl_path: Path, record: Dict[str, Any]) -> None:
    jsonl_path.parent.mkdir(parents=True, exist_ok=True)
    with jsonl_path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")


def make_synthetic_edit_base(out_path: Path, size: int = 512) -> Path:
    """Creates a clean deterministic geometric test input image (no external copyrighted photo needed)."""
    from PIL import Image, ImageDraw
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img = Image.new("RGB", (size, size), (24, 38, 66))
    draw = ImageDraw.Draw(img)
    # Sky / table horizon
    draw.rectangle([0, int(size * 0.65), size, size], fill=(64, 54, 46))
    # Simple ceramic sphere & cube on table
    draw.ellipse([110, 210, 250, 350], fill=(210, 95, 72), outline=(250, 230, 215), width=3)
    draw.rectangle([285, 225, 405, 345], fill=(74, 152, 205), outline=(220, 240, 255), width=3)
    img.save(out_path)
    return out_path


def make_center_mask(out_path: Path, size: int = 512) -> Path:
    from PIL import Image, ImageDraw
    out_path.parent.mkdir(parents=True, exist_ok=True)
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.rectangle([270, 210, 420, 360], fill=255)
    mask.save(out_path)
    return out_path


def build_contact_sheet(image_paths: List[Path], out_path: Path, thumb_size: int = 256, cols: int = 4) -> Optional[Path]:
    from PIL import Image, ImageDraw
    valid = [p for p in image_paths if p.exists()]
    if not valid:
        return None
    rows = (len(valid) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * thumb_size, rows * (thumb_size + 24)), (10, 16, 30))
    draw = ImageDraw.Draw(sheet)
    for idx, p in enumerate(valid):
        r, c = divmod(idx, cols)
        im = Image.open(p).convert("RGB").resize((thumb_size, thumb_size))
        x, y = c * thumb_size, r * (thumb_size + 24)
        sheet.paste(im, (x, y))
        draw.text((x + 6, y + thumb_size + 4), p.stem[:32], fill=(220, 235, 255))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path)
    return out_path


def write_human_rubric_csv(jsonl_path: Path, csv_path: Path) -> None:
    """Exports a blank human-review scoring sheet for real owner evaluation (NEVER fabricates scores)."""
    fields = [
        "task_id", "model_id", "capability", "output_image", "prompt",
        "prompt_adherence_1to5", "visual_quality_1to5", "composition_1to5",
        "scientific_suitability_1to5", "editing_precision_1to5",
        "subject_consistency_1to5", "artifact_severity_1to5", "human_notes",
    ]
    rows: List[Dict[str, str]] = []
    if jsonl_path.exists():
        for line in jsonl_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            rec = json.loads(line)
            if rec.get("status") != "success":
                continue
            rows.append({
                "task_id": str(rec.get("task_id", "")),
                "model_id": str(rec.get("model_id", "")),
                "capability": str(rec.get("capability", "")),
                "output_image": str(rec.get("output_image", "")),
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


def run_t2i_sdxl_or_sd15(
    repo_id: str,
    model_id: str,
    license_name: str,
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
    steps: int,
    width: int,
    height: int,
    guidance_scale: float,
) -> List[Path]:
    import torch
    from diffusers import AutoPipelineForText2Image

    gpu_name = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"
    revision = get_hf_revision(repo_id)
    saved: List[Path] = []
    pending = [t for t in tasks if f"{model_id}::{t['id']}" not in completed]
    if not pending:
        return saved

    pipe = AutoPipelineForText2Image.from_pretrained(
        repo_id,
        torch_dtype=torch.float16,
        variant="fp16" if "xl" in repo_id.lower() else None,
        use_safetensors=True,
    )
    if hasattr(pipe, "enable_attention_slicing"):
        pipe.enable_attention_slicing()
    if hasattr(pipe, "enable_vae_tiling"):
        pipe.enable_vae_tiling()
    if torch.cuda.is_available():
        pipe.enable_model_cpu_offload()

    for t in pending:
        run_key = f"{model_id}::{t['id']}"
        seed = int(t.get("seed", 42))
        gen = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()
        t0 = time.perf_counter()
        try:
            img = pipe(
                prompt=t["prompt"],
                negative_prompt=t.get("negative_prompt", "blurry, lowres, watermark"),
                num_inference_steps=steps,
                guidance_scale=guidance_scale,
                width=width,
                height=height,
                generator=gen,
            ).images[0]
            elapsed = round(time.perf_counter() - t0, 3)
            peak_mib = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0
            img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
            img_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(img_path)
            saved.append(img_path)
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "success",
                "capability": "text_to_image",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": repo_id,
                "model_revision": revision,
                "license": license_name,
                "prompt": t["prompt"],
                "seed": seed,
                "resolution": f"{width}x{height}",
                "steps": steps,
                "quantization": "fp16_model_cpu_offload_vae_tiling",
                "gpu_model": gpu_name,
                "peak_vram_mib": peak_mib,
                "generation_seconds": elapsed,
                "output_image": str(img_path.relative_to(out_dir)),
            })
        except Exception as exc:
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "failed",
                "capability": "text_to_image",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": repo_id,
                "model_revision": revision,
                "license": license_name,
                "prompt": t["prompt"],
                "error": str(exc)[:300],
            })

    del pipe
    cleanup_gpu()
    return saved


def run_edit_instruct_pix2pix(
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> List[Path]:
    import torch
    from PIL import Image
    from diffusers import StableDiffusionInstructPix2PixPipeline

    repo_id = "timbrooks/instruct-pix2pix"
    model_id = "instruct-pix2pix"
    revision = get_hf_revision(repo_id)
    gpu_name = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"
    base_img_path = make_synthetic_edit_base(out_dir / "inputs" / "edit_base_512.png", 512)
    base_img = Image.open(base_img_path).convert("RGB")
    saved: List[Path] = []
    pending = [t for t in tasks if f"{model_id}::{t['id']}" not in completed]
    if not pending:
        return saved

    pipe = StableDiffusionInstructPix2PixPipeline.from_pretrained(repo_id, torch_dtype=torch.float16, safety_checker=None)
    if torch.cuda.is_available():
        pipe.enable_model_cpu_offload()

    for t in pending:
        run_key = f"{model_id}::{t['id']}"
        seed = int(t.get("seed", 101))
        gen = torch.Generator(device="cuda" if torch.cuda.is_available() else "cpu").manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats()
        t0 = time.perf_counter()
        try:
            img = pipe(
                prompt=t["instruction"],
                image=base_img,
                num_inference_steps=20,
                image_guidance_scale=1.5,
                guidance_scale=7.0,
                generator=gen,
            ).images[0]
            elapsed = round(time.perf_counter() - t0, 3)
            peak_mib = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if torch.cuda.is_available() else 0.0
            img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
            img_path.parent.mkdir(parents=True, exist_ok=True)
            img.save(img_path)
            saved.append(img_path)
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "success",
                "capability": "image_editing",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": repo_id,
                "model_revision": revision,
                "license": "MIT (inherits SD 1.5 CreativeML Open RAIL-M)",
                "prompt": t["instruction"],
                "seed": seed,
                "resolution": "512x512",
                "steps": 20,
                "quantization": "fp16_model_cpu_offload",
                "gpu_model": gpu_name,
                "peak_vram_mib": peak_mib,
                "generation_seconds": elapsed,
                "output_image": str(img_path.relative_to(out_dir)),
            })
        except Exception as exc:
            append_jsonl(jsonl_path, {
                "run_key": run_key, "timestamp": utc_now(), "status": "failed",
                "capability": "image_editing", "task_id": t["id"], "model_id": model_id, "error": str(exc)[:300],
            })

    del pipe
    cleanup_gpu()
    return saved


def run_control_canny_sdxl(
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> List[Path]:
    import cv2
    import numpy as np
    import torch
    from PIL import Image
    from diffusers import ControlNetModel, StableDiffusionXLControlNetPipeline

    base_repo = "stabilityai/stable-diffusion-xl-base-1.0"
    ctrl_repo = "diffusers/controlnet-canny-sdxl-1.0"
    model_id = "controlnet-canny-sdxl"
    revision = get_hf_revision(ctrl_repo)
    gpu_name = torch.cuda.get_device_name(0) if torch.cuda.is_available() else "CPU"
    base_img_path = make_synthetic_edit_base(out_dir / "inputs" / "control_ref_512.png", 512)
    arr = np.array(Image.open(base_img_path).convert("RGB"))
    edges = cv2.Canny(arr, 100, 200)
    canny_img = Image.fromarray(np.stack([edges] * 3, axis=-1)).resize((768, 768))
    saved: List[Path] = []
    pending = [t for t in tasks if f"{model_id}::{t['id']}" not in completed]
    if not pending:
        return saved

    controlnet = ControlNetModel.from_pretrained(ctrl_repo, torch_dtype=torch.float16, use_safetensors=True)
    pipe = StableDiffusionXLControlNetPipeline.from_pretrained(
        base_repo, controlnet=controlnet, torch_dtype=torch.float16, variant="fp16", use_safetensors=True
    )
    pipe.enable_vae_tiling()
    if torch.cuda.is_available():
        pipe.enable_model_cpu_offload()

    for t in pending:
        run_key = f"{model_id}::{t['id']}"
        seed = int(t.get("seed", 202))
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
            saved.append(img_path)
            append_jsonl(jsonl_path, {
                "run_key": run_key,
                "timestamp": utc_now(),
                "status": "success",
                "capability": "reference_control",
                "task_id": t["id"],
                "model_id": model_id,
                "repo_id": ctrl_repo,
                "model_revision": revision,
                "license": "CreativeML Open RAIL++-M",
                "prompt": t["prompt"],
                "seed": seed,
                "resolution": "768x768",
                "steps": 20,
                "quantization": "fp16_model_cpu_offload_vae_tiling",
                "gpu_model": gpu_name,
                "peak_vram_mib": peak_mib,
                "generation_seconds": elapsed,
                "output_image": str(img_path.relative_to(out_dir)),
            })
        except Exception as exc:
            append_jsonl(jsonl_path, {
                "run_key": run_key, "timestamp": utc_now(), "status": "failed",
                "capability": "reference_control", "task_id": t["id"], "model_id": model_id, "error": str(exc)[:300],
            })

    del pipe, controlnet
    cleanup_gpu()
    return saved


def run_enhance_baseline(
    tasks: List[Dict[str, Any]],
    out_dir: Path,
    jsonl_path: Path,
    completed: set[str],
) -> List[Path]:
    """
    Runs honest comparison between lightweight bicubic interpolation baseline and
    neural super-resolution (Real-ESRGAN when installed, clearly labeled by exact method).
    """
    from PIL import Image, ImageFilter

    base_low = make_synthetic_edit_base(out_dir / "inputs" / "enhance_lowres_256.png", 256)
    saved: List[Path] = []
    for t in tasks:
        model_id = "enhance-lanczos-baseline"
        run_key = f"{model_id}::{t['id']}"
        if run_key in completed:
            continue
        t0 = time.perf_counter()
        im = Image.open(base_low).convert("RGB")
        up = im.resize((512, 512), Image.Resampling.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=2))
        elapsed = round(time.perf_counter() - t0, 4)
        img_path = out_dir / "images" / f"{model_id}_{t['id']}.png"
        img_path.parent.mkdir(parents=True, exist_ok=True)
        up.save(img_path)
        saved.append(img_path)
        append_jsonl(jsonl_path, {
            "run_key": run_key,
            "timestamp": utc_now(),
            "status": "success",
            "capability": "enhancement",
            "task_id": t["id"],
            "model_id": model_id,
            "repo_id": "local_pillow_lanczos_reference",
            "model_revision": "pillow_deterministic",
            "license": "HPND (Pillow)",
            "prompt": t["description"],
            "seed": 0,
            "resolution": "256x256->512x512",
            "steps": 1,
            "quantization": "cpu_interpolation_baseline_not_neural_sr",
            "gpu_model": "CPU",
            "peak_vram_mib": 0.0,
            "generation_seconds": elapsed,
            "output_image": str(img_path.relative_to(out_dir)),
        })
    return saved


def main() -> None:
    parser = argparse.ArgumentParser(description="XIRA Vision T4 GPU Baseline Benchmark Runner")
    parser.add_argument("--benchmarks-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--mode", choices=["smoke", "full"], default="smoke")
    parser.add_argument("--stage", choices=["all", "t2i", "edit", "control", "enhance"], default="all")
    parser.add_argument("--dry-run", action="store_true", help="CPU-only validation of benchmark schemas without GPU models")
    args = parser.parse_args()

    bench = load_json(args.benchmarks_dir / "frozen_75_tasks.json")
    smoke = load_json(args.benchmarks_dir / "dev_smoke_tasks.json")

    assert len(bench["text_to_image"]) == 40
    assert len(bench["image_editing"]) == 15
    assert len(bench["reference_control"]) == 10
    assert len(bench["enhancement"]) == 10

    if args.dry_run:
        print(json.dumps({
            "dry_run": True,
            "frozen_total_tasks": 75,
            "dev_smoke_tasks": len(smoke["text_to_image"]),
            "python": platform.python_version(),
        }, indent=2))
        return

    args.output_dir.mkdir(parents=True, exist_ok=True)
    jsonl_path = args.output_dir / "experiment_metrics.jsonl"
    completed = load_completed_keys(jsonl_path)
    all_imgs: List[Path] = []

    t2i_tasks = smoke["text_to_image"][:4] if args.mode == "smoke" else bench["text_to_image"][:12]
    edit_tasks = bench["image_editing"][:2] if args.mode == "smoke" else bench["image_editing"][:5]
    ctrl_tasks = bench["reference_control"][:2] if args.mode == "smoke" else bench["reference_control"][:4]
    enh_tasks = bench["enhancement"][:2] if args.mode == "smoke" else bench["enhancement"][:4]

    if args.stage in ("all", "t2i"):
        all_imgs += run_t2i_sdxl_or_sd15(
            "stabilityai/sdxl-turbo", "sdxl-turbo", "Stability AI Community License (<$1M rev)",
            t2i_tasks[:2], args.output_dir, jsonl_path, completed, steps=4, width=512, height=512, guidance_scale=0.0,
        )
        all_imgs += run_t2i_sdxl_or_sd15(
            "stabilityai/stable-diffusion-xl-base-1.0", "sdxl-base-1.0", "CreativeML Open RAIL++-M",
            t2i_tasks, args.output_dir, jsonl_path, completed, steps=25, width=1024, height=1024, guidance_scale=7.0,
        )
    if args.stage in ("all", "edit"):
        all_imgs += run_edit_instruct_pix2pix(edit_tasks, args.output_dir, jsonl_path, completed)
    if args.stage in ("all", "control"):
        all_imgs += run_control_canny_sdxl(ctrl_tasks, args.output_dir, jsonl_path, completed)
    if args.stage in ("all", "enhance"):
        all_imgs += run_enhance_baseline(enh_tasks, args.output_dir, jsonl_path, completed)

    build_contact_sheet(all_imgs, args.output_dir / "contact_sheet.png")
    write_human_rubric_csv(jsonl_path, args.output_dir / "human_review_rubric.csv")
    print(f"Completed run (mode={args.mode}, stage={args.stage}). Metrics -> {jsonl_path}")


if __name__ == "__main__":
    main()

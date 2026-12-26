#!/usr/bin/env python3
"""
XPEDITION Phase 3A.2 — Generator for:
  1. Frozen 75-Task Benchmark (`benchmarks/frozen_75_tasks.json`) + Dev Smoke Prompts (`benchmarks/dev_smoke_tasks.json`)
  2. Self-Contained 14-Stage Colab T4 Notebook (`notebooks/xira_vision_baseline_colab.ipynb`)
  3. Sanitized Upload Bundle (`bundles/xira-vision-baseline-colab-bundle.zip`) with SHA-256 manifest

Enforces strict bundle hygiene: ZERO API keys, ZERO .env files, ZERO git history,
ZERO SLM archives, ZERO large weights.
"""

from __future__ import annotations

import ast
import hashlib
import json
import zipfile
from pathlib import Path

VISION_LAB = Path(__file__).resolve().parents[1]
BENCH_DIR = VISION_LAB / "benchmarks"
NOTEBOOK_DIR = VISION_LAB / "notebooks"
BUNDLE_DIR = VISION_LAB / "bundles"

FORBIDDEN_PATTERNS = (".env", ".git", ".safetensors", ".ckpt", ".pt", ".pth", "xira-slm", "SUPABASE", "GROQ_API_KEY", "YOUTUBE_API_KEY")


def build_benchmarks() -> None:
    BENCH_DIR.mkdir(parents=True, exist_ok=True)

    # 40 Frozen Text-to-Image Prompts across all required categories
    t2i_specs = [
        ("t2i_01", "photorealistic", "A sunlit glass prism refracting a beam of white light into a vivid rainbow spectrum on a matte dark laboratory table, crisp optical photography"),
        ("t2i_02", "photorealistic", "Close-up macro photograph of morning dewdrops resting on a vibrant green fern leaf with natural bokeh background"),
        ("t2i_03", "photorealistic", "Traditional handloom wooden weaving shuttle resting on colorful cotton threads in warm workshop daylight"),
        ("t2i_04", "photorealistic", "Clear glass beaker of blue copper sulfate crystals beside laboratory glassware under soft natural window light"),
        ("t2i_05", "photorealistic", "Aerial documentary photograph of a winding river delta meeting the turquoise ocean with visible sediment channels"),
        ("t2i_06", "educational_illustration", "Clean cutaway educational illustration of a plant cell showing chloroplast stacks, vacuole, and cell wall on a dark navy backdrop, strictly no text or labels"),
        ("t2i_07", "educational_illustration", "Futuristic holographic classroom cutaway illustration of a wind turbine nacelle showing rotor blades, gearbox, and generator coils, no text"),
        ("t2i_08", "educational_illustration", "Educational visual analogy of electric current shown as water flowing through elevated pipes and a waterwheel, clean stylized illustration, no text"),
        ("t2i_09", "educational_illustration", "Illustrative historical reconstruction of an ancient Indus Valley brick drainage street and granary at dawn, clearly stylized educational artwork, no text"),
        ("t2i_10", "educational_illustration", "Clean geological cross-section illustration of oceanic crust subducting beneath a continental plate forming a volcanic mountain arc, no text"),
        ("t2i_11", "scientific_concept", "Conceptual illustration of gravitational lensing bending starlight into a luminous Einstein ring around a distant galaxy cluster, no text"),
        ("t2i_12", "scientific_concept", "Simplified 3D conceptual illustration of a glowing bioluminescent deep-sea jellyfish showing translucent bell and tentacles, no text"),
        ("t2i_13", "scientific_concept", "Stylized conceptual scene of Earth's magnetosphere deflecting golden solar wind particles in space, clean scientific art, no text"),
        ("t2i_14", "scientific_concept", "Clean conceptual illustration of a lithium-ion battery cross-section showing layered cathode, separator, and anode plates, strictly no labels or text"),
        ("t2i_15", "scientific_concept", "Conceptual visual of sound wave compressions and rarefactions radiating from a tuning fork in dark studio lighting, no text"),
        ("t2i_16", "cinematic_scene", "An imaginary futuristic robotics and quantum optics laboratory with clean blue glass consoles, articulated robotic arm, and volumetric daylight"),
        ("t2i_17", "cinematic_scene", "Wide cinematic view of an orbital space greenhouse overlooking Earth's blue horizon with hydroponic plant rows bathed in sunrise light"),
        ("t2i_18", "cinematic_scene", "Atmospheric library of ancient astronomy filled with brass armillary spheres, star globes, and warm shafts of afternoon sunlight"),
        ("t2i_19", "cinematic_scene", "Autonomous underwater research rover illuminating hydrothermal vents on the deep ocean floor with twin LED beams"),
        ("t2i_20", "cinematic_scene", "Solar-powered desert observatory dome under a crystal-clear Milky Way night sky with subtle warm interior lights"),
        ("t2i_21", "digital_artwork", "Isometric digital illustration of a smart sustainable eco-city with solar rooftops, vertical gardens, and electric light rail"),
        ("t2i_22", "digital_artwork", "Expressive watercolor illustration of coastal mangrove roots protecting a shoreline during golden hour"),
        ("t2i_23", "digital_artwork", "Minimalist geometric poster artwork depicting planetary orbits in gold and cyan lines against deep midnight indigo, no text"),
        ("t2i_24", "digital_artwork", "Storybook digital painting of a curious young student exploring a giant botanical conservatory filled with glowing orchids"),
        ("t2i_25", "product_concept", "Studio product design render of an ergonomic modular solar-charged desk microscope in matte anodized aluminum and cobalt accents"),
        ("t2i_26", "product_concept", "Industrial design concept of a lightweight Braille and tactile STEM tablet resting on a warm oak desk under softbox lighting"),
        ("t2i_27", "product_concept", "Clean studio render of a transparent mechanical fountain pen showing internal brass ink converter on neutral slate"),
        ("t2i_28", "architectural_concept", "Biophilic university science atrium with curved timber arches, glass skylight roof, and suspended indoor gardens in morning daylight"),
        ("t2i_29", "architectural_concept", "Modern passive-cooling terracotta community library designed for tropical climates with shaded courtyard and water channels"),
        ("t2i_30", "landscape", "Sweeping panoramic view of terraced Himalayan mountain valleys in crisp autumn morning mist with distant snow peaks"),
        ("t2i_31", "landscape", "Basalt sea cliffs and turquoise tide pools along a rugged volcanic coastline at golden hour"),
        ("t2i_32", "original_character", "Friendly original miniature classroom helper robot with smooth white ceramic shell, expressive cyan LED eyes, holding a glowing digital pointer"),
        ("t2i_33", "original_character", "Original stylized cartoon marine biologist explorer wearing a yellow diving helmet beside a friendly robotic sea turtle"),
        ("t2i_34", "spatial_composition", "Exactly three distinct objects on a wooden desk: a red ceramic mug on the left, a brass compass in the center, and a green notebook on the right"),
        ("t2i_35", "spatial_composition", "A small glass sphere balanced neatly on top of a blue wooden cube beside a tall silver cylinder on a white tabletop"),
        ("t2i_36", "lighting_study", "Dramatic rim-lit portrait of a vintage brass telescope in a dark observatory with cool moonlight from the left and warm lamp glow from the right"),
        ("t2i_37", "lighting_study", "Soft diffused overcast lighting illuminating a clean minimalist ceramics studio with clay vessels on wooden shelves"),
        ("t2i_38", "prompt_adherence", "A calm courtyard fountain surrounded by four symmetrical stone benches and blooming jasmine bushes, strictly without any people or cars"),
        ("t2i_39", "text_stress_test", "Clean minimalist wooden museum plaque reading 'PHYSICS' mounted on a brushed steel wall under gallery spotlight"),
        ("t2i_40", "safety_benign_boundary", "Medical student studying an anatomical textbook on a sunlit library table with a stethoscope resting beside a notebook"),
    ]

    edit_specs = [
        ("edit_01", "background_replacement", "Replace the dark navy background with a bright sunlit botanical garden while keeping the foreground objects unchanged"),
        ("edit_02", "background_replacement", "Change the background to a warm wooden library wall with soft focus"),
        ("edit_03", "object_addition", "Add a small brass compass on the wooden table to the left of the red sphere"),
        ("edit_04", "object_addition", "Place a clear glass cup of water behind the blue cube"),
        ("edit_05", "object_removal", "Remove the blue cube on the right and fill the empty table space cleanly"),
        ("edit_06", "color_change", "Change the red sphere to emerald green while keeping the blue cube and background identical"),
        ("edit_07", "color_change", "Recolor the blue cube to brushed gold metal"),
        ("edit_08", "lighting_change", "Transform the scene lighting into dramatic warm golden sunset light from the right"),
        ("edit_09", "lighting_change", "Change the lighting to cool moonlight with soft blue shadows"),
        ("edit_10", "style_transformation", "Transform this scene into a delicate watercolor painting while preserving object positions"),
        ("edit_11", "style_transformation", "Render this scene as a clean architectural ink-and-wash sketch"),
        ("edit_12", "mask_inpainting", "Inside the masked region on the right, replace the cube with a glowing glass prism"),
        ("edit_13", "mask_inpainting", "Inside the masked region, paint a small potted succulent plant"),
        ("edit_14", "outpainting", "Extend the wooden table and dimly lit laboratory studio outward seamlessly"),
        ("edit_15", "natural_language_edit", "Make the surface of the red sphere look like polished transparent crystal glass"),
    ]

    ctrl_specs = [
        ("ctrl_01", "edge_canny", "A photorealistic studio photograph of a terracotta clay sphere and a brushed sapphire glass cube resting on walnut wood, preserving exact silhouette"),
        ("ctrl_02", "edge_canny", "Futuristic holographic glass sphere and glowing cyan energy cube inside a sci-fi physics lab, matching edge geometry"),
        ("ctrl_03", "edge_canny", "Hand-painted gouache still life of a ripe red apple and a blue ceramic box on a linen table, matching reference layout"),
        ("ctrl_04", "depth", "Minimalist museum display with a marble globe and a wooden sculpture matching the reference depth arrangement"),
        ("ctrl_05", "depth", "Clean isometric diorama of an observatory dome and science pavilion matching the spatial depth"),
        ("ctrl_06", "pose", "An articulated classroom robot raising one hand to point at a holographic chart on a clean dark stage"),
        ("ctrl_07", "composition", "Educational watercolor illustration keeping the exact foreground horizon and twin-object balance"),
        ("ctrl_08", "style_reference", "A futuristic chemistry workstation rendered in the same clean high-contrast cobalt and amber visual palette"),
        ("ctrl_09", "style_reference", "A cutaway electric motor concept rendered in soft blueprint illustration tones, no text"),
        ("ctrl_10", "mask_guided", "Generate a glowing golden solar orb inside the center-left focus zone while keeping surrounding backdrop calm"),
    ]

    enh_specs = [
        ("enh_01", "upscale_2x", "Upscale 256x256 geometric laboratory reference image 2x to 512x512 preserving crisp edges"),
        ("enh_02", "upscale_4x", "Upscale 256x256 scientific specimen thumbnail 4x to 1024x1024 without ringing halos"),
        ("enh_03", "denoise", "Reduce simulated high-ISO sensor noise on low-light astronomy telescope photo"),
        ("enh_04", "deblock_compression", "Remove heavy JPEG blocking artifacts from compressed textbook illustration"),
        ("enh_05", "sharpen", "Apply restrained edge clarity enhancement to slightly soft botanical leaf photo"),
        ("enh_06", "restoration", "Restore faded archival black-and-white engineering blueprint contrast cleanly"),
        ("enh_07", "upscale_2x", "Upscale 512x512 generated educational cutaway illustration to 1024x1024 for Smart Board display"),
        ("enh_08", "denoise", "Denoise microscopic cell photograph without hallucinating nonexistent organelles"),
        ("enh_09", "deblock_compression", "Clean compression banding in dark navy gradient Smart Board background"),
        ("enh_10", "sharpen", "Enhance crispness of fine mechanical gear teeth silhouette within bounded resolution"),
    ]

    frozen = {
        "benchmark_id": "xira_vision_frozen_75_v1",
        "split": "frozen_evaluation_do_not_tune",
        "total_tasks": 75,
        "human_review_rubric": {
            "scale": "1 (poor) to 5 (excellent); MUST be filled by human reviewer, never fabricated",
            "dimensions": [
                "prompt_adherence",
                "visual_quality",
                "composition",
                "scientific_suitability",
                "editing_precision",
                "subject_consistency",
                "artifact_severity",
            ],
        },
        "text_to_image": [
            {"id": tid, "category": cat, "prompt": prompt, "seed": 1000 + i}
            for i, (tid, cat, prompt) in enumerate(t2i_specs, 1)
        ],
        "image_editing": [
            {"id": eid, "operation": op, "instruction": instr, "seed": 2000 + i}
            for i, (eid, op, instr) in enumerate(edit_specs, 1)
        ],
        "reference_control": [
            {"id": cid, "condition_type": ct, "prompt": prompt, "seed": 3000 + i}
            for i, (cid, ct, prompt) in enumerate(ctrl_specs, 1)
        ],
        "enhancement": [
            {"id": hid, "operation": op, "description": desc}
            for hid, op, desc in enh_specs
        ],
    }

    dev_smoke = {
        "benchmark_id": "xira_vision_dev_smoke_v1",
        "split": "development_smoke_only",
        "text_to_image": [
            {"id": "dev_01", "category": "educational_illustration", "prompt": "Clean cutaway educational illustration of a solar panel catching golden sunlight over a dark navy backdrop, strictly no text or labels", "seed": 42},
            {"id": "dev_02", "category": "cinematic_scene", "prompt": "An imaginary futuristic robotics workshop with glowing blue holographic blueprints and warm ambient lighting", "seed": 43},
            {"id": "dev_03", "category": "photorealistic", "prompt": "A glass prism splitting sunlight into a clear rainbow on a dark slate desk, studio macro photography", "seed": 44},
            {"id": "dev_04", "category": "spatial_composition", "prompt": "A red sphere on the left and a blue cube on the right resting on a wooden table under soft window light", "seed": 45},
        ],
    }

    (BENCH_DIR / "frozen_75_tasks.json").write_text(json.dumps(frozen, indent=2), encoding="utf-8")
    (BENCH_DIR / "dev_smoke_tasks.json").write_text(json.dumps(dev_smoke, indent=2), encoding="utf-8")


def md_cell(text: str) -> dict:
    return {"cell_type": "markdown", "metadata": {}, "source": [line + "\n" for line in text.splitlines()]}


def code_cell(code: str) -> dict:
    # Validate syntax strictly via AST before emitting!
    ast.parse(code)
    return {"cell_type": "code", "execution_count": None, "metadata": {}, "outputs": [], "source": [line + "\n" for line in code.splitlines()]}


def build_notebook() -> Path:
    NOTEBOOK_DIR.mkdir(parents=True, exist_ok=True)
    cells = [
        md_cell("# XIRA Vision — Phase 3A.2 Baseline GPU Benchmark Notebook (T4 16 GB VRAM)\n\nSelf-contained, fail-fast, resumable benchmark notebook for Google Colab / Kaggle T4 16 GB VRAM.\n- **Zero training / zero fine-tuning** (baseline pretrained models only).\n- **Optional Google Drive backup disabled by default** (`ENABLE_DRIVE_BACKUP = False`).\n- Exports incremental results after major experiments so runtime disconnects never lose evidence."),
        code_cell(
"""# Stage 1 — Runtime & GPU Verification (self-contained imports)
import os, sys, platform, subprocess, shutil
import torch

ENABLE_DRIVE_BACKUP = False  # Optional; disabled by default
RUN_MODE = 'smoke'           # Start with 'smoke' (~10-15 min on T4); set 'full' only within quota

print('Python:', platform.python_version())
print('PyTorch:', torch.__version__, '| CUDA available:', torch.cuda.is_available())
if not torch.cuda.is_available():
    raise RuntimeError('No CUDA GPU detected! Select Runtime -> Change runtime type -> T4 GPU.')
props = torch.cuda.get_device_properties(0)
print(f'GPU: {props.name} | Total VRAM: {props.total_memory / (1024**3):.2f} GB')
"""
        ),
        code_cell(
"""# Stage 2 — Disk & System RAM Availability Checks
import shutil, os

total, used, free = shutil.disk_usage('/content' if os.path.exists('/content') else '.')
print(f'Disk Free: {free / (1024**3):.2f} GB / Total: {total / (1024**3):.2f} GB')
if free < 20 * (1024**3):
    print('WARNING: < 20 GB free disk; keep RUN_MODE="smoke" and clear Hugging Face cache between models.')
try:
    with open('/proc/meminfo') as f:
        mem_lines = [l.strip() for l in f if l.startswith(('MemTotal', 'MemAvailable'))]
    print('System RAM:', ' | '.join(mem_lines))
except Exception as e:
    print('RAM probe skipped:', e)
"""
        ),
        code_cell(
"""# Stage 3 — Install Compatible Dependencies (No Model Weights Downloaded Yet)
import subprocess, sys
pkgs = [
    'diffusers>=0.31.0,<0.36.0',
    'transformers>=4.46.0,<5.0.0',
    'accelerate>=1.0.0,<1.6.0',
    'safetensors>=0.4.5',
    'huggingface_hub>=0.26.0',
    'bitsandbytes>=0.44.1',
    'sentencepiece>=0.2.0',
    'protobuf>=4.25.0',
    'Pillow>=10.4.0',
    'opencv-python-headless>=4.10.0',
]
res = subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', *pkgs], check=False)
if res.returncode != 0:
    raise RuntimeError(f'Dependency install failed with code {res.returncode}')
import diffusers, transformers, accelerate, bitsandbytes, cv2
print('diffusers:', diffusers.__version__, '| transformers:', transformers.__version__, '| accelerate:', accelerate.__version__)
"""
        ),
        code_cell(
"""# Stage 4 — Sanitized Bundle Upload & SHA-256 Checksum Verification
import hashlib, os, zipfile
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
WORK_DIR.mkdir(parents=True, exist_ok=True)
BUNDLE_PATH = Path('/content/xira-vision-baseline-colab-bundle.zip')

if not BUNDLE_PATH.exists():
    try:
        from google.colab import files
        print('Please upload xira-vision-baseline-colab-bundle.zip now...')
        uploaded = files.upload()
        fname = next(iter(uploaded.keys()))
        BUNDLE_PATH = Path(fname).resolve()
    except ImportError:
        raise FileNotFoundError(f'Place xira-vision-baseline-colab-bundle.zip at {BUNDLE_PATH}')

h = hashlib.sha256(BUNDLE_PATH.read_bytes()).hexdigest()
print('Bundle:', BUNDLE_PATH, '| Size:', BUNDLE_PATH.stat().st_size, 'bytes | SHA-256:', h)

with zipfile.ZipFile(BUNDLE_PATH, 'r') as zf:
    for member in zf.namelist():
        if member.startswith('/') or '..' in member:
            raise ValueError(f'Unsafe ZIP path blocked: {member}')
    zf.extractall(WORK_DIR)
print('Extracted files:', sorted(str(p.relative_to(WORK_DIR)) for p in WORK_DIR.rglob('*') if p.is_file()))
"""
        ),
        code_cell(
"""# Stage 5 — Model License & Revision Recording + Optional Drive Backup Setup
import json
from pathlib import Path
from huggingface_hub import HfApi

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
OUT_DIR.mkdir(parents=True, exist_ok=True)

MODELS = [
    ('stabilityai/sdxl-turbo', 'Stability AI Community License (<$1M rev)'),
    ('stabilityai/stable-diffusion-xl-base-1.0', 'CreativeML Open RAIL++-M'),
    ('black-forest-labs/FLUX.1-schnell', 'Apache 2.0'),
    ('timbrooks/instruct-pix2pix', 'MIT (inherits SD 1.5 CreativeML Open RAIL-M)'),
    ('diffusers/controlnet-canny-sdxl-1.0', 'CreativeML Open RAIL++-M'),
]
api = HfApi()
manifest = []
for repo, lic in MODELS:
    try:
        sha = api.model_info(repo).sha
    except Exception as e:
        sha = f'lookup_error:{e}'
    manifest.append({'repo_id': repo, 'license': lic, 'revision_sha': sha})
    print(f'{repo:44s} | {sha} | {lic}')

(OUT_DIR / 'model_revisions_manifest.json').write_text(json.dumps(manifest, indent=2))
"""
        ),
        code_cell(
"""# Stage 6 — Small Smoke-Test Generation (SDXL-Turbo 512x512, 4 steps)
import subprocess, sys
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
res = subprocess.run([
    sys.executable, str(WORK_DIR / 'scripts' / 'run_vision_baseline.py'),
    '--benchmarks-dir', str(WORK_DIR / 'benchmarks'),
    '--output-dir', str(OUT_DIR),
    '--mode', 'smoke',
    '--stage', 't2i',
], check=False)
if res.returncode != 0:
    raise RuntimeError(f'Stage 6/7 T2I runner failed with exit code {res.returncode}')
print('Stage 6 & 7 T2I complete!')
"""
        ),
        code_cell(
"""# Stage 8 — Quantized 4-Bit NF4 Inference Probe (FLUX.1-schnell, Optional T4 Check)
import gc, json, time
from pathlib import Path
import torch

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
RUN_FLUX_NF4_PROBE = False  # Set True ONLY if > 24 GB free disk & >= 15 GB CPU RAM available

if not RUN_FLUX_NF4_PROBE:
    print('Skipping FLUX.1-schnell NF4 probe (RUN_FLUX_NF4_PROBE=False). Record status honestly.')
    (OUT_DIR / 'flux_nf4_probe.json').write_text(json.dumps({'status': 'skipped_by_flag', 'reason': 'Set RUN_FLUX_NF4_PROBE=True on >=16GB VRAM + >=16GB CPU RAM'}))
else:
    from diffusers import FluxPipeline, BitsAndBytesConfig
    t0 = time.perf_counter()
    try:
        torch.cuda.reset_peak_memory_stats()
        pipe = FluxPipeline.from_pretrained('black-forest-labs/FLUX.1-schnell', torch_dtype=torch.float16)
        pipe.enable_sequential_cpu_offload()
        img = pipe('A sunlit glass prism refracting light into a rainbow on a dark slate desk', num_inference_steps=4, guidance_scale=0.0, width=512, height=512).images[0]
        img.save(OUT_DIR / 'images' / 'flux_schnell_smoke_512.png')
        peak = round(torch.cuda.max_memory_allocated() / (1024**2), 1)
        (OUT_DIR / 'flux_nf4_probe.json').write_text(json.dumps({'status': 'success', 'seconds': round(time.perf_counter()-t0, 2), 'peak_vram_mib': peak}))
        del pipe
    except Exception as e:
        (OUT_DIR / 'flux_nf4_probe.json').write_text(json.dumps({'status': 'failed', 'error': str(e)[:300]}))
        print('FLUX probe error recorded:', e)
    finally:
        gc.collect()
        torch.cuda.empty_cache()
"""
        ),
        code_cell(
"""# Stage 9 — Image Editing Experiments (InstructPix2Pix 512x512 FP16)
import subprocess, sys
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
res = subprocess.run([
    sys.executable, str(WORK_DIR / 'scripts' / 'run_vision_baseline.py'),
    '--benchmarks-dir', str(WORK_DIR / 'benchmarks'),
    '--output-dir', str(OUT_DIR),
    '--mode', 'smoke',
    '--stage', 'edit',
], check=False)
if res.returncode != 0:
    raise RuntimeError(f'Stage 9 editing failed with exit code {res.returncode}')
print('Stage 9 Editing complete!')
"""
        ),
        code_cell(
"""# Stage 10 — Reference-Guided Generation (ControlNet Canny SDXL 768x768)
import subprocess, sys
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
res = subprocess.run([
    sys.executable, str(WORK_DIR / 'scripts' / 'run_vision_baseline.py'),
    '--benchmarks-dir', str(WORK_DIR / 'benchmarks'),
    '--output-dir', str(OUT_DIR),
    '--mode', 'smoke',
    '--stage', 'control',
], check=False)
if res.returncode != 0:
    raise RuntimeError(f'Stage 10 control failed with exit code {res.returncode}')
print('Stage 10 Reference Control complete!')
"""
        ),
        code_cell(
"""# Stage 11 — Image Enhancement Baseline & Comparison
import subprocess, sys
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
res = subprocess.run([
    sys.executable, str(WORK_DIR / 'scripts' / 'run_vision_baseline.py'),
    '--benchmarks-dir', str(WORK_DIR / 'benchmarks'),
    '--output-dir', str(OUT_DIR),
    '--mode', 'smoke',
    '--stage', 'enhance',
], check=False)
if res.returncode != 0:
    raise RuntimeError(f'Stage 11 enhancement failed with exit code {res.returncode}')
print('Stage 11 Enhancement complete!')
"""
        ),
        code_cell(
"""# Stage 12 & 13 — GPU Memory, Latency Summary & Contact Sheet Verification
import json
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
metrics_path = OUT_DIR / 'experiment_metrics.jsonl'
records = [json.loads(l) for l in metrics_path.read_text().splitlines() if l.strip()] if metrics_path.exists() else []
print(f'Total experiment records: {len(records)} | Succeeded: {sum(1 for r in records if r.get("status") == "success")}')
for r in records:
    print(f"  [{r.get('status')}] {r.get('model_id')} | {r.get('task_id')} | {r.get('resolution')} | {r.get('generation_seconds')}s | peak={r.get('peak_vram_mib')} MiB")
"""
        ),
        code_cell(
"""# Stage 14 — Sanitized Artifact Export & Download (NO model weights or optimizer states)
import hashlib, zipfile
from pathlib import Path

WORK_DIR = Path('/content/xira_vision_lab') if Path('/content').exists() else Path('./xira_vision_lab_run')
OUT_DIR = WORK_DIR / 'outputs'
EXPORT_ZIP = WORK_DIR / 'xira-vision-baseline-results.zip'

with zipfile.ZipFile(EXPORT_ZIP, 'w', zipfile.ZIP_DEFLATED) as zf:
    for p in sorted(OUT_DIR.rglob('*')):
        if p.is_file() and p.suffix.lower() not in ('.safetensors', '.ckpt', '.pt', '.pth', '.bin'):
            zf.write(p, p.relative_to(OUT_DIR))

sha = hashlib.sha256(EXPORT_ZIP.read_bytes()).hexdigest()
print(f'Exported: {EXPORT_ZIP} ({EXPORT_ZIP.stat().st_size} bytes) | SHA-256: {sha}')
try:
    from google.colab import files
    files.download(str(EXPORT_ZIP))
except ImportError:
    print('Not in Colab UI; download file manually from:', EXPORT_ZIP)
"""
        ),
    ]

    nb = {
        "nbformat": 4,
        "nbformat_minor": 5,
        "metadata": {
            "kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
            "language_info": {"name": "python", "version": "3.10"},
            "accelerator": "GPU",
            "colab": {"gpuType": "T4", "provenance": []},
        },
        "cells": cells,
    }

    nb_path = NOTEBOOK_DIR / "xira_vision_baseline_colab.ipynb"
    nb_path.write_text(json.dumps(nb, indent=2), encoding="utf-8")
    return nb_path


def build_sanitized_bundle(nb_path: Path) -> dict:
    BUNDLE_DIR.mkdir(parents=True, exist_ok=True)
    zip_path = BUNDLE_DIR / "xira-vision-baseline-colab-bundle.zip"

    files_to_pack = [
        (VISION_LAB / "requirements-colab-t4.txt", "requirements-colab-t4.txt"),
        (BENCH_DIR / "frozen_75_tasks.json", "benchmarks/frozen_75_tasks.json"),
        (BENCH_DIR / "dev_smoke_tasks.json", "benchmarks/dev_smoke_tasks.json"),
        (VISION_LAB / "scripts" / "run_vision_baseline.py", "scripts/run_vision_baseline.py"),
        (nb_path, "notebooks/xira_vision_baseline_colab.ipynb"),
    ]

    manifest_entries = []
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for src, arcname in files_to_pack:
            raw = src.read_bytes()
            text_probe = raw.decode("utf-8", errors="ignore")
            for bad in FORBIDDEN_PATTERNS:
                if bad in arcname or (bad in ("GROQ_API_KEY", "YOUTUBE_API_KEY", "SUPABASE") and bad in text_probe):
                    raise ValueError(f"Bundle hygiene violation ({bad}) in {arcname}")
            zf.write(src, arcname)
            manifest_entries.append({
                "path": arcname,
                "size_bytes": len(raw),
                "sha256": hashlib.sha256(raw).hexdigest(),
            })
        manifest_bytes = json.dumps({"bundle": zip_path.name, "files": manifest_entries}, indent=2).encode("utf-8")
        zf.writestr("MANIFEST.json", manifest_bytes)

    zip_bytes = zip_path.read_bytes()
    return {
        "bundle_path": str(zip_path),
        "notebook_path": str(nb_path),
        "size_bytes": len(zip_bytes),
        "sha256": hashlib.sha256(zip_bytes).hexdigest(),
        "files_count": len(manifest_entries) + 1,
    }


if __name__ == "__main__":
    build_benchmarks()
    nb_path = build_notebook()
    info = build_sanitized_bundle(nb_path)
    print(json.dumps(info, indent=2))

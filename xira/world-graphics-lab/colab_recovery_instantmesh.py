# =============================================================================
# LIVE COLAB RECOVERY CELL 1 — PRIORITY 1: InstantMesh (Reuses /content/envs/instantmesh)
# Paste directly into a new cell in your EXISTING Colab runtime (no restart needed!).
# =============================================================================
import glob
import hashlib
import json
import os
import shutil
import subprocess
import time

os.makedirs('outputs/glb', exist_ok=True)
os.makedirs('outputs/previews', exist_ok=True)
os.makedirs('outputs/logs', exist_ok=True)

PY_IM = '/content/envs/instantmesh/bin/python'
assert os.path.exists(PY_IM), f'Missing {PY_IM} — runtime expired? Use the v3 notebook instead.'
assert os.path.exists('/content/InstantMesh/run.py'), 'Missing /content/InstantMesh — run git clone first.'

ref_matches = sorted(glob.glob('references/*concept_scholar_cottage*'))
IMG_PATH = os.path.abspath(ref_matches[0] if ref_matches else sorted(glob.glob('references/*.jpg') + glob.glob('references/*.png'))[0])
ASSET_NAME = os.path.splitext(os.path.basename(IMG_PATH))[0]
print('Target smoke-test image:', IMG_PATH)

def run_cmd(cmd, log_path, cwd=None, extra_env=None):
    env = os.environ.copy()
    env['PYTHONUNBUFFERED'] = '1'
    if extra_env:
        env.update(extra_env)
    t0 = time.time()
    p = subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True)
    sec = round(time.time() - t0, 2)
    with open(log_path, 'w', encoding='utf-8') as f:
        f.write(f'CMD: {cmd}\nEXIT: {p.returncode}\nSEC: {sec}\n\n--- STDOUT ---\n{p.stdout}\n\n--- STDERR ---\n{p.stderr}\n')
    tail = '\n'.join((p.stderr or p.stdout or '').strip().splitlines()[-25:])
    print(f'[{os.path.basename(log_path)}] exit={p.returncode} ({sec}s)')
    if p.returncode != 0:
        print(tail)
    return p.returncode, sec, p.stdout, p.stderr

# 1. Detect GPU compute capability for nvdiffrast
cap_out = subprocess.check_output([PY_IM, '-c', 'import torch; c=torch.cuda.get_device_capability(0); print(f"{c[0]}.{c[1]}")'], text=True).strip()
print('Detected CUDA compute capability:', cap_out)

# 2. Write constraint file so pip NEVER upgrades pinned torch==2.1.0+cu121 / numpy / hf-hub
CONSTRAINTS = '/content/outputs/logs/instantmesh_constraints.txt'
with open(CONSTRAINTS, 'w', encoding='utf-8') as f:
    f.write('\n'.join([
        'torch==2.1.0+cu121',
        'torchvision==0.16.0+cu121',
        'torchaudio==2.1.0+cu121',
        'numpy==1.26.4',
        'huggingface-hub==0.17.3',
        'tokenizers==0.14.1',
    ]) + '\n')

# Verified zero-conflict package set (tokenizers==0.14.1 requires huggingface-hub>=0.16.4,<0.18!)
IM_PKGS = [
    'numpy==1.26.4', 'pytorch-lightning==2.1.2', 'diffusers==0.21.4',
    'transformers==4.34.1', 'tokenizers==0.14.1', 'huggingface-hub==0.17.3',
    'accelerate==0.24.1', 'torchmetrics==1.2.1', 'einops==0.7.0',
    'omegaconf==2.3.0', 'PyMCubes==0.1.4', 'trimesh==4.0.5',
    'rembg==2.0.50', 'onnxruntime==1.19.2', 'opencv-python-headless==4.11.0.86',
    'xatlas==0.0.9', 'plyfile==1.0.3', 'imageio==2.34.0', 'imageio-ffmpeg',
    'Pillow==10.1.0', 'webdataset==0.2.86',
]

# 3. Mandatory pip --dry-run --report validation BEFORE installing
rc, _, _, _ = run_cmd(
    [PY_IM, '-m', 'pip', 'install', '--dry-run', '-c', CONSTRAINTS, '--report', 'outputs/logs/instantmesh_dryrun_report.json'] + IM_PKGS,
    'outputs/logs/instantmesh_dryrun.log',
)
assert rc == 0, 'pip --dry-run failed! Inspect outputs/logs/instantmesh_dryrun.log'

# 4. Install verified InstantMesh dependencies
rc, _, _, _ = run_cmd(
    [PY_IM, '-m', 'pip', 'install', '-c', CONSTRAINTS] + IM_PKGS,
    'outputs/logs/instantmesh_install_v3.log',
)
assert rc == 0, 'InstantMesh dep install failed!'

# 5. Build NVlabs/nvdiffrast with verbose logging & explicit CUDA arch
rc, _, _, _ = run_cmd(
    [PY_IM, '-m', 'pip', 'install', '-v', '--no-build-isolation', 'git+https://github.com/NVlabs/nvdiffrast/'],
    'outputs/logs/instantmesh_nvdiffrast_verbose.log',
    extra_env={'TORCH_CUDA_ARCH_LIST': cap_out},
)
assert rc == 0, 'nvdiffrast build failed! Inspect outputs/logs/instantmesh_nvdiffrast_verbose.log'

# 6. Validate with `pip check` + actual imports + CUDA nvdiffrast context test
run_cmd([PY_IM, '-m', 'pip', 'check'], 'outputs/logs/instantmesh_pip_check.log')

preflight = r'''
import json, torch, xformers, diffusers, transformers, tokenizers, accelerate, pytorch_lightning, mcubes, rembg
from huggingface_hub import cached_download, hf_hub_download
import nvdiffrast.torch as dr
ctx = dr.RasterizeCudaContext()
print(json.dumps({
    'ok': True, 'torch': torch.__version__, 'cuda': torch.cuda.is_available(),
    'diffusers': diffusers.__version__, 'transformers': transformers.__version__,
    'tokenizers': tokenizers.__version__, 'accelerate': accelerate.__version__,
    'cached_download': callable(cached_download), 'nvdiffrast_cuda_ctx': ctx is not None,
}))
'''
rc, _, out, _ = run_cmd([PY_IM, '-c', preflight], 'outputs/logs/instantmesh_preflight_v3.log')
assert rc == 0, 'InstantMesh preflight failed! Check outputs/logs/instantmesh_preflight_v3.log'
print('PREFLIGHT PASS:', out.strip())

# 7. Run 1-image smoke test (concept_scholar_cottage.jpg) with peak VRAM & duration tracking
im_out = os.path.abspath('outputs/instantmesh_raw')
os.makedirs(im_out, exist_ok=True)
out_glb = os.path.abspath(f'outputs/glb/instantmesh_{ASSET_NAME}.glb')
out_png = os.path.abspath(f'outputs/previews/instantmesh_{ASSET_NAME}.png')

rc, elapsed, _, _ = run_cmd(
    [PY_IM, 'run.py', 'configs/instant-mesh-large.yaml', IMG_PATH, '--output_path', im_out, '--export_texmap'],
    f'outputs/logs/instantmesh_smoke_{ASSET_NAME}.log',
    cwd='/content/InstantMesh',
    extra_env={'TORCH_CUDA_ARCH_LIST': cap_out},
)
assert rc == 0, f'InstantMesh run.py failed (exit {rc})! See outputs/logs/instantmesh_smoke_{ASSET_NAME}.log'

objs = glob.glob(os.path.join(im_out, '**', f'{ASSET_NAME}.obj'), recursive=True)
assert objs, f'No OBJ produced under {im_out}'

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import trimesh

scene = trimesh.load(objs[0], force='scene')
scene.export(out_glb)
geoms = list(scene.geometry.values()) if isinstance(scene, trimesh.Scene) else [scene]
verts = sum(len(g.vertices) for g in geoms if hasattr(g, 'vertices'))
faces = sum(len(g.faces) for g in geoms if hasattr(g, 'faces'))
has_uv = any(hasattr(g.visual, 'uv') and g.visual.uv is not None for g in geoms)
fbytes = os.path.getsize(out_glb)
sha = hashlib.sha256(open(out_glb, 'rb').read()).hexdigest()
print(f'SUCCESS GLB: {out_glb} | {fbytes:,} bytes | {verts:,} verts | {faces:,} tris | has_uv={has_uv} | {elapsed}s | sha256={sha}')

# 4-angle preview
mesh = trimesh.load(out_glb, force='mesh')
pts = np.asarray(mesh.vertices)[::max(1, len(mesh.vertices) // 6000)]
fig = plt.figure(figsize=(10, 3.2), dpi=130)
fig.suptitle(f'InstantMesh (Apache-2.0) — {ASSET_NAME} ({faces:,} tris, {elapsed}s)', fontsize=10, fontweight='bold')
for idx, (elev, azim, lbl) in enumerate([(20, 35, 'Front 3/4'), (20, 125, 'Side'), (20, 215, 'Rear 3/4'), (65, 45, 'Top-Down')], 1):
    ax = fig.add_subplot(1, 4, idx, projection='3d')
    ax.scatter(pts[:, 0], pts[:, 2], pts[:, 1], s=1.2, c='#2563eb', alpha=0.85)
    ax.view_init(elev=elev, azim=azim)
    ax.set_title(lbl, fontsize=8)
    ax.set_axis_off()
plt.tight_layout()
plt.savefig(out_png, bbox_inches='tight')
plt.close(fig)

# Immediate backup & download
if os.path.exists('/content/drive/MyDrive/XPEDITION_World_3D_Lab'):
    shutil.copy2(out_glb, os.path.join('/content/drive/MyDrive/XPEDITION_World_3D_Lab/glb', os.path.basename(out_glb)))
from google.colab import files
files.download(out_glb)
files.download(out_png)

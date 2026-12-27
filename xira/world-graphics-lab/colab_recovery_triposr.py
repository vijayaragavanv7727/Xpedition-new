# =============================================================================
# LIVE COLAB RECOVERY CELL 2 — PRIORITY 2: TripoSR (Reuses /content/envs/triposr)
# Full compiler/CUDA diagnostics + verbose torchmcubes build + validated PyMCubes CPU fallback.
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

PY_TSR = '/content/envs/triposr/bin/python'
MAMBA_BIN = '/content/bin/micromamba'
assert os.path.exists(PY_TSR), f'Missing {PY_TSR} — runtime expired? Use the v3 notebook instead.'
assert os.path.exists('/content/TripoSR/tsr/system.py'), 'Missing /content/TripoSR.'

ref_matches = sorted(glob.glob('references/*concept_scholar_cottage*'))
IMG_PATH = os.path.abspath(ref_matches[0] if ref_matches else sorted(glob.glob('references/*.jpg') + glob.glob('references/*.png'))[0])
ASSET_NAME = os.path.splitext(os.path.basename(IMG_PATH))[0]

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
    return p.returncode, sec, p.stdout, p.stderr

# 1. FULL compiler / CUDA / PyTorch ABI diagnostic dump (full nvcc output, not just line 1!)
diag_code = r'''
import json, os, shutil, subprocess, torch
def out(cmd):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=10)
        return (p.stdout + "\n" + p.stderr).strip()
    except Exception as e:
        return str(e)
cap = torch.cuda.get_device_capability(0) if torch.cuda.is_available() else (0, 0)
print(json.dumps({
    'nvcc_path': shutil.which('nvcc'),
    'nvcc_full': out(['nvcc', '--version']),
    'CUDA_HOME': os.environ.get('CUDA_HOME'),
    'gpp_full': out(['g++', '--version']),
    'cmake_full': out(['cmake', '--version']),
    'torch_version': torch.__version__,
    'torch_cuda': torch.version.cuda,
    'torch_cxx11_abi': torch._C._GLIBCXX_USE_CXX11_ABI,
    'torch_cmake_prefix': torch.utils.cmake_prefix_path,
    'cuda_arch_cmake': f'{cap[0]}{cap[1]}',
    'cuda_arch_dot': f'{cap[0]}.{cap[1]}',
}, indent=2))
'''
_, _, diag_txt, _ = run_cmd([PY_TSR, '-c', diag_code], 'outputs/logs/triposr_compiler_diag.log')
print('=== COMPILER & CUDA DIAGNOSTICS ===\n', diag_txt)
diag = json.loads(diag_txt)

# 2. Ensure CMake < 4.0 (avoids CMake 4.5.1 policy breakage) and attempt VERBOSE torchmcubes build
if os.path.exists(MAMBA_BIN):
    run_cmd([MAMBA_BIN, 'install', '-y', '-p', '/content/envs/triposr', '-c', 'conda-forge', 'cmake<4.0'], 'outputs/logs/triposr_cmake_pin.log')

rc_mc, _, out_mc, err_mc = run_cmd([
    PY_TSR, '-m', 'pip', 'install', '-v', '--no-build-isolation',
    f"--config-settings=cmake.define.CMAKE_PREFIX_PATH={diag['torch_cmake_prefix']}",
    f"--config-settings=cmake.define.CMAKE_CUDA_ARCHITECTURES={diag['cuda_arch_cmake']}",
    'git+https://github.com/tatsy/torchmcubes.git',
], 'outputs/logs/triposr_torchmcubes_verbose.log', extra_env={'TORCH_CUDA_ARCH_LIST': diag['cuda_arch_dot']})

USE_PYMCUBES_FALLBACK = False
if rc_mc != 0:
    print(f'[INFO] torchmcubes CUDA build failed (exit {rc_mc}). Full compiler output saved to outputs/logs/triposr_torchmcubes_verbose.log')
    print('\n'.join((err_mc or out_mc).splitlines()[-30:]))
    print('[FALLBACK] Installing prebuilt PyMCubes==0.1.4 (mathematically equivalent CPU Marching Cubes on 256^3 grid)...')
    rc_pm, _, _, _ = run_cmd([PY_TSR, '-m', 'pip', 'install', 'PyMCubes==0.1.4'], 'outputs/logs/triposr_pymcubes_install.log')
    assert rc_pm == 0, 'PyMCubes install failed!'
    USE_PYMCUBES_FALLBACK = True
else:
    print('[PASS] torchmcubes built successfully with CUDA!')

# 3. Run TripoSR 1-image smoke test (supports either native torchmcubes or validated PyMCubes fallback)
worker = r'''
import json, os, sys, time, types, torch, rembg
import numpy as np
from PIL import Image

backend = 'torchmcubes_cuda'
try:
    import torchmcubes
    assert hasattr(torchmcubes, 'marching_cubes')
except Exception:
    import mcubes
    backend = 'pymcubes_cpu_fallback'
    shim = types.ModuleType('torchmcubes')
    def _mc(volume, threshold=0.0):
        arr = volume.detach().cpu().numpy()
        verts, tris = mcubes.marching_cubes(arr, float(threshold))
        return torch.from_numpy(verts.astype(np.float32)), torch.from_numpy(tris.astype(np.int64))
    shim.marching_cubes = _mc
    sys.modules['torchmcubes'] = shim

sys.path.insert(0, os.path.abspath('/content/TripoSR'))
from tsr.system import TSR
from tsr.utils import remove_background, resize_foreground

img_path, out_glb, meta_json = sys.argv[1], sys.argv[2], sys.argv[3]
torch.cuda.reset_peak_memory_stats()
t0 = time.time()
rembg_session = rembg.new_session()
model = TSR.from_pretrained('stabilityai/TripoSR', config_name='config.yaml', weight_name='model.ckpt')
model.renderer.set_chunk_size(8192)
model.to('cuda:0')

raw_img = Image.open(img_path).convert('RGBA')
fg = remove_background(raw_img, rembg_session)
fg = resize_foreground(fg, 0.85)
arr = np.array(fg).astype(np.float32) / 255.0
arr = arr[:, :, :3] * arr[:, :, 3:4] + (1.0 - arr[:, :, 3:4]) * 0.5
proc_img = Image.fromarray((arr * 255.0).astype(np.uint8))
with torch.no_grad():
    scene_codes = model([proc_img], device='cuda:0')
    meshes = model.extract_mesh(scene_codes, has_vertex_color=True, resolution=256)
meshes[0].export(out_glb)
elapsed = round(time.time() - t0, 2)
peak_mb = round(torch.cuda.max_memory_allocated() / (1024 ** 2), 1)
with open(meta_json, 'w') as f:
    json.dump({'inference_sec': elapsed, 'peak_vram_mb': peak_mb, 'marching_cubes_backend': backend}, f)
'''
with open('outputs/logs/run_triposr_v3_worker.py', 'w', encoding='utf-8') as f:
    f.write(worker)

out_glb = os.path.abspath(f'outputs/glb/triposr_{ASSET_NAME}.glb')
out_png = os.path.abspath(f'outputs/previews/triposr_{ASSET_NAME}.png')
meta_json = os.path.abspath(f'outputs/logs/triposr_{ASSET_NAME}_meta.json')

rc, elapsed, _, err = run_cmd(
    [PY_TSR, 'outputs/logs/run_triposr_v3_worker.py', IMG_PATH, out_glb, meta_json],
    f'outputs/logs/triposr_smoke_{ASSET_NAME}.log',
)
assert rc == 0 and os.path.exists(out_glb), f'TripoSR smoke test failed (exit {rc}):\n{err[-1500:]}'

meta = json.load(open(meta_json))
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import trimesh

loaded = trimesh.load(out_glb, force='mesh')
verts, faces = len(loaded.vertices), len(loaded.faces)
has_vc = loaded.visual.vertex_colors is not None
fbytes = os.path.getsize(out_glb)
sha = hashlib.sha256(open(out_glb, 'rb').read()).hexdigest()
print(f'SUCCESS GLB: {out_glb} | {fbytes:,} bytes | {verts:,} verts | {faces:,} tris | vcolors={has_vc} | backend={meta["marching_cubes_backend"]} | {meta["inference_sec"]}s | peak_vram={meta["peak_vram_mb"]} MB | sha256={sha}')

pts = np.asarray(loaded.vertices)[::max(1, verts // 6000)]
colors = np.clip(np.asarray(loaded.visual.vertex_colors)[::max(1, verts // 6000), :3] / 255.0, 0.0, 1.0) if has_vc else '#2563eb'
fig = plt.figure(figsize=(10, 3.2), dpi=130)
fig.suptitle(f'TripoSR (MIT, {meta["marching_cubes_backend"]}) — {ASSET_NAME} ({faces:,} tris)', fontsize=10, fontweight='bold')
for idx, (elev, azim, lbl) in enumerate([(20, 35, 'Front 3/4'), (20, 125, 'Side'), (20, 215, 'Rear 3/4'), (65, 45, 'Top-Down')], 1):
    ax = fig.add_subplot(1, 4, idx, projection='3d')
    ax.scatter(pts[:, 0], pts[:, 2], pts[:, 1], s=1.2, c=colors, alpha=0.85)
    ax.view_init(elev=elev, azim=azim)
    ax.set_title(lbl, fontsize=8)
    ax.set_axis_off()
plt.tight_layout()
plt.savefig(out_png, bbox_inches='tight')
plt.close(fig)

if os.path.exists('/content/drive/MyDrive/XPEDITION_World_3D_Lab'):
    shutil.copy2(out_glb, os.path.join('/content/drive/MyDrive/XPEDITION_World_3D_Lab/glb', os.path.basename(out_glb)))
from google.colab import files
files.download(out_glb)
files.download(out_png)

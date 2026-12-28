"""
XPEDITION Phase 7C — Original Real-World-Scale PBR GLB 2.0 Scientific Apparatus Generator

Generates 12 multi-part, standards-compliant binary glTF 2.0 (.glb) 3D models in
metric units (Y-up, origin at base center for AR/VR & Three.js placement) using
Python + NumPy, plus an exact verified `public/labs3d/manifest.json`.
"""
import hashlib
import json
import math
import os
import struct
import numpy as np

ROOT = os.getcwd()
OUT_DIR = os.path.join(ROOT, "public", "labs3d", "models")
MANIFEST_PATH = os.path.join(ROOT, "public", "labs3d", "manifest.json")
os.makedirs(OUT_DIR, exist_ok=True)


class MeshBuilder:
    def __init__(self):
        # material_index -> list of (positions Nx3 float32, normals Nx3 float32, indices Mx3 uint32)
        self.parts = {}

    def _add(self, mat_idx, pos, nrm, idx):
        self.parts.setdefault(mat_idx, []).append((
            np.asarray(pos, dtype=np.float32),
            np.asarray(nrm, dtype=np.float32),
            np.asarray(idx, dtype=np.uint32),
        ))

    def add_box(self, mat_idx, cx, cy, cz, sx, sy, sz):
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        faces = [
            ((0, 0, 1), [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]),
            ((0, 0, -1), [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)]),
            ((1, 0, 0), [(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)]),
            ((-1, 0, 0), [(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)]),
            ((0, 1, 0), [(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)]),
            ((0, -1, 0), [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)]),
        ]
        pos, nrm, idx = [], [], []
        base = 0
        for normal, verts in faces:
            for vx, vy, vz in verts:
                pos.append((cx + vx, cy + vy, cz + vz))
                nrm.append(normal)
            idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])
            base += 4
        self._add(mat_idx, pos, nrm, idx)

    def add_cylinder(self, mat_idx, cx, cy, cz, r_bot, r_top, height, segs=24, axis="y"):
        y0, y1 = -height * 0.5, height * 0.5
        pos, nrm, idx = [], [], []

        def rot(x, y, z):
            if axis == "x":
                return (cx + y, cy + x, cz + z)
            if axis == "z":
                return (cx + x, cy + z, cz + y)
            return (cx + x, cy + y, cz + z)

        def rot_n(nx, ny, nz):
            if axis == "x":
                return (ny, nx, nz)
            if axis == "z":
                return (nx, nz, ny)
            return (nx, ny, nz)

        slope = (r_bot - r_top) / max(height, 1e-5)
        for i in range(segs + 1):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            nl = math.hypot(1.0, slope)
            nx, ny, nz = ca / nl, slope / nl, sa / nl
            pos.append(rot(ca * r_bot, y0, sa * r_bot))
            nrm.append(rot_n(nx, ny, nz))
            pos.append(rot(ca * r_top, y1, sa * r_top))
            nrm.append(rot_n(nx, ny, nz))
        for i in range(segs):
            b = i * 2
            idx.extend([b, b + 2, b + 1, b + 1, b + 2, b + 3])

        # Caps
        if r_top > 1e-5:
            c_idx = len(pos)
            pos.append(rot(0, y1, 0))
            nrm.append(rot_n(0, 1, 0))
            for i in range(segs + 1):
                a = 2.0 * math.pi * i / segs
                pos.append(rot(math.cos(a) * r_top, y1, math.sin(a) * r_top))
                nrm.append(rot_n(0, 1, 0))
            for i in range(segs):
                idx.extend([c_idx, c_idx + 1 + i + 1, c_idx + 1 + i])
        if r_bot > 1e-5:
            c_idx = len(pos)
            pos.append(rot(0, y0, 0))
            nrm.append(rot_n(0, -1, 0))
            for i in range(segs + 1):
                a = 2.0 * math.pi * i / segs
                pos.append(rot(math.cos(a) * r_bot, y0, math.sin(a) * r_bot))
                nrm.append(rot_n(0, -1, 0))
            for i in range(segs):
                idx.extend([c_idx, c_idx + 1 + i, c_idx + 1 + i + 1])

        self._add(mat_idx, pos, nrm, idx)

    def add_sphere(self, mat_idx, cx, cy, cz, r, rings=12, segs=18):
        pos, nrm, idx = [], [], []
        for iy in range(rings + 1):
            v = iy / rings
            phi = v * math.pi
            sp, cp = math.sin(phi), math.cos(phi)
            for ix in range(segs + 1):
                u = ix / segs
                th = u * 2.0 * math.pi
                nx, ny, nz = sp * math.cos(th), cp, sp * math.sin(th)
                pos.append((cx + nx * r, cy + ny * r, cz + nz * r))
                nrm.append((nx, ny, nz))
        stride = segs + 1
        for iy in range(rings):
            for ix in range(segs):
                a = iy * stride + ix
                b = a + stride
                idx.extend([a, b, a + 1, a + 1, b, b + 1])
        self._add(mat_idx, pos, nrm, idx)


MATERIALS = [
    # 0: Brushed Stainless Steel
    {"name": "StainlessSteel", "pbrMetallicRoughness": {"baseColorFactor": [0.78, 0.81, 0.85, 1.0], "metallicFactor": 0.88, "roughnessFactor": 0.28}},
    # 1: Borosilicate Lab Glass (translucent PBR)
    {"name": "BorosilicateGlass", "pbrMetallicRoughness": {"baseColorFactor": [0.85, 0.96, 0.99, 0.38], "metallicFactor": 0.05, "roughnessFactor": 0.08}, "alphaMode": "BLEND", "doubleSided": True},
    # 2: Lab White Enamel Housing
    {"name": "LabWhiteEnamel", "pbrMetallicRoughness": {"baseColorFactor": [0.94, 0.95, 0.97, 1.0], "metallicFactor": 0.05, "roughnessFactor": 0.35}},
    # 3: Matte Dark Charcoal Epoxy / Rubber
    {"name": "DarkEpoxy", "pbrMetallicRoughness": {"baseColorFactor": [0.14, 0.17, 0.21, 1.0], "metallicFactor": 0.12, "roughnessFactor": 0.65}},
    # 4: Enameled Copper Wire
    {"name": "EnameledCopper", "pbrMetallicRoughness": {"baseColorFactor": [0.76, 0.42, 0.21, 1.0], "metallicFactor": 0.85, "roughnessFactor": 0.30}},
    # 5: Brass / Gold Instrument Accent
    {"name": "MachinedBrass", "pbrMetallicRoughness": {"baseColorFactor": [0.82, 0.67, 0.26, 1.0], "metallicFactor": 0.88, "roughnessFactor": 0.26}},
    # 6: Scientific Teal Accent / Display Glow
    {"name": "ScientificTeal", "pbrMetallicRoughness": {"baseColorFactor": [0.06, 0.58, 0.53, 1.0], "metallicFactor": 0.15, "roughnessFactor": 0.35}},
    # 7: Industrial Safety Red / Positive Terminal
    {"name": "SafetyRed", "pbrMetallicRoughness": {"baseColorFactor": [0.82, 0.18, 0.18, 1.0], "metallicFactor": 0.10, "roughnessFactor": 0.40}},
    # 8: Optical Royal Blue / Negative Terminal
    {"name": "OpticalBlue", "pbrMetallicRoughness": {"baseColorFactor": [0.10, 0.45, 0.82, 1.0], "metallicFactor": 0.15, "roughnessFactor": 0.32}},
]


def export_glb(builder: MeshBuilder, out_path: str):
    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    primitives = []
    total_tris = 0
    total_verts = 0

    def append_bytes(raw: bytes, target: int):
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        offset = len(bin_chunks)
        bin_chunks.extend(raw)
        bv_idx = len(buffer_views)
        buffer_views.append({
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(raw),
            "target": target,
        })
        return bv_idx

    for mat_idx, items in sorted(builder.parts.items()):
        pos_list, nrm_list, idx_list = [], [], []
        v_offset = 0
        for p, n, ix in items:
            pos_list.append(p)
            nrm_list.append(n)
            idx_list.append(ix + v_offset)
            v_offset += len(p)

        positions = np.vstack(pos_list).astype(np.float32)
        normals = np.vstack(nrm_list).astype(np.float32)
        indices = np.concatenate(idx_list).astype(np.uint32)

        total_verts += len(positions)
        total_tris += len(indices) // 3

        bv_pos = append_bytes(positions.tobytes(), 34962)
        bv_nrm = append_bytes(normals.tobytes(), 34962)
        bv_idx = append_bytes(indices.tobytes(), 34963)

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": len(positions),
            "type": "VEC3",
            "min": [float(v) for v in positions.min(axis=0)],
            "max": [float(v) for v in positions.max(axis=0)],
        })
        acc_nrm = len(accessors)
        accessors.append({
            "bufferView": bv_nrm,
            "componentType": 5126,
            "count": len(normals),
            "type": "VEC3",
        })
        acc_idx = len(accessors)
        accessors.append({
            "bufferView": bv_idx,
            "componentType": 5125,
            "count": len(indices),
            "type": "SCALAR",
        })
        primitives.append({
            "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm},
            "indices": acc_idx,
            "material": mat_idx,
        })

    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "XPEDITION-Phase7C-LabGLB"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": os.path.splitext(os.path.basename(out_path))[0]}],
        "meshes": [{"primitives": primitives}],
        "materials": MATERIALS,
        "buffers": [{"byteLength": len(bin_chunks)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total_len))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(bin_chunks), b"BIN\x00"))
        f.write(bin_chunks)

    with open(out_path, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()

    return {
        "fileSizeBytes": os.path.getsize(out_path),
        "triangleCount": total_tris,
        "vertexCount": total_verts,
        "sha256": sha,
    }


def build_all():
    specs = []

    def emit(key, title, dims, fn):
        mb = MeshBuilder()
        fn(mb)
        out_path = os.path.join(OUT_DIR, f"{key}.glb")
        meta = export_glb(mb, out_path)
        specs.append({
            "assetId": key,
            "title": title,
            "path": f"/labs3d/models/{key}.glb",
            "source": "Original XPEDITION Procedural PBR (Python/NumPy glTF 2.0)",
            "license": "MIT (Original Project Asset)",
            "dimensionsMeters": dims,
            "arVrReady": True,
            "lodSupport": "Runtime LOD & adaptive DPR",
            **meta,
        })

    # 1. Borosilicate Beaker
    def mk_beaker(m):
        m.add_cylinder(1, 0, 0.055, 0, 0.042, 0.044, 0.11, 28)
        m.add_cylinder(2, 0, 0.111, 0, 0.045, 0.046, 0.005, 28)
        m.add_cylinder(0, 0, 0.002, 0, 0.042, 0.042, 0.004, 24)
    emit("lab_beaker", "Borosilicate Beaker (250 mL)", [0.09, 0.11, 0.09], mk_beaker)

    # 2. Conical Flask
    def mk_flask(m):
        m.add_cylinder(1, 0, 0.045, 0, 0.052, 0.018, 0.09, 28)
        m.add_cylinder(1, 0, 0.115, 0, 0.018, 0.019, 0.05, 24)
        m.add_cylinder(2, 0, 0.141, 0, 0.022, 0.022, 0.005, 24)
    emit("lab_flask", "Erlenmeyer Conical Flask", [0.10, 0.14, 0.10], mk_flask)

    # 3. Burette & Retort Stand
    def mk_burette(m):
        m.add_box(3, 0, 0.012, 0, 0.22, 0.024, 0.16)
        m.add_cylinder(0, -0.07, 0.34, 0, 0.007, 0.007, 0.65, 16)
        m.add_box(0, -0.01, 0.44, 0, 0.13, 0.016, 0.022)
        m.add_cylinder(1, 0.04, 0.42, 0, 0.011, 0.011, 0.44, 20)
        m.add_cylinder(6, 0.04, 0.20, 0, 0.015, 0.015, 0.02, 16)
        m.add_box(7, 0.06, 0.20, 0, 0.028, 0.008, 0.01)
    emit("lab_burette_stand", "Precision Burette & Retort Stand", [0.22, 0.66, 0.16], mk_burette)

    # 4. Pendulum Gantry Rig
    def mk_pendulum(m):
        m.add_box(3, 0, 0.015, 0, 0.34, 0.03, 0.22)
        m.add_cylinder(0, -0.13, 0.34, 0, 0.01, 0.01, 0.65, 16)
        m.add_cylinder(0, 0.13, 0.34, 0, 0.01, 0.01, 0.65, 16)
        m.add_box(0, 0, 0.66, 0, 0.28, 0.024, 0.028)
        m.add_cylinder(5, 0, 0.64, 0, 0.016, 0.016, 0.03, 16)
    emit("lab_pendulum_rig", "Precision Pendulum & Spring Rig", [0.34, 0.68, 0.22], mk_pendulum)

    # 5. Optical Bench
    def mk_optics(m):
        m.add_box(0, 0, 0.03, 0, 1.05, 0.032, 0.08)
        m.add_box(3, -0.46, 0.01, 0, 0.10, 0.02, 0.14)
        m.add_box(3, 0.46, 0.01, 0, 0.10, 0.02, 0.14)
        # Laser source mount
        m.add_box(3, -0.38, 0.10, 0, 0.06, 0.11, 0.06)
        m.add_cylinder(7, -0.35, 0.16, 0, 0.018, 0.018, 0.11, 18, axis="x")
        # Lens carrier + lens
        m.add_box(3, 0.0, 0.09, 0, 0.05, 0.10, 0.06)
        m.add_cylinder(1, 0.0, 0.17, 0, 0.052, 0.052, 0.014, 24, axis="x")
        # Screen
        m.add_box(2, 0.38, 0.17, 0, 0.016, 0.18, 0.16)
    emit("lab_optics_bench", "Graduated Optical Bench & Lens", [1.05, 0.26, 0.16], mk_optics)

    # 6. Induction Coil & Magnet Rig
    def mk_coil(m):
        m.add_box(3, 0, 0.015, 0, 0.34, 0.03, 0.20)
        m.add_cylinder(4, 0, 0.12, 0, 0.055, 0.055, 0.16, 28, axis="x")
        m.add_cylinder(2, -0.082, 0.12, 0, 0.068, 0.068, 0.012, 24, axis="x")
        m.add_cylinder(2, 0.082, 0.12, 0, 0.068, 0.068, 0.012, 24, axis="x")
        m.add_cylinder(7, -0.12, 0.042, 0.06, 0.01, 0.01, 0.025, 14)
        m.add_cylinder(8, 0.12, 0.042, 0.06, 0.01, 0.01, 0.025, 14)
    emit("lab_coil_rig", "Copper Solenoid & Induction Rig", [0.34, 0.19, 0.20], mk_coil)

    # 7. Compound Binocular Microscope
    def mk_microscope(m):
        m.add_box(2, 0, 0.02, 0, 0.20, 0.04, 0.26)
        m.add_cylinder(6, 0, 0.045, 0.03, 0.025, 0.025, 0.015, 18)
        m.add_box(2, 0, 0.17, -0.08, 0.045, 0.26, 0.05)
        m.add_box(3, 0, 0.14, 0.02, 0.14, 0.012, 0.14)
        m.add_box(1, 0, 0.15, 0.02, 0.075, 0.004, 0.028)
        m.add_cylinder(0, 0, 0.22, 0.02, 0.03, 0.03, 0.02, 20)
        m.add_cylinder(0, 0, 0.185, 0.02, 0.01, 0.012, 0.055, 16)
        m.add_box(2, 0, 0.29, -0.01, 0.08, 0.07, 0.11)
        m.add_cylinder(3, -0.026, 0.35, 0.03, 0.014, 0.014, 0.09, 16)
        m.add_cylinder(3, 0.026, 0.35, 0.03, 0.014, 0.014, 0.09, 16)
        m.add_cylinder(3, -0.03, 0.11, -0.07, 0.02, 0.02, 0.04, 16, axis="x")
    emit("lab_microscope", "Compound Binocular Microscope", [0.20, 0.40, 0.26], mk_microscope)

    # 8. Solderless Breadboard & Components
    def mk_breadboard(m):
        m.add_box(2, 0, 0.01, 0, 0.26, 0.02, 0.11)
        m.add_box(7, 0, 0.021, -0.044, 0.24, 0.002, 0.005)
        m.add_box(8, 0, 0.021, 0.044, 0.24, 0.002, 0.005)
        m.add_box(3, -0.04, 0.026, 0, 0.045, 0.012, 0.018)
        m.add_cylinder(4, 0.04, 0.028, 0, 0.006, 0.006, 0.032, 14, axis="x")
        m.add_sphere(7, 0.09, 0.034, -0.015, 0.01, 10, 14)
        m.add_cylinder(8, -0.09, 0.035, 0.015, 0.008, 0.008, 0.028, 14)
    emit("lab_breadboard", "830-Point Solderless Breadboard", [0.26, 0.045, 0.11], mk_breadboard)

    # 9. Dual-Channel Digital Oscilloscope
    def mk_scope(m):
        m.add_box(2, 0, 0.10, 0, 0.34, 0.20, 0.16)
        m.add_box(3, -0.05, 0.11, 0.081, 0.19, 0.13, 0.006)
        m.add_box(6, -0.05, 0.11, 0.085, 0.17, 0.11, 0.002)
        for idx_k, ky in enumerate([0.15, 0.11, 0.07]):
            m.add_cylinder(3, 0.11, ky, 0.086, 0.014, 0.014, 0.014, 16, axis="z")
        m.add_cylinder(0, 0.08, 0.035, 0.086, 0.009, 0.009, 0.016, 14, axis="z")
        m.add_cylinder(0, 0.13, 0.035, 0.086, 0.009, 0.009, 0.016, 14, axis="z")
    emit("lab_oscilloscope", "Dual-Channel Digital Oscilloscope", [0.34, 0.20, 0.18], mk_scope)

    # 10. 6-DOF Articulated Robotic Arm
    def mk_robot(m):
        m.add_cylinder(3, 0, 0.025, 0, 0.11, 0.12, 0.05, 24)
        m.add_cylinder(2, 0, 0.09, 0, 0.075, 0.075, 0.08, 22)
        m.add_cylinder(8, 0, 0.15, 0, 0.05, 0.05, 0.09, 18, axis="z")
        m.add_box(2, 0.07, 0.26, 0, 0.055, 0.24, 0.055)
        m.add_cylinder(8, 0.09, 0.38, 0, 0.042, 0.042, 0.08, 18, axis="z")
        m.add_box(2, 0.20, 0.39, 0, 0.22, 0.045, 0.045)
        m.add_cylinder(0, 0.32, 0.39, 0, 0.024, 0.024, 0.05, 16, axis="x")
        m.add_box(3, 0.36, 0.405, 0, 0.05, 0.012, 0.024)
        m.add_box(3, 0.36, 0.375, 0, 0.05, 0.012, 0.024)
    emit("lab_robot_arm", "6-DOF Articulated Robotic Arm", [0.44, 0.44, 0.24], mk_robot)

    # 11. Interactive AI Compute Workstation
    def mk_workstation(m):
        m.add_box(3, 0, 0.01, 0, 0.22, 0.016, 0.18)
        m.add_box(0, 0, 0.15, -0.04, 0.04, 0.28, 0.03)
        m.add_box(3, 0, 0.28, -0.02, 0.56, 0.32, 0.024)
        m.add_box(6, 0, 0.28, -0.006, 0.52, 0.28, 0.004)
        m.add_box(2, 0, 0.012, 0.14, 0.36, 0.014, 0.12)
        m.add_box(3, 0.36, 0.18, -0.04, 0.16, 0.36, 0.32)
        m.add_box(8, 0.36, 0.32, 0.122, 0.10, 0.01, 0.004)
    emit("lab_workstation", "AI & CS Compute Workstation", [0.68, 0.44, 0.40], mk_workstation)

    # 12. Digital Lab Meter / Balance Console
    def mk_meter(m):
        m.add_box(2, 0, 0.035, 0, 0.20, 0.07, 0.22)
        m.add_box(0, 0, 0.075, -0.02, 0.15, 0.01, 0.14)
        m.add_box(3, 0, 0.045, 0.111, 0.14, 0.04, 0.006)
        m.add_box(6, 0, 0.045, 0.115, 0.12, 0.028, 0.002)
    emit("lab_meter", "Digital Lab Meter & Balance", [0.20, 0.08, 0.22], mk_meter)

    manifest = {
        "schemaVersion": "1.0.0",
        "phase": "7C",
        "coordinateSystem": "glTF-2.0 Right-Handed Y-Up (Meters)",
        "assetCount": len(specs),
        "totalTriangles": sum(s["triangleCount"] for s in specs),
        "totalBytes": sum(s["fileSizeBytes"] for s in specs),
        "assets": specs,
    }
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"Generated {len(specs)} PBR GLB models ({manifest['totalTriangles']} tris, {manifest['totalBytes']} bytes) -> {MANIFEST_PATH}")


if __name__ == "__main__":
    build_all()

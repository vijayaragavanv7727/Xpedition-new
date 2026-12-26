# XPEDITION Phase 4A.1 — Environment Setup & Hardware Audit

- **Date:** 2026-12-27
- **Canonical Workspace:** `C:\Users\VIJAYA RAGAVAN\Desktop\xpedition\XPEDITION\Production`
- **Branch:** `phase-4a/realistic-3d-world` (from Phase 4.1 checkpoint `e5b6e53`)
- **Additional Expenditure:** **₹0**

---

## 1. Verified Development Machine Hardware

| Component | Verified Specification |
|---|---|
| **Operating System** | Microsoft Windows 11 Home Single Language `10.0.26300` (Build `26300`) |
| **CPU** | Intel(R) Core(TM) Ultra 5 225U (`12` cores / `14` logical threads) |
| **System RAM** | `15.46 GB` total (`2.16 GB` free at initial audit) |
| **Integrated GPU** | Intel(R) Graphics — Driver `32.0.101.8508`, Status `OK`, `2048 MB` reported VRAM |
| **WebGL Renderer (Verified in Chromium)** | `ANGLE (Intel, Intel(R) Graphics (0x00007D41) Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| **Disk (`C:`)** | `182.6 GB` free / `475.39 GB` total |

---

## 2. Installed & Verified Software Toolchain

| Tool / Package | Version | Source / Publisher | Location / Status |
|---|---|---|---|
| **Blender LTS** | **`4.5.10 LTS`** (`hash 6dc0b208d1b5`) | Official Blender Foundation (`https://download.blender.org/release/Blender4.5/blender-4.5.10-windows-x64.zip`) — SHA-256 verified exact match `ef6d846b8015f47ade6df3f9322ce17419080a5d922fa562b6c966064fe30dce` | `C:\Users\VIJAYA RAGAVAN\Tools\blender-4.5.10-windows-x64\blender.exe` (`882.9 MB` extracted, outside Git repo) |
| **Node.js / npm** | `v22.14.0` / `10.9.2` | Pre-installed | Verified on PATH |
| **Python** | `3.14.10` (+ Blender bundled Python 3.11) | Pre-installed + Blender LTS | Verified |
| **Git** | `2.55.0.windows.3` | Pre-installed | Verified |
| **Docker** | `29.10.1` | Pre-installed (Desktop running) | Verified with `postgres:16-alpine` |
| **Three.js / R3F / Drei** | `three@0.185.1`, `@react-three/fiber@8.17.10`, `@react-three/drei@9.122.0` | Existing `package.json` | Reused cleanly (zero duplicate installs) |
| **Playwright Chromium** | `@playwright/test@1.63.0` | Existing `package.json` | Verified real hardware ANGLE D3D11 WebGL |
| **Android Studio / Godot 4** | Intentionally deferred | Per Stage 4A.1 instructions | Not installed during browser milestone |

---

## 3. Blender Headless Smoke Test Verification

Command executed:
```powershell
& "C:\Users\VIJAYA RAGAVAN\Tools\blender-4.5.10-windows-x64\blender.exe" --background --python tools/blender/smoke_test.py -- --output test/artifacts/phase4a/smoke_test.glb
```

Verified result:
- **Blender Version:** `4.5.10`
- **Export Duration:** `0.015 s`
- **Output:** `test/artifacts/phase4a/smoke_test.glb` (`3,684 bytes`, `60` triangles, `ok: true`, Draco library detected natively)
- **Admin / UAC Bypass Required:** None (clean official portable ZIP extraction verified via cryptographic SHA-256)

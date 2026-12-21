#!/usr/bin/env python3
"""
XIRA Model Lab — Sanitized Self-Contained Google Colab v0.2 Training Bundle Packager.

Builds a strictly allowlisted ZIP bundle (`xira/model-lab/bundles/xira-slm-0.2-colab-bundle.zip`)
containing ONLY validated XIRA EDU v0.3 datasets (and frozen historical regression set),
optimized v0.2 training/evaluation/validation scripts, v0.2 experiment configs, Colab
requirements, license notices, and the 12-stage fail-fast Colab T4 notebook.

Automatically scans EVERY bundled file for API keys, credentials, PII, forbidden paths,
and binary model weights before finalizing the archive.
"""

from __future__ import annotations

import ast
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path
from typing import List

ROOT = Path(__file__).resolve().parents[3]
BUNDLE_DIR = ROOT / "xira" / "model-lab" / "bundles"
BUNDLE_PATH = BUNDLE_DIR / "xira-slm-0.2-colab-bundle.zip"

ALLOWLIST_FILES: List[str] = [
    "xira/model-lab/README.md",
    "xira/model-lab/LICENSE_NOTICES.txt",
    "xira/model-lab/requirements.txt",
    "xira/model-lab/requirements-colab.txt",
    "xira/model-lab/configs/slm_v02_exp1_lr2e5_r8.yaml",
    "xira/model-lab/configs/slm_v02_exp2_lr5e5_r16.yaml",
    "xira/model-lab/configs/slm_v02_exp3_lr1e5_r8.yaml",
    "xira/model-lab/data/v0.3/provenance_manifest.json",
    "xira/model-lab/data/v0.3/dataset_quality_report_v03.json",
    "xira/model-lab/data/v0.3/train.jsonl",
    "xira/model-lab/data/v0.3/val_dev.jsonl",
    "xira/model-lab/data/v0.3/test_independent_v03.jsonl",
    "xira/model-lab/data/v0.3/historical_regression_30.jsonl",
    "xira/model-lab/scripts/validate_dataset.py",
    "xira/model-lab/scripts/train_lora.py",
    "xira/model-lab/scripts/evaluate_xira.py",
    "xira/model-lab/notebooks/xira_slm_v02_colab_t4.ipynb",
]

FORBIDDEN_EXTS = (".gguf", ".safetensors", ".pt", ".pth", ".bin", ".ckpt", ".env", ".pem", ".key")

SECRET_AND_PII_PATTERNS = [
    re.compile(r"gsk_[A-Za-z0-9]{16,}"),
    re.compile(r"AIzaSy[A-Za-z0-9_-]{20,}"),
    re.compile(r"sk-[A-Za-z0-9]{16,}"),
    re.compile(r"tvly-[A-Za-z0-9]{12,}"),
    re.compile(r"ghp_[A-Za-z0-9]{20,}"),
    re.compile(r"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}"),
    re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),
]


def main() -> int:
    BUNDLE_DIR.mkdir(parents=True, exist_ok=True)
    missing = [rel for rel in ALLOWLIST_FILES if not (ROOT / rel).exists()]
    if missing:
        print(f"ERROR: Missing required bundle files: {missing}")
        return 1

    # Strict sanitization audit BEFORE zipping
    for rel in ALLOWLIST_FILES:
        lower = rel.lower()
        if ".env" in lower or "checkpoint" in lower or "archive" in lower or lower.endswith(FORBIDDEN_EXTS):
            print(f"ERROR: Forbidden path/extension in allowlist: {rel}")
            return 1
        text = (ROOT / rel).read_text(encoding="utf-8")
        for pat in SECRET_AND_PII_PATTERNS:
            m = pat.search(text)
            if m:
                print(f"ERROR: Secret or PII pattern '{pat.pattern}' detected in {rel}")
                return 1

    # Validate notebook JSON & Python syntax of every code cell
    nb_path = ROOT / "xira/model-lab/notebooks/xira_slm_v02_colab_t4.ipynb"
    nb = json.loads(nb_path.read_text(encoding="utf-8"))
    code_cells = [c for c in nb.get("cells", []) if c.get("cell_type") == "code"]
    if len(code_cells) < 12:
        print(f"ERROR: Expected >= 12 code cells in v0.2 notebook, found {len(code_cells)}")
        return 1
    for i, cell in enumerate(code_cells, start=1):
        src = "".join(cell.get("source", []))
        non_magic = "\n".join(line for line in src.splitlines() if not line.lstrip().startswith(("!", "%")))
        ast.parse(non_magic)

    with zipfile.ZipFile(BUNDLE_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel in ALLOWLIST_FILES:
            zf.write(ROOT / rel, arcname=rel)

    sha = hashlib.sha256(BUNDLE_PATH.read_bytes()).hexdigest()
    size_kb = round(BUNDLE_PATH.stat().st_size / 1024, 2)
    print("==========================================================")
    print("XIRA-SLM-0.2 COLAB BUNDLE PACKAGED & SANITIZED")
    print("==========================================================")
    print(f"Bundle Path : {BUNDLE_PATH}")
    print(f"File Count  : {len(ALLOWLIST_FILES)} allowlisted files (0 .env, 0 keys, 0 PII, 0 weights)")
    print(f"Bundle Size : {size_kb} KB")
    print(f"SHA-256     : {sha}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

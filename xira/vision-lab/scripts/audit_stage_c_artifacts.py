#!/usr/bin/env python3
"""
XPEDITION Phase 3A.2 Stage C — Immutable Colab Archive Verifier & Contact Sheet Builder

Verifies:
  - Exact archive size & SHA-256 checksum
  - ZIP CRC integrity & path-traversal / executable rejection
  - PNG magic-byte signatures, IHDR dimensions & per-file SHA-256
  - JSONL metrics validity & record-to-file correspondence
  - Absence of API keys / JWTs / secrets across all text files
  - Preserves original ZIP & original status reports unchanged
  - Generates a complete Stage C visual-review contact sheet covering ALL valid outputs
"""

from __future__ import annotations

import hashlib
import json
import pathlib
import re
import shutil
import struct
import sys
import zipfile
from typing import Any, Dict, List

ROOT = pathlib.Path(__file__).resolve().parents[3]
OUTPUTS_DIR = ROOT / "xira" / "vision-lab" / "outputs"
ZIP_CANDIDATES = [
    OUTPUTS_DIR / "xira-vision-baseline-results.zip",
    OUTPUTS_DIR / "xira-vision-baseline-results (1).zip",
]
ZIP_PATH = next((p for p in ZIP_CANDIDATES if p.exists()), ZIP_CANDIDATES[0])
AUDIT_DIR = OUTPUTS_DIR / "stage_c_audit"

EXPECTED_SIZE = 1_967_642
EXPECTED_SHA256 = "900d4065d89ab9b8a2bde4ad0af0eafe2fc6542c4aefaac4e6ef9b5d459d457f"

FORBIDDEN_EXTS = {".exe", ".dll", ".bat", ".cmd", ".ps1", ".sh", ".vbs", ".msi", ".so"}
SECRET_RE = re.compile(
    r"(AIzaSy[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|hf_[A-Za-z0-9]{20,}|"
    r"SUPABASE_SERVICE_ROLE_KEY|YOUTUBE_API_KEY|eyJhbGciOiJIUzI1NiIs)"
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def parse_png_header(data: bytes) -> tuple[bool, int, int]:
    if len(data) < 24:
        return False, 0, 0
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        return False, 0, 0
    w, h = struct.unpack(">II", data[16:24])
    return True, int(w), int(h)


def verify_and_extract(zip_path: pathlib.Path = ZIP_PATH, out_dir: pathlib.Path = AUDIT_DIR) -> Dict[str, Any]:
    if not zip_path.exists():
        raise FileNotFoundError(f"Archive not found: {zip_path}")

    raw_zip = zip_path.read_bytes()
    size = len(raw_zip)
    sha = sha256_bytes(raw_zip)

    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    entries: List[Dict[str, Any]] = []
    with zipfile.ZipFile(zip_path, "r") as zf:
        crc_bad = zf.testzip()
        for info in zf.infolist():
            name = info.filename
            if name.startswith("/") or name.startswith("\\") or ".." in pathlib.PurePosixPath(name).parts:
                raise RuntimeError(f"Unsafe ZIP path traversal detected: {name}")
            if pathlib.Path(name).suffix.lower() in FORBIDDEN_EXTS:
                raise RuntimeError(f"Unexpected executable file in ZIP: {name}")
            target = (out_dir / name).resolve()
            if not str(target).startswith(str(out_dir.resolve())):
                raise RuntimeError(f"Extracted target escapes audit dir: {target}")
            if info.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(info, "r") as src, open(target, "wb") as dst:
                    dst.write(src.read())
            entries.append(
                {
                    "name": name,
                    "size": info.file_size,
                    "crc": f"0x{info.CRC:08x}",
                    "is_dir": info.is_dir(),
                }
            )

    # PNG inspection
    png_files: List[Dict[str, Any]] = []
    for p in sorted(out_dir.rglob("*.png")):
        data = p.read_bytes()
        valid, w, h = parse_png_header(data)
        png_files.append(
            {
                "rel_path": str(p.relative_to(out_dir)).replace("\\", "/"),
                "valid_png": valid,
                "width": w,
                "height": h,
                "bytes": len(data),
                "sha256": sha256_bytes(data),
            }
        )

    # Secret scan across text/json/jsonl/csv
    secret_leaks: List[str] = []
    text_files: List[str] = []
    for p in sorted(out_dir.rglob("*")):
        if p.is_file() and p.suffix.lower() in {".json", ".jsonl", ".csv", ".txt", ".md", ".log"}:
            rel = str(p.relative_to(out_dir)).replace("\\", "/")
            text_files.append(rel)
            txt = p.read_text(encoding="utf-8", errors="ignore")
            if SECRET_RE.search(txt):
                secret_leaks.append(rel)

    # Parse *.jsonl & check record -> image file correspondence
    metrics_paths = sorted(out_dir.rglob("*.jsonl"))
    records: List[Dict[str, Any]] = []
    jsonl_errors: List[str] = []
    missing_outputs: List[str] = []
    for mp in metrics_paths:
        for idx, line in enumerate(mp.read_text(encoding="utf-8").splitlines(), start=1):
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
                records.append(rec)
                rel_out = rec.get("output_image")
                if rel_out:
                    candidate = out_dir / str(rel_out).replace("\\", "/")
                    if not candidate.exists():
                        missing_outputs.append(str(rel_out))
            except Exception as exc:
                jsonl_errors.append(f"{mp.name}:{idx}: {exc}")

    # Build complete Stage C visual review contact sheet covering ALL valid outputs + inputs
    contact_sheet_path = out_dir / "stage_c_complete_contact_sheet.png"
    try:
        from PIL import Image, ImageDraw
        ordered_tiles: List[tuple[str, pathlib.Path]] = []
        for p in sorted((out_dir / "inputs").glob("*.png")) if (out_dir / "inputs").exists() else []:
            ordered_tiles.append((f"INPUT: {p.stem}", p))
        for p in sorted((out_dir / "images").glob("*.png")) if (out_dir / "images").exists() else []:
            ordered_tiles.append((f"OUT: {p.stem}", p))
        if ordered_tiles:
            tile_size = 320
            label_h = 34
            cols = 4
            rows = (len(ordered_tiles) + cols - 1) // cols
            sheet = Image.new("RGB", (cols * tile_size, rows * (tile_size + label_h)), (10, 16, 30))
            draw = ImageDraw.Draw(sheet)
            for idx, (label, img_p) in enumerate(ordered_tiles):
                r, c = divmod(idx, cols)
                im = Image.open(img_p).convert("RGB").resize((tile_size, tile_size), Image.Resampling.LANCZOS)
                x, y = c * tile_size, r * (tile_size + label_h)
                sheet.paste(im, (x, y))
                draw.rectangle([x, y + tile_size, x + tile_size, y + tile_size + label_h], fill=(15, 23, 42))
                draw.text((x + 8, y + tile_size + 10), label[:38], fill=(224, 242, 254))
            sheet.save(contact_sheet_path)
    except Exception as exc:
        print(f"WARN: contact sheet build failed: {exc}", file=sys.stderr)

    # Load all JSON reports inside archive
    json_reports: Dict[str, Any] = {}
    for jp in sorted(out_dir.rglob("*.json")):
        rel = str(jp.relative_to(out_dir)).replace("\\", "/")
        try:
            json_reports[rel] = json.loads(jp.read_text(encoding="utf-8"))
        except Exception as exc:
            json_reports[rel] = {"parse_error": str(exc)}

    return {
        "archive_path": str(zip_path),
        "archive_size_bytes": size,
        "expected_size_match": size == EXPECTED_SIZE,
        "archive_sha256": sha,
        "expected_sha256_match": sha == EXPECTED_SHA256,
        "zip_crc_ok": crc_bad is None,
        "zip_crc_bad_member": crc_bad,
        "entry_count": len(entries),
        "entries": entries,
        "png_files": png_files,
        "text_files": text_files,
        "secret_leaks": secret_leaks,
        "jsonl_parse_errors": jsonl_errors,
        "missing_output_files": missing_outputs,
        "complete_contact_sheet": str(contact_sheet_path.relative_to(out_dir)) if contact_sheet_path.exists() else None,
        "metrics_record_count": len(records),
        "metrics_records": records,
        "json_reports": json_reports,
    }


if __name__ == "__main__":
    report = verify_and_extract()
    summary_path = AUDIT_DIR / "stage_c_integrity_report.json"
    summary_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k not in {"entries", "json_reports"}}, indent=2))
    print("\n--- JSON REPORTS IN ARCHIVE ---")
    for name, body in report["json_reports"].items():
        print(f"=== {name} ===")
        print(json.dumps(body, indent=2)[:2000])
    if not (
        report["expected_size_match"]
        and report["expected_sha256_match"]
        and report["zip_crc_ok"]
        and len(report["secret_leaks"]) == 0
        and len(report["jsonl_parse_errors"]) == 0
    ):
        sys.exit(1)

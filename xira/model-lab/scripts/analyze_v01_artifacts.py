#!/usr/bin/env python3
"""
XIRA Model Lab — Phase 2C.1 & 2C.2 Forensic Artifact Verifier & Root Cause Analyzer.

Safely verifies `xira/model-lab/xira-slm-0.1-trained-artifacts.zip`, extracts an
immutable local archive (without modifying the original ZIP), verifies all SHA-256
checksums, inspects training metrics / adapter config / tokenizer / provenance, and
performs an item-by-item forensic comparison of Base Qwen2.5-1.5B-Instruct vs
Fine-Tuned XIRA-SLM-0.1 across all 30 frozen held-out test records.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import sys
import zipfile
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[3]
ZIP_PATH = ROOT / "xira" / "model-lab" / "xira-slm-0.1-trained-artifacts.zip"
ARCHIVE_DIR = ROOT / "xira" / "model-lab" / "archives" / "xira-slm-0.1-immutable"
FROZEN_TEST_PATH = ROOT / "xira" / "model-lab" / "data" / "v0.2" / "test_frozen.jsonl"
REPORT_JSON_PATH = ROOT / "xira" / "model-lab" / "archives" / "v01_forensic_analysis.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def safe_extract_zip(zip_path: Path, target_dir: Path) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    target_resolved = target_dir.resolve()
    with zipfile.ZipFile(zip_path, "r") as zf:
        bad = zf.testzip()
        if bad is not None:
            raise RuntimeError(f"ZIP CRC integrity check failed on entry: {bad}")
        for info in zf.infolist():
            name = info.filename
            if name.startswith("/") or name.startswith("\\") or ".." in Path(name).parts:
                raise RuntimeError(f"Unsafe Zip-Slip path detected: {name}")
            dest = (target_dir / name).resolve()
            if not str(dest).startswith(str(target_resolved)):
                raise RuntimeError(f"Path traversal escaped target dir: {name}")
            entries.append(
                {
                    "filename": name,
                    "compress_size": info.compress_size,
                    "file_size": info.file_size,
                    "is_dir": info.is_dir(),
                }
            )
        if not target_dir.exists():
            target_dir.mkdir(parents=True, exist_ok=True)
            zf.extractall(target_dir)
    return entries


def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]


def main() -> int:
    if not ZIP_PATH.exists():
        print(f"ERROR: Archive not found at {ZIP_PATH}")
        return 1

    zip_sha = sha256_file(ZIP_PATH)
    entries = safe_extract_zip(ZIP_PATH, ARCHIVE_DIR)

    # Preserve an untouched read-only copy of the original ZIP alongside extracted immutable tree
    orig_copy = ARCHIVE_DIR / "original_archive_copy.zip"
    if not orig_copy.exists():
        shutil.copy2(ZIP_PATH, orig_copy)

    # Compute actual SHA-256 of every extracted file and verify against adapter/artifact_checksums.json
    extracted_files: Dict[str, Dict[str, Any]] = {}
    for p in sorted(ARCHIVE_DIR.rglob("*")):
        if p.is_file() and p.name != "original_archive_copy.zip":
            rel = p.relative_to(ARCHIVE_DIR).as_posix()
            extracted_files[rel] = {
                "size_bytes": p.stat().st_size,
                "sha256": sha256_file(p),
            }

    checksums_path = ARCHIVE_DIR / "adapter" / "artifact_checksums.json"
    recorded_checksums = json.loads(checksums_path.read_text(encoding="utf-8")) if checksums_path.exists() else {}
    checksum_mismatches: List[str] = []
    checksum_verified = 0
    for fname, expected_sha in recorded_checksums.items():
        actual = extracted_files.get(f"adapter/{fname}", {}).get("sha256")
        if actual != expected_sha:
            checksum_mismatches.append(f"{fname}: expected {expected_sha}, got {actual}")
        else:
            checksum_verified += 1

    adapter_cfg = json.loads((ARCHIVE_DIR / "adapter" / "adapter_config.json").read_text(encoding="utf-8"))
    training_metrics = json.loads((ARCHIVE_DIR / "adapter" / "training_metrics.json").read_text(encoding="utf-8"))
    eval_base = json.loads((ARCHIVE_DIR / "evaluations" / "eval_base_qwen.json").read_text(encoding="utf-8"))
    eval_ft = json.loads((ARCHIVE_DIR / "evaluations" / "eval_xira_slm_0.1.json").read_text(encoding="utf-8"))
    base_preds = {r["record_id"]: r["prediction"] for r in load_jsonl(ARCHIVE_DIR / "evaluations" / "base_qwen_preds.jsonl")}
    ft_preds = {r["record_id"]: r["prediction"] for r in load_jsonl(ARCHIVE_DIR / "evaluations" / "xira_slm_0.1_preds.jsonl")}
    frozen_rows = {r["record_id"]: r for r in load_jsonl(FROZEN_TEST_PATH)}

    base_res = {r["record_id"]: r for r in eval_base["results"]}
    ft_res = {r["record_id"]: r for r in eval_ft["results"]}

    both_passed: List[Dict[str, Any]] = []
    both_failed: List[Dict[str, Any]] = []
    xira_improved: List[Dict[str, Any]] = []
    xira_regressed: List[Dict[str, Any]] = []

    for rid, row in frozen_rows.items():
        br = base_res[rid]
        fr = ft_res[rid]
        bp = base_preds.get(rid, "")
        fp = ft_preds.get(rid, "")
        item = {
            "record_id": rid,
            "subject": row["subject"],
            "topic": row["topic"],
            "task_type": row["task_type"],
            "difficulty": row["difficulty"],
            "instruction": row["instruction"],
            "expected_response": row["expected_response"],
            "base_passed": br["passed"],
            "base_checks": br["checks"],
            "base_len": len(bp),
            "base_pred": bp,
            "ft_passed": fr["passed"],
            "ft_checks": fr["checks"],
            "ft_len": len(fp),
            "ft_pred": fp,
        }
        if br["passed"] and fr["passed"]:
            both_passed.append(item)
        elif not br["passed"] and not fr["passed"]:
            both_failed.append(item)
        elif not br["passed"] and fr["passed"]:
            xira_improved.append(item)
        else:
            xira_regressed.append(item)

    report = {
        "zip_path": str(ZIP_PATH),
        "zip_size_bytes": ZIP_PATH.stat().st_size,
        "zip_sha256": zip_sha,
        "zip_entry_count": len(entries),
        "checksum_verified_count": checksum_verified,
        "checksum_mismatches": checksum_mismatches,
        "extracted_files": extracted_files,
        "adapter_config": adapter_cfg,
        "training_metrics": training_metrics,
        "eval_summary": {
            "base_passed": eval_base["passed"],
            "base_total": eval_base["total_evaluated"],
            "base_pct": eval_base["pass_rate_pct"],
            "ft_passed": eval_ft["passed"],
            "ft_total": eval_ft["total_evaluated"],
            "ft_pct": eval_ft["pass_rate_pct"],
            "delta_pct": round(eval_ft["pass_rate_pct"] - eval_base["pass_rate_pct"], 1),
        },
        "classification_counts": {
            "both_passed": len(both_passed),
            "both_failed": len(both_failed),
            "xira_improved": len(xira_improved),
            "xira_regressed": len(xira_regressed),
        },
        "xira_regressed": xira_regressed,
        "xira_improved": xira_improved,
        "both_failed": both_failed,
        "both_passed_ids": [x["record_id"] for x in both_passed],
    }

    REPORT_JSON_PATH.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print("==========================================================")
    print("PHASE 2C.1 — XIRA-SLM-0.1 ARTIFACT VERIFICATION")
    print("==========================================================")
    print(f"ZIP Entries      : {len(entries)} (CRC OK, Zip-Slip safe)")
    print(f"SHA-256 Verified : {checksum_verified}/{len(recorded_checksums)} adapter files (mismatches={len(checksum_mismatches)})")
    print(f"Base Model       : {adapter_cfg.get('base_model_name_or_path')} | LoRA r={adapter_cfg.get('r')}, alpha={adapter_cfg.get('lora_alpha')}, dropout={adapter_cfg.get('lora_dropout')}")
    print(f"Quant Mode       : {training_metrics.get('quantization_mode')} | GPU={training_metrics.get('hardware', {}).get('gpu_name')} | Peak VRAM={training_metrics.get('peak_vram_mb')} MB")
    print(f"Training         : steps={training_metrics.get('global_step')}, duration={training_metrics.get('training_duration_seconds')}s, train_loss={training_metrics.get('train_loss')}, eval_loss={training_metrics.get('eval_loss')}")
    print(f"Eval Scores      : Base={eval_base['passed']}/30 ({eval_base['pass_rate_pct']}%) | XIRA-0.1={eval_ft['passed']}/30 ({eval_ft['pass_rate_pct']}%) | Delta={report['eval_summary']['delta_pct']:+.1f}pp")
    print("\n==========================================================")
    print("PHASE 2C.2 — ITEM-BY-ITEM CLASSIFICATION (30 FROZEN ITEMS)")
    print("==========================================================")
    print(f"Both Passed   : {len(both_passed)}")
    print(f"Both Failed   : {len(both_failed)}")
    print(f"XIRA Improved : {len(xira_improved)}")
    print(f"XIRA Regressed: {len(xira_regressed)}")

    def dump_group(title: str, items: List[Dict[str, Any]]) -> None:
        print(f"\n--- {title} ({len(items)}) ---")
        for it in items:
            print(f"\n[{it['record_id']}] {it['subject']} | {it['topic']} | {it['task_type']}")
            print(f"  BASE ({it['base_checks']}, len={it['base_len']}): {it['base_pred'][:280].replace(chr(10), ' ')}")
            print(f"  XIRA ({it['ft_checks']}, len={it['ft_len']}): {it['ft_pred'][:280].replace(chr(10), ' ')}")

    dump_group("XIRA REGRESSED", xira_regressed)
    dump_group("XIRA IMPROVED", xira_improved)
    dump_group("BOTH FAILED", both_failed)
    return 0


if __name__ == "__main__":
    sys.exit(main())

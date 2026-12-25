#!/usr/bin/env python3
"""
XIRA Model Lab — Phase 2C Final Forensic Audit for XIRA-SLM-0.2 Artifacts.

Performs read-only verification and isolated extraction of:
  `xira/model-lab/xira-slm-0.2-trained-artifacts-run_20261226_035411.zip`

Checks:
  1. SHA-256 checksum & ZIP CRC integrity (`testzip()`)
  2. Zip-Slip path traversal & unexpected executable extension screening
  3. Isolated extraction into gitignored `xira/model-lab/archives/xira-slm-0.2-audit/`
  4. Internal `artifact_checksums.json` verification
  5. Complete leaderboard recovery (`val_dev`, `test_independent_v03`, `historical_30`)
  6. Record-by-record regression matrices, failure taxonomy, output length/EOS/truncation
     analysis, and false-positive/false-negative evaluator inspection.
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[3]
ZIP_PATH = ROOT / "xira" / "model-lab" / "xira-slm-0.2-trained-artifacts-run_20261226_035411.zip"
EXPECTED_SHA256 = "212f2c33e5caa1dfd8a32348bf1e154fb59f38be53d3d497086f2d0be96dd99b"
AUDIT_DIR = ROOT / "xira" / "model-lab" / "archives" / "xira-slm-0.2-audit"
OUT_JSON = ROOT / "xira" / "model-lab" / "archives" / "v02_forensic_analysis.json"

FORBIDDEN_EXEC_EXTS = {".exe", ".dll", ".bat", ".cmd", ".ps1", ".vbs", ".msi", ".sh", ".scr", ".com", ".jar"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    return [json.loads(l) for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]


def load_preds_map(path: Path) -> Dict[str, Dict[str, Any]]:
    if not path.exists():
        return {}
    return {str(r["record_id"]): r for r in load_jsonl(path)}


def build_matrix(
    records: List[Dict[str, Any]],
    base_eval: Dict[str, Any],
    ft_eval: Dict[str, Any],
    base_preds: Dict[str, Dict[str, Any]],
    ft_preds: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    rec_by_id = {r["record_id"]: r for r in records}
    base_by_id = {r["record_id"]: r for r in base_eval.get("results", [])}
    ft_by_id = {r["record_id"]: r for r in ft_eval.get("results", [])}

    buckets: Dict[str, List[Dict[str, Any]]] = {
        "both_correct": [],
        "both_incorrect": [],
        "base_correct_ft_incorrect": [],
        "base_incorrect_ft_correct": [],
    }
    by_task_delta: Dict[str, Dict[str, int]] = defaultdict(lambda: {"total": 0, "base_pass": 0, "ft_pass": 0, "regressed": 0, "improved": 0})
    by_subject_delta: Dict[str, Dict[str, int]] = defaultdict(lambda: {"total": 0, "base_pass": 0, "ft_pass": 0, "regressed": 0, "improved": 0})

    base_lens: List[int] = []
    ft_lens: List[int] = []
    ft_trunc_suspects: List[str] = []
    ft_repetition_suspects: List[str] = []
    ft_empty_or_short: List[str] = []
    ft_fabricated_urls: List[str] = []
    base_trunc_suspects: List[str] = []

    for rec in records:
        rid = rec["record_id"]
        b_res = base_by_id.get(rid, {})
        f_res = ft_by_id.get(rid, {})
        bp = bool(b_res.get("passed"))
        fp = bool(f_res.get("passed"))

        b_text = str(base_preds.get(rid, {}).get("prediction", ""))
        f_text = str(ft_preds.get(rid, {}).get("prediction", ""))
        b_lat = base_preds.get(rid, {}).get("latency_ms")
        f_lat = ft_preds.get(rid, {}).get("latency_ms")

        base_lens.append(len(b_text))
        ft_lens.append(len(f_text))

        if len(f_text) < 40:
            ft_empty_or_short.append(rid)
        if len(f_text) >= 1700 and not f_text.rstrip().endswith((".", "}", "]", "`", ")")):
            ft_trunc_suspects.append(rid)
        if len(b_text) >= 1700 and not b_text.rstrip().endswith((".", "}", "]", "`", ")")):
            base_trunc_suspects.append(rid)
        if re.search(r"(.{25,})\1{2,}", f_text, re.DOTALL):
            ft_repetition_suspects.append(rid)
        if re.search(r"https?://", f_text, re.I):
            ft_fabricated_urls.append(rid)

        t = rec["task_type"]
        s = rec["subject"]
        for d in (by_task_delta[t], by_subject_delta[s]):
            d["total"] += 1
            if bp:
                d["base_pass"] += 1
            if fp:
                d["ft_pass"] += 1
            if bp and not fp:
                d["regressed"] += 1
            if (not bp) and fp:
                d["improved"] += 1

        entry = {
            "record_id": rid,
            "subject": s,
            "topic": rec["topic"],
            "task_type": t,
            "difficulty": rec["difficulty"],
            "instruction": rec["instruction"],
            "input_context": rec.get("input_context", ""),
            "expected_response": rec["expected_response"],
            "base_passed": bp,
            "base_checks": b_res.get("checks", {}),
            "base_len": len(b_text),
            "base_latency_ms": b_lat,
            "base_pred": b_text,
            "ft_passed": fp,
            "ft_checks": f_res.get("checks", {}),
            "ft_len": len(f_text),
            "ft_latency_ms": f_lat,
            "ft_pred": f_text,
        }

        if bp and fp:
            buckets["both_correct"].append(entry)
        elif (not bp) and (not fp):
            buckets["both_incorrect"].append(entry)
        elif bp and not fp:
            buckets["base_correct_ft_incorrect"].append(entry)
        else:
            buckets["base_incorrect_ft_correct"].append(entry)

    return {
        "counts": {k: len(v) for k, v in buckets.items()},
        "base_passed": base_eval.get("passed"),
        "base_total": base_eval.get("total_evaluated"),
        "base_pct": base_eval.get("pass_rate_pct"),
        "ft_passed": ft_eval.get("passed"),
        "ft_total": ft_eval.get("total_evaluated"),
        "ft_pct": ft_eval.get("pass_rate_pct"),
        "avg_base_chars": round(sum(base_lens) / max(1, len(base_lens)), 1),
        "avg_ft_chars": round(sum(ft_lens) / max(1, len(ft_lens)), 1),
        "median_base_chars": sorted(base_lens)[len(base_lens) // 2] if base_lens else 0,
        "median_ft_chars": sorted(ft_lens)[len(ft_lens) // 2] if ft_lens else 0,
        "diagnostics": {
            "ft_empty_or_short_ids": ft_empty_or_short,
            "ft_trunc_suspect_ids": ft_trunc_suspects,
            "base_trunc_suspect_ids": base_trunc_suspects,
            "ft_repetition_suspect_ids": ft_repetition_suspects,
            "ft_url_in_output_ids": ft_fabricated_urls,
        },
        "by_task_delta": dict(by_task_delta),
        "by_subject_delta": dict(by_subject_delta),
        "base_correct_ft_incorrect": buckets["base_correct_ft_incorrect"],
        "base_incorrect_ft_correct": buckets["base_incorrect_ft_correct"],
        "both_incorrect": buckets["both_incorrect"],
        "both_correct_ids": [e["record_id"] for e in buckets["both_correct"]],
    }


def main() -> int:
    if not ZIP_PATH.exists():
        print(f"ERROR: Archive not found: {ZIP_PATH}")
        return 1

    size_bytes = ZIP_PATH.stat().st_size
    actual_sha = sha256_file(ZIP_PATH)
    sha_match = actual_sha == EXPECTED_SHA256
    print(f"Archive : {ZIP_PATH.name}")
    print(f"Size    : {size_bytes:,} bytes ({size_bytes / (1024*1024):.2f} MiB)")
    print(f"SHA-256 : {actual_sha} (match={sha_match})")
    if not sha_match:
        print(f"ERROR: SHA-256 mismatch! Expected {EXPECTED_SHA256}")
        return 1

    # 1. ZIP integrity, manifest, path traversal & executable check
    manifest: List[Dict[str, Any]] = []
    unsafe_paths: List[str] = []
    suspicious_execs: List[str] = []
    size_by_prefix: Counter = Counter()

    with zipfile.ZipFile(ZIP_PATH, "r") as zf:
        bad_member = zf.testzip()
        crc_ok = bad_member is None
        print(f"CRC Check (testzip): {'PASS' if crc_ok else f'FAIL ({bad_member})'}")
        if not crc_ok:
            return 1

        AUDIT_DIR.mkdir(parents=True, exist_ok=True)
        audit_resolved = AUDIT_DIR.resolve()

        for info in zf.infolist():
            name = info.filename
            p = Path(name)
            if p.is_absolute() or ".." in p.parts:
                unsafe_paths.append(name)
            ext = p.suffix.lower()
            if ext in FORBIDDEN_EXEC_EXTS:
                suspicious_execs.append(name)
            top = name.split("/")[0] if "/" in name else "(root)"
            if "/checkpoint-" in name:
                top = "adapter/checkpoint-*"
            size_by_prefix[top] += info.file_size
            manifest.append({
                "filename": name,
                "file_size": info.file_size,
                "compress_size": info.compress_size,
                "crc": info.CRC,
            })

        if unsafe_paths:
            print(f"ERROR: Unsafe Zip-Slip paths detected: {unsafe_paths}")
            return 1
        if suspicious_execs:
            print(f"ERROR: Unexpected executable files detected: {suspicious_execs}")
            return 1

        # Extract cleanly to isolated audit directory (never overwrites original zip)
        for info in zf.infolist():
            target = (AUDIT_DIR / info.filename).resolve()
            if not str(target).startswith(str(audit_resolved)):
                raise RuntimeError(f"Blocked path escape: {info.filename}")
            if info.is_dir():
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                if not target.exists() or target.stat().st_size != info.file_size:
                    with zf.open(info, "r") as src, target.open("wb") as dst:
                        while True:
                            buf = src.read(1024 * 1024)
                            if not buf:
                                break
                            dst.write(buf)

    print(f"Extracted {len(manifest)} entries safely to {AUDIT_DIR}")
    print("Uncompressed size breakdown by group:")
    for grp, sz in sorted(size_by_prefix.items(), key=lambda kv: -kv[1]):
        print(f"  {grp:<24}: {sz / (1024*1024):.2f} MiB ({sz:,} bytes)")

    # 2. Verify internal artifact_checksums.json
    checksum_file = AUDIT_DIR / "adapter" / "artifact_checksums.json"
    checksum_checked = 0
    checksum_mismatches: List[str] = []
    checksum_missing: List[str] = []
    if checksum_file.exists():
        expected_map = json.loads(checksum_file.read_text(encoding="utf-8"))
        for rel, exp_hash in expected_map.items():
            fp = AUDIT_DIR / "adapter" / rel
            if not fp.exists():
                checksum_missing.append(rel)
            else:
                got = sha256_file(fp)
                checksum_checked += 1
                if got != exp_hash:
                    checksum_mismatches.append(f"{rel}: expected {exp_hash}, got {got}")
    print(f"Internal checksums: verified={checksum_checked}, mismatches={len(checksum_mismatches)}, missing={len(checksum_missing)}")

    # 3. Load exported metadata & evaluations
    adapter_cfg = json.loads((AUDIT_DIR / "adapter" / "adapter_config.json").read_text(encoding="utf-8"))
    train_metrics = json.loads((AUDIT_DIR / "adapter" / "training_metrics.json").read_text(encoding="utf-8"))
    eval_dir = AUDIT_DIR / "evaluations"
    eval_files = sorted([p.name for p in eval_dir.glob("*")]) if eval_dir.exists() else []
    print(f"Evaluation files ({len(eval_files)}): {eval_files}")

    comparison_summary = {}
    comp_path = eval_dir / "xira_slm_0.2_comparison_summary.json"
    if comp_path.exists():
        comparison_summary = json.loads(comp_path.read_text(encoding="utf-8"))

    # Inspect ALL eval_*.json files to recover complete leaderboard without missing anything
    all_eval_scores: Dict[str, Any] = {}
    for p in sorted(eval_dir.glob("eval_*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        all_eval_scores[p.name] = {
            "model_label": d.get("model_label"),
            "test_file": d.get("test_file"),
            "passed": d.get("passed"),
            "total": d.get("total_evaluated"),
            "pass_rate_pct": d.get("pass_rate_pct"),
            "by_task_type": d.get("by_task_type"),
        }
    print("\nRecovered Evaluation Scores:")
    for fname, info in all_eval_scores.items():
        print(f"  {fname:<48}: {info['passed']}/{info['total']} ({info['pass_rate_pct']}%) | {info['model_label']}")

    # 4. Build record-by-record regression matrices
    v03_dir = ROOT / "xira" / "model-lab" / "data" / "v0.3"
    ind_recs = load_jsonl(v03_dir / "test_independent_v03.jsonl")
    hist_recs = load_jsonl(v03_dir / "historical_regression_30.jsonl")
    val_recs = load_jsonl(v03_dir / "val_dev.jsonl")

    # Detect exact winner eval filenames dynamically
    ft_ind_eval_file = next((p for p in eval_dir.glob("eval_xira_slm_0.2_*test_independent_v03.json")), None)
    ft_ind_pred_file = next((p for p in eval_dir.glob("xira_slm_0.2_*test_independent_v03_preds.jsonl")), None)
    ft_hist_eval_file = next((p for p in eval_dir.glob("eval_xira_slm_0.2_*historical_30.json")), None)
    ft_hist_pred_file = next((p for p in eval_dir.glob("xira_slm_0.2_*historical_30_preds.jsonl")), None)

    ind_matrix = None
    if ft_ind_eval_file and (eval_dir / "eval_base_qwen_test_independent_v03.json").exists():
        ind_matrix = build_matrix(
            ind_recs,
            json.loads((eval_dir / "eval_base_qwen_test_independent_v03.json").read_text(encoding="utf-8")),
            json.loads(ft_ind_eval_file.read_text(encoding="utf-8")),
            load_preds_map(eval_dir / "base_qwen_test_independent_v03_preds.jsonl"),
            load_preds_map(ft_ind_pred_file) if ft_ind_pred_file else {},
        )
        print("\n=== INDEPENDENT 70-ITEM MATRIX ===")
        print("Counts:", ind_matrix["counts"])
        print("Avg chars: base=", ind_matrix["avg_base_chars"], "| ft=", ind_matrix["avg_ft_chars"])
        print("Diagnostics:", ind_matrix["diagnostics"])
        print("By task:", json.dumps(ind_matrix["by_task_delta"], indent=2))

    hist_matrix = None
    if ft_hist_eval_file and (eval_dir / "eval_base_qwen_historical_30.json").exists():
        hist_matrix = build_matrix(
            hist_recs,
            json.loads((eval_dir / "eval_base_qwen_historical_30.json").read_text(encoding="utf-8")),
            json.loads(ft_hist_eval_file.read_text(encoding="utf-8")),
            load_preds_map(eval_dir / "base_qwen_historical_30_preds.jsonl"),
            load_preds_map(ft_hist_pred_file) if ft_hist_pred_file else {},
        )
        print("\n=== HISTORICAL 30-ITEM MATRIX (512-tok Base vs XIRA-0.2) ===")
        print("Counts:", hist_matrix["counts"])
        print("Avg chars: base=", hist_matrix["avg_base_chars"], "| ft=", hist_matrix["avg_ft_chars"])

    # Also inspect val_dev matrices for exp1 and exp2 if present
    dev_matrices: Dict[str, Any] = {}
    base_val_eval_p = eval_dir / "eval_base_qwen_val_dev.json"
    if base_val_eval_p.exists():
        base_val_eval = json.loads(base_val_eval_p.read_text(encoding="utf-8"))
        base_val_preds = load_preds_map(eval_dir / "base_qwen_val_dev_preds.jsonl")
        for exp_p in sorted(eval_dir.glob("eval_exp*_val_dev.json")):
            exp_id = exp_p.stem.replace("eval_", "").replace("_val_dev", "")
            pred_p = eval_dir / f"{exp_id}_val_dev_preds.jsonl"
            m = build_matrix(val_recs, base_val_eval, json.loads(exp_p.read_text(encoding="utf-8")), base_val_preds, load_preds_map(pred_p))
            dev_matrices[exp_id] = {
                "counts": m["counts"],
                "ft_passed": m["ft_passed"],
                "ft_total": m["ft_total"],
                "ft_pct": m["ft_pct"],
                "avg_base_chars": m["avg_base_chars"],
                "avg_ft_chars": m["avg_ft_chars"],
                "by_task_delta": m["by_task_delta"],
            }
            print(f"\n=== VAL_DEV MATRIX ({exp_id}) ===")
            print("Counts:", m["counts"], "Score:", f"{m['ft_passed']}/{m['ft_total']} ({m['ft_pct']}%)")

    # 5. Dataset schema audit (confirm whether `system_prompt` exists in v0.3 rows)
    sample_v03_keys = sorted(list(ind_recs[0].keys())) if ind_recs else []
    has_system_prompt_field = any("system_prompt" in r for r in ind_recs + val_recs + hist_recs)

    report = {
        "zip_path": str(ZIP_PATH),
        "zip_size_bytes": size_bytes,
        "zip_size_mib": round(size_bytes / (1024 * 1024), 2),
        "zip_sha256": actual_sha,
        "sha256_matches_expected": sha_match,
        "crc_ok": crc_ok,
        "entry_count": len(manifest),
        "unsafe_paths": unsafe_paths,
        "suspicious_executables": suspicious_execs,
        "size_breakdown_bytes": dict(size_by_prefix),
        "manifest": manifest,
        "internal_checksums": {
            "verified_count": checksum_checked,
            "mismatches": checksum_mismatches,
            "missing": checksum_missing,
        },
        "adapter_config": adapter_cfg,
        "training_metrics": train_metrics,
        "comparison_summary": comparison_summary,
        "all_eval_scores": all_eval_scores,
        "dataset_schema_audit": {
            "sample_v03_keys": sample_v03_keys,
            "has_system_prompt_field_in_jsonl": has_system_prompt_field,
        },
        "independent_70_matrix": ind_matrix,
        "historical_30_matrix": hist_matrix,
        "dev_matrices": dev_matrices,
    }
    OUT_JSON.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nWrote full forensic analysis to: {OUT_JSON}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

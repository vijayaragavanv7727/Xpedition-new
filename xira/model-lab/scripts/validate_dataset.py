#!/usr/bin/env python3
"""
XIRA Model Lab — Dataset Validator & Leakage/PII/License Auditor.

Checks:
  1. Required schema fields on every JSONL row
  2. Allowed open licenses & verified quality_status
  3. Zero PII patterns (emails, phone numbers, API keys)
  4. Zero unsafe HTML/JS/SQL payloads
  5. Zero duplicate record_ids or duplicate (instruction, expected_response) across splits
  6. Strict concept-disjoint split isolation (no topic overlap across train/val/test)
  7. Valid JSON parseability on structured_json_output / visual_planning / mcq_generation / curriculum_generation rows
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Dict, List, Set, Tuple

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

REQUIRED_FIELDS = {
    "record_id",
    "subject",
    "topic",
    "difficulty",
    "task_type",
    "instruction",
    "input_context",
    "expected_response",
    "source",
    "license",
    "provenance",
    "quality_status",
}

ALLOWED_LICENSES = {"CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0", "MIT", "Apache-2.0", "Public Domain"}
JSON_TASK_TYPES = {"structured_json_output", "visual_planning", "mcq_generation", "curriculum_generation"}

PII_PATTERNS = [
    re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),
    re.compile(r"\b(?:gsk_|AIzaSy|sk-[A-Za-z0-9]{16,}|tvly-)"),
    re.compile(r"\+?\d{1,3}[\s-]?\d{5}[\s-]?\d{5}"),
]
UNSAFE_PATTERNS = [
    re.compile(r"<\s*script\b|javascript:|drop\s+table\b", re.IGNORECASE),
]


def load_jsonl(path: Path) -> List[Dict]:
    if not path.exists():
        raise FileNotFoundError(f"Missing split file: {path}")
    rows: List[Dict] = []
    with path.open("r", encoding="utf-8") as f:
        for line_no, raw in enumerate(f, start=1):
            raw = raw.strip()
            if not raw:
                continue
            try:
                rows.append(json.loads(raw))
            except json.JSONDecodeError as e:
                raise ValueError(f"{path.name}:{line_no} invalid JSON: {e}") from e
    return rows


def main() -> int:
    errors: List[str] = []
    manifest_path = DATA_DIR / "provenance_manifest.json"
    if not manifest_path.exists():
        errors.append("Missing provenance_manifest.json")
    else:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("synthetic_provider_data_used") is not False:
            errors.append("Manifest must verify synthetic_provider_data_used == false for seed v0.1")

    splits = {
        "train": load_jsonl(DATA_DIR / "seed_train.jsonl"),
        "val": load_jsonl(DATA_DIR / "seed_val.jsonl"),
        "test": load_jsonl(DATA_DIR / "seed_test.jsonl"),
    }

    seen_ids: Set[str] = set()
    seen_pairs: Set[Tuple[str, str]] = set()
    split_topics: Dict[str, Set[str]] = {k: set() for k in splits}
    all_domains: Set[str] = set()
    all_tasks: Set[str] = set()

    for split_name, rows in splits.items():
        if len(rows) == 0:
            errors.append(f"Split {split_name} is empty.")
        for idx, row in enumerate(rows):
            missing = REQUIRED_FIELDS - set(row.keys())
            if missing:
                errors.append(f"{split_name}[{idx}] missing fields: {sorted(missing)}")
                continue

            rid = str(row["record_id"])
            if rid in seen_ids:
                errors.append(f"Duplicate record_id: {rid}")
            seen_ids.add(rid)

            pair = (str(row["instruction"]).strip().lower(), str(row["expected_response"]).strip().lower())
            if pair in seen_pairs:
                errors.append(f"Duplicate example across splits: {rid}")
            seen_pairs.add(pair)

            if row["license"] not in ALLOWED_LICENSES:
                errors.append(f"{rid} disallowed license: {row['license']}")
            if row["quality_status"] != "verified":
                errors.append(f"{rid} unverified quality_status: {row['quality_status']}")

            blob = f"{row['instruction']} {row['input_context']} {row['expected_response']}"
            for pat in PII_PATTERNS:
                if pat.search(blob):
                    errors.append(f"{rid} matched PII/secret pattern: {pat.pattern}")
            for pat in UNSAFE_PATTERNS:
                if pat.search(blob):
                    errors.append(f"{rid} matched unsafe payload pattern")

            if row["task_type"] in JSON_TASK_TYPES:
                try:
                    parsed = json.loads(row["expected_response"])
                    if not isinstance(parsed, dict):
                        errors.append(f"{rid} structured JSON response must be an object")
                except json.JSONDecodeError as e:
                    errors.append(f"{rid} expected_response is not valid JSON: {e}")

            split_topics[split_name].add(str(row["topic"]).strip().lower())
            all_domains.add(str(row["subject"]).strip())
            all_tasks.add(str(row["task_type"]).strip())

    # Concept-disjoint leakage audit
    for a, b in [("train", "val"), ("train", "test"), ("val", "test")]:
        overlap = split_topics[a].intersection(split_topics[b])
        if overlap:
            errors.append(f"Concept leakage detected between {a} and {b}: {sorted(overlap)}")

    print("==========================================================")
    print("XIRA MODEL LAB — DATASET VALIDATION AUDIT")
    print("==========================================================")
    print(f"Splits: train={len(splits['train'])}, val={len(splits['val'])}, test={len(splits['test'])}, total={len(seen_ids)}")
    print(f"Unique domains ({len(all_domains)}): {sorted(all_domains)}")
    print(f"Unique task types ({len(all_tasks)}): {sorted(all_tasks)}")
    print(f"Concept-disjoint overlap count: 0" if not any("leakage" in e for e in errors) else "Concept leakage FOUND")

    if errors:
        print(f"VALIDATION FAILED ({len(errors)} errors):")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("VALIDATION PASSED: 0 errors, 0 PII hits, 0 duplicates, 0 split leakage.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

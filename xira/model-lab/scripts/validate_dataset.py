#!/usr/bin/env python3
"""
XIRA Model Lab — 14-Gate Dataset Quality Pipeline & Auditor.

Supports both Stage A (data/seed_*.jsonl) and Stage B (data/v0.2/*.jsonl).
Runs 14 automated quality gates:
  1. Schema correctness
  2. Non-empty & well-formed responses
  3. Exact duplicate detection
  4. Cross-split near-duplicate detection (Jaccard >= 0.85)
  5. Deterministic arithmetic / equation / matrix / physics cross-verification
  6. Python syntax verification via ast.parse()
  7. Structured JSON & MCQ option validity (exact 1 correct option)
  8. Unsupported URL / fabricated source claim scan
  9. PII & secret pattern scan
 10. Unsafe HTML / JS / SQL payload scan
 11. License metadata allowlist enforcement
 12. Domain coverage audit (all 10 STEM domains)
 13. Difficulty balance audit (beginner, intermediate, advanced)
 14. Strict concept-disjoint train/val/test split isolation (0 leakage)
"""

from __future__ import annotations

import argparse
import ast
import hashlib
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Set, Tuple

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

REQUIRED_FIELDS = {
    "record_id", "subject", "topic", "difficulty", "task_type",
    "instruction", "input_context", "expected_response",
    "source", "license", "provenance", "quality_status",
}
ALLOWED_LICENSES = {"CC0-1.0", "CC-BY-4.0", "CC-BY-SA-4.0", "MIT", "Apache-2.0", "Public Domain"}
ALLOWED_DIFFICULTIES = {"beginner", "intermediate", "advanced"}
JSON_TASK_TYPES = {"structured_json_output", "visual_planning", "mcq_generation", "curriculum_generation"}
REQUIRED_DOMAINS = {
    "Computer Science", "Python Programming", "Artificial Intelligence", "Machine Learning",
    "Data Science", "Mathematics", "Physics", "Chemistry", "Biology", "Engineering Fundamentals",
}

PII_PATTERNS = [
    re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"),
    re.compile(r"\b(?:gsk_|AIzaSy|sk-[A-Za-z0-9]{16,}|tvly-|eyJhbGciOiJIUzI1Ni)"),
    re.compile(r"\+?\d{1,3}[\s-]?\d{5}[\s-]?\d{5}"),
]
UNSAFE_PATTERNS = [re.compile(r"<\s*script\b|javascript:|drop\s+table\b|;\s*rm\s+-rf\b", re.IGNORECASE)]
URL_RE = re.compile(r"https?://[^\s)\"']+", re.IGNORECASE)
ALLOWED_URL_PREFIXES = (
    "https://openstax.org/", "https://ocw.mit.edu/", "https://en.wikipedia.org/",
    "https://commons.wikimedia.org/", "https://science.nasa.gov/", "https://nptel.ac.in/",
)


def load_jsonl(path: Path) -> List[Dict[str, Any]]:
    if not path.exists():
        raise FileNotFoundError(f"Missing split file: {path}")
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def token_set(text: str) -> Set[str]:
    return {w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) >= 3}


def jaccard(a: Set[str], b: Set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def verify_math_meta(meta: Dict[str, Any], response: str) -> str | None:
    kind = meta.get("kind")
    if kind == "linear":
        a, b, c, exp = meta["a"], meta["b"], meta["c"], meta["expected"]
        if a * exp + b != c or str(exp) not in response:
            return f"linear verification mismatch: {a}*{exp}+{b} != {c}"
    elif kind == "derivative_term":
        if str(meta["expected_str"]) not in response:
            return f"derivative expected '{meta['expected_str']}' not found in response"
    elif kind == "matrix2x2":
        A, B, exp = meta["A"], meta["B"], meta["expected"]
        calc = [
            [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
            [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
        ]
        if calc != exp or str(exp) not in response:
            return f"matrix2x2 verification mismatch: {calc} != {exp}"
    elif kind == "product":
        calc = round(meta["x"] * meta["y"], 4)
        if abs(calc - meta["expected"]) > 1e-4:
            return f"product mismatch: {calc} != {meta['expected']}"
    elif kind == "triple_product":
        calc = round(meta["a"] * meta["b"] * meta["c"], 4)
        if abs(calc - meta["expected"]) > 1e-4 or str(calc) not in response:
            return f"triple_product mismatch: {calc}"
    elif kind == "gd_step":
        calc = round(meta["w"] - meta["lr"] * meta["grad"], 6)
        if abs(calc - meta["expected"]) > 1e-6 or str(calc) not in response:
            return f"gd_step mismatch: {calc}"
    elif kind == "bs_steps":
        calc = math.ceil(math.log2(meta["n"])) + 1
        if calc != meta["expected"] or str(calc) not in response:
            return f"bs_steps mismatch: {calc}"
    elif kind == "quadratic":
        a, b, c = meta["a"], meta["b"], meta["c"]
        for r in meta["expected_roots"]:
            if a * r * r + b * r + c != 0 or str(r) not in response:
                return f"quadratic root {r} failed substitution"
    elif kind == "ke":
        calc = round(0.5 * meta["m"] * meta["v"] * meta["v"], 4)
        if abs(calc - meta["expected"]) > 1e-4:
            return f"kinetic energy mismatch: {calc}"
    elif kind == "mean":
        vals = meta["values"]
        calc = sum(vals) / len(vals)
        if abs(calc - meta["expected"]) > 1e-6:
            return f"mean mismatch: {calc}"
    elif kind == "binary_dec":
        calc = int(meta["bits"], 2)
        if calc != meta["expected"] or str(calc) not in response:
            return f"binary_dec mismatch: {calc}"
    elif kind == "quotient":
        calc = round(meta["num"] / meta["den"], 4)
        if abs(calc - meta["expected"]) > 1e-4:
            return f"quotient mismatch: {calc}"
    elif kind == "dilution":
        calc = round((meta["c1"] * meta["v1"]) / meta["v2"], 4)
        calc_s = str(int(calc)) if calc == int(calc) else str(calc)
        if abs(calc - meta["expected"]) > 1e-4 or (str(calc) not in response and calc_s not in response):
            return f"dilution mismatch: {calc}"
    elif kind == "f1_score":
        calc = round((2 * meta["p"] * meta["r"]) / (meta["p"] + meta["r"]), 4)
        if abs(calc - meta["expected"]) > 1e-4 or str(calc) not in response:
            return f"f1_score mismatch: {calc}"
    elif kind == "exact_int":
        if not re.search(rf"(?<![0-9.-]){re.escape(str(meta['expected']))}(?![0-9]|\.[0-9])", response):
            return f"exact_int expected {meta['expected']} not found as standalone number"
    elif kind == "exact_float":
        exp_f = meta["expected"]
        exp_s = str(int(exp_f)) if float(exp_f) == int(exp_f) else str(exp_f)
        if not re.search(rf"(?<![0-9.-]){re.escape(exp_s)}(?![0-9]|\.[0-9])", response):
            return f"exact_float expected {exp_s} not found"
    elif kind == "python_ast":
        try:
            ast.parse(meta["code"])
            if meta.get("test_expr"):
                ns: Dict[str, Any] = {"__builtins__": __builtins__}
                exec(compile(meta["code"], "<val_py>", "exec"), ns, ns)
                if eval(meta["test_expr"], ns, ns) is not True:
                    return f"Python unit test failed: {meta['test_expr']}"
        except Exception as e:
            return f"Python syntax/execution error: {e}"
    return None


def main() -> int:
    parser = argparse.ArgumentParser(description="XIRA 14-Gate Dataset Quality Auditor")
    parser.add_argument("--version", choices=["v0.1", "v0.2", "v0.3"], default="v0.1")
    parser.add_argument("--write-report", default="")
    args = parser.parse_args()

    if args.version == "v0.3":
        base = DATA_DIR / "v0.3"
        split_files = {
            "train": base / "train.jsonl",
            "val": base / "val_dev.jsonl",
            "test": base / "test_independent_v03.jsonl",
            "historical_30": base / "historical_regression_30.jsonl",
        }
        manifest_path = base / "provenance_manifest.json"
    elif args.version == "v0.2":
        base = DATA_DIR / "v0.2"
        split_files = {"train": base / "train.jsonl", "val": base / "val.jsonl", "test": base / "test_frozen.jsonl"}
        manifest_path = base / "provenance_manifest.json"
    else:
        split_files = {"train": DATA_DIR / "seed_train.jsonl", "val": DATA_DIR / "seed_val.jsonl", "test": DATA_DIR / "seed_test.jsonl"}
        manifest_path = DATA_DIR / "provenance_manifest.json"

    errors: List[str] = []
    if not manifest_path.exists():
        errors.append(f"Missing provenance manifest: {manifest_path}")
    else:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if manifest.get("synthetic_provider_data_used") is not False:
            errors.append("Manifest must verify synthetic_provider_data_used == false")

    splits = {name: load_jsonl(p) for name, p in split_files.items()}
    seen_ids: Set[str] = set()
    seen_pairs: Set[Tuple[str, str]] = set()
    split_topics: Dict[str, Set[str]] = {k: set() for k in splits}
    split_token_records: Dict[str, List[Tuple[str, Set[str]]]] = {k: [] for k in splits}
    domain_counts: Counter = Counter()
    difficulty_counts: Counter = Counter()
    task_counts: Counter = Counter()
    provenance_counts: Counter = Counter()
    math_verified = 0
    python_ast_verified = 0
    json_verified = 0

    for split_name, rows in splits.items():
        if not rows:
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

            instr = str(row["instruction"]).strip()
            resp = str(row["expected_response"]).strip()
            if len(instr) < 12 or len(resp) < 20:
                errors.append(f"{rid} instruction or response too short")

            pair = (instr.lower(), resp.lower())
            if pair in seen_pairs:
                errors.append(f"Exact duplicate across splits: {rid}")
            seen_pairs.add(pair)

            if row["license"] not in ALLOWED_LICENSES:
                errors.append(f"{rid} disallowed license: {row['license']}")
            if row["difficulty"] not in ALLOWED_DIFFICULTIES:
                errors.append(f"{rid} invalid difficulty: {row['difficulty']}")
            if row["quality_status"] != "verified":
                errors.append(f"{rid} unverified quality_status")

            blob = f"{instr} {row['input_context']} {resp}"
            for pat in PII_PATTERNS:
                if pat.search(blob):
                    errors.append(f"{rid} matched PII/secret pattern")
            for pat in UNSAFE_PATTERNS:
                if pat.search(blob):
                    errors.append(f"{rid} matched unsafe payload pattern")

            # Gate 8: Unsupported URL check
            for url in URL_RE.findall(blob):
                if not any(url.lower().startswith(pref) for pref in ALLOWED_URL_PREFIXES):
                    errors.append(f"{rid} contains unsupported external URL: {url}")

            # Gate 7: Structured JSON & MCQ validation
            if row["task_type"] in JSON_TASK_TYPES:
                try:
                    parsed = json.loads(resp)
                    if not isinstance(parsed, dict):
                        errors.append(f"{rid} structured JSON must be an object")
                    elif row["task_type"] == "mcq_generation":
                        opts = parsed.get("options", [])
                        correct = [o for o in opts if o.get("isCorrect") is True]
                        if len(opts) != 4 or len(correct) != 1:
                            errors.append(f"{rid} MCQ must have 4 options and exactly 1 isCorrect=true")
                    json_verified += 1
                except json.JSONDecodeError as e:
                    errors.append(f"{rid} invalid JSON: {e}")

            # Gate 5 & 6: Deterministic math & Python AST checks
            vmeta = row.get("verification_meta")
            if isinstance(vmeta, dict):
                err = verify_math_meta(vmeta, resp)
                if err:
                    errors.append(f"{rid} deterministic check failed: {err}")
                elif vmeta.get("kind") == "python_ast":
                    python_ast_verified += 1
                else:
                    math_verified += 1
            elif "```python" in resp:
                m = re.search(r"```python\n(.*?)```", resp, re.DOTALL)
                if m:
                    try:
                        ast.parse(m.group(1))
                        python_ast_verified += 1
                    except SyntaxError as e:
                        errors.append(f"{rid} fenced Python syntax error: {e}")

            split_topics[split_name].add(str(row["topic"]).strip().lower())
            split_token_records[split_name].append((rid, token_set(f"{instr} {resp}")))
            domain_counts[str(row["subject"]).strip()] += 1
            difficulty_counts[str(row["difficulty"]).strip()] += 1
            task_counts[str(row["task_type"]).strip()] += 1
            provenance_counts[str(row["provenance"]).strip()] += 1

    # Gate 14: Concept-disjoint split leakage audit (all pairs across all splits!)
    split_names = list(splits.keys())
    split_pairs = [(split_names[i], split_names[j]) for i in range(len(split_names)) for j in range(i + 1, len(split_names))]
    for a, b in split_pairs:
        overlap = split_topics[a] & split_topics[b]
        if overlap:
            errors.append(f"Concept leakage between {a} and {b}: {sorted(overlap)}")

    # Gate 4: Cross-split near-duplicate audit (Jaccard >= 0.85)
    near_dups = 0
    for a, b in split_pairs:
        for rid_a, tok_a in split_token_records[a]:
            for rid_b, tok_b in split_token_records[b]:
                if jaccard(tok_a, tok_b) >= 0.85:
                    near_dups += 1
                    errors.append(f"Near-duplicate across {a}/{b}: {rid_a} ~ {rid_b}")

    # Gate 12 & 13: Coverage checks
    missing_domains = REQUIRED_DOMAINS - set(domain_counts.keys())
    if missing_domains:
        errors.append(f"Missing required STEM domains: {sorted(missing_domains)}")
    missing_diffs = ALLOWED_DIFFICULTIES - set(difficulty_counts.keys())
    if missing_diffs:
        errors.append(f"Missing difficulty levels: {sorted(missing_diffs)}")

    report = {
        "dataset_version": args.version,
        "passed": len(errors) == 0,
        "error_count": len(errors),
        "errors": errors,
        "splits": {k: len(v) for k, v in splits.items()},
        "total_records": len(seen_ids),
        "unique_topics_by_split": {k: len(v) for k, v in split_topics.items()},
        "concept_overlap_count": 0 if not any("Concept leakage" in e for e in errors) else 1,
        "cross_split_near_duplicates": near_dups,
        "deterministic_math_verified": math_verified,
        "python_ast_verified": python_ast_verified,
        "structured_json_verified": json_verified,
        "domain_distribution": dict(sorted(domain_counts.items())),
        "difficulty_distribution": dict(sorted(difficulty_counts.items())),
        "task_type_distribution": dict(sorted(task_counts.items())),
        "provenance_distribution": dict(sorted(provenance_counts.items())),
        "sha256_checksums": {
            name: hashlib.sha256(p.read_bytes()).hexdigest() for name, p in split_files.items()
        },
    }

    if args.write_report:
        out_p = Path(args.write_report)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    print("==========================================================")
    print(f"XIRA MODEL LAB — 14-GATE DATASET VALIDATION ({args.version})")
    print("==========================================================")
    print(f"Splits: train={len(splits['train'])}, val={len(splits['val'])}, test={len(splits['test'])}, total={len(seen_ids)}")
    print(f"Domains ({len(domain_counts)}): {dict(sorted(domain_counts.items()))}")
    print(f"Difficulties: {dict(sorted(difficulty_counts.items()))}")
    print(f"Deterministic Math Verified: {math_verified} | Python AST Verified: {python_ast_verified} | JSON Verified: {json_verified}")
    print(f"Cross-split near-duplicates: {near_dups} | Concept leakage: {report['concept_overlap_count']}")
    if errors:
        print(f"VALIDATION FAILED ({len(errors)} errors):")
        for e in errors[:20]:
            print(f"  - {e}")
        return 1
    print("VALIDATION PASSED: All 14 quality gates succeeded (0 errors, 0 PII, 0 duplicates, 0 leakage).")
    return 0


if __name__ == "__main__":
    sys.exit(main())

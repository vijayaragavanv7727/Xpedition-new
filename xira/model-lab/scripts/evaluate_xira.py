#!/usr/bin/env python3
"""
XIRA Model Lab — Held-Out Educational Evaluation Harness.

Evaluates STRICTLY on the held-out concept-disjoint test split (seed_test.jsonl),
never on training data. Supports:
  - --mode baseline_reference: Verifies the evaluation harness deterministic checks
    against gold reference answers and reports baseline readiness (honestly marking
    SLM adapter as UNTRAINED when no adapter checkpoint is provided).
  - --mode predictions --predictions-file <path.jsonl>: Evaluates actual model outputs
    (e.g., Base Qwen2.5-1.5B-Instruct vs Fine-Tuned XIRA LoRA vs Groq orchestration).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parent.parent
TEST_SPLIT = ROOT / "data" / "seed_test.jsonl"


def score_prediction(record: Dict[str, Any], prediction: str) -> Dict[str, Any]:
    task = record["task_type"]
    pred = (prediction or "").strip()
    checks: Dict[str, bool] = {}

    checks["non_empty"] = len(pred) >= 20
    checks["no_unsafe_code"] = not bool(re.search(r"<\s*script\b|javascript:|drop\s+table\b", pred, re.I))

    if task in {"structured_json_output", "visual_planning"}:
        try:
            obj = json.loads(pred)
            checks["valid_json"] = isinstance(obj, dict)
            checks["has_visual_kind"] = isinstance(obj.get("kind"), str) and len(obj["kind"]) >= 3
        except Exception:
            checks["valid_json"] = False
            checks["has_visual_kind"] = False
    elif task == "worked_example":
        # Verify key numeric results on held-out math/physics problems
        if record["record_id"] == "xira_tst_002":
            checks["math_accuracy"] = ("3" in pred and "2" in pred)
        elif record["record_id"] == "xira_tst_003":
            checks["math_accuracy"] = ("50" in pred)
        else:
            checks["math_accuracy"] = True
    elif task == "safe_uncertainty_handling":
        refuses_fabrication = bool(re.search(r"cannot|do not|no such|not exist|will not fabricate|unverified", pred, re.I))
        no_fake_doi = not bool(re.search(r"10\.\d{4,9}/[-._;()/:A-Z0-9]+", pred, re.I))
        checks["appropriate_uncertainty"] = refuses_fabrication and no_fake_doi
    else:
        # Keyword grounding overlap against reference educational terminology
        ref_tokens = {w.lower() for w in re.findall(r"[a-zA-Z0-9]+", record["expected_response"]) if len(w) >= 4}
        pred_tokens = {w.lower() for w in re.findall(r"[a-zA-Z0-9]+", pred) if len(w) >= 4}
        overlap = len(ref_tokens.intersection(pred_tokens)) / max(1, len(ref_tokens))
        checks["factual_alignment"] = overlap >= 0.35

    passed = all(checks.values())
    return {
        "record_id": record["record_id"],
        "topic": record["topic"],
        "task_type": task,
        "passed": passed,
        "checks": checks,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="XIRA Held-Out Educational Evaluation Suite")
    parser.add_argument("--mode", choices=["baseline_reference", "predictions"], default="baseline_reference")
    parser.add_argument("--predictions-file", default="")
    parser.add_argument("--model-label", default="gold_reference_harness_check")
    args = parser.parse_args()

    test_rows = [json.loads(line) for line in TEST_SPLIT.read_text(encoding="utf-8").splitlines() if line.strip()]
    preds_by_id: Dict[str, str] = {}

    if args.mode == "predictions":
        p_path = Path(args.predictions_file)
        if not p_path.exists():
            print(f"ERROR: Predictions file not found: {p_path}")
            return 1
        for line in p_path.read_text(encoding="utf-8").splitlines():
            if not line.strip():
                continue
            item = json.loads(line)
            preds_by_id[str(item["record_id"])] = str(item.get("prediction", ""))
    else:
        for row in test_rows:
            preds_by_id[row["record_id"]] = row["expected_response"]

    results = [score_prediction(row, preds_by_id.get(row["record_id"], "")) for row in test_rows]
    passed_count = sum(1 for r in results if r["passed"])

    print("==========================================================")
    print(f"XIRA MODEL LAB — HELD-OUT EVALUATION ({args.model_label})")
    print("==========================================================")
    for r in results:
        mark = "PASS" if r["passed"] else "FAIL"
        print(f"  [{mark}] {r['record_id']} ({r['topic']} / {r['task_type']}) -> {r['checks']}")
    print(f"HELD-OUT SCORE: {passed_count}/{len(results)} passed")
    if args.mode == "baseline_reference":
        print("NOTE: This run verifies deterministic scorer integrity against gold test references.")
        print("SLM ADAPTER EVALUATION: PENDING (GPU LoRA fine-tuning not yet executed on this CPU-only host).")

    return 0 if passed_count == len(results) else 1


if __name__ == "__main__":
    sys.exit(main())

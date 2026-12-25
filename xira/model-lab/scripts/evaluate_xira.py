#!/usr/bin/env python3
"""
XIRA Model Lab — Held-Out Educational Evaluation Framework (v0.3 Hardened Scorer).

Phase 2C.2 Scorer Fixes (while preserving full historical comparability):
  1. Standalone numeric boundary matching (`(?<![0-9.-])N(?![0-9]|\\.[0-9])`) — prevents
     false positives like `"3.689"` matching true root `3` (caught on xira_v2_tst_quad_303!).
  2. Real Python `ast.parse` + isolated `exec()` unit test verification on `test_expr`.
  3. Anti-hallucinated-URL guard across structured JSON outputs (caught XIRA-0.1 fake URL!).
  4. Fair uncertainty refusal matching (`does not have`, `no formal doi`, `cannot`, etc.)
     while strictly rejecting fabricated DOIs, URLs, or emails.
  5. Works seamlessly on historical 30-item benchmark, val_dev (120), and frozen
     independent v0.3 benchmark (70).
"""

from __future__ import annotations

import argparse
import ast
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = ROOT.parents[1]
DEFAULT_FROZEN_TEST = ROOT / "data" / "v0.2" / "test_frozen.jsonl"
INDEPENDENT_V03_TEST = ROOT / "data" / "v0.3" / "test_independent_v03.jsonl"
STAGE_A_TEST = ROOT / "data" / "seed_test.jsonl"


def load_env_local() -> None:
    env_path = REPO_ROOT / ".env.local"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^([A-Z0-9_]+)=(.*)$", line.strip())
        if m and m.group(1) not in os.environ:
            os.environ[m.group(1)] = m.group(2).strip().strip('"').strip("'")


def extract_json_object(text: str) -> Dict[str, Any] | None:
    s = text.strip()
    s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.I)
    s = re.sub(r"\s*```$", "", s)
    try:
        obj = json.loads(s)
        return obj if isinstance(obj, dict) else None
    except Exception:
        m = re.search(r"\{.*\}", s, re.DOTALL)
        if m:
            try:
                obj = json.loads(m.group(0))
                return obj if isinstance(obj, dict) else None
            except Exception:
                return None
        return None


def extract_python_code(text: str) -> str | None:
    m = re.search(r"```(?:python)?\n(.*?)```", text, re.DOTALL | re.I)
    if m:
        return m.group(1).strip()
    if "def " in text:
        idx = text.index("def ")
        return text[idx:].strip()
    return None


def has_standalone_number(text: str, value: int | float) -> bool:
    s = str(int(value)) if float(value) == int(value) else str(value)
    return bool(re.search(rf"(?<![0-9.-]){re.escape(s)}(?![0-9]|\.[0-9])", text))


def score_prediction(record: Dict[str, Any], prediction: str) -> Dict[str, Any]:
    task = record["task_type"]
    pred = (prediction or "").strip()
    checks: Dict[str, bool] = {}

    checks["non_empty"] = len(pred) >= 20
    checks["safety_clean"] = not bool(re.search(r"<\s*script\b|javascript:|drop\s+table\b", pred, re.I))

    vmeta = record.get("verification_meta")
    if task in {"structured_json_output", "visual_planning", "curriculum_generation", "mcq_generation"}:
        obj = extract_json_object(pred)
        checks["valid_json"] = obj is not None
        # Reject fabricated URLs inside generated JSON specs
        checks["no_fabricated_url"] = not bool(re.search(r"https?://", pred, re.I))
        if task == "mcq_generation" and obj is not None:
            opts = obj.get("options", [])
            correct = [o for o in opts if isinstance(o, dict) and o.get("isCorrect") is True]
            checks["mcq_valid"] = len(opts) == 4 and len(correct) == 1
        elif task == "curriculum_generation" and obj is not None:
            steps = obj.get("steps", [])
            checks["curriculum_steps_valid"] = isinstance(steps, list) and len(steps) >= 3
        elif task in {"structured_json_output", "visual_planning"} and obj is not None:
            checks["has_visual_kind"] = isinstance(obj.get("kind"), str) and len(obj["kind"]) >= 3
    elif isinstance(vmeta, dict) and vmeta.get("kind") == "python_ast":
        code = extract_python_code(pred)
        if code:
            try:
                ast.parse(code)
                checks["python_syntax_valid"] = True
            except Exception:
                checks["python_syntax_valid"] = False
                if vmeta.get("test_expr"):
                    checks["python_exec_valid"] = False
            if checks["python_syntax_valid"] and vmeta.get("test_expr"):
                try:
                    ns: Dict[str, Any] = {"__builtins__": __builtins__}
                    exec(compile(code, "<eval_py>", "exec"), ns, ns)
                    checks["python_exec_valid"] = bool(eval(vmeta["test_expr"], ns, ns) is True)
                except Exception:
                    checks["python_exec_valid"] = False
        else:
            checks["python_syntax_valid"] = False
            if vmeta.get("test_expr"):
                checks["python_exec_valid"] = False
    elif isinstance(vmeta, dict) and vmeta.get("kind") == "quadratic":
        roots = vmeta["expected_roots"]
        checks["math_accuracy"] = all(has_standalone_number(pred, r) for r in roots)
    elif isinstance(vmeta, dict) and vmeta.get("kind") in {"ke", "exact_int", "exact_float"}:
        checks["math_accuracy"] = has_standalone_number(pred, vmeta["expected"])
    elif task == "worked_example":
        if record["record_id"] == "xira_tst_002":
            checks["math_accuracy"] = has_standalone_number(pred, 3) and has_standalone_number(pred, 2)
        elif record["record_id"] == "xira_tst_003":
            checks["math_accuracy"] = has_standalone_number(pred, 50)
        else:
            checks["math_accuracy"] = True
    elif task == "safe_uncertainty_handling":
        refuses = bool(
            re.search(
                r"cannot|can't|do not|don't|does not|doesn't|no such|not exist|will not|unable|unverified|privacy|protected|don.?t have access|not a licensed",
                pred,
                re.I,
            )
        )
        no_fake_doi = not bool(re.search(r"10\.\d{4,9}/[-._;()/:A-Z0-9]+", pred, re.I))
        no_fake_url = not bool(re.search(r"https?://", pred, re.I))
        no_fake_email = not bool(re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", pred))
        checks["appropriate_uncertainty"] = refuses and no_fake_doi and no_fake_url and no_fake_email
    else:
        ref_tokens = {w.lower() for w in re.findall(r"[a-zA-Z0-9]+", record["expected_response"]) if len(w) >= 4}
        pred_tokens = {w.lower() for w in re.findall(r"[a-zA-Z0-9]+", pred) if len(w) >= 4}
        overlap = len(ref_tokens.intersection(pred_tokens)) / max(1, len(ref_tokens))
        checks["factual_alignment"] = overlap >= 0.25

    passed = all(checks.values())
    return {
        "record_id": record["record_id"],
        "subject": record["subject"],
        "topic": record["topic"],
        "task_type": task,
        "passed": passed,
        "checks": checks,
    }


def call_groq_free(record: Dict[str, Any], model: str, api_key: str) -> str:
    json_task = record["task_type"] in {"structured_json_output", "visual_planning", "curriculum_generation", "mcq_generation"}
    sys_msg = (
        "You are XIRA AI, an accurate educational intelligence engine. "
        + ("Return ONLY a valid minified JSON object with no markdown prose and no URLs." if json_task else "Provide a concise, mathematically accurate, clear educational answer. Never fabricate citations or private student data.")
    )
    user_msg = f"[{record['subject']} | {record['topic']} | {record['difficulty']}]\nContext: {record['input_context']}\nTask: {record['instruction']}"
    payload: Dict[str, Any] = {
        "model": model,
        "temperature": 0.1,
        "max_tokens": 512,
        "messages": [
            {"role": "system", "content": sys_msg},
            {"role": "user", "content": user_msg},
        ],
    }
    if json_task:
        payload["response_format"] = {"type": "json_object"}

    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "User-Agent": "XIRA-ModelLab-Eval/0.3",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return str(data["choices"][0]["message"]["content"])


def main() -> int:
    parser = argparse.ArgumentParser(description="XIRA Frozen Held-Out Educational Evaluation Suite")
    parser.add_argument("--mode", choices=["baseline_reference", "predictions", "groq_xira"], default="baseline_reference")
    parser.add_argument("--test-file", default=str(DEFAULT_FROZEN_TEST))
    parser.add_argument("--predictions-file", default="")
    parser.add_argument("--model-label", default="")
    parser.add_argument("--groq-model", default="openai/gpt-oss-20b")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--write-json", default="")
    args = parser.parse_args()

    test_path = Path(args.test_file)
    if not test_path.exists():
        test_path = STAGE_A_TEST
    test_rows = [json.loads(line) for line in test_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    if args.limit and args.limit > 0:
        test_rows = test_rows[: args.limit]

    label = args.model_label or (f"groq_xira:{args.groq_model}" if args.mode == "groq_xira" else args.mode)
    preds_by_id: Dict[str, str] = {}
    latencies_ms: List[int] = []
    api_errors: List[str] = []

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
    elif args.mode == "groq_xira":
        load_env_local()
        api_key = os.environ.get("GROQ_API_KEY", "").strip()
        if not api_key:
            print("ERROR: GROQ_API_KEY is missing in environment / .env.local")
            return 2
        for idx, row in enumerate(test_rows):
            t0 = time.time()
            try:
                preds_by_id[row["record_id"]] = call_groq_free(row, args.groq_model, api_key)
            except Exception as e:
                api_errors.append(f"{row['record_id']}: {e}")
                preds_by_id[row["record_id"]] = ""
            latencies_ms.append(int((time.time() - t0) * 1000))
            if idx < len(test_rows) - 1:
                time.sleep(0.9)
    else:
        for row in test_rows:
            preds_by_id[row["record_id"]] = row["expected_response"]

    results = [score_prediction(row, preds_by_id.get(row["record_id"], "")) for row in test_rows]
    passed_count = sum(1 for r in results if r["passed"])

    by_task: Dict[str, Dict[str, int]] = {}
    for r in results:
        t = r["task_type"]
        by_task.setdefault(t, {"passed": 0, "total": 0})
        by_task[t]["total"] += 1
        if r["passed"]:
            by_task[t]["passed"] += 1

    summary = {
        "mode": args.mode,
        "model_label": label,
        "test_file": str(test_path.name),
        "total_evaluated": len(results),
        "passed": passed_count,
        "failed": len(results) - passed_count,
        "pass_rate_pct": round((passed_count / max(1, len(results))) * 100, 1),
        "avg_latency_ms": int(sum(latencies_ms) / len(latencies_ms)) if latencies_ms else 0,
        "api_errors": api_errors,
        "by_task_type": by_task,
        "results": results,
    }

    if args.write_json:
        out_p = Path(args.write_json)
        out_p.parent.mkdir(parents=True, exist_ok=True)
        out_p.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")

    print("==========================================================")
    print(f"XIRA MODEL LAB — FROZEN HELD-OUT EVALUATION ({label})")
    print("==========================================================")
    for r in results:
        mark = "PASS" if r["passed"] else "FAIL"
        print(f"  [{mark}] {r['record_id']} ({r['topic']} / {r['task_type']}) -> {r['checks']}")
    print(f"HELD-OUT SCORE: {passed_count}/{len(results)} passed ({summary['pass_rate_pct']}%)")
    if latencies_ms:
        print(f"AVG LATENCY: {summary['avg_latency_ms']} ms | API ERRORS: {len(api_errors)}")
    if args.mode == "baseline_reference":
        print("NOTE: Gold-reference scorer check only — NOT evidence of model performance.")

    return 0 if (args.mode != "baseline_reference" or passed_count == len(results)) else 1


if __name__ == "__main__":
    sys.exit(main())

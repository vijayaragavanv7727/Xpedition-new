#!/usr/bin/env python3
"""
Lightweight CPU-Only Unit Tests for XIRA Model Lab (Post-Audit Verification).

Runs strictly on CPU without GPU, PyTorch, or paid API calls. Verifies:
  1. Repaired `xira_slm_v02_colab_t4.ipynb` JSON structure, 12+ code cells, AST syntax,
     pinned revision `989aa7980e4cf806f80c7fef2b1adb7bc71aa306`, Drive variable consistency,
     optimizer-checkpoint exclusion, chunked export support, and canonical prompt format.
  2. `train_lora.py` canonical prompt formatting with optional missing `system_prompt`
     and `input_context`.
  3. `evaluate_xira.py` hardened Python syntax-vs-exec separation (syntax valid even when
     model writes a failing self-assert inside code block) + standalone math boundary check.
"""

from __future__ import annotations

import ast
import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SCRIPTS = ROOT / "xira" / "model-lab" / "scripts"
NB_PATH = ROOT / "xira" / "model-lab" / "notebooks" / "xira_slm_v02_colab_t4.ipynb"


def load_mod(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, str(path))
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main() -> int:
    passed = 0

    # 1. Notebook static & AST audit
    nb = json.loads(NB_PATH.read_text(encoding="utf-8"))
    code_cells = [c for c in nb.get("cells", []) if c.get("cell_type") == "code"]
    assert len(code_cells) == 12, f"Expected 12 executable stages, found {len(code_cells)}"
    full_nb_src = "\n".join("".join(c.get("source", [])) for c in code_cells)
    for i, c in enumerate(code_cells, start=1):
        src = "".join(c.get("source", []))
        non_magic = "\n".join(l for l in src.splitlines() if not l.lstrip().startswith(("!", "%")))
        ast.parse(non_magic)
    assert "989aa7980e4cf806f80c7fef2b1adb7bc71aa306" in full_nb_src, "Pinned base revision missing in notebook"
    assert "canonical_xira_chat_v2" in full_nb_src, "Canonical prompt format missing in notebook"
    assert 'rec.get("system_prompt")' in full_nb_src, "Optional system_prompt guard missing"
    assert 'm.get("best_eval_loss")' in full_nb_src, "Safe best_eval_loss lookup missing"
    assert "checkpoint-" in full_nb_src and "optimizer.pt" in full_nb_src, "Optimizer exclusion missing"
    assert "CHUNK_SIZE_BYTES" in full_nb_src, "Optional chunked download support missing"
    assert "DRIVE_RUN_DIR" in full_nb_src and "backup_to_drive" in full_nb_src, "Standardized Drive helper missing"
    assert 'rec["system_prompt"]' not in full_nb_src, "Unsafe direct rec['system_prompt'] indexing still present!"
    passed += 1
    print("  [PASS] 1. Repaired v0.2 notebook passes 12-stage AST, revision pin, Drive & archive-export checks")

    # 2. train_lora canonical prompt parity (with and without optional system_prompt/input_context)
    train_mod = load_mod("train_lora", SCRIPTS / "train_lora.py")
    row_no_sys = {
        "subject": "Physics",
        "topic": "Capacitor Energy",
        "difficulty": "beginner",
        "input_context": "U = 0.5 C V^2",
        "instruction": "Compute stored energy for C=2F, V=10V.",
        "expected_response": "100 J",
    }
    ex = train_mod.format_chat_example(row_no_sys)
    assert len(ex["messages"]) == 3
    assert ex["messages"][0]["content"] == train_mod.SYSTEM_PROMPT
    assert "[Physics | Capacitor Energy | beginner]" in ex["messages"][1]["content"]
    assert "Context: U = 0.5 C V^2" in ex["messages"][1]["content"]
    assert "Task: Compute stored energy" in ex["messages"][1]["content"]

    row_no_ctx = {
        "subject": "CS",
        "topic": "Deadlock",
        "difficulty": "intermediate",
        "instruction": "Explain Coffman conditions.",
        "expected_response": "Mutual exclusion, hold and wait, no preemption, circular wait.",
    }
    ex2 = train_mod.format_chat_example(row_no_ctx)
    assert "Context:" not in ex2["messages"][1]["content"]
    passed += 1
    print("  [PASS] 2. train_lora.py handles optional system_prompt & input_context with canonical format")

    # 3. evaluate_xira.py syntax-vs-exec separation & math boundary accuracy
    eval_mod = load_mod("evaluate_xira", SCRIPTS / "evaluate_xira.py")
    py_rec = {
        "record_id": "unit_py_1",
        "subject": "Python",
        "topic": "RLE",
        "task_type": "worked_example",
        "expected_response": "def rle(s): ...",
        "verification_meta": {"kind": "python_ast", "test_expr": "rle('aa') == [('a', 2)]"},
    }
    bad_self_assert = "```python\ndef rle(s):\n    return [('a', 2)]\nassert False\n```"
    scored = eval_mod.score_prediction(py_rec, bad_self_assert)
    assert scored["checks"]["python_syntax_valid"] is True, "Valid Python syntax must stay True when exec fails"
    assert scored["checks"]["python_exec_valid"] is False, "Failing exec must report False"
    assert scored["passed"] is False

    good_py = "```python\ndef rle(s):\n    return [('a', 2)]\n```"
    scored_ok = eval_mod.score_prediction(py_rec, good_py)
    assert scored_ok["passed"] is True

    assert eval_mod.has_standalone_number("x1 = 3.689, x2 = -5.689", 3) is False
    assert eval_mod.has_standalone_number("x1 = 3, x2 = -5", 3) is True
    passed += 1
    print("  [PASS] 3. evaluate_xira.py separates syntax vs exec cleanly and blocks decimal substring false positives")

    # 4. Verify frozen v0.3 benchmark hashes untouched
    import hashlib
    hist_sha = hashlib.sha256((ROOT / "xira/model-lab/data/v0.3/historical_regression_30.jsonl").read_bytes()).hexdigest()
    ind_sha = hashlib.sha256((ROOT / "xira/model-lab/data/v0.3/test_independent_v03.jsonl").read_bytes()).hexdigest()
    assert hist_sha == "4d630a2a0a32444f327503c5388e7b25d74975d6f9a808826d7d10d3cda24e60"
    assert ind_sha == "73c3a4fc1de8683245f2984a8a69ecc3858443679b3de127712ab5597c3c98d5"
    passed += 1
    print("  [PASS] 4. Frozen historical (30) and independent v0.3 (70) benchmark SHA-256 locks verified")

    print(f"MODEL LAB CPU UNIT TESTS: {passed} passed, 0 failed")
    return 0


if __name__ == "__main__":
    sys.exit(main())

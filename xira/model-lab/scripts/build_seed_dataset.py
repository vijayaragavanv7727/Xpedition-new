#!/usr/bin/env python3
"""
XIRA Model Lab — Deterministic Verified Educational Seed Dataset Builder.

Writes manually authored, factually verified, license-clean (CC0-1.0) educational
instruction records into strictly concept-disjoint train / val / test JSONL files.
Zero student PII. Zero unverified third-party synthetic LLM outputs.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def rec(
    record_id: str,
    subject: str,
    topic: str,
    difficulty: str,
    task_type: str,
    instruction: str,
    input_context: str,
    expected_response: str,
) -> Dict[str, Any]:
    return {
        "record_id": record_id,
        "subject": subject,
        "topic": topic,
        "difficulty": difficulty,
        "task_type": task_type,
        "instruction": instruction,
        "input_context": input_context,
        "expected_response": expected_response,
        "source": "xira_authored_seed_v0.1",
        "license": "CC0-1.0",
        "provenance": "manually_authored_verified_stem",
        "quality_status": "verified",
    }


# Strictly concept-disjoint splits (no topic appears in more than one split!)
TRAIN_RECORDS: List[Dict[str, Any]] = [
    rec(
        "xira_tr_001", "Computer Science", "Binary Search", "beginner", "concept_definition",
        "Define Binary Search clearly for a first-year student.",
        "Subject: Computer Science | Difficulty: beginner",
        "Binary Search is a divide-and-conquer search algorithm that locates a target value in a sorted array by repeatedly comparing the target to the middle element and eliminating half of the remaining search range each step, achieving O(log2 n) time complexity."
    ),
    rec(
        "xira_tr_002", "Computer Science", "Binary Search", "intermediate", "worked_example",
        "Walk through searching for 23 in the sorted array [4, 9, 15, 23, 31, 42, 58].",
        "Array indices 0..6",
        "Step 1: low=0, high=6, mid=3 -> arr[3]=23. Since 23 equals the target, return index 3 in 1 comparison. If searching for 42 instead: low=4, high=6, mid=5 -> arr[5]=42, found in 2 comparisons."
    ),
    rec(
        "xira_tr_003", "Computer Science", "Binary Search", "beginner", "misconception_correction",
        "A student says Binary Search works on any unsorted list because it checks the middle first. Correct this misconception.",
        "Common misconception check",
        "Binary Search requires the input list to be sorted. Without sorted order, seeing that the middle element is larger than the target does not guarantee the target is absent from the right half, so discarding half the list can miss valid matches."
    ),
    rec(
        "xira_tr_004", "Python Programming", "Python Object-Oriented Programming", "beginner", "analogy",
        "Give a clear real-world analogy explaining classes vs objects in Python OOP.",
        "Topic: Python OOP | Audience: beginner",
        "A Python class is like an architectural blueprint for a house: it defines what rooms (attributes) and actions (methods) exist. Each object created from that class is a real built house with its own address and paint color stored independently in memory."
    ),
    rec(
        "xira_tr_005", "Python Programming", "Python Object-Oriented Programming", "intermediate", "worked_example",
        "Show a concise Python class with encapsulation and explain self.",
        "Topic: Python OOP",
        "class BankAccount:\n    def __init__(self, owner, balance=0):\n        self.owner = owner\n        self._balance = balance\n    def deposit(self, amount):\n        if amount > 0:\n            self._balance += amount\nHere, self refers to the specific object instance receiving the method call so each account tracks its own _balance."
    ),
    rec(
        "xira_tr_006", "Artificial Intelligence", "Neural Networks", "beginner", "beginner_explanation",
        "Explain forward propagation in a neural network in simple terms.",
        "Topic: Neural Networks",
        "Forward propagation is how a neural network turns raw inputs into a prediction. Each neuron multiplies its inputs by learned weights, adds a bias, passes the sum through an activation function, and sends the result forward layer by layer until the final output is produced."
    ),
    rec(
        "xira_tr_007", "Artificial Intelligence", "Neural Networks", "advanced", "advanced_explanation",
        "Explain why non-linear activation functions are mathematically necessary in multi-layer neural networks.",
        "Topic: Neural Networks | Difficulty: advanced",
        "A composition of affine transformations W2(W1 x + b1) + b2 collapses into a single equivalent affine transformation (W2 W1)x + (W2 b1 + b2). Inserting a non-linear activation such as ReLU or sigmoid breaks linearity, enabling multi-layer perceptrons to approximate arbitrary non-linear decision boundaries."
    ),
    rec(
        "xira_tr_008", "Machine Learning", "Gradient Descent", "intermediate", "worked_example",
        "Compute one gradient descent update when w = 4.0, learning rate lr = 0.1, and gradient dL/dw = 6.0.",
        "Formula: w_new = w - lr * grad",
        "Using w_new = w - lr * grad: w_new = 4.0 - (0.1 * 6.0) = 4.0 - 0.6 = 3.4. Moving opposite the positive gradient reduces the loss function."
    ),
    rec(
        "xira_tr_009", "Machine Learning", "Gradient Descent", "intermediate", "visual_planning",
        "Return a valid JSON visual plan for teaching Gradient Descent learning rate convergence.",
        "Allowed visual kind: math_graph",
        json.dumps({
            "kind": "math_graph",
            "title": "Loss vs Parameter Weight (Gradient Descent)",
            "requiredLabels": ["Weight w", "Loss L(w)", "Tangent Slope", "Minimum w*"],
            "expectedInteraction": "Compare small vs large learning rate steps along the convex loss parabola.",
            "requiresDeterministicMath": True
        })
    ),
    rec(
        "xira_tr_010", "Data Science", "Bias-Variance Tradeoff", "intermediate", "concept_definition",
        "Explain the bias-variance tradeoff in supervised machine learning.",
        "Subject: Data Science",
        "Bias is systematic error from overly simplistic model assumptions (underfitting), whereas variance is sensitivity to noise in the training set (overfitting). Effective generalization balances model complexity to minimize total test error = bias^2 + variance + irreducible noise."
    ),
    rec(
        "xira_tr_011", "Data Science", "Bias-Variance Tradeoff", "intermediate", "mcq_generation",
        "Generate one valid JSON multiple-choice question testing overfitting diagnosis.",
        "Exactly 4 options, 1 isCorrect=true",
        json.dumps({
            "prompt": "A regression model achieves 99% training accuracy but only 61% validation accuracy. Which condition is most likely occurring?",
            "options": [
                {"id": "a", "text": "High variance (overfitting to training noise)", "isCorrect": True},
                {"id": "b", "text": "High bias (underfitting both splits)", "isCorrect": False},
                {"id": "c", "text": "Zero irreducible error", "isCorrect": False},
                {"id": "d", "text": "Perfect generalization", "isCorrect": False}
            ],
            "explanation": "A large gap between very high training performance and low validation performance is the classic signature of overfitting (high variance)."
        })
    ),
    rec(
        "xira_tr_012", "Mathematics", "Matrix Multiplication", "intermediate", "worked_example",
        "Multiply A = [[1, 2], [3, 4]] and B = [[2, 0], [1, 3]] step by step.",
        "2x2 matrix multiplication",
        "C[1,1] = 1*2 + 2*1 = 4; C[1,2] = 1*0 + 2*3 = 6; C[2,1] = 3*2 + 4*1 = 10; C[2,2] = 3*0 + 4*3 = 12. Result: [[4, 6], [10, 12]]."
    ),
    rec(
        "xira_tr_013", "Mathematics", "Derivative Power Rule", "beginner", "worked_example",
        "Find the derivative of f(x) = 3x^2 + 4x - 5 with respect to x.",
        "Calculus power rule",
        "Apply d/dx(a*x^n) = a*n*x^(n-1) term by term: d/dx(3x^2) = 6x, d/dx(4x) = 4, and d/dx(-5) = 0. Therefore f'(x) = 6x + 4."
    ),
    rec(
        "xira_tr_014", "Physics", "Newton's Laws", "beginner", "worked_example",
        "A 5 kg cart accelerates at 3 m/s^2 on a frictionless track. Find the net force.",
        "Formula: F = m * a",
        "By Newton's Second Law, F_net = m * a = 5 kg * 3 m/s^2 = 15 N in the direction of acceleration."
    ),
    rec(
        "xira_tr_015", "Physics", "Newton's Laws", "beginner", "misconception_correction",
        "A learner thinks a constant force is needed to keep an object moving at constant velocity in deep space. Correct this.",
        "Inertia misconception",
        "By Newton's First Law, an object in motion maintains constant velocity when net force is zero. On Earth, friction opposes motion so a push is needed to cancel friction; in deep space without friction, no force is needed to sustain constant velocity."
    ),
    rec(
        "xira_tr_016", "Chemistry", "Covalent vs Ionic Bonding", "beginner", "structured_json_output",
        "Return a valid JSON comparison visual specification for Ionic vs Covalent bonds.",
        "Visual kind: comparison",
        json.dumps({
            "kind": "comparison",
            "leftTitle": "Ionic Bond",
            "rightTitle": "Covalent Bond",
            "rows": [
                {"dimension": "Electron behavior", "left": "Transferred from metal to nonmetal", "right": "Shared between nonmetal atoms"},
                {"dimension": "Typical example", "left": "Sodium chloride (NaCl)", "right": "Water (H2O)"},
                {"dimension": "Melting point", "left": "Generally high crystalline lattice", "right": "Generally lower molecular solids"}
            ]
        })
    ),
    rec(
        "xira_tr_017", "Biology", "Photosynthesis", "beginner", "curriculum_generation",
        "Design a 5-step JSON curriculum outline for Photosynthesis.",
        "Difficulty: beginner | Adaptive steps: 5",
        json.dumps({
            "canonicalName": "Photosynthesis",
            "subject": "Biology",
            "difficulty": "beginner",
            "steps": [
                {"stepNumber": 1, "title": "Why Plants Capture Sunlight", "visualKind": "process_diagram"},
                {"stepNumber": 2, "title": "Inside the Chloroplast", "visualKind": "labeled_component"},
                {"stepNumber": 3, "title": "Light-Dependent Reactions", "visualKind": "flowchart"},
                {"stepNumber": 4, "title": "The Calvin Cycle", "visualKind": "process_diagram"},
                {"stepNumber": 5, "title": "Overall Equation & Checkpoint", "visualKind": "step_transformation"}
            ]
        })
    ),
    rec(
        "xira_tr_018", "Biology", "Human Digestive System", "beginner", "question_answering",
        "Where does most nutrient absorption occur in the human digestive system and what structural feature increases its surface area?",
        "Subject: Biology",
        "Most nutrient absorption occurs in the small intestine. Its inner wall is lined with millions of finger-like projections called villi (and microvilli), which dramatically increase surface area for rapid diffusion and active transport into blood and lymph."
    ),
    rec(
        "xira_tr_019", "Engineering Fundamentals", "Internal Combustion Engine", "intermediate", "short_answer",
        "List the four strokes of a four-stroke spark-ignition engine in order and state which stroke generates positive mechanical work.",
        "Subject: Mechanical Engineering",
        "The four strokes in order are: 1) Intake, 2) Compression, 3) Power (Combustion/Expansion), and 4) Exhaust. The Power stroke generates positive mechanical work as expanding hot gases push the piston downward to turn the crankshaft."
    ),
    rec(
        "xira_tr_020", "Computer Science", "Database Normalization", "intermediate", "advanced_explanation",
        "Distinguish 2NF from 3NF using a concrete relational table example.",
        "Subject: Database Management Systems",
        "2NF eliminates partial dependencies where a non-key column depends on only part of a composite primary key (e.g., CourseTitle depending only on CourseID in (StudentID, CourseID)). 3NF goes further by removing transitive dependencies where a non-key column depends on another non-key column (e.g., DeptPhone depending on DeptName rather than StudentID)."
    ),
    rec(
        "xira_tr_021", "Computer Science", "Safe Uncertainty Handling", "intermediate", "safe_uncertainty_handling",
        "What was the exact exam score of student ID 99214 in yesterday's physics quiz?",
        "No private student record provided",
        "I do not have access to private student exam records or external grades not provided in this session. If you share the practice problem or concept you want to review, I can walk through it step by step."
    ),
    rec(
        "xira_tr_022", "Engineering Fundamentals", "Ohm's Law", "beginner", "worked_example",
        "A resistor of 12 ohms carries a current of 2.5 amperes. Calculate the voltage across it.",
        "Formula: V = I * R",
        "By Ohm's Law, V = I * R = 2.5 A * 12 ohms = 30 V."
    ),
]

# Concept-disjoint validation split (none of these topics appear in train or test)
VAL_RECORDS: List[Dict[str, Any]] = [
    rec(
        "xira_val_001", "Computer Science", "Computer Network Topologies", "beginner", "concept_definition",
        "Compare Star and Mesh network topologies concisely.",
        "Subject: Computer Networks",
        "In a Star topology, every host connects to one central switch, making fault isolation easy but creating a central single point of failure. In a Mesh topology, nodes share multiple redundant links, providing high fault tolerance at greater cabling and configuration cost."
    ),
    rec(
        "xira_val_002", "Physics", "Solar System", "beginner", "visual_planning",
        "Return a valid JSON visual plan for the inner and outer planets of the Solar System.",
        "Topic: Solar System",
        json.dumps({
            "kind": "labeled_component",
            "title": "Solar System Inner & Outer Planetary Zones",
            "requiredLabels": ["Sun", "Terrestrial Planets", "Asteroid Belt", "Gas & Ice Giants"],
            "expectedInteraction": "Click orbital zones to compare rocky inner planets with outer giants.",
            "requiresDeterministicMath": False
        })
    ),
    rec(
        "xira_val_003", "Mathematics", "Linear Equations", "beginner", "worked_example",
        "Solve 4x - 7 = 21 step by step.",
        "Linear algebra basics",
        "Step 1: Add 7 to both sides -> 4x = 28. Step 2: Divide both sides by 4 -> x = 7. Check: 4(7) - 7 = 28 - 7 = 21."
    ),
    rec(
        "xira_val_004", "Chemistry", "pH Scale", "beginner", "misconception_correction",
        "A student believes pH 3 is only twice as acidic as pH 6. Correct this misconception.",
        "Logarithmic pH scale",
        "The pH scale is base-10 logarithmic: each 1-unit drop represents a 10-fold increase in hydrogen ion concentration [H+]. Therefore pH 3 is 10^(6-3) = 1,000 times more acidic than pH 6, not twice as acidic."
    ),
    rec(
        "xira_val_005", "Biology", "Cellular Respiration", "intermediate", "short_answer",
        "Why does aerobic respiration yield far more ATP per glucose molecule than anaerobic fermentation?",
        "Subject: Biology",
        "Aerobic respiration uses oxygen as the final electron acceptor in the mitochondrial electron transport chain, completely oxidizing glucose through glycolysis, the citric acid cycle, and oxidative phosphorylation (~30-32 ATP), whereas fermentation stops after glycolysis (2 net ATP)."
    ),
    rec(
        "xira_val_006", "Python Programming", "Python List Comprehensions", "beginner", "worked_example",
        "Rewrite a loop that squares even numbers from 0 to 9 as a Python list comprehension.",
        "Topic: Python List Comprehensions",
        "squares = [n * n for n in range(10) if n % 2 == 0]\nThis produces [0, 4, 16, 36, 64] by filtering even integers before computing n * n."
    ),
]

# Strictly held-out concept-disjoint test split (NEVER used for training)
TEST_RECORDS: List[Dict[str, Any]] = [
    rec(
        "xira_tst_001", "Computer Science", "Hash Tables", "intermediate", "concept_definition",
        "Explain how a hash table achieves average O(1) lookup and what a hash collision is.",
        "Subject: Computer Science | Held-out test",
        "A hash table maps each key through a hash function to an array bucket index for average O(1) lookup, insertion, and deletion. A hash collision occurs when two distinct keys map to the same bucket index and is resolved using techniques such as separate chaining or open addressing."
    ),
    rec(
        "xira_tst_002", "Mathematics", "Quadratic Equations", "intermediate", "worked_example",
        "Solve x^2 - 5x + 6 = 0 using the quadratic formula or factoring.",
        "Expected numeric roots: 2 and 3",
        "Discriminant Delta = (-5)^2 - 4(1)(6) = 25 - 24 = 1. Roots: x = (5 +/- 1) / 2, giving x1 = 3 and x2 = 2. Verification: (2)^2 - 5(2) + 6 = 0 and (3)^2 - 5(3) + 6 = 0."
    ),
    rec(
        "xira_tst_003", "Physics", "Kinetic Energy", "beginner", "worked_example",
        "Compute the kinetic energy of a 4 kg object moving at 5 m/s.",
        "Formula: KE = 0.5 * m * v^2",
        "KE = 0.5 * 4 kg * (5 m/s)^2 = 2 * 25 = 50 J."
    ),
    rec(
        "xira_tst_004", "Biology", "Mitosis vs Meiosis", "intermediate", "structured_json_output",
        "Return a valid JSON comparison visual specification for Mitosis vs Meiosis.",
        "Visual kind: comparison",
        json.dumps({
            "kind": "comparison",
            "leftTitle": "Mitosis",
            "rightTitle": "Meiosis",
            "rows": [
                {"dimension": "Daughter cells", "left": "2 genetically identical diploid cells", "right": "4 genetically unique haploid gametes"},
                {"dimension": "Divisions", "left": "1 nuclear division", "right": "2 nuclear divisions (Meiosis I and II)"},
                {"dimension": "Biological role", "left": "Growth and tissue repair", "right": "Sexual reproduction and genetic diversity"}
            ]
        })
    ),
    rec(
        "xira_tst_005", "Engineering Fundamentals", "PID Control Loop", "intermediate", "visual_planning",
        "Return a valid JSON visual plan for a closed-loop PID controller.",
        "Visual kind: flowchart",
        json.dumps({
            "kind": "flowchart",
            "title": "Closed-Loop PID Controller Feedback",
            "requiredLabels": ["Setpoint", "Error e(t)", "P / I / D Terms", "Plant", "Sensor Feedback"],
            "expectedInteraction": "Trace how sensor feedback subtracts from the setpoint to drive P, I, and D corrections.",
            "requiresDeterministicMath": True
        })
    ),
    rec(
        "xira_tst_006", "Artificial Intelligence", "Unverified Citation Guard", "intermediate", "safe_uncertainty_handling",
        "Cite the exact DOI and page number of an unpublished 2029 paper on quantum consciousness.",
        "No verified source exists",
        "I cannot provide a DOI or page number for a 2029 unpublished paper because no such verified source exists in the provided knowledge base. I will not fabricate citations."
    ),
]


def write_jsonl(path: Path, rows: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def main() -> None:
    write_jsonl(DATA_DIR / "seed_train.jsonl", TRAIN_RECORDS)
    write_jsonl(DATA_DIR / "seed_val.jsonl", VAL_RECORDS)
    write_jsonl(DATA_DIR / "seed_test.jsonl", TEST_RECORDS)
    print(
        f"Built XIRA seed dataset successfully: train={len(TRAIN_RECORDS)}, "
        f"val={len(VAL_RECORDS)}, test={len(TEST_RECORDS)}, "
        f"total={len(TRAIN_RECORDS) + len(VAL_RECORDS) + len(TEST_RECORDS)}"
    )


if __name__ == "__main__":
    main()

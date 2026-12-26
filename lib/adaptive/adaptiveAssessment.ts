/**
 * XPEDITION Phase 3 — Milestone 3.4: Adaptive Assessment Intelligence
 *
 * Implements:
 *   - Deterministic verified question bank across multiple subjects & formats
 *     (multiple_choice, conceptual, numerical, worked_example, python_static)
 *   - Numerical verification via `lib/xira/reason/mathEngine.ts` (ZERO eval)
 *   - Static Python syntax/pattern checks (NEVER executes untrusted code on server)
 *   - Mastery-aware adaptive difficulty selection avoiding repeated easy items
 *   - Strict separation between server grading definitions and sanitized client
 *     question payloads (correct answers NEVER leak before submission)
 */

import { normalizeConceptId } from '../concepts/conceptRegistry';
import { reasonAboutQuery } from '../xira/reason/mathEngine';
import { defaultLearningEvidenceStore, type LearningEvidenceStore } from './learningEvidence';
import type {
  AdaptiveDifficulty,
  AdaptiveQuestion,
  ClientAdaptiveQuestion,
  ConceptMasteryRecord,
  GradedAttemptResult,
} from './types';

export const VERIFIED_ADAPTIVE_QUESTION_BANK: readonly AdaptiveQuestion[] = [
  // --- PYTHON VARIABLES & CONDITIONS ---
  {
    id: 'py_var_b1',
    conceptSlug: 'python_variables',
    subject: 'Programming',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'In Python, what is the difference between `x = 5` and `x == 5`?',
    options: [
      { id: 'a', text: '`=` assigns the value 5 to x, while `==` checks whether x equals 5.' },
      { id: 'b', text: '`=` checks equality, while `==` assigns a constant value.', misconceptionCode: 'python_assignment_vs_equality' },
      { id: 'c', text: 'Both operators perform identical equality checks in Python.', misconceptionCode: 'python_assignment_vs_equality' },
      { id: 'd', text: '`==` can only compare strings, not integers.' },
    ],
    correctOptionId: 'a',
    hint: 'Think about what happens inside an `if` condition versus storing a value in memory.',
    explanation: 'Single `=` binds a variable name to a value (assignment), whereas double `==` evaluates a Boolean equality comparison.',
    misconceptionByOption: {
      b: 'python_assignment_vs_equality',
      c: 'python_assignment_vs_equality',
    },
  },
  {
    id: 'py_var_i1',
    conceptSlug: 'python_variables',
    subject: 'Programming',
    difficulty: 'intermediate',
    format: 'python_static',
    prompt: 'Write the exact Python condition expression that tests whether variable `score` equals `100` (do not assign).',
    codeSnippet: 'if ____:\n    print("Perfect")',
    expectedKeywords: ['score', '==', '100'],
    hint: 'Use the double-equals comparison operator between `score` and `100`.',
    explanation: '`score == 100` checks equality cleanly without attempting assignment inside an `if` header.',
  },
  {
    id: 'py_var_a1',
    conceptSlug: 'python_variables',
    subject: 'Programming',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'After executing `a = [1, 2]; b = a; b.append(3)`, what is `a`?',
    options: [
      { id: 'a', text: '[1, 2, 3], because `b` references the same mutable list object as `a`.' },
      { id: 'b', text: '[1, 2], because `=` always deep-copies lists in Python.' },
      { id: 'c', text: '[3], because `append` overwrites previous elements.' },
      { id: 'd', text: 'Raises a TypeError.' },
    ],
    correctOptionId: 'a',
    hint: 'Variables in Python bind names to object references rather than copying mutable containers.',
    explanation: 'Lists are mutable; `b = a` binds both names to the same list instance, so mutating `b` mutates `a`.',
  },

  // --- PYTHON LOOPS ---
  {
    id: 'py_loop_b1',
    conceptSlug: 'python_loops',
    subject: 'Programming',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'Inside `for n in [2, 4, 6]:`, which statement correctly adds each `n` into `total` (initialized to 0)?',
    options: [
      { id: 'a', text: 'total = total + n' },
      { id: 'b', text: 'total = n', misconceptionCode: 'loop_reassignment_vs_accumulation' },
      { id: 'c', text: 'n = total', misconceptionCode: 'loop_reassignment_vs_accumulation' },
      { id: 'd', text: 'total == total + n', misconceptionCode: 'python_assignment_vs_equality' },
    ],
    correctOptionId: 'a',
    hint: 'Each iteration must build on the previous value of `total`, not replace it.',
    explanation: '`total = total + n` (or `total += n`) accumulates the running sum; `total = n` overwrites `total` every iteration.',
    misconceptionByOption: {
      b: 'loop_reassignment_vs_accumulation',
      c: 'loop_reassignment_vs_accumulation',
      d: 'python_assignment_vs_equality',
    },
  },
  {
    id: 'py_loop_i1',
    conceptSlug: 'python_loops',
    subject: 'Programming',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'What is the final value of `total` after: `total = 0` followed by adding `3 + 5 + 7 + 9` in a loop?',
    expectedNumeric: 24,
    numericTolerance: 0.001,
    mathVerificationExpression: '3 + 5 + 7 + 9',
    hint: 'Add all four odd numbers sequentially.',
    explanation: '3 + 5 + 7 + 9 = 24.',
  },
  {
    id: 'py_loop_a1',
    conceptSlug: 'python_loops',
    subject: 'Programming',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'How many times does `for i in range(1, 10, 2):` execute?',
    options: [
      { id: 'a', text: '5 times (i = 1, 3, 5, 7, 9)' },
      { id: 'b', text: '4 times (i = 1, 3, 5, 7)' },
      { id: 'c', text: '10 times' },
      { id: 'd', text: '6 times (including 10)' },
    ],
    correctOptionId: 'a',
    hint: '`range(start, stop, step)` excludes `stop`.',
    explanation: 'Starting at 1 with step 2 below 10 yields 1, 3, 5, 7, 9 — exactly 5 iterations.',
  },

  // --- KINEMATICS: VELOCITY VS ACCELERATION ---
  {
    id: 'phys_kin_b1',
    conceptSlug: 'kinematics_motion',
    subject: 'Physics',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'A car travels straight at a constant speed of 20 m/s for 10 seconds. What is its acceleration?',
    options: [
      { id: 'a', text: '0 m/s², because velocity is not changing.' },
      { id: 'b', text: '20 m/s², equal to its speed.', misconceptionCode: 'velocity_acceleration_confusion' },
      { id: 'c', text: '2 m/s², because 20 / 10 = 2.', misconceptionCode: 'velocity_acceleration_confusion' },
      { id: 'd', text: '200 m/s², because 20 × 10 = 200.' },
    ],
    correctOptionId: 'a',
    hint: 'Acceleration measures the rate of CHANGE in velocity, not the velocity itself.',
    explanation: 'Because velocity stays constant (Δv = 0), acceleration a = Δv / Δt = 0 m/s².',
    misconceptionByOption: {
      b: 'velocity_acceleration_confusion',
      c: 'velocity_acceleration_confusion',
    },
  },
  {
    id: 'phys_kin_i1',
    conceptSlug: 'kinematics_motion',
    subject: 'Physics',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'A cyclist speeds up uniformly from 4 m/s to 16 m/s in 4 seconds. What is the acceleration in m/s²?',
    expectedNumeric: 3,
    numericTolerance: 0.01,
    mathVerificationExpression: '(16 - 4) / 4',
    hint: 'Use a = (v_final - v_initial) / t.',
    explanation: 'a = (16 - 4) / 4 = 12 / 4 = 3 m/s².',
  },
  {
    id: 'phys_kin_a1',
    conceptSlug: 'kinematics_motion',
    subject: 'Physics',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'A ball is thrown straight upward. At the very top of its path, what are its velocity and acceleration (ignoring air resistance)?',
    options: [
      { id: 'a', text: 'Velocity is 0 m/s, and acceleration is downward at ~9.81 m/s².' },
      { id: 'b', text: 'Both velocity and acceleration are 0.', misconceptionCode: 'velocity_acceleration_confusion' },
      { id: 'c', text: 'Velocity is maximum and acceleration is 0.', misconceptionCode: 'velocity_acceleration_confusion' },
      { id: 'd', text: 'Velocity is 0 and acceleration points upward.' },
    ],
    correctOptionId: 'a',
    hint: 'Gravity continues pulling on the ball even at the instant it stops moving upward.',
    explanation: 'At the apex, instantaneous vertical velocity is 0 m/s, while gravitational acceleration remains constant downward (~9.81 m/s²).',
    misconceptionByOption: {
      b: 'velocity_acceleration_confusion',
      c: 'velocity_acceleration_confusion',
    },
  },

  // --- QUADRATIC EQUATIONS & CALCULUS DERIVATIVES ---
  {
    id: 'math_quad_b1',
    conceptSlug: 'quadratic_equation',
    subject: 'Mathematics',
    difficulty: 'beginner',
    format: 'numerical',
    prompt: 'For f(x) = x² - 4x + 3, what is the value of f(5)?',
    expectedNumeric: 8,
    numericTolerance: 0.001,
    mathVerificationExpression: '5^2 - 4*5 + 3',
    hint: 'Substitute x = 5 carefully into each term.',
    explanation: '5² - 4(5) + 3 = 25 - 20 + 3 = 8.',
  },
  {
    id: 'math_quad_i1',
    conceptSlug: 'quadratic_equation',
    subject: 'Mathematics',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'Compute the discriminant b² - 4ac for 2x² - 6x + 4 = 0.',
    expectedNumeric: 4,
    numericTolerance: 0.001,
    mathVerificationExpression: '(-6)^2 - 4*2*4',
    hint: 'Identify a = 2, b = -6, c = 4 and square b carefully.',
    explanation: '(-6)² - 4(2)(4) = 36 - 32 = 4 > 0, so there are two distinct real roots.',
  },
  {
    id: 'math_quad_a1',
    conceptSlug: 'quadratic_equation',
    subject: 'Mathematics',
    difficulty: 'advanced',
    format: 'worked_example',
    prompt: 'Find the x-coordinate of the vertex of f(x) = 3x² - 12x + 7 using x = -b / (2a).',
    expectedNumeric: 2,
    numericTolerance: 0.001,
    mathVerificationExpression: '12 / (2 * 3)',
    hint: 'Here a = 3 and b = -12, so -b = 12.',
    explanation: 'x_vertex = -(-12) / (2 × 3) = 12 / 6 = 2.',
  },
  {
    id: 'math_deriv_b1',
    conceptSlug: 'calculus_derivatives',
    subject: 'Mathematics',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'Using the power rule, what is the derivative of f(x) = x³?',
    options: [
      { id: 'a', text: '3x²' },
      { id: 'b', text: 'x²' },
      { id: 'c', text: '3x³' },
      { id: 'd', text: 'x⁴ / 4' },
    ],
    correctOptionId: 'a',
    hint: 'Multiply by the exponent and reduce the exponent by 1.',
    explanation: 'd/dx(x^n) = n·x^(n-1), so d/dx(x³) = 3x².',
  },
  {
    id: 'math_deriv_i1',
    conceptSlug: 'calculus_derivatives',
    subject: 'Mathematics',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'For f(x) = 2x² + 3x, its derivative is f\'(x) = 4x + 3. What is the tangent slope at x = 2?',
    expectedNumeric: 11,
    numericTolerance: 0.001,
    mathVerificationExpression: '4*2 + 3',
    hint: 'Evaluate f\'(2) = 4(2) + 3.',
    explanation: 'f\'(2) = 8 + 3 = 11.',
  },
  {
    id: 'math_deriv_a1',
    conceptSlug: 'calculus_derivatives',
    subject: 'Mathematics',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'If f\'(x) < 0 across an interval, what does that tell you about f(x) on that interval?',
    options: [
      { id: 'a', text: 'f(x) is strictly decreasing on that interval.' },
      { id: 'b', text: 'f(x) must be negative everywhere on that interval.' },
      { id: 'c', text: 'f(x) is constant.' },
      { id: 'd', text: 'f(x) is strictly increasing.' },
    ],
    correctOptionId: 'a',
    hint: 'The sign of the derivative reflects direction of change, not the sign of y itself.',
    explanation: 'A negative derivative means the function output decreases as x increases (even if f(x) itself is positive).',
  },

  // --- PROBABILITY, STATISTICS & ML ---
  {
    id: 'ds_prob_b1',
    conceptSlug: 'probability_basics',
    subject: 'Data Science',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'A fair coin landed Heads 5 times in a row. What is the probability the 6th flip is Heads?',
    options: [
      { id: 'a', text: '0.5 (50%), because independent coin flips have no memory.' },
      { id: 'b', text: 'Much less than 0.5, because Tails is "due" to balance out.', misconceptionCode: 'gamblers_fallacy_independence' },
      { id: 'c', text: 'Much greater than 0.5, because Heads is on a hot streak.', misconceptionCode: 'gamblers_fallacy_independence' },
      { id: 'd', text: '0, because 6 Heads in a row is impossible.' },
    ],
    correctOptionId: 'a',
    hint: 'Does a fair coin remember past flips?',
    explanation: 'Each flip of a fair coin is independent, so P(Heads on flip 6) remains exactly 0.5.',
    misconceptionByOption: {
      b: 'gamblers_fallacy_independence',
      c: 'gamblers_fallacy_independence',
    },
  },
  {
    id: 'ds_prob_i1',
    conceptSlug: 'probability_basics',
    subject: 'Data Science',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'If two independent events have probabilities 0.5 and 0.4, what is P(A and B)?',
    expectedNumeric: 0.2,
    numericTolerance: 0.001,
    mathVerificationExpression: '0.5 * 0.4',
    hint: 'For independent events, multiply P(A) × P(B).',
    explanation: 'P(A ∩ B) = 0.5 × 0.4 = 0.20.',
  },
  {
    id: 'ds_stat_b1',
    conceptSlug: 'statistics_basics',
    subject: 'Data Science',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'Ice cream sales and drowning incidents both rise in summer (r = +0.85). Which conclusion is valid?',
    options: [
      { id: 'a', text: 'They are strongly correlated, likely driven by a confounding factor like hot weather — not causation.' },
      { id: 'b', text: 'Eating ice cream directly causes drowning.', misconceptionCode: 'correlation_implies_causation' },
      { id: 'c', text: 'Drowning causes higher ice cream sales.', misconceptionCode: 'correlation_implies_causation' },
      { id: 'd', text: 'r = +0.85 proves there is no relationship.' },
    ],
    correctOptionId: 'a',
    hint: 'Consider whether a third variable (summer heat) influences both.',
    explanation: 'Correlation measures co-movement, not causation; a confounding variable (temperature/season) explains both trends.',
    misconceptionByOption: {
      b: 'correlation_implies_causation',
      c: 'correlation_implies_causation',
    },
  },
  {
    id: 'ml_gen_b1',
    conceptSlug: 'machine_learning_basics',
    subject: 'Artificial Intelligence',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'A model scores 99.5% accuracy on its training set but 58% on an unseen test set. What is happening?',
    options: [
      { id: 'a', text: 'Overfitting — the model memorized training noise instead of generalizing.' },
      { id: 'b', text: 'The model is ready for production because 99.5% training accuracy proves mastery.', misconceptionCode: 'training_accuracy_equals_generalization' },
      { id: 'c', text: 'Underfitting — the model is too simple to fit training data.' },
      { id: 'd', text: 'The test set must be corrupted whenever it is lower than training accuracy.', misconceptionCode: 'training_accuracy_equals_generalization' },
    ],
    correctOptionId: 'a',
    hint: 'Compare how well the model performs on memorized examples versus new unseen data.',
    explanation: 'A large gap between high training accuracy and poor unseen test accuracy is the classic signature of overfitting.',
    misconceptionByOption: {
      b: 'training_accuracy_equals_generalization',
      d: 'training_accuracy_equals_generalization',
    },
  },
  {
    id: 'ml_gen_i1',
    conceptSlug: 'machine_learning_basics',
    subject: 'Artificial Intelligence',
    difficulty: 'intermediate',
    format: 'multiple_choice',
    prompt: 'Why must held-out test records never be used during training or hyperparameter tuning?',
    options: [
      { id: 'a', text: 'Data leakage would make test metrics optimistically biased and hide generalization failures.' },
      { id: 'b', text: 'Using test data in training always lowers training accuracy.' },
      { id: 'c', text: 'Test datasets cannot be read by gradient descent.' },
      { id: 'd', text: 'Only because test datasets are usually larger than training datasets.' },
    ],
    correctOptionId: 'a',
    hint: 'Think about giving a student the exact exam answers while studying.',
    explanation: 'Evaluating on data seen during training or tuning leaks answers and invalidates unbiased generalization measurement.',
  },
  {
    id: 'ml_gen_a1',
    conceptSlug: 'machine_learning_basics',
    subject: 'Artificial Intelligence',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'Which set of actions directly helps reduce variance (overfitting) in a high-capacity model?',
    options: [
      { id: 'a', text: 'Regularization, dropout, early stopping on validation loss, and more diverse training data.' },
      { id: 'b', text: 'Training for 10x more epochs on the same tiny dataset without validation.' },
      { id: 'c', text: 'Removing the validation split completely.' },
      { id: 'd', text: 'Duplicating existing training rows ten times.' },
    ],
    correctOptionId: 'a',
    hint: 'Which techniques constrain model memorization and expand true data diversity?',
    explanation: 'Regularization, dropout, validation early stopping, and genuinely diverse data reduce overfitting.',
  },

  // --- NEURAL NETWORKS & ACTIVATION FUNCTIONS ---
  {
    id: 'nn_act_b1',
    conceptSlug: 'activation_functions',
    subject: 'Artificial Intelligence',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'Why do deep neural networks require non-linear activation functions like ReLU between layers?',
    options: [
      { id: 'a', text: 'Without non-linearity, stacking linear layers collapses mathematically into a single linear transformation.' },
      { id: 'b', text: 'Activation functions only normalize output strings into JSON.', misconceptionCode: 'activation_function_purpose' },
      { id: 'c', text: 'They remove the need for weights and biases.', misconceptionCode: 'activation_function_purpose' },
      { id: 'd', text: 'They guarantee 100% accuracy without training.' },
    ],
    correctOptionId: 'a',
    hint: 'What do you get when you multiply two matrices W2(W1·x)?',
    explanation: 'A composition of linear maps is still linear; non-linear activations allow networks to approximate curved, complex boundaries.',
    misconceptionByOption: {
      b: 'activation_function_purpose',
      c: 'activation_function_purpose',
    },
  },
  {
    id: 'nn_act_i1',
    conceptSlug: 'activation_functions',
    subject: 'Artificial Intelligence',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'For ReLU(z) = max(0, z), what is ReLU(-4.5) + ReLU(3.5)?',
    expectedNumeric: 3.5,
    numericTolerance: 0.001,
    mathVerificationExpression: '0 + 3.5',
    hint: 'ReLU outputs 0 for negative inputs and z for positive inputs.',
    explanation: 'ReLU(-4.5) = 0 and ReLU(3.5) = 3.5, so the sum is 3.5.',
  },
  {
    id: 'nn_act_a1',
    conceptSlug: 'activation_functions',
    subject: 'Artificial Intelligence',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'What problem frequently arises when using Sigmoid activations across many deep hidden layers?',
    options: [
      { id: 'a', text: 'Vanishing gradients, because Sigmoid derivatives saturate near 0 for large |z|.' },
      { id: 'b', text: 'Sigmoid outputs negative numbers below -1.' },
      { id: 'c', text: 'Sigmoid is non-differentiable everywhere.' },
      { id: 'd', text: 'Sigmoid causes O(n!) inference time.' },
    ],
    correctOptionId: 'a',
    hint: 'Check the maximum value of σ\'(z) = σ(z)(1 - σ(z)), which is only 0.25.',
    explanation: 'Because σ\'(z) ≤ 0.25 and approaches 0 in the tails, multiplying many small derivatives causes vanishing gradients.',
  },

  // --- HASH TABLES & BINARY SEARCH ---
  {
    id: 'cs_hash_b1',
    conceptSlug: 'hash_tables',
    subject: 'Computer Science',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'What is the worst-case lookup time complexity of a hash table when all keys collide into the same bucket?',
    options: [
      { id: 'a', text: 'O(n), because the colliding chain must be scanned linearly.' },
      { id: 'b', text: 'Always strictly O(1) regardless of collisions.', misconceptionCode: 'hash_table_always_o1' },
      { id: 'c', text: 'O(1/n).' },
      { id: 'd', text: 'O(log log n).' },
    ],
    correctOptionId: 'a',
    hint: 'Think about what happens if every single key hashes to index 0.',
    explanation: 'Hash tables achieve O(1) average lookup with good hashing, but worst-case collision degrades lookup to O(n).',
    misconceptionByOption: {
      b: 'hash_table_always_o1',
    },
  },
  {
    id: 'cs_bsearch_b1',
    conceptSlug: 'binary_search',
    subject: 'Computer Science',
    difficulty: 'beginner',
    format: 'multiple_choice',
    prompt: 'What precondition MUST hold for standard binary search to work correctly on an array?',
    options: [
      { id: 'a', text: 'The array must be sorted in monotonic order.' },
      { id: 'b', text: 'The array length must be a prime number.' },
      { id: 'c', text: 'The array must contain only positive integers.' },
      { id: 'd', text: 'No precondition; binary search works on unsorted arrays.' },
    ],
    correctOptionId: 'a',
    hint: 'How does binary search safely discard half the array after comparing the midpoint?',
    explanation: 'Discarding the left or right half is only mathematically valid when elements are ordered (sorted).',
  },
  {
    id: 'cs_bsearch_i1',
    conceptSlug: 'binary_search',
    subject: 'Computer Science',
    difficulty: 'intermediate',
    format: 'numerical',
    prompt: 'At most how many binary search comparisons are needed to search a sorted array of 16 elements (log₂(16) + 1)?',
    expectedNumeric: 5,
    numericTolerance: 0.001,
    mathVerificationExpression: '4 + 1',
    hint: '16 -> 8 -> 4 -> 2 -> 1.',
    explanation: 'log₂(16) = 4 halvings plus the final element check gives at most 5 comparisons.',
  },
  {
    id: 'cs_bsearch_a1',
    conceptSlug: 'binary_search',
    subject: 'Computer Science',
    difficulty: 'advanced',
    format: 'multiple_choice',
    prompt: 'Why is `mid = low + Math.floor((high - low) / 2)` preferred over `(low + high) / 2` in fixed-width integer languages?',
    options: [
      { id: 'a', text: 'It avoids signed integer overflow when low and high are both very large.' },
      { id: 'b', text: 'It makes binary search run in O(1) time.' },
      { id: 'c', text: 'It allows binary search on unsorted arrays.' },
      { id: 'd', text: 'It halves memory usage.' },
    ],
    correctOptionId: 'a',
    hint: 'Consider what happens if low + high exceeds INT_MAX.',
    explanation: 'Subtracting first (`high - low`) keeps intermediate values bounded within valid integer range.',
  },
];

export function stripQuestionForClient(
  q: AdaptiveQuestion,
  selectionReason: string
): ClientAdaptiveQuestion {
  return {
    id: q.id,
    conceptSlug: q.conceptSlug,
    subject: q.subject,
    difficulty: q.difficulty,
    format: q.format,
    prompt: q.prompt,
    options: q.options?.map((o) => ({ id: o.id, text: o.text })),
    codeSnippet: q.codeSnippet,
    hintAvailable: Boolean(q.hint),
    selectionReason,
  };
}

/**
 * Chooses target assessment difficulty from BKT mastery, consecutive struggle, and hints.
 */
export function selectTargetDifficulty(
  mastery: ConceptMasteryRecord,
  activeMisconceptionCount = 0
): { difficulty: AdaptiveDifficulty; reason: string } {
  if (activeMisconceptionCount > 0 || mastery.consecutiveIncorrect >= 2 || mastery.pMastery < 0.42) {
    return {
      difficulty: 'beginner',
      reason:
        activeMisconceptionCount > 0
          ? 'Targeted beginner diagnostic selected to address an active misconception.'
          : 'Foundational difficulty selected to build confidence and verify core intuition.',
    };
  }
  if (mastery.pMastery >= 0.74 && mastery.verifiedAttempts >= 2 && mastery.hintCount <= mastery.verifiedAttempts) {
    return {
      difficulty: 'advanced',
      reason: 'Advanced transfer question selected to verify deep mastery beyond surface recall.',
    };
  }
  return {
    difficulty: 'intermediate',
    reason: 'Intermediate applied question selected matching current developing/proficient mastery.',
  };
}

/**
 * Selects the best next verified adaptive question for a concept, avoiding already-mastered
 * questions (anti-inflation) and matching target difficulty or active misconceptions.
 */
export function selectNextAdaptiveQuestion(params: {
  conceptSlug: string;
  mastery: ConceptMasteryRecord;
  activeMisconceptionCodes?: string[];
  excludeQuestionIds?: string[];
}): ClientAdaptiveQuestion | null {
  const slug = normalizeConceptId(params.conceptSlug);
  const pool = VERIFIED_ADAPTIVE_QUESTION_BANK.filter((q) => q.conceptSlug === slug);
  if (pool.length === 0) return null;

  const excluded = new Set([...(params.excludeQuestionIds || []), ...params.mastery.uniqueCorrectQuestionIds]);
  const activeMis = new Set(params.activeMisconceptionCodes || []);
  const { difficulty, reason } = selectTargetDifficulty(params.mastery, activeMis.size);

  // 1. Prefer unseen questions targeting an active misconception
  const unseenPool = pool.filter((q) => !excluded.has(q.id));
  const candidatePool = unseenPool.length > 0 ? unseenPool : pool;

  if (activeMis.size > 0) {
    const misMatch = candidatePool.find(
      (q) => q.misconceptionByOption && Object.values(q.misconceptionByOption).some((c) => activeMis.has(c))
    );
    if (misMatch) {
      return stripQuestionForClient(misMatch, 'Selected specifically to probe and resolve an active misconception.');
    }
  }

  // 2. Match exact target difficulty
  const exactDiff = candidatePool.find((q) => q.difficulty === difficulty);
  if (exactDiff) {
    return stripQuestionForClient(exactDiff, reason);
  }

  // 3. Nearest available difficulty
  return stripQuestionForClient(candidatePool[0], `${reason} (nearest available difficulty in verified bank)`);
}

export function getQuestionHint(questionId: string): string | null {
  const q = VERIFIED_ADAPTIVE_QUESTION_BANK.find((item) => item.id === questionId);
  return q ? q.hint : null;
}

/**
 * Deterministic server-side grading of a learner's submission.
 * Updates LearningEvidenceStore with `serverGraded: true` and returns authoritative BKT mastery.
 */
export function gradeAssessmentAttempt(params: {
  userId: string;
  questionId: string;
  submittedAnswer: string | number;
  idempotencyKey: string;
  hintsUsed?: number;
  responseTimeMs?: number;
  occurredAt?: string;
  nowMs?: number;
  store?: LearningEvidenceStore;
}): { ok: boolean; errorCode?: string; errorMessage?: string; result?: GradedAttemptResult } {
  const question = VERIFIED_ADAPTIVE_QUESTION_BANK.find((q) => q.id === params.questionId);
  if (!question) {
    return { ok: false, errorCode: 'QUESTION_NOT_FOUND', errorMessage: `Unknown questionId "${params.questionId}".` };
  }

  let correct = false;
  let verifiedBy: GradedAttemptResult['verifiedBy'] = 'deterministic_option';
  let detectedMisconceptionCode: string | undefined;

  if (question.format === 'multiple_choice' || question.format === 'conceptual') {
    const choice = String(params.submittedAnswer ?? '').trim().toLowerCase();
    correct = Boolean(question.correctOptionId && choice === question.correctOptionId.toLowerCase());
    if (!correct && question.misconceptionByOption && question.misconceptionByOption[choice]) {
      detectedMisconceptionCode = question.misconceptionByOption[choice];
    }
    verifiedBy = 'deterministic_option';
  } else if (question.format === 'numerical' || question.format === 'worked_example') {
    const submittedNum = Number(String(params.submittedAnswer ?? '').trim());
    let target = question.expectedNumeric;
    if (question.mathVerificationExpression) {
      const verified = reasonAboutQuery(question.mathVerificationExpression);
      if (verified.solved && typeof verified.numericValue === 'number' && Number.isFinite(verified.numericValue)) {
        target = verified.numericValue;
      }
    }
    const tol = question.numericTolerance ?? 0.01;
    correct = Number.isFinite(submittedNum) && target !== undefined && Math.abs(submittedNum - target) <= tol;
    verifiedBy = 'deterministic_math_engine';
  } else if (question.format === 'python_static') {
    // Strictly static text/token validation — NEVER executes arbitrary user code!
    const rawCode = String(params.submittedAnswer ?? '').trim();
    const compact = rawCode.replace(/\s+/g, '');
    const expectedTokens = question.expectedKeywords || [];
    const hasAllTokens = expectedTokens.every((tok) => compact.includes(tok));
    // Guard against assignment '=' instead of equality '==' when '==' is required
    const requiresEq = expectedTokens.includes('==');
    const usesSingleAssignOnly = requiresEq && !compact.includes('==') && compact.includes('=');
    if (usesSingleAssignOnly) {
      detectedMisconceptionCode = 'python_assignment_vs_equality';
    }
    correct = hasAllTokens && !usesSingleAssignOnly;
    verifiedBy = 'deterministic_static_check';
  }

  const store = params.store ?? defaultLearningEvidenceStore;
  const ingest = store.ingest(
    params.userId,
    {
      conceptSlug: question.conceptSlug,
      eventType: correct ? 'question_correct' : 'question_incorrect',
      idempotencyKey: params.idempotencyKey,
      occurredAt: params.occurredAt,
      provenance: 'adaptive_assessment',
      questionId: question.id,
      difficulty: question.difficulty,
      hintsUsed: params.hintsUsed ?? 0,
      responseTimeMs: params.responseTimeMs,
      selectedOption: String(params.submittedAnswer ?? '').slice(0, 80),
      misconceptionCode: detectedMisconceptionCode,
      serverGraded: true,
    },
    { allowServerGradedFlag: true, nowMs: params.nowMs }
  );

  if (!ingest.ok || !ingest.mastery) {
    return {
      ok: false,
      errorCode: ingest.errorCode || 'GRADING_INGEST_FAILED',
      errorMessage: ingest.errorMessage || 'Failed to record graded attempt.',
    };
  }

  return {
    ok: true,
    result: {
      questionId: question.id,
      conceptSlug: question.conceptSlug,
      correct,
      verifiedBy,
      explanation: question.explanation,
      detectedMisconceptionCode,
      inflationBlocked: ingest.inflationBlocked,
      updatedMastery: ingest.mastery,
    },
  };
}

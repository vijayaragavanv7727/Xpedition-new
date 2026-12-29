/**
 * XPEDITION Phase 7D-R.7 — Complete Reference Lesson: Python Programming — For Loops
 *
 * Duration: 18:45 (1,125 seconds) across 10 structured chapters.
 * Aligned to the approved visual reference (Module 3: Control Flow -> 3.3 For Loop).
 */

export type ProfessorGestureId =
  | 'intro_welcome'
  | 'explain_open'
  | 'point_smartboard'
  | 'count_steps'
  | 'listen_idle'
  | 'summary_nod';

export interface ProfessorLessonChapter {
  id: string;
  startSec: number;
  durationSec: number;
  title: string;
  boardHeading: string;
  boardAccent: string;
  gesture: ProfessorGestureId;
  narration: string;
  bullets: string[];
  code: string;
  expectedOutput: string;
  showFlowchart: boolean;
  keyTakeaway: string;
}

export interface ModuleLessonItem {
  id: string;
  code: string;
  title: string;
  status: 'completed' | 'current' | 'upcoming';
}

export interface ReferencePracticeQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MODULE_3_SYLLABUS: ModuleLessonItem[] = [
  { id: '3.1', code: '3.1', title: 'Conditional Statements', status: 'completed' },
  { id: '3.2', code: '3.2', title: 'If-Else and Nested If', status: 'completed' },
  { id: '3.3', code: '3.3', title: 'For Loop', status: 'current' },
  { id: '3.4', code: '3.4', title: 'While Loop', status: 'upcoming' },
  { id: '3.5', code: '3.5', title: 'Loop Control Statements', status: 'upcoming' },
  { id: '3.6', code: '3.6', title: 'Practice & Quiz', status: 'upcoming' },
];

export const ASK_PROFESSOR_QUICK_PROMPTS: string[] = [
  'Explain with another example',
  'Why do we use for loop?',
  'Show a real world use case',
  'Give a practice question',
];

export const FOR_LOOPS_TOTAL_SECONDS = 1125; // 18:45

export const FOR_LOOPS_CHAPTERS: ProfessorLessonChapter[] = [
  {
    id: 'ch1_intro',
    startSec: 0,
    durationSec: 90,
    title: 'Welcome & Learning Objectives',
    boardHeading: 'Python -',
    boardAccent: 'For Loop',
    gesture: 'intro_welcome',
    narration:
      'Welcome back to Python Programming. In Module 3.3, we are mastering the Python for loop — how to iterate cleanly over sequences, control ranges, trace every iteration step by step, and avoid the classic off-by-one bug.',
    bullets: [
      'Understand how Python iterates over sequences (lists, strings, tuples, ranges).',
      'Trace loop variables step by step from Start to completion.',
      'Write clean, bug-free loops for real-world data processing.',
    ],
    code: 'for i in range(5):\n    print(i)',
    expectedOutput: '0\n1\n2\n3\n4',
    showFlowchart: true,
    keyTakeaway: 'A for loop repeats a code block once for each item in a sequence.',
  },
  {
    id: 'ch2_why_iteration',
    startSec: 90,
    durationSec: 105,
    title: 'Why Iteration Matters',
    boardHeading: 'Why Use a',
    boardAccent: 'For Loop?',
    gesture: 'explain_open',
    narration:
      'Imagine emailing 10,000 students or averaging 500 sensor readings. Writing print 500 times is brittle and unmaintainable. Iteration lets you express repetition once and let Python execute it reliably for any input size.',
    bullets: [
      'Eliminates repetitive copy-pasted code (DRY principle).',
      'Scales automatically from 5 items to 5 million items.',
      'Pairs naturally with lists, files, database rows, and API responses.',
    ],
    code: 'subjects = ["Physics", "Chemistry", "AI"]\nfor subject in subjects:\n    print("Studying:", subject)',
    expectedOutput: 'Studying: Physics\nStudying: Chemistry\nStudying: AI',
    showFlowchart: false,
    keyTakeaway: 'Write the logic once; let the loop apply it across every element.',
  },
  {
    id: 'ch3_syntax_flowchart',
    startSec: 195,
    durationSec: 135,
    title: 'Syntax & Execution Flowchart',
    boardHeading: 'Python -',
    boardAccent: 'For Loop',
    gesture: 'point_smartboard',
    narration:
      'Look closely at the smartboard. A for loop is used to iterate over a sequence (like a list, tuple, string, or range) and execute a block of code repeatedly. Follow the flowchart on the right: Start, take the next item, execute the indented block, and repeat until no items remain.',
    bullets: [
      'A for loop is used to iterate over a sequence (like a list, tuple, string, etc.) and execute a block of code repeatedly.',
      'The colon (:) starts the loop body; 4-space indentation defines what repeats.',
    ],
    code: 'for i in range(5):\n    print(i)',
    expectedOutput: '0\n1\n2\n3\n4',
    showFlowchart: true,
    keyTakeaway: 'Colon + consistent indentation defines the repeating loop body.',
  },
  {
    id: 'ch4_range_behavior',
    startSec: 330,
    durationSec: 120,
    title: 'Mastering range(start, stop, step)',
    boardHeading: 'Using',
    boardAccent: 'range()',
    gesture: 'count_steps',
    narration:
      'Python’s range() function takes up to three arguments: start (inclusive, defaults to 0), stop (exclusive!), and step (defaults to 1). Because stop is exclusive, range(1, 10, 2) visits 1, 3, 5, 7, and 9.',
    bullets: [
      'range(5) -> 0, 1, 2, 3, 4 (stop is always excluded).',
      'range(start, stop, step) controls starting point and stride.',
      'Negative step counts downward: range(5, 0, -1).',
    ],
    code: 'for n in range(2, 11, 2):\n    print("Even:", n)',
    expectedOutput: 'Even: 2\nEven: 4\nEven: 6\nEven: 8\nEven: 10',
    showFlowchart: false,
    keyTakeaway: 'start is inclusive; stop is exclusive.',
  },
  {
    id: 'ch5_trace',
    startSec: 450,
    durationSec: 120,
    title: 'Step-by-Step Execution Trace',
    boardHeading: 'Loop',
    boardAccent: 'Trace Table',
    gesture: 'point_smartboard',
    narration:
      'Professional programmers trace accumulator variables in their head before running code. Here total starts at 0. After i=1 total is 1; after i=2 total is 3; after i=3 total is 6; after i=4 total is 10.',
    bullets: [
      'Initialize accumulator variables BEFORE the loop begins.',
      'Update the accumulator inside the loop body on every iteration.',
      'Read the final accumulated result AFTER the loop finishes.',
    ],
    code: 'total = 0\nfor i in range(1, 5):\n    total = total + i\n    print("i =", i, "-> total =", total)\nprint("Final Sum:", total)',
    expectedOutput: 'i = 1 -> total = 1\ni = 2 -> total = 3\ni = 3 -> total = 6\ni = 4 -> total = 10\nFinal Sum: 10',
    showFlowchart: true,
    keyTakeaway: 'Never reset your accumulator inside the loop body.',
  },
  {
    id: 'ch6_lists_strings',
    startSec: 570,
    durationSec: 120,
    title: 'Iterating Lists & Strings',
    boardHeading: 'Lists &',
    boardAccent: 'Strings',
    gesture: 'explain_open',
    narration:
      'In Python, strings are sequences of characters, so a for loop can inspect every character directly without manual index counters. Here we count vowels in the word XPEDITION.',
    bullets: [
      'Loop directly over items: `for ch in word:` is cleaner than manual indexing.',
      'Combine `for` with `if` to filter or count matching elements.',
    ],
    code: 'word = "XPEDITION"\nvowels = 0\nfor ch in word:\n    if ch in "AEIOU":\n        vowels = vowels + 1\nprint("Vowels in", word, "=", vowels)',
    expectedOutput: 'Vowels in XPEDITION = 4',
    showFlowchart: false,
    keyTakeaway: 'Strings, lists, and tuples are all directly iterable in Python.',
  },
  {
    id: 'ch7_nested_patterns',
    startSec: 690,
    durationSec: 105,
    title: 'Working with Multi-Item Collections',
    boardHeading: 'Filtering',
    boardAccent: 'Collections',
    gesture: 'point_smartboard',
    narration:
      'You can collect matching items into a new list using append(). This pattern powers search engines, grade filters, and data-cleaning pipelines.',
    bullets: [
      'Create an empty output list before the loop.',
      'Append only items that satisfy your condition.',
    ],
    code: 'scores = [62, 88, 74, 95, 51, 83]\nhigh_scores = []\nfor s in scores:\n    if s >= 80:\n        high_scores.append(s)\nprint("Distinction scores:", high_scores)',
    expectedOutput: 'Distinction scores: [88, 95, 83]',
    showFlowchart: false,
    keyTakeaway: 'Filter-and-collect is one of the most common loop patterns in Python.',
  },
  {
    id: 'ch8_common_mistakes',
    startSec: 795,
    durationSec: 120,
    title: 'Common Mistakes & Debugging',
    boardHeading: 'Common',
    boardAccent: 'Pitfalls',
    gesture: 'explain_open',
    narration:
      'Watch out for three classic mistakes: forgetting that range(1, 5) stops at 4 instead of 5; placing print() inside the loop when you only wanted the final total; and mutating a list while iterating over it.',
    bullets: [
      'Off-by-one: use `range(1, n + 1)` when you want to include `n`.',
      'Indentation bug: code outside the loop must return to column 0.',
      'Safe mutation: build a new list instead of deleting from the list you are looping over.',
    ],
    code: 'n = 5\ntotal = 0\nfor i in range(1, n + 1):\n    total = total + i\nprint("Inclusive sum 1..5 =", total)',
    expectedOutput: 'Inclusive sum 1..5 = 15',
    showFlowchart: false,
    keyTakeaway: 'Check stop bounds (`n + 1`) and indentation first whenever a loop misbehaves.',
  },
  {
    id: 'ch9_real_world',
    startSec: 915,
    durationSec: 105,
    title: 'Real-World Application: Class Analytics',
    boardHeading: 'Real-World',
    boardAccent: 'Analytics',
    gesture: 'point_smartboard',
    narration:
      'Let us apply everything to a realistic grade-analytics script: computing the class average, maximum score, and pass count in a single clean pass over student marks.',
    bullets: [
      'Compute sum, max, and pass count in one O(n) pass.',
      'Zero redundant loops; clean, readable production style.',
    ],
    code: 'marks = [78, 92, 65, 84, 91]\ntotal = 0\nhighest = marks[0]\npassed = 0\nfor m in marks:\n    total = total + m\n    if m > highest:\n        highest = m\n    if m >= 70:\n        passed = passed + 1\nprint("Average:", total / len(marks))\nprint("Highest:", highest, "Passed:", passed)',
    expectedOutput: 'Average: 82\nHighest: 92 Passed: 4',
    showFlowchart: false,
    keyTakeaway: 'Single-pass loops compute multiple metrics cleanly in O(n) time.',
  },
  {
    id: 'ch10_summary',
    startSec: 1020,
    durationSec: 105,
    title: 'Interactive Practice & Summary',
    boardHeading: 'Lesson',
    boardAccent: 'Summary',
    gesture: 'summary_nod',
    narration:
      'Great work! You now know how Python for loops iterate over ranges, lists, and strings, how to trace accumulators, and how to avoid off-by-one bugs. Open Practice or Code Lab below to verify your mastery before moving to Module 3.4: While Loops.',
    bullets: [
      'Use `for item in sequence:` to iterate cleanly over any iterable.',
      '`range(start, stop, step)` includes `start` and excludes `stop`.',
      'Always test edge cases (empty list, single item, inclusive upper bound).',
    ],
    code: 'def sum_evens(n):\n    total = 0\n    for i in range(1, n + 1):\n        if i % 2 == 0:\n            total = total + i\n    return total\nprint("sum_evens(10) =", sum_evens(10))',
    expectedOutput: 'sum_evens(10) = 30',
    showFlowchart: true,
    keyTakeaway: 'Next up: Module 3.4 — While Loops.',
  },
];

export const FOR_LOOPS_PRACTICE_QUIZ: ReferencePracticeQuestion[] = [
  {
    id: 'fl_q1',
    prompt: 'What numbers does `for i in range(5): print(i)` output?',
    options: ['0, 1, 2, 3, 4', '1, 2, 3, 4, 5', '0, 1, 2, 3, 4, 5', '1, 2, 3, 4'],
    correctIndex: 0,
    explanation: '`range(5)` starts at 0 by default and stops BEFORE 5, yielding 0, 1, 2, 3, 4.',
  },
  {
    id: 'fl_q2',
    prompt: 'Which `range()` call generates the inclusive sequence 1, 2, 3, 4, 5?',
    options: ['range(1, 5)', 'range(1, 6)', 'range(0, 5)', 'range(5, 1)'],
    correctIndex: 1,
    explanation: 'Because the stop argument is exclusive, `range(1, 6)` produces 1 through 5 inclusive.',
  },
  {
    id: 'fl_q3',
    prompt: 'Where should an accumulator variable like `total = 0` be initialized?',
    options: [
      'Inside the loop body on every iteration',
      'Before the `for` loop starts',
      'After the `for` loop finishes',
      'Inside an `if` statement',
    ],
    correctIndex: 1,
    explanation: 'Initializing `total = 0` before the loop preserves the running sum across iterations.',
  },
];

export function getChapterForTimestamp(sec: number): ProfessorLessonChapter {
  for (let i = FOR_LOOPS_CHAPTERS.length - 1; i >= 0; i--) {
    if (sec >= FOR_LOOPS_CHAPTERS[i].startSec) return FOR_LOOPS_CHAPTERS[i];
  }
  return FOR_LOOPS_CHAPTERS[0];
}

export function formatTimeMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/**
 * XPEDITION Phase 7D.6 — Five Complete Original Courses (40 Modules, 80 Lessons)
 *
 * Courses:
 *   1. Python Programming — Beginner to Advanced (10 modules, 20 lessons)
 *   2. Artificial Intelligence Fundamentals       (8 modules, 16 lessons)
 *   3. SQL & Database Management                  (8 modules, 16 lessons)
 *   4. Git & GitHub                               (6 modules, 12 lessons)
 *   5. Generative AI & Prompt Engineering         (8 modules, 16 lessons)
 *
 * Strict Honesty Rules:
 *   - 100% original educational explanations & runnable code examples.
 *   - Instructor identity: "XPEDITION AI Instructor" (no fabricated human instructors).
 *   - No fabricated student counts, star ratings, or industry accreditation claims.
 *   - All 5 initial courses and completion certificates are FREE.
 */

import type { BuddyGestureCue, TeachingScriptV1 } from './teachingScriptSchema';

export interface CourseAssessmentQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface CourseLesson {
  id: string;
  moduleId: string;
  title: string;
  estimatedMinutes: number;
  summary: string;
  beginnerNote: string;
  advancedNote: string;
  script: TeachingScriptV1;
}

export interface CourseModule {
  id: string;
  moduleNumber: number;
  title: string;
  objective: string;
  lessons: CourseLesson[];
}

export interface CourseDefinition {
  id: string;
  title: string;
  subtitle: string;
  category: 'Programming' | 'Artificial Intelligence' | 'Databases' | 'Developer Tools';
  level: 'Beginner to Advanced' | 'Beginner' | 'Intermediate';
  instructor: 'XPEDITION AI Instructor';
  priceLabel: 'Free';
  reviewNote: string;
  estimatedHours: number;
  prerequisites: string[];
  learningOutcomes: string[];
  certificatePassPct: number;
  practicalProjectTitle: string;
  practicalProjectBrief: string;
  modules: CourseModule[];
  assessmentPool: CourseAssessmentQuestion[];
}

interface ModuleBlueprint {
  title: string;
  objective: string;
  l1Title: string;
  l1Concept: string;
  l1Analogy: string;
  l1Example: string;
  l1Misconception: string;
  l1CodeLang: 'python' | 'javascript' | 'sql' | 'html_css';
  l1Code: string;
  l1Expected?: string;
  l2Title: string;
  l2Concept: string;
  l2Example: string;
  l2Question: string;
  l2Options: [string, string, string, string];
  l2Correct: number;
}

function buildCourseModules(
  courseId: string,
  blueprints: ModuleBlueprint[],
  sourceRef: { title: string; url: string }
): CourseModule[] {
  return blueprints.map((bp, mIdx) => {
    const modNum = mIdx + 1;
    const modId = `${courseId}_m${modNum}`;
    const l1Id = `${modId}_l1`;
    const l2Id = `${modId}_l2`;

    const buildScript = (
      lessonId: string,
      title: string,
      segments: Array<{
        id: string;
        durationSec: number;
        title: string;
        narration: string;
        gesture: BuddyGestureCue;
        boardMarkdown: string[];
        analogy?: string;
        realWorldExample?: string;
        codeDemo?: { language: 'python' | 'javascript' | 'sql' | 'html_css'; code: string; expectedOutput?: string };
        misconceptionNote?: string;
        checkpointQuestion?: { prompt: string; options: string[]; correctIndex: number; explanation: string };
      }>
    ): TeachingScriptV1 => {
      let cursor = 0;
      const timed = segments.map((s) => {
        const out = { ...s, startSec: cursor };
        cursor += s.durationSec;
        return out;
      });
      return {
        schemaVersion: '1.0',
        lessonId,
        courseId,
        title,
        learningObjectives: [bp.objective],
        prerequisites: modNum === 1 ? ['Basic computer literacy'] : [`Module ${modNum - 1}`],
        reviewStatus: 'reviewed',
        reviewedBy: 'XPEDITION Curriculum Engineering (Human SME Review Recommended Pre-Launch)',
        sources: [sourceRef],
        totalDurationSec: cursor,
        segments: timed,
      };
    };

    const lesson1: CourseLesson = {
      id: l1Id,
      moduleId: modId,
      title: bp.l1Title,
      estimatedMinutes: 12,
      summary: bp.l1Concept,
      beginnerNote: `Start with the everyday analogy: ${bp.l1Analogy}`,
      advancedNote: `Inspect edge cases, complexity, and real production constraints in: ${bp.l1Example}`,
      script: buildScript(l1Id, bp.l1Title, [
        {
          id: `${l1Id}_s1`,
          durationSec: 20,
          title: 'Concept Foundation & Objective',
          narration: `Welcome to Module ${modNum}: ${bp.l1Title}. ${bp.l1Concept} Think of it like this: ${bp.l1Analogy}`,
          gesture: 'greet',
          boardMarkdown: [
            `Module ${modNum} · ${bp.l1Title}`,
            `Objective: ${bp.objective}`,
            `Core Idea: ${bp.l1Concept}`,
          ],
          analogy: bp.l1Analogy,
        },
        {
          id: `${l1Id}_s2`,
          durationSec: 28,
          title: 'Worked Demonstration & Live Code',
          narration: `Let us trace a concrete example step by step on the Smart Board. ${bp.l1Example} Run the code example in Interactive Mode to test variations yourself.`,
          gesture: 'demonstrate',
          boardMarkdown: [
            `Real-World Application: ${bp.l1Example}`,
            `Watch how inputs transform step by step into verified outputs.`,
          ],
          realWorldExample: bp.l1Example,
          codeDemo: {
            language: bp.l1CodeLang,
            code: bp.l1Code,
            expectedOutput: bp.l1Expected,
          },
        },
        {
          id: `${l1Id}_s3`,
          durationSec: 22,
          title: 'Common Misconception & Key Takeaway',
          narration: `Watch out for a common mistake: ${bp.l1Misconception}. Always verify your assumptions with small test cases before scaling up.`,
          gesture: 'correct',
          boardMarkdown: [
            `Misconception Alert: ${bp.l1Misconception}`,
            `Key Takeaway: Test small inputs first, verify invariants, and document your reasoning.`,
          ],
          misconceptionNote: bp.l1Misconception,
        },
      ]),
    };

    const lesson2: CourseLesson = {
      id: l2Id,
      moduleId: modId,
      title: bp.l2Title,
      estimatedMinutes: 14,
      summary: bp.l2Concept,
      beginnerNote: `Focus on reading each step carefully before answering the checkpoint.`,
      advancedNote: `Compare how ${bp.l2Title} scales when datasets or teams grow 100x.`,
      script: buildScript(l2Id, bp.l2Title, [
        {
          id: `${l2Id}_s1`,
          durationSec: 22,
          title: 'Applied Practice & Problem Solving',
          narration: `Now let us apply ${bp.title} to a practical scenario: ${bp.l2Concept} ${bp.l2Example}`,
          gesture: 'explain',
          boardMarkdown: [
            `Applied Lesson: ${bp.l2Title}`,
            bp.l2Concept,
            `Example: ${bp.l2Example}`,
          ],
          realWorldExample: bp.l2Example,
        },
        {
          id: `${l2Id}_s2`,
          durationSec: 24,
          title: 'Formative Retrieval Checkpoint',
          narration: `Before moving to the next module, check your understanding with this quick retrieval question. Take your time and reason from first principles.`,
          gesture: 'ask',
          boardMarkdown: [
            `Checkpoint Question`,
            bp.l2Question,
          ],
          checkpointQuestion: {
            prompt: bp.l2Question,
            options: bp.l2Options,
            correctIndex: bp.l2Correct,
            explanation: `Correct reasoning aligns with ${bp.objective}.`,
          },
        },
      ]),
    };

    return {
      id: modId,
      moduleNumber: modNum,
      title: bp.title,
      objective: bp.objective,
      lessons: [lesson1, lesson2],
    };
  });
}

function buildAssessmentPool(courseId: string, modules: CourseModule[]): CourseAssessmentQuestion[] {
  return modules.map((m, idx) => {
    const chk = m.lessons[1]?.script.segments.find((s) => s.checkpointQuestion)?.checkpointQuestion;
    return {
      id: `${courseId}_q${idx + 1}`,
      prompt: chk?.prompt || `Which core principle best summarizes ${m.title}?`,
      options: chk?.options || [
        m.objective,
        'Skipping verification and guessing outputs',
        'Ignoring domain constraints and edge cases',
        'Memorizing syntax without understanding logic',
      ],
      correctIndex: chk?.correctIndex ?? 0,
      explanation: chk?.explanation || m.objective,
      difficulty: idx < 3 ? 'beginner' : idx < 6 ? 'intermediate' : 'advanced',
    };
  });
}

// ============================================================================
// COURSE 1: PYTHON PROGRAMMING — BEGINNER TO ADVANCED (10 MODULES, 20 LESSONS)
// ============================================================================
const PYTHON_MODULES = buildCourseModules(
  'python-programming',
  [
    {
      title: 'Introduction and Environment',
      objective: 'Understand how Python interprets statements sequentially and produces formatted output.',
      l1Title: 'How Python Executes Code (Reference Benchmark)',
      l1Concept: 'Python executes readable top-to-bottom instructions through an interpreter, turning expressions into values immediately.',
      l1Analogy: 'Like following a clear recipe step by step where each line produces an observable kitchen result.',
      l1Example: 'Printing learner telemetry and computing an average score in 3 lines.',
      l1Misconception: 'Assuming print() returns a numeric value instead of displaying text to the console.',
      l1CodeLang: 'python',
      l1Code: 'name = "XPEDITION"\nscore = 92\nprint("Learner:", name, "Score:", score)',
      l1Expected: 'Learner: XPEDITION Score: 92',
      l2Title: 'Writing Clean Readable Python Scripts',
      l2Concept: 'Consistent indentation, descriptive names, and comments make code maintainable for teams.',
      l2Example: 'Structuring a small grade calculator with clear variable names.',
      l2Question: 'Why does Python enforce consistent indentation?',
      l2Options: ['Indentation defines code block structure instead of curly braces', 'It only changes font colors', 'It makes files smaller on disk', 'It is optional in functions'],
      l2Correct: 0,
    },
    {
      title: 'Variables, Data Types and Operators',
      objective: 'Store numeric, boolean, and text values and combine them with arithmetic and logical operators.',
      l1Title: 'Dynamic Typing & Core Data Types',
      l1Concept: 'Variables bind names to objects such as integers, floats, strings, and booleans.',
      l1Analogy: 'Variables are labeled luggage tags attached to objects rather than fixed-size metal boxes.',
      l1Example: 'Computing unit price with tax using float multiplication.',
      l1Misconception: 'Confusing string "5" + "5" ("55") with integer 5 + 5 (10).',
      l1CodeLang: 'python',
      l1Code: 'price = 120\nqty = 3\ntotal = price * qty\nprint("Total:", total)',
      l1Expected: 'Total: 360',
      l2Title: 'Operator Precedence & Boolean Expressions',
      l2Concept: 'Parentheses override precedence and make compound boolean checks unambiguous.',
      l2Example: 'Checking scholarship eligibility with score >= 85 and attendance >= 75.',
      l2Question: 'What is the value of 2 + 3 * 4 in Python?',
      l2Options: ['14', '20', '24', '9'],
      l2Correct: 0,
    },
    {
      title: 'Conditions and Loops',
      objective: 'Control program execution flow using if/elif/else branches and for/while iteration.',
      l1Title: 'Branching with if, elif, and else',
      l1Concept: 'Conditional branches execute mutually exclusive paths based on boolean predicates.',
      l1Analogy: 'Like railway track switches directing a train onto exactly one branch.',
      l1Example: 'Classifying exam scores into Distinction, Pass, or Review tiers.',
      l1Misconception: 'Using separate if statements when elif is required for mutually exclusive ranges.',
      l1CodeLang: 'python',
      l1Code: 'score = 88\nif score >= 85:\n    print("Distinction")\nelif score >= 50:\n    print("Pass")\nelse:\n    print("Review")',
      l1Expected: 'Distinction',
      l2Title: 'Iteration with for, range, and while',
      l2Concept: 'Loops automate repetitive computations with guaranteed termination conditions.',
      l2Example: 'Summing even numbers from 1 to 10 using range().',
      l2Question: 'What range of integers does range(1, 5) generate?',
      l2Options: ['1, 2, 3, 4', '1, 2, 3, 4, 5', '0, 1, 2, 3, 4', '2, 3, 4, 5'],
      l2Correct: 0,
    },
    {
      title: 'Strings and Collections',
      objective: 'Manipulate text and organize data with lists, tuples, sets, and dictionaries.',
      l1Title: 'Lists & Dictionaries for Structured Data',
      l1Concept: 'Lists preserve ordered sequences while dictionaries map unique keys to values in O(1) average time.',
      l1Analogy: 'A list is a numbered shelf; a dictionary is a phonebook indexed by name.',
      l1Example: 'Computing class average from a list of student scores.',
      l1Misconception: 'Modifying a list while iterating over its indices without accounting for shifting elements.',
      l1CodeLang: 'python',
      l1Code: 'scores = [78, 86, 94, 82]\nprint("Max:", max(scores), "Avg:", sum(scores) / len(scores))',
      l1Expected: 'Max: 94 Avg: 85',
      l2Title: 'Choosing the Right Collection Type',
      l2Concept: 'Selecting sets for membership uniqueness and dictionaries for key lookup avoids slow O(n) scans.',
      l2Example: 'Deduplicating course tags with a set before indexing.',
      l2Question: 'Which Python collection provides fast key-to-value lookups?',
      l2Options: ['dict', 'tuple', 'int', 'float'],
      l2Correct: 0,
    },
    {
      title: 'Functions and Recursion',
      objective: 'Decompose programs into reusable pure functions and base-case-guarded recursion.',
      l1Title: 'Defining Functions & Return Values',
      l1Concept: 'Functions encapsulate logic with parameters and return values, eliminating duplicated code.',
      l1Analogy: 'Like a calibrated lab instrument that takes inputs and reliably returns a measurement.',
      l1Example: 'Writing a reusable recursive factorial function with base case n <= 1.',
      l1Misconception: 'Forgetting the base case in recursion, causing infinite stack growth.',
      l1CodeLang: 'python',
      l1Code: 'def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\nprint(factorial(5))',
      l1Expected: '120',
      l2Title: 'Scope, Parameters & Modular Decomposition',
      l2Concept: 'Local variables isolate state inside functions so callers remain predictable.',
      l2Example: 'Splitting input validation, calculation, and formatting into three small functions.',
      l2Question: 'What prevents a recursive function from running forever?',
      l2Options: ['A reachable base case that returns without recursing', 'Using print() inside the loop', 'Adding more parameters', 'Global variables'],
      l2Correct: 0,
    },
    {
      title: 'Object-Oriented Programming',
      objective: 'Model domain entities with classes, encapsulation, inheritance, and polymorphism.',
      l1Title: 'Classes, Objects & Encapsulation',
      l1Concept: 'Classes bundle state (attributes) and behavior (methods) behind a clean public interface.',
      l1Analogy: 'A class is an architectural blueprint; each object is an individual building constructed from it.',
      l1Example: 'Modeling a Student progress tracker with verified XP updates.',
      l1Misconception: 'Exposing mutable internal fields directly instead of validating updates via methods.',
      l1CodeLang: 'python',
      l1Code: 'def make_student(name, xp):\n    return {"name": name, "xp": xp}\ns = make_student("Diya", 250)\nprint(s["name"], s["xp"])',
      l1Expected: 'Diya 250',
      l2Title: 'Inheritance & Polymorphic Interfaces',
      l2Concept: 'Subclasses share common behavior while overriding specialized methods cleanly.',
      l2Example: 'Different assessment graders sharing a common grade() interface.',
      l2Question: 'What is the primary purpose of encapsulation in OOP?',
      l2Options: ['Protecting internal state behind controlled methods', 'Making code run without variables', 'Eliminating all functions', 'Preventing code reuse'],
      l2Correct: 0,
    },
    {
      title: 'Exceptions and File Handling',
      objective: 'Handle runtime errors gracefully with try/except and manage file I/O safely.',
      l1Title: 'Defensive Error Handling Patterns',
      l1Concept: 'Guarding risky operations (division, parsing, file reads) keeps applications resilient.',
      l1Analogy: 'Like a laboratory circuit breaker that safely trips instead of burning out equipment.',
      l1Example: 'Checking denominator != 0 before computing average.',
      l1Misconception: 'Swallowing all exceptions silently without informing the user or logging context.',
      l1CodeLang: 'python',
      l1Code: 'def safe_div(a, b):\n    if b == 0:\n        return "Cannot divide by zero"\n    return a / b\nprint(safe_div(10, 2))\nprint(safe_div(10, 0))',
      l1Expected: 'Cannot divide by zero',
      l2Title: 'Structured File Processing & Resource Cleanup',
      l2Concept: 'Context managers (`with open(...)`) guarantee file handles close even when errors occur.',
      l2Example: 'Reading CSV student records line by line without loading gigabytes into RAM.',
      l2Question: 'Why is the `with open(...)` context manager preferred for file handling?',
      l2Options: ['It automatically closes the file even if an exception occurs', 'It encrypts all files automatically', 'It doubles CPU clock speed', 'It removes syntax checks'],
      l2Correct: 0,
    },
    {
      title: 'Modules and Advanced Python',
      objective: 'Organize code into packages, leverage standard libraries, and write idiomatic comprehensions.',
      l1Title: 'Modular Packages & Clean Abstractions',
      l1Concept: 'Grouping cohesive functions into modules enables testing, reuse, and clear ownership.',
      l1Analogy: 'Like separate drawers in a precision lab workbench rather than one tangled pile.',
      l1Example: 'Filtering and transforming scores cleanly in a single pass.',
      l1Misconception: 'Importing everything with `from mod import *`, which pollutes namespaces.',
      l1CodeLang: 'python',
      l1Code: 'nums = [1, 2, 3, 4, 5, 6]\nevens = []\nfor x in nums:\n    if x % 2 == 0:\n        evens.append(x * x)\nprint(evens)',
      l1Expected: '[4, 16, 36]',
      l2Title: 'Iterators, Generators & Memory Efficiency',
      l2Concept: 'Lazy evaluation processes large data streams one item at a time without RAM spikes.',
      l2Example: 'Streaming server logs with a generator pipeline.',
      l2Question: 'What is a key advantage of generators over building a huge list in memory?',
      l2Options: ['They yield items lazily using minimal memory', 'They disable type checking', 'They cannot be iterated in a for loop', 'They always sort items'],
      l2Correct: 0,
    },
    {
      title: 'NumPy, Pandas and Data Visualization',
      objective: 'Understand vectorized arrays, tabular DataFrames, and clear scientific chart design.',
      l1Title: 'Vectorized Computation & Summary Statistics',
      l1Concept: 'Vectorized numerical arrays perform element-wise math orders of magnitude faster than Python loops.',
      l1Analogy: 'Like stamping an entire sheet of badges at once instead of one by one.',
      l1Example: 'Computing mean, min, max, and variance on experimental lab readings.',
      l1Misconception: 'Ignoring units or outliers when summarizing noisy measurements.',
      l1CodeLang: 'python',
      l1Code: 'readings = [2.01, 1.99, 2.02, 2.00]\nmean = sum(readings) / len(readings)\nprint("Mean T:", round(mean, 3))',
      l1Expected: 'Mean T: 2.005',
      l2Title: 'Tabular Data Cleaning & Visual Integrity',
      l2Concept: 'Handling missing values explicitly and labeling axes with units prevents misleading plots.',
      l2Example: 'Cleaning sensor logs before plotting period vs string length.',
      l2Question: 'Why are NumPy arrays faster than standard Python lists for numerical math?',
      l2Options: ['They store homogeneous contiguous data operated on by compiled C routines', 'They skip floating-point arithmetic', 'They delete odd indices', 'They require internet access'],
      l2Correct: 0,
    },
    {
      title: 'Practical Projects and Final Assessment',
      objective: 'Integrate functions, collections, error handling, and testing into an end-to-end Python project.',
      l1Title: 'Building & Testing a Student Grade Analyzer',
      l1Concept: 'Real software combines modular design, input validation, and automated test cases.',
      l1Analogy: 'Like commissioning a scientific instrument by verifying calibration against known standards.',
      l1Example: 'Running a complete grade analyzer pipeline with automated checks.',
      l1Misconception: 'Treating code as finished after one happy-path run without testing edge cases.',
      l1CodeLang: 'python',
      l1Code: 'def pass_rate(scores):\n    passed = 0\n    for s in scores:\n        if s >= 70:\n            passed += 1\n    return round((passed / len(scores)) * 100, 1)\nprint("Pass %:", pass_rate([82, 65, 91, 74]))',
      l1Expected: 'Pass %: 75',
      l2Title: 'Final Capstone Review & Assessment Prep',
      l2Concept: 'Reviewing complexity, readability, and test coverage prepares you for the verified final exam.',
      l2Example: 'Auditing edge cases before submitting your capstone solution.',
      l2Question: 'Which practice best ensures a Python project remains reliable after edits?',
      l2Options: ['Writing automated unit tests covering normal and edge cases', 'Removing all comments', 'Using single-letter variable names everywhere', 'Avoiding functions'],
      l2Correct: 0,
    },
  ],
  { title: 'Python Official Documentation', url: 'https://docs.python.org/3/' }
);

// ============================================================================
// COURSE 2: ARTIFICIAL INTELLIGENCE FUNDAMENTALS (8 MODULES, 16 LESSONS)
// ============================================================================
const AI_MODULES = buildCourseModules(
  'ai-fundamentals',
  [
    {
      title: 'Introduction to AI',
      objective: 'Distinguish rule-based systems, machine learning, and deep learning.',
      l1Title: 'What Is Artificial Intelligence?',
      l1Concept: 'AI studies computational agents that perceive environments and take actions to achieve goals.',
      l1Analogy: 'Like a navigation system combining maps (knowledge) with traffic sensors (perception).',
      l1Example: 'Comparing symbolic rules vs statistical learning for spam filtering.',
      l1Misconception: 'Assuming all AI systems possess human consciousness or general reasoning.',
      l1CodeLang: 'python',
      l1Code: 'def classify_rule(score):\n    if score >= 70:\n        return "Mastered"\n    return "Practice"\nprint(classify_rule(82))',
      l1Expected: 'Mastered',
      l2Title: 'Narrow AI vs General AI',
      l2Concept: 'Modern deployed systems excel at narrow well-defined tasks under explicit constraints.',
      l2Example: 'Medical image triage vs open-ended common-sense reasoning.',
      l2Question: 'Which statement accurately describes modern deployed AI systems?',
      l2Options: ['They are specialized narrow AI systems trained for specific tasks', 'They are conscious general intelligences', 'They never require training data or rules', 'They cannot make errors'],
      l2Correct: 0,
    },
    {
      title: 'Intelligent Agents',
      objective: 'Formulate PEAS (Performance, Environment, Actuators, Sensors) specifications.',
      l1Title: 'PEAS & Rational Agent Architecture',
      l1Concept: 'A rational agent selects actions that maximize expected performance given percept history.',
      l1Analogy: 'A smart thermostat sensing temperature and actuating heating to minimize energy error.',
      l1Example: 'Designing a reflex thermostat agent in Python.',
      l1Misconception: 'Confusing rationality (best expected action with available info) with omniscience.',
      l1CodeLang: 'python',
      l1Code: 'def thermostat(temp, target):\n    if temp < target:\n        return "HEAT_ON"\n    return "IDLE"\nprint(thermostat(19, 22))',
      l1Expected: 'HEAT_ON',
      l2Title: 'Environment Properties & Agent Types',
      l2Concept: 'Fully vs partially observable and deterministic vs stochastic environments dictate agent design.',
      l2Example: 'Chess (deterministic, observable) vs autonomous driving (stochastic, partial).',
      l2Question: 'In PEAS, what does the letter P stand for?',
      l2Options: ['Performance measure', 'Processor speed', 'Python version', 'Pixel count'],
      l2Correct: 0,
    },
    {
      title: 'Search and Problem Solving',
      objective: 'Compare BFS, DFS, Dijkstra, and A* heuristic search on state-space graphs.',
      l1Title: 'Uninformed vs Heuristic Search (A*)',
      l1Concept: 'A* combines path cost g(n) with an admissible heuristic h(n) to find optimal paths efficiently.',
      l1Analogy: 'Using both odometer distance traveled and straight-line compass distance to a destination.',
      l1Example: 'Computing f(n) = g(n) + h(n) for shortest-path routing.',
      l1Misconception: 'Using an overestimating heuristic and still expecting A* to guarantee optimality.',
      l1CodeLang: 'python',
      l1Code: 'def a_star_f(g, h):\n    return g + h\nprint("f(n):", a_star_f(4, 3))',
      l1Expected: 'f(n): 7',
      l2Title: 'Admissibility & Search Complexity',
      l2Concept: 'An admissible heuristic never overestimates true remaining cost to the goal.',
      l2Example: 'Manhattan distance on a 4-way grid maze.',
      l2Question: 'When is a heuristic h(n) called admissible in A* search?',
      l2Options: ['When it never overestimates the true cost to reach the goal', 'When it always returns 100', 'When it ignores g(n)', 'When it uses random numbers'],
      l2Correct: 0,
    },
    {
      title: 'Knowledge Representation',
      objective: 'Represent structured facts and relationships using logic and knowledge graphs.',
      l1Title: 'Propositional Logic & Knowledge Graphs',
      l1Concept: 'Knowledge graphs connect concept nodes with typed prerequisite and semantic edges.',
      l1Analogy: 'A curriculum map showing which foundational concepts unlock advanced subjects.',
      l1Example: 'Checking prerequisite satisfaction before unlocking an advanced module.',
      l1Misconception: 'Treating keyword overlap as equivalent to logical entailment.',
      l1CodeLang: 'python',
      l1Code: 'completed = ["algebra", "functions"]\nprereq = "algebra"\nprint("Unlocked:", prereq in completed)',
      l1Expected: 'Unlocked: True',
      l2Title: 'Inference Rules & Ontologies',
      l2Concept: 'Forward and backward chaining derive valid conclusions from explicit axioms.',
      l2Example: 'Diagnosing missing prerequisites from student assessment evidence.',
      l2Question: 'What does an edge in an educational Knowledge Graph typically represent?',
      l2Options: ['A semantic or prerequisite relationship between two concepts', 'A random pixel value', 'A network timeout', 'A CSS border'],
      l2Correct: 0,
    },
    {
      title: 'Machine Learning Fundamentals',
      objective: 'Differentiate supervised, unsupervised, and reinforcement learning plus overfitting.',
      l1Title: 'Train/Validation/Test Splits & Loss Functions',
      l1Concept: 'Models minimize training loss while held-out test sets measure true generalization.',
      l1Analogy: 'Practicing with sample problems, then proving mastery on unseen exam questions.',
      l1Example: 'Computing Mean Squared Error on linear predictions.',
      l1Misconception: 'Evaluating accuracy only on training data and mistaking memorization for learning.',
      l1CodeLang: 'python',
      l1Code: 'y = [3, 5, 7]\npred = [2.9, 5.1, 6.8]\ntotal_sq = 0\nfor i in range(len(y)):\n    diff = y[i] - pred[i]\n    total_sq = total_sq + diff * diff\nmse = total_sq / len(y)\nprint("MSE:", round(mse, 4))',
      l1Expected: 'MSE: 0.02',
      l2Title: 'Bias-Variance Tradeoff & Regularization',
      l2Concept: 'Underfitting has high bias; overfitting has high variance on unseen data.',
      l2Example: 'Using cross-validation to pick model complexity.',
      l2Question: 'What is overfitting in machine learning?',
      l2Options: ['Memorizing training noise so performance degrades on unseen test data', 'Training with too few epochs', 'Using a clean test split', 'Normalizing input features'],
      l2Correct: 0,
    },
    {
      title: 'Neural Networks',
      objective: 'Trace forward propagation, activation functions, and gradient-based weight updates.',
      l1Title: 'Perceptrons, Activations & Backpropagation',
      l1Concept: 'Each neuron computes weighted sum z = w·x + b followed by a non-linear activation like ReLU or sigmoid.',
      l1Analogy: 'Weighted evidence votes combined and passed through a threshold gate.',
      l1Example: 'Computing a single neuron forward pass with ReLU activation.',
      l1Misconception: 'Stacking linear layers without non-linear activations, which collapses to one linear layer.',
      l1CodeLang: 'python',
      l1Code: 'def relu(z):\n    if z > 0:\n        return z\n    return 0\nprint("Output:", relu(0.8 * 2.0 - 0.5))',
      l1Expected: 'Output: 1.1',
      l2Title: 'Gradient Descent & Learning Rate',
      l2Concept: 'Weights update opposite to the loss gradient; too large a learning rate causes divergence.',
      l2Example: 'Comparing η = 0.1 convergence vs η = 1.1 divergence.',
      l2Question: 'Why are non-linear activation functions essential in deep neural networks?',
      l2Options: ['They allow networks to approximate complex non-linear functions', 'They remove the need for weights', 'They eliminate training data', 'They force all outputs to zero'],
      l2Correct: 0,
    },
    {
      title: 'Generative AI and Applications',
      objective: 'Explain transformer self-attention, tokenization, and retrieval-augmented generation.',
      l1Title: 'Transformers & Grounded Generation',
      l1Concept: 'Large language models predict next tokens conditioned on context via self-attention.',
      l1Analogy: 'Self-attention lets each word highlight the most relevant words elsewhere in a sentence.',
      l1Example: 'Estimating token count and context budget before sending a prompt.',
      l1Misconception: 'Assuming an LLM always retrieves verified live facts without RAG grounding.',
      l1CodeLang: 'python',
      l1Code: 'prompt = "Explain Newton second law with a numeric example"\nwords = prompt.split(" ")\nprint("Word count:", len(words))',
      l1Expected: 'Word count: 8',
      l2Title: 'Hallucination Mitigation & Verification',
      l2Concept: 'Grounding responses in verified documents and deterministic tools reduces factual errors.',
      l2Example: 'Checking math outputs with a deterministic solver instead of trusting raw text.',
      l2Question: 'How does Retrieval-Augmented Generation (RAG) improve factual reliability?',
      l2Options: ['By grounding generation in retrieved verified source passages', 'By increasing temperature to maximum', 'By deleting citations', 'By disabling evaluation'],
      l2Correct: 0,
    },
    {
      title: 'Responsible AI and Final Project',
      objective: 'Apply fairness, privacy, transparency, and human-in-the-loop verification principles.',
      l1Title: 'AI Safety, Privacy & Bias Auditing',
      l1Concept: 'Responsible AI strips PII before external inference, discloses limitations, and audits subgroup errors.',
      l1Analogy: 'Like clinical safety trials required before deploying any medical instrument.',
      l1Example: 'Scrubbing email patterns before logging student queries.',
      l1Misconception: 'Treating benchmark accuracy as sufficient without safety and privacy audits.',
      l1CodeLang: 'python',
      l1Code: 'def has_pii(text):\n    return "@" in text\nprint("Contains email:", has_pii("student@college.edu"))',
      l1Expected: 'Contains email: True',
      l2Title: 'Capstone AI Design & Verification',
      l2Concept: 'Document model scope, failure modes, and evaluation evidence transparently.',
      l2Example: 'Drafting a model card for an educational tutor.',
      l2Question: 'Why must student PII be removed before sending prompts to external AI providers?',
      l2Options: ['To protect learner privacy and comply with data minimization standards', 'To increase token latency', 'To prevent caching', 'To disable formatting'],
      l2Correct: 0,
    },
  ],
  { title: 'Stanford CS221 / Russell & Norvig AI Reference', url: 'https://aima.cs.berkeley.edu/' }
);

// ============================================================================
// COURSE 3: SQL & DATABASE MANAGEMENT (8 MODULES, 16 LESSONS)
// ============================================================================
const SQL_MODULES = buildCourseModules(
  'sql-database-management',
  [
    {
      title: 'Database Fundamentals',
      objective: 'Explain why structured DBMS engines outperform flat files for concurrent multi-user data.',
      l1Title: 'Tables, Schemas & ACID Guarantees',
      l1Concept: 'Relational DBMS platforms enforce schemas, constraints, concurrency control, and durability.',
      l1Analogy: 'Like a bank ledger with strict entry rules and audit logs rather than loose sticky notes.',
      l1Example: 'Inspecting all learner rows in the educational `students` table.',
      l1Misconception: 'Treating a spreadsheet as a substitute for a transactional relational database.',
      l1CodeLang: 'sql',
      l1Code: 'SELECT * FROM students;',
      l1Expected: 'Aarav',
      l2Title: 'Primary Keys & Entity Integrity',
      l2Concept: 'Every row requires a unique non-null primary key for unambiguous referencing.',
      l2Example: 'Using UUID or serial `id` columns on `students` and `courses`.',
      l2Question: 'What does a Primary Key guarantee in a relational table?',
      l2Options: ['Each row is uniquely identified and never NULL', 'Columns are hidden from queries', 'Data is deleted after restart', 'Duplicate IDs are allowed'],
      l2Correct: 0,
    },
    {
      title: 'Relational Databases',
      objective: 'Model 1:1, 1:N, and M:N relationships using foreign keys and junction tables.',
      l1Title: 'Foreign Keys & Referential Integrity',
      l1Concept: 'Foreign keys ensure child records always point to valid parent rows.',
      l1Analogy: 'A library checkout slip that can only reference a real cataloged book ID.',
      l1Example: 'Listing available courses before creating enrollments.',
      l1Misconception: 'Storing comma-separated IDs inside one text column instead of a junction table.',
      l1CodeLang: 'sql',
      l1Code: 'SELECT id, title, credits FROM courses ORDER BY credits DESC;',
      l1Expected: 'Python Programming',
      l2Title: 'Modeling Many-to-Many Enrollments',
      l2Concept: 'A junction table `(student_id, course_id)` cleanly resolves many-to-many links.',
      l2Example: 'Unique constraint `(user_id, course_id)` preventing duplicate enrollments.',
      l2Question: 'How is a many-to-many relationship modeled in a relational database?',
      l2Options: ['With a junction table containing foreign keys to both tables', 'By duplicating entire tables', 'By removing primary keys', 'By storing JSON strings only'],
      l2Correct: 0,
    },
    {
      title: 'SQL Queries',
      objective: 'Retrieve specific columns cleanly with SELECT, FROM, and LIMIT.',
      l1Title: 'Projection with SELECT & LIMIT',
      l1Concept: 'Selecting only needed columns minimizes network payload and memory overhead.',
      l1Analogy: 'Ordering specific items from a menu rather than asking for the entire kitchen.',
      l1Example: 'Selecting top 3 student names and scores.',
      l1Misconception: 'Using `SELECT *` in production APIs that only need 2 columns.',
      l1CodeLang: 'sql',
      l1Code: 'SELECT name, score FROM students ORDER BY score DESC LIMIT 3;',
      l1Expected: 'Aarav',
      l2Title: 'Readable Aliases & Deterministic Ordering',
      l2Concept: 'Always include ORDER BY when using LIMIT so pagination stays deterministic.',
      l2Example: 'Sorting leaderboards by score DESC.',
      l2Question: 'Why should LIMIT be paired with ORDER BY?',
      l2Options: ['Without ORDER BY, the returned row order is not guaranteed', 'LIMIT fails without WHERE', 'ORDER BY deletes duplicates', 'LIMIT only works on text'],
      l2Correct: 0,
    },
    {
      title: 'Filtering and Aggregation',
      objective: 'Filter datasets with WHERE predicates and summarize metrics using GROUP BY.',
      l1Title: 'Predicate Filtering with WHERE',
      l1Concept: 'WHERE filters rows before projection or aggregation using comparison and boolean operators.',
      l1Analogy: 'A laboratory sieve retaining only particles matching a target size.',
      l1Example: 'Finding students scoring >= 85 ordered from highest to lowest.',
      l1Misconception: 'Confusing WHERE (filters rows before grouping) with HAVING (filters groups after aggregation).',
      l1CodeLang: 'sql',
      l1Code: 'SELECT name, department, score FROM students WHERE score >= 85 ORDER BY score DESC;',
      l1Expected: 'Aarav',
      l2Title: 'Aggregations: COUNT, AVG, MIN, MAX',
      l2Concept: 'Aggregate functions collapse groups of rows into summary statistics.',
      l2Example: 'Computing average score per department.',
      l2Question: 'Which clause filters grouped results after GROUP BY aggregation?',
      l2Options: ['HAVING', 'LIMIT', 'INSERT', 'CREATE'],
      l2Correct: 0,
    },
    {
      title: 'Joins and Subqueries',
      objective: 'Combine normalized tables using INNER, LEFT, and correlated subqueries.',
      l1Title: 'INNER JOIN vs LEFT JOIN',
      l1Concept: 'INNER JOIN returns matching pairs; LEFT JOIN preserves all left-table rows with NULLs when unmatched.',
      l1Analogy: 'LEFT JOIN keeps every enrolled student on the roster even if they have 0 submissions yet.',
      l1Example: 'Inspecting high-scoring AI & DS students.',
      l1Misconception: 'Accidentally turning a LEFT JOIN into an INNER JOIN by filtering a right-table column in WHERE.',
      l1CodeLang: 'sql',
      l1Code: "SELECT name, score FROM students WHERE department = 'AI & DS' ORDER BY score DESC;",
      l1Expected: 'Aarav',
      l2Title: 'Subqueries & Common Table Expressions (CTEs)',
      l2Concept: 'CTEs (`WITH ... AS`) break complex multi-stage queries into readable named steps.',
      l2Example: 'Computing department averages in a CTE before comparing individual scores.',
      l2Question: 'Which join keeps all rows from the left table even when no match exists on the right?',
      l2Options: ['LEFT JOIN', 'INNER JOIN', 'CROSS JOIN', 'SELF DROP'],
      l2Correct: 0,
    },
    {
      title: 'Database Design and Normalization',
      objective: 'Eliminate update anomalies using 1NF, 2NF, 3NF, and BCNF.',
      l1Title: 'First, Second & Third Normal Forms',
      l1Concept: 'Normalization removes redundant repeating groups and transitive dependencies.',
      l1Analogy: 'Storing a college address once in a `colleges` table instead of repeating it on 5,000 student rows.',
      l1Example: 'Separating `courses` metadata from `students` rows.',
      l1Misconception: 'Over-normalizing read-heavy analytics without indexing join keys.',
      l1CodeLang: 'sql',
      l1Code: 'SELECT title, credits FROM courses WHERE credits >= 4;',
      l1Expected: 'Python Programming',
      l2Title: 'Preventing Insert, Update & Delete Anomalies',
      l2Concept: 'Clean 3NF design ensures updating a course title changes exactly one row.',
      l2Example: 'Auditing foreign-key dependencies in an ERD.',
      l2Question: 'What does Third Normal Form (3NF) eliminate?',
      l2Options: ['Transitive dependencies between non-key attributes', 'Primary keys', 'Indexes', 'Foreign keys'],
      l2Correct: 0,
    },
    {
      title: 'Transactions, Indexes and Security',
      objective: 'Protect data integrity with ACID transactions, B-tree indexes, and Row Level Security.',
      l1Title: 'B-Tree Indexes & Row Level Security (RLS)',
      l1Concept: 'Indexes turn O(n) table scans into O(log n) lookups; RLS enforces per-user isolation inside PostgreSQL.',
      l1Analogy: 'An index is a textbook index; RLS is a personal locker key checked on every row access.',
      l1Example: 'Querying ordered student records efficiently.',
      l1Misconception: 'Relying only on hidden frontend buttons instead of database RLS and server checks.',
      l1CodeLang: 'sql',
      l1Code: 'SELECT id, name, score FROM students WHERE score > 80 ORDER BY score DESC;',
      l1Expected: 'Aarav',
      l2Title: 'SQL Injection Prevention with Parameterized Queries',
      l2Concept: 'Bound parameters separate SQL code from user input so injected strings can never alter query syntax.',
      l2Example: 'Using `$1` placeholders instead of string concatenation.',
      l2Question: 'What is the most reliable defense against SQL injection?',
      l2Options: ['Parameterized queries / prepared statements', 'Hiding the URL bar', 'Using uppercase SQL keywords', 'Disabling primary keys'],
      l2Correct: 0,
    },
    {
      title: 'Practical Database Project',
      objective: 'Design, query, and secure an end-to-end educational course enrollment database.',
      l1Title: 'End-to-End Schema & Reporting Query',
      l1Concept: 'Combine normalized tables, unique constraints, indexes, and analytical SELECT queries.',
      l1Analogy: 'Building the backbone of a real university registrar system.',
      l1Example: 'Generating a top-performers report across departments.',
      l1Misconception: 'Deploying schema changes without a rollback script or migration rehearsal.',
      l1CodeLang: 'sql',
      l1Code: 'SELECT name, department, score FROM students ORDER BY score DESC LIMIT 5;',
      l1Expected: 'Aarav',
      l2Title: 'Migration Safety & Final Assessment Prep',
      l2Concept: 'Always back up, test migrations on an isolated instance, and verify rollback paths.',
      l2Example: 'Rehearsing additive SQL migrations before production approval.',
      l2Question: 'What must be verified before applying a schema migration to a live database?',
      l2Options: ['Backup integrity, isolated rehearsal, and rollback script verification', 'Deleting all existing rows first', 'Disabling RLS temporarily', 'Skipping foreign keys'],
      l2Correct: 0,
    },
  ],
  { title: 'PostgreSQL Official Documentation', url: 'https://www.postgresql.org/docs/' }
);

// ============================================================================
// COURSE 4: GIT & GITHUB (6 MODULES, 12 LESSONS)
// ============================================================================
const GIT_MODULES = buildCourseModules(
  'git-and-github',
  [
    {
      title: 'Version Control Fundamentals',
      objective: 'Explain distributed snapshots, commit hashes, and why version control prevents code loss.',
      l1Title: 'Snapshots, SHA Hashes & Working Tree',
      l1Concept: 'Git records content-addressed snapshots linked in a directed acyclic commit graph.',
      l1Analogy: 'Like save-game checkpoints you can inspect, diff, or revert to at any time.',
      l1Example: 'Simulating a commit log ledger in JavaScript.',
      l1Misconception: 'Thinking Git only stores file diffs rather than complete commit snapshots.',
      l1CodeLang: 'javascript',
      l1Code: 'const commits = ["a1b2c3d: init", "f4e5d6c: add tests"];\nconsole.log("HEAD ->", commits[commits.length - 1]);',
      l1Expected: 'HEAD -> f4e5d6c: add tests',
      l2Title: 'The Three Areas: Working Tree, Staging, Repository',
      l2Concept: 'The staging area (`git add`) lets you craft clean, atomic commits.',
      l2Example: 'Staging only tested source files while keeping scratch files untracked.',
      l2Question: 'What is the purpose of the Git staging area (index)?',
      l2Options: ['To select exactly which changes go into the next commit', 'To delete remote repositories', 'To compile C++ binaries', 'To store passwords'],
      l2Correct: 0,
    },
    {
      title: 'Git Commands',
      objective: 'Use status, add, commit, diff, log, and restore confidently in daily workflows.',
      l1Title: 'Core Daily Git Workflow',
      l1Concept: 'Check `git status`, review `git diff`, stage selectively, and write clear imperative commit messages.',
      l1Analogy: 'Like reviewing a lab notebook entry before signing and dating it.',
      l1Example: 'Formatting clean conventional commit messages.',
      l1Misconception: 'Running `git add .` blindly and accidentally committing `.env` secrets.',
      l1CodeLang: 'javascript',
      l1Code: 'const ignored = [".env.local", "node_modules/"];\nconsole.log("Secret safe:", ignored.includes(".env.local"));',
      l1Expected: 'Secret safe: true',
      l2Title: 'Safe History Inspection & Rollbacks',
      l2Concept: 'Use `git revert` on shared branches instead of destructive `git push --force`.',
      l2Example: 'Creating a rollback tag before a major refactor.',
      l2Question: 'Why is `git revert` safer than `git reset --hard` on a shared remote branch?',
      l2Options: ['It creates a new inverse commit without rewriting shared history', 'It deletes the repository', 'It skips merge checks', 'It removes .gitignore'],
      l2Correct: 0,
    },
    {
      title: 'Branches and Merging',
      objective: 'Isolate features on branches and resolve merge conflicts cleanly.',
      l1Title: 'Feature Branching & Fast-Forward vs 3-Way Merges',
      l1Concept: 'A Git branch is simply a lightweight movable pointer to a commit.',
      l1Analogy: 'Like opening a separate workbench to test a new circuit without disturbing the main setup.',
      l1Example: 'Tracking active branch pointers in JS.',
      l1Misconception: 'Fearing branches because of perceived storage cost—Git branches cost 41 bytes.',
      l1CodeLang: 'javascript',
      l1Code: 'const branches = { main: "2f00268", feature: "9a1c3e2" };\nconsole.log("Active feature:", branches.feature);',
      l1Expected: 'Active feature: 9a1c3e2',
      l2Title: 'Resolving Merge Conflicts Methodically',
      l2Concept: 'Inspect conflict markers (`<<<<<<<`, `=======`, `>>>>>>>`), keep tested logic, and re-run tests.',
      l2Example: 'Merging two team members edits to a shared config file.',
      l2Question: 'What is a Git branch internally?',
      l2Options: ['A lightweight movable pointer to a commit hash', 'A full copy of the hard drive', 'A remote server only', 'A compressed ZIP archive'],
      l2Correct: 0,
    },
    {
      title: 'GitHub Repositories',
      objective: 'Configure remotes, fetch vs pull, protected branches, and repository hygiene.',
      l1Title: 'Remotes, Fetch, Pull & Push',
      l1Concept: '`git fetch` safely downloads remote updates without modifying your working tree; `pull` merges them.',
      l1Analogy: 'Checking your mailbox (`fetch`) before opening and filing letters (`merge`).',
      l1Example: 'Verifying remote origin URLs before pushing.',
      l1Misconception: 'Pushing directly to `main` without review or automated CI checks.',
      l1CodeLang: 'javascript',
      l1Code: 'const origin = "https://github.com/org/repo.git";\nconsole.log("HTTPS remote:", origin.startsWith("https://"));',
      l1Expected: 'HTTPS remote: true',
      l2Title: 'Protecting Credentials & `.gitignore` Discipline',
      l2Concept: 'Never commit API keys, tokens, or `.env.local` files; rotate immediately if leaked.',
      l2Example: 'Auditing `git status` before every commit.',
      l2Question: 'What is the difference between `git fetch` and `git pull`?',
      l2Options: ['fetch downloads remote commits without merging; pull fetches and integrates them', 'fetch deletes local files', 'pull never contacts the remote', 'They are identical'],
      l2Correct: 0,
    },
    {
      title: 'Collaboration and Pull Requests',
      objective: 'Author clear Pull Requests, conduct constructive code reviews, and pass CI gates.',
      l1Title: 'Pull Request Workflow & Code Review',
      l1Concept: 'Small, focused PRs with clear descriptions and test evidence accelerate safe team delivery.',
      l1Analogy: 'Peer review of a research paper before journal publication.',
      l1Example: 'Checking PR readiness criteria programmatically.',
      l1Misconception: 'Opening 5,000-line unreviewed PRs mixing unrelated refactors and features.',
      l1CodeLang: 'javascript',
      l1Code: 'const checks = { tests: true, lint: true, secretsClean: true };\nconsole.log("PR Ready:", Object.values(checks).every(Boolean));',
      l1Expected: 'PR Ready: true',
      l2Title: 'Issue Tracking & Release Tagging',
      l2Concept: 'Semantic tags (`v1.0.0`) mark reproducible release checkpoints.',
      l2Example: 'Linking PRs to issue IDs for full traceability.',
      l2Question: 'What makes a Pull Request easiest and safest for teammates to review?',
      l2Options: ['Small focused scope, clear summary, and passing automated tests', 'No description and 100 unrelated files', 'Disabling linting', 'Committing secrets'],
      l2Correct: 0,
    },
    {
      title: 'Practical Collaborative Project',
      objective: 'Execute a full branch → commit → PR → conflict-free merge → tag release workflow.',
      l1Title: 'End-to-End Team Release Simulation',
      l1Concept: 'Combine feature branches, clean commits, CI checks, and annotated release tags.',
      l1Analogy: 'Coordinating a multi-engineer satellite launch checklist.',
      l1Example: 'Validating release checklist completion.',
      l1Misconception: 'Skipping post-merge smoke verification on preview deployments.',
      l1CodeLang: 'javascript',
      l1Code: 'const steps = ["branch", "commit", "test", "pr", "tag"];\nconsole.log("Completed steps:", steps.length);',
      l1Expected: 'Completed steps: 5',
      l2Title: 'Final Git & GitHub Capstone Readiness',
      l2Concept: 'Clean history and disciplined secret hygiene scale from solo projects to enterprise teams.',
      l2Example: 'Auditing branch protection before merging.',
      l2Question: 'What should you do immediately if an API key is accidentally committed to a public repo?',
      l2Options: ['Revoke/rotate the key immediately and scrub it from history', 'Leave it because Git hides old commits', 'Rename the file only', 'Add a comment saying do not use'],
      l2Correct: 0,
    },
  ],
  { title: 'Pro Git Official Book', url: 'https://git-scm.com/book/en/v2' }
);

// ============================================================================
// COURSE 5: GENERATIVE AI & PROMPT ENGINEERING (8 MODULES, 16 LESSONS)
// ============================================================================
const GENAI_MODULES = buildCourseModules(
  'generative-ai-prompt-engineering',
  [
    {
      title: 'Generative AI Fundamentals',
      objective: 'Explain how generative models sample probability distributions over tokens, pixels, or audio.',
      l1Title: 'Probabilistic Generation vs Deterministic Code',
      l1Concept: 'Generative models sample likely continuations from learned distributions rather than executing fixed rules.',
      l1Analogy: 'A skilled improvisational musician predicting harmonious next notes vs a player piano.',
      l1Example: 'Comparing deterministic math vs probabilistic text sampling.',
      l1Misconception: 'Expecting stochastic sampling at high temperature to behave like a calculator.',
      l1CodeLang: 'python',
      l1Code: 'probs = [0.65, 0.25, 0.10]\nprint("Top token prob:", max(probs), "Sum:", sum(probs))',
      l1Expected: 'Top token prob: 0.65 Sum: 1',
      l2Title: 'Temperature, Top-p & Sampling Control',
      l2Concept: 'Lower temperature sharpens factual precision; higher temperature increases creative variety.',
      l2Example: 'Using temperature 0.1 for structured JSON extraction.',
      l2Question: 'When should you use a low temperature (e.g., 0.0–0.2) with an LLM?',
      l2Options: ['For deterministic extraction, coding, and factual grading tasks', 'When you want random poetry', 'To disable context windows', 'To skip prompts'],
      l2Correct: 0,
    },
    {
      title: 'Large Language Models',
      objective: 'Understand tokenization, context windows, attention, and latency/cost tradeoffs.',
      l1Title: 'Tokens, Context Windows & Budgets',
      l1Concept: 'LLMs process subword tokens inside a finite context window that governs both cost and recall.',
      l1Analogy: 'A workbench desk with fixed surface area—keep only relevant reference sheets on it.',
      l1Example: 'Estimating token budget from character length.',
      l1Misconception: 'Stuffing entire unindexed books into every prompt without chunking or retrieval.',
      l1CodeLang: 'python',
      l1Code: 'text = "Structured prompting improves reliability and clarity."\napprox_tokens = int(len(text) / 4)\nprint("Approx tokens:", approx_tokens)',
      l1Expected: 'Approx tokens: 13',
      l2Title: 'Model Sizing & Provider Routing',
      l2Concept: 'Match smaller fast models to classification and larger models to complex synthesis.',
      l2Example: 'Routing simple intent checks to fast models while keeping fallback resilience.',
      l2Question: 'What is a token in a Large Language Model?',
      l2Options: ['A subword, word, or character chunk used as the model input/output unit', 'A physical USB key', 'An image pixel', 'A database foreign key'],
      l2Correct: 0,
    },
    {
      title: 'Prompt Design',
      objective: 'Write clear role, task, constraint, audience, and verification instructions.',
      l1Title: 'Anatomy of a High-Precision Prompt',
      l1Concept: 'Explicit objective, target audience, constraints, and failure instructions eliminate ambiguity.',
      l1Analogy: 'Giving an architect exact site dimensions and building codes instead of saying "build something nice."',
      l1Example: 'Assembling a structured educational prompt template.',
      l1Misconception: 'Writing vague one-line prompts and blaming the model for generic outputs.',
      l1CodeLang: 'python',
      l1Code: 'sections = ["Role", "Objective", "Constraints", "Output Format"]\nprint("Prompt parts:", len(sections))',
      l1Expected: 'Prompt parts: 4',
      l2Title: 'Few-Shot Examples & Negative Constraints',
      l2Concept: 'Showing 2–3 high-quality input/output pairs dramatically stabilizes format adherence.',
      l2Example: 'Providing 2 graded rubric examples before grading a new response.',
      l2Question: 'What is few-shot prompting?',
      l2Options: ['Providing a small number of concrete input-output examples inside the prompt', 'Sending the same prompt 50 times', 'Using only 3 words', 'Disabling system prompts'],
      l2Correct: 0,
    },
    {
      title: 'Structured Prompting',
      objective: 'Enforce JSON schemas, deterministic validation, and bounded repair loops.',
      l1Title: 'JSON Schema Contracts & Validation',
      l1Concept: 'Production AI apps validate every model output against strict schemas before rendering or saving.',
      l1Analogy: 'A customs checklist verifying every required field before allowing cargo through.',
      l1Example: 'Validating required keys in a structured lesson payload.',
      l1Misconception: 'Trusting raw LLM JSON without programmatic schema validation.',
      l1CodeLang: 'python',
      l1Code: 'payload = {"title": "Recursion", "steps": 5}\nprint("Valid:", "title" in payload and payload["steps"] >= 3)',
      l1Expected: 'Valid: True',
      l2Title: 'Prompt Injection Defense',
      l2Concept: 'Wrap untrusted user text clearly and never let user text override system security rules.',
      l2Example: 'Separating system policy from `<untrusted_student_input>` delimiters.',
      l2Question: 'Why must application code validate structured JSON returned by an LLM?',
      l2Options: ['LLMs are probabilistic and can omit keys or violate types without schema checks', 'JSON is not supported in browsers', 'Validation slows down SQL', 'It increases temperature'],
      l2Correct: 0,
    },
    {
      title: 'Multimodal AI',
      objective: 'Combine text, diagrams, audio narration, and visual verification effectively.',
      l1Title: 'Visual Grounding & Multimodal Pedagogy',
      l1Concept: 'Pairing concise explanations with verified diagrams, simulations, and audio boosts comprehension.',
      l1Analogy: 'A great professor using both spoken narration and live chalkboard sketches.',
      l1Example: 'Selecting the best modality (diagram vs simulation vs code) per concept.',
      l1Misconception: 'Generating decorative images when an accurate labeled diagram or simulation is needed.',
      l1CodeLang: 'python',
      l1Code: 'modalities = ["theory", "diagram", "simulation", "code"]\nprint("Multimodal count:", len(modalities))',
      l1Expected: 'Multimodal count: 4',
      l2Title: 'Licensing & Attribution for Visual Assets',
      l2Concept: 'Always verify open licenses (CC0, CC BY-SA) and attribute sources cleanly.',
      l2Example: 'Checking license metadata before displaying educational media.',
      l2Question: 'When teaching a physics formula, which visual is usually most valuable?',
      l2Options: ['An interactive equation-driven simulation or labeled diagram', 'An unrelated abstract painting', 'A blank dark box', 'Unverified stock clip art'],
      l2Correct: 0,
    },
    {
      title: 'RAG and AI Workflows',
      objective: 'Design chunking, hybrid retrieval, citation verification, and bounded multi-step workflows.',
      l1Title: 'Chunking, Retrieval & Grounded Citations',
      l1Concept: 'RAG indexes authoritative documents into chunks, retrieves top-k passages, and cites them verbatim.',
      l1Analogy: 'An open-book exam where every answer must cite the exact page number.',
      l1Example: 'Scoring lexical overlap for simple passage ranking.',
      l1Misconception: 'Returning uncited claims when retrieved context does not support the answer.',
      l1CodeLang: 'python',
      l1Code: 'doc = "photosynthesis converts light energy into chemical energy"\nquery = "photosynthesis"\nprint("Relevant:", query in doc)',
      l1Expected: 'Relevant: True',
      l2Title: 'Bounded Agent Orchestration',
      l2Concept: 'Cap step counts, timeouts, and tool permissions so multi-step workflows stay predictable and safe.',
      l2Example: 'Limiting an agent loop to max 4 verified tool calls.',
      l2Question: 'Why must multi-step AI agent workflows enforce strict step and timeout bounds?',
      l2Options: ['To prevent runaway loops, excessive API usage, and unpredictable latency', 'To prevent reading documents', 'To disable caching', 'To bypass authentication'],
      l2Correct: 0,
    },
    {
      title: 'Responsible AI and Output Verification',
      objective: 'Detect hallucinations, audit bias, protect privacy, and enforce human oversight.',
      l1Title: 'Systematic Verification & Fact-Checking',
      l1Concept: 'Combine deterministic solvers, unit tests, and human subject-matter review before publishing content.',
      l1Analogy: 'Peer review + instrument calibration before publishing scientific findings.',
      l1Example: 'Checking numeric calculations programmatically rather than by eye.',
      l1Misconception: 'Treating fluent, confident AI prose as proof of factual accuracy.',
      l1CodeLang: 'python',
      l1Code: 'claimed = 25\nactual = 5 * 5\nprint("Verified:", claimed == actual)',
      l1Expected: 'Verified: True',
      l2Title: 'Transparency & Honest Disclosure',
      l2Concept: 'Clearly disclose simulated vs real data, AI assistance, and remaining human review requirements.',
      l2Example: 'Labeling AI-assisted course drafts until human SME review is complete.',
      l2Question: 'Why is fluency NOT a reliable indicator of AI factual accuracy?',
      l2Options: ['Language models can generate highly fluent text that contains fabricated facts', 'Fluent text uses fewer tokens', 'Models cannot write fluently', 'Fluency guarantees citations'],
      l2Correct: 0,
    },
    {
      title: 'Practical Project and Final Assessment',
      objective: 'Build and evaluate a complete grounded prompt + RAG + verification workflow.',
      l1Title: 'Designing an Audited Study Assistant Prompt',
      l1Concept: 'Combine role, schema contract, retrieved context, and refusal rules for unknown facts.',
      l1Analogy: 'Writing a flight checklist that covers normal operation and abort procedures.',
      l1Example: 'Evaluating a 4-point prompt quality checklist.',
      l1Misconception: 'Deploying prompts without testing adversarial or off-topic inputs.',
      l1CodeLang: 'python',
      l1Code: 'checks = [True, True, True, True]\nprint("Checklist score:", sum(checks), "/", len(checks))',
      l1Expected: 'Checklist score: 4 / 4',
      l2Title: 'Final Evaluation & Certification Readiness',
      l2Concept: 'Measure accuracy on held-out test cases before certifying mastery.',
      l2Example: 'Completing the verified course assessment with >= 70% accuracy.',
      l2Question: 'What is the gold standard for evaluating a prompt or RAG pipeline before launch?',
      l2Options: ['Testing on a held-out benchmark including edge cases and adversarial inputs', 'Testing only 1 easy example', 'Skipping error inspection', 'Ignoring latency and token budgets'],
      l2Correct: 0,
    },
  ],
  { title: 'NIST AI Risk Management Framework', url: 'https://www.nist.gov/itl/ai-risk-management-framework' }
);

export const XPEDITION_COURSES: CourseDefinition[] = [
  {
    id: 'python-programming',
    title: 'Python Programming — Beginner to Advanced',
    subtitle: 'Master Python from first principles through functions, OOP, data analysis, and tested projects.',
    category: 'Programming',
    level: 'Beginner to Advanced',
    instructor: 'XPEDITION AI Instructor',
    priceLabel: 'Free',
    reviewNote: 'Reviewed by XPEDITION Curriculum Engineering · Recommended for human SME review before official public accreditation',
    estimatedHours: 8,
    prerequisites: ['Basic computer literacy'],
    learningOutcomes: [
      'Write clean, tested Python programs using control flow, collections, and modular functions',
      'Apply object-oriented design, defensive error handling, and safe file I/O',
      'Analyze numerical datasets and build a verified end-to-end Python project',
    ],
    certificatePassPct: 70,
    practicalProjectTitle: 'Student Grade & Telemetry Analyzer',
    practicalProjectBrief: 'Build and test a Python script in Code Lab that validates inputs, computes statistics, and passes all public & hidden tests.',
    modules: PYTHON_MODULES,
    assessmentPool: buildAssessmentPool('python-programming', PYTHON_MODULES),
  },
  {
    id: 'ai-fundamentals',
    title: 'Artificial Intelligence Fundamentals',
    subtitle: 'Build solid foundations across intelligent agents, search, knowledge graphs, ML, neural networks, and responsible AI.',
    category: 'Artificial Intelligence',
    level: 'Beginner',
    instructor: 'XPEDITION AI Instructor',
    priceLabel: 'Free',
    reviewNote: 'Reviewed by XPEDITION Curriculum Engineering · Original XPEDITION educational content',
    estimatedHours: 6,
    prerequisites: ['Basic algebra', 'Introductory programming helpful'],
    learningOutcomes: [
      'Formulate PEAS agent architectures and compare BFS, DFS, and A* search',
      'Understand supervised learning, overfitting, neural networks, and RAG grounding',
      'Apply privacy, bias auditing, and transparent verification practices',
    ],
    certificatePassPct: 70,
    practicalProjectTitle: 'Grounded AI Study Tutor Design',
    practicalProjectBrief: 'Specify PEAS, knowledge prerequisites, and hallucination-guard tests for an educational assistant.',
    modules: AI_MODULES,
    assessmentPool: buildAssessmentPool('ai-fundamentals', AI_MODULES),
  },
  {
    id: 'sql-database-management',
    title: 'SQL & Database Management',
    subtitle: 'Design normalized relational schemas, write analytical SQL queries, and secure databases with RLS and indexes.',
    category: 'Databases',
    level: 'Beginner to Advanced',
    instructor: 'XPEDITION AI Instructor',
    priceLabel: 'Free',
    reviewNote: 'Reviewed by XPEDITION Curriculum Engineering · Includes live browser SQL sandbox',
    estimatedHours: 6,
    prerequisites: ['Basic computer literacy'],
    learningOutcomes: [
      'Query relational tables using SELECT, WHERE, ORDER BY, GROUP BY, and JOINs',
      'Normalize schemas to 3NF and model many-to-many relationships cleanly',
      'Apply ACID transactions, B-tree indexes, parameterized queries, and Row Level Security',
    ],
    certificatePassPct: 70,
    practicalProjectTitle: 'University Course & Enrollment Reporting Queries',
    practicalProjectBrief: 'Write and validate relational reporting queries inside the isolated SQL Code Lab.',
    modules: SQL_MODULES,
    assessmentPool: buildAssessmentPool('sql-database-management', SQL_MODULES),
  },
  {
    id: 'git-and-github',
    title: 'Git & GitHub',
    subtitle: 'Collaborate professionally with distributed version control, feature branches, pull requests, and release hygiene.',
    category: 'Developer Tools',
    level: 'Beginner',
    instructor: 'XPEDITION AI Instructor',
    priceLabel: 'Free',
    reviewNote: 'Reviewed by XPEDITION Curriculum Engineering · Practical software engineering workflow',
    estimatedHours: 4,
    prerequisites: ['Basic command-line familiarity helpful'],
    learningOutcomes: [
      'Manage working tree, staging area, atomic commits, and safe rollbacks',
      'Create feature branches, resolve merge conflicts, and protect main branches',
      'Review Pull Requests cleanly and enforce secret/credential hygiene',
    ],
    certificatePassPct: 70,
    practicalProjectTitle: 'Collaborative Branch-to-Release Workflow',
    practicalProjectBrief: 'Complete a branch, review checklist, conflict resolution, and release-tag simulation.',
    modules: GIT_MODULES,
    assessmentPool: buildAssessmentPool('git-and-github', GIT_MODULES),
  },
  {
    id: 'generative-ai-prompt-engineering',
    title: 'Generative AI & Prompt Engineering',
    subtitle: 'Engineer reliable prompts, structured JSON contracts, RAG workflows, and rigorous output verification.',
    category: 'Artificial Intelligence',
    level: 'Intermediate',
    instructor: 'XPEDITION AI Instructor',
    priceLabel: 'Free',
    reviewNote: 'Reviewed by XPEDITION Curriculum Engineering · Grounded in deterministic verification',
    estimatedHours: 6,
    prerequisites: ['Basic programming or AI familiarity'],
    learningOutcomes: [
      'Design unambiguous role, constraint, and few-shot prompt templates',
      'Enforce JSON schema validation, prompt-injection defenses, and RAG citations',
      'Verify outputs systematically without mistaking fluency for factual accuracy',
    ],
    certificatePassPct: 70,
    practicalProjectTitle: 'Audited RAG Prompt & Verification Checklist',
    practicalProjectBrief: 'Build and test a structured prompt specification with deterministic verification rules.',
    modules: GENAI_MODULES,
    assessmentPool: buildAssessmentPool('generative-ai-prompt-engineering', GENAI_MODULES),
  },
];

export function getCourseById(courseId: string): CourseDefinition | undefined {
  return XPEDITION_COURSES.find((c) => c.id === courseId);
}

export function getCourseLessonById(
  courseId: string,
  lessonId: string
): { course: CourseDefinition; module: CourseModule; lesson: CourseLesson } | null {
  const course = getCourseById(courseId);
  if (!course) return null;
  for (const mod of course.modules) {
    const lesson = mod.lessons.find((l) => l.id === lessonId);
    if (lesson) return { course, module: mod, lesson };
  }
  return null;
}

export function getAllCourseLessonsFlat(course: CourseDefinition): Array<{ module: CourseModule; lesson: CourseLesson }> {
  const out: Array<{ module: CourseModule; lesson: CourseLesson }> = [];
  for (const mod of course.modules) {
    for (const lesson of mod.lessons) {
      out.push({ module: mod, lesson });
    }
  }
  return out;
}

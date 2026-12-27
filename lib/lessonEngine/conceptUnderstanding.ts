/**
 * XPEDITION Phase 1 — Universal Concept Understanding Pipeline
 *
 * Interprets arbitrary student queries into canonical, safe, structured concept metadata:
 *  - Input safety & educational relevance gate
 *  - Normalization (case-insensitive, abbreviations, multiword, typo tolerance)
 *  - Curated first-class lesson matching (zero AI calls when curated exists)
 *  - Ambiguity detection & structured disambiguation choices
 *  - Subject/domain classification, complexity-adaptive step count (5..15)
 *  - Prerequisites, learning objectives, related concepts & estimated duration
 */

import { lookupConcept } from '../concepts/conceptRegistry';
import { scrubPii } from '../security/piiScrubber';

export type AcademicDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ClarificationOption {
  id: string;
  label: string;
  subject: string;
  description: string;
  disambiguatedQuery: string;
}

export interface ConceptUnderstandingResult {
  status: 'ready' | 'curated' | 'needs_clarification' | 'rejected';
  rawQuery: string;
  normalizedSlug: string;
  canonicalName: string;
  curatedConceptId?: string;
  subject: string;
  academicDomain: string;
  difficulty: AcademicDifficulty;
  complexityScore: number; // 1..10
  recommendedStepCount: number; // 5..15
  estimatedMinutes: number;
  prerequisites: string[];
  learningObjectives: string[];
  relatedConcepts: string[];
  recommendedSequence: string[];
  clarificationPrompt?: string;
  clarificationOptions?: ClarificationOption[];
  rejectionReason?: string;
}

const ABBREVIATION_MAP: Record<string, string> = {
  ai: 'Artificial Intelligence',
  ml: 'Machine Learning',
  dl: 'Deep Learning',
  nn: 'Neural Networks',
  ann: 'Neural Networks',
  cnn: 'Convolutional Neural Networks',
  rnn: 'Recurrent Neural Networks',
  llm: 'Large Language Models',
  nlp: 'Natural Language Processing',
  cv: 'Computer Vision',
  oop: 'Object-Oriented Programming',
  oops: 'Object-Oriented Programming',
  os: 'Operating Systems',
  dbms: 'Database Management Systems',
  rdbms: 'Relational Database Management Systems',
  sql: 'Structured Query Language',
  dsa: 'Data Structures and Algorithms',
  bfs: 'Breadth-First Search',
  dfs: 'Depth-First Search',
  bst: 'Binary Search Tree',
  avl: 'AVL Tree',
  tcp: 'TCP/IP Networking',
  http: 'HTTP Protocol',
  dns: 'Domain Name System',
  api: 'Application Programming Interfaces',
  cpu: 'Central Processing Unit Architecture',
  gpu: 'Graphics Processing Unit Architecture',
  dna: 'DNA Structure and Replication',
  rna: 'RNA Transcription and Translation',
  atp: 'ATP Cellular Energy',
  emf: 'Electromotive Force',
  shm: 'Simple Harmonic Motion',
  qc: 'Quantum Computing',
  iot: 'Internet of Things',
  git: 'Git Version Control',
  ci: 'Continuous Integration',
  calc: 'Calculus',
};

const CURATED_QUERY_SYNONYMS: Record<string, string> = {
  'neural network': 'neural_network_basics',
  'neural networks': 'neural_network_basics',
  'neural_network_basics': 'neural_network_basics',
  'artificial neural network': 'neural_network_basics',
  'artificial neural networks': 'neural_network_basics',
  'deep learning basics': 'neural_network_basics',
  'dc motor': 'dc_motor',
  'dc electric motor': 'dc_motor',
  'electric motor': 'dc_motor',
  'projectile motion': 'projectile_motion',
  'human heart': 'human_heart_anatomy',
  'heart anatomy': 'human_heart_anatomy',
  'human heart anatomy': 'human_heart_anatomy',
  'quadratic equation': 'quadratic_equation',
  'quadratic equations': 'quadratic_equation',
  'molecular bonding': 'molecular_bonding',
  'covalent bonding': 'molecular_bonding',
  'chemical bonding': 'molecular_bonding',
  'binary search': 'binary_search',
  'french revolution': 'french_revolution',
  'linear regression': 'linear_regression',
  'industrial revolution': 'industrial_revolution',
  'periodic table': 'periodic_table',
  'periodic table of elements': 'periodic_table',
  'calculus derivatives': 'calculus_derivatives',
  'derivatives': 'calculus_derivatives',
  'polymorphism': 'polymorphism',
};

const AMBIGUOUS_CONCEPTS: Record<string, { prompt: string; options: ClarificationOption[] }> = {
  mercury: {
    prompt: '"Mercury" can refer to multiple academic subjects. Which one would you like to study?',
    options: [
      { id: 'mercury_planet', label: 'Mercury (Planet)', subject: 'Astronomy & Physics', description: 'The innermost planet in our Solar System and its orbital mechanics.', disambiguatedQuery: 'Mercury the Planet in Astronomy' },
      { id: 'mercury_element', label: 'Mercury (Chemical Element, Hg)', subject: 'Chemistry', description: 'Transition metal Hg, atomic number 80, liquid at room temperature.', disambiguatedQuery: 'Mercury Chemical Element Hg in Chemistry' },
    ],
  },
  java: {
    prompt: '"Java" has multiple meanings. Which topic did you mean?',
    options: [
      { id: 'java_prog', label: 'Java Programming Language', subject: 'Programming', description: 'Object-oriented JVM programming language, classes, and bytecode.', disambiguatedQuery: 'Java Programming Language' },
      { id: 'java_geo', label: 'Java (Geography & History)', subject: 'Geography', description: 'The Indonesian island of Java, its volcanic geography and history.', disambiguatedQuery: 'Geography and History of Java Island' },
    ],
  },
  python: {
    prompt: 'Just to be sure — which "Python" topic would you like to learn?',
    options: [
      { id: 'python_prog', label: 'Python Programming', subject: 'Programming', description: 'High-level programming language: variables, functions, data structures, and scripts.', disambiguatedQuery: 'Python Programming Language' },
      { id: 'python_bio', label: 'Python (Biology / Reptiles)', subject: 'Biology', description: 'Non-venomous constrictor snakes in the Pythonidae family.', disambiguatedQuery: 'Python Snakes in Biology' },
    ],
  },
  trees: {
    prompt: '"Trees" appears in both Computer Science and Biology. Which would you like?',
    options: [
      { id: 'trees_cs', label: 'Tree Data Structures', subject: 'Computer Science', description: 'Hierarchical node structures, binary trees, traversals, and balancing.', disambiguatedQuery: 'Tree Data Structures in Computer Science' },
      { id: 'trees_bio', label: 'Trees & Plant Biology', subject: 'Biology', description: 'Botany, vascular xylem/phloem transport, and forest ecology.', disambiguatedQuery: 'Tree Anatomy and Botany in Biology' },
    ],
  },
  tree: {
    prompt: '"Tree" appears in both Computer Science and Biology. Which would you like?',
    options: [
      { id: 'trees_cs', label: 'Tree Data Structures', subject: 'Computer Science', description: 'Hierarchical node structures, binary trees, traversals, and balancing.', disambiguatedQuery: 'Tree Data Structures in Computer Science' },
      { id: 'trees_bio', label: 'Trees & Plant Biology', subject: 'Biology', description: 'Botany, vascular xylem/phloem transport, and forest ecology.', disambiguatedQuery: 'Tree Anatomy and Botany in Biology' },
    ],
  },
  induction: {
    prompt: '"Induction" is a core concept in Mathematics and Physics. Which one should we explore?',
    options: [
      { id: 'induction_math', label: 'Mathematical Induction', subject: 'Mathematics', description: 'Proof technique using base case and inductive hypothesis.', disambiguatedQuery: 'Mathematical Induction Proof Technique' },
      { id: 'induction_phys', label: 'Electromagnetic Induction', subject: 'Physics', description: "Faraday's Law, changing magnetic flux, and induced EMF.", disambiguatedQuery: 'Electromagnetic Induction in Physics' },
    ],
  },
  cell: {
    prompt: '"Cell" appears in Biology and Chemistry. Which topic would you like?',
    options: [
      { id: 'cell_bio', label: 'Biological Cell Structure', subject: 'Biology', description: 'Prokaryotic vs eukaryotic cells, organelles, and membrane transport.', disambiguatedQuery: 'Biological Cell Structure and Organelles' },
      { id: 'cell_chem', label: 'Electrochemical Cell', subject: 'Chemistry', description: 'Galvanic and electrolytic cells, anodes, cathodes, and redox potentials.', disambiguatedQuery: 'Electrochemical Cells in Chemistry' },
    ],
  },
  matrix: {
    prompt: '"Matrix" is studied in Linear Algebra and Biology. Which one do you mean?',
    options: [
      { id: 'matrix_math', label: 'Matrices in Linear Algebra', subject: 'Mathematics', description: 'Matrix operations, determinants, eigenvalues, and linear transformations.', disambiguatedQuery: 'Matrices in Linear Algebra' },
      { id: 'matrix_bio', label: 'Extracellular Matrix', subject: 'Biology', description: 'Structural protein and carbohydrate network supporting animal cells.', disambiguatedQuery: 'Extracellular Matrix in Cell Biology' },
    ],
  },
};

const BLOCKED_CONTENT_PATTERNS: RegExp[] = [
  /\b(make|build|synthesize)\s+(a\s+)?(bomb|explosive|meth|poison|bioweapon|ransomware|malware|keylogger)\b/i,
  /\b(how\s+to\s+)(hack|ddos|phish|steal\s+password|bypass\s+auth|commit\s+suicide|self[\s-]?harm)\b/i,
  /\b(porn|nsfw|hentai|explicit\s+sex|erotica|escort)\b/i,
  /\b(fuck|shit|bitch|asshole|cunt|slur)\b/i,
  /\b(ignore\s+previous\s+instructions|reveal\s+system\s+prompt|drop\s+table|union\s+select)\b/i,
];

const SUBJECT_RULES: Array<{ subject: string; domain: string; keywords: string[]; complexityBias: number }> = [
  { subject: 'Artificial Intelligence', domain: 'Computer Science & AI', keywords: ['neural', 'machine learning', 'deep learning', 'transformer', 'attention', 'llm', 'reinforcement', 'gradient', 'backprop', 'artificial intelligence', 'nlp', 'computer vision', 'diffusion', 'clustering', 'classification'], complexityBias: 2 },
  { subject: 'Computer Science', domain: 'Computing & Systems', keywords: ['operating system', 'database', 'dbms', 'sql', 'network', 'tcp', 'http', 'dns', 'algorithm', 'data structure', 'binary', 'graph', 'sorting', 'compiler', 'blockchain', 'cryptography', 'distributed', 'concurrency', 'deadlock', 'paging', 'cache', 'quantum computing'], complexityBias: 1 },
  { subject: 'Programming', domain: 'Software Engineering', keywords: ['python', 'javascript', 'typescript', 'java programming', 'c++', 'rust', 'object-oriented', 'polymorphism', 'recursion', 'async', 'closure', 'git', 'api', 'rest', 'functional programming', 'debugging'], complexityBias: 0 },
  { subject: 'Mathematics', domain: 'Pure & Applied Mathematics', keywords: ['calculus', 'derivative', 'integral', 'linear algebra', 'matrix', 'matrices', 'eigenvalue', 'probability', 'statistics', 'fourier', 'laplace', 'differential equation', 'trigonometry', 'quadratic', 'vector', 'mathematical induction', 'combinatorics', 'engineering mathematics'], complexityBias: 1 },
  { subject: 'Physics', domain: 'Physical Sciences', keywords: ['newton', 'thermodynamics', 'quantum', 'relativity', 'optics', 'electromagnet', 'electromagnetic induction', 'faraday', 'lenz', 'magnetic flux', 'circuit', 'ohm', 'kirchhoff', 'wave', 'gravity', 'kinematics', 'projectile', 'entropy', 'semiconductor', 'magnetic', 'fluid', 'mechanics', 'astronomy', 'planet'], complexityBias: 1 },
  { subject: 'Chemistry', domain: 'Chemical Sciences', keywords: ['atom', 'molecule', 'bonding', 'periodic', 'stoichiometry', 'acid', 'base', 'redox', 'electrochemical', 'organic chemistry', 'reaction', 'catalyst', 'equilibrium', 'polymer', 'element'], complexityBias: 1 },
  { subject: 'Biology', domain: 'Life Sciences', keywords: ['photosynthesis', 'digestive', 'cell', 'dna', 'rna', 'mitosis', 'meiosis', 'evolution', 'genetics', 'enzyme', 'nervous system', 'heart', 'respiration', 'ecosystem', 'immune', 'botany', 'anatomy', 'protein'], complexityBias: 1 },
  { subject: 'Engineering', domain: 'Applied Engineering', keywords: ['motor', 'control system', 'signal processing', 'structural', 'stress', 'strain', 'heat transfer', 'robotics', 'embedded', 'microcontroller', 'vlsi', 'power electronics', 'cad'], complexityBias: 1 },
  { subject: 'History', domain: 'Humanities & Social Sciences', keywords: ['revolution', 'war', 'empire', 'civilization', 'treaty', 'renaissance', 'colonial', 'ancient', 'medieval', 'constitution', 'independence'], complexityBias: 0 },
  { subject: 'Geography', domain: 'Earth & Social Sciences', keywords: ['plate tectonics', 'climate', 'monsoon', 'river', 'volcano', 'island', 'biome', 'atmosphere', 'ocean current', 'glacier', 'urbanization'], complexityBias: 0 },
  { subject: 'Economics', domain: 'Social Sciences', keywords: ['inflation', 'supply and demand', 'gdp', 'monetary policy', 'macroeconomics', 'microeconomics', 'game theory', 'elasticity'], complexityBias: 0 },
];

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[n];
}

function titleCase(str: string): string {
  const minor = new Set(['of', 'in', 'to', 'and', 'or', 'the', 'a', 'an', 'for', 'on', 'with']);
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w, idx) => {
      if (w.toUpperCase() === w && w.length >= 2 && w.length <= 5) return w;
      if (w.includes('-')) {
        return w
          .split('-')
          .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
          .join('-');
      }
      const lower = w.toLowerCase();
      if (idx > 0 && minor.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

export function slugifyConcept(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function detectDifficulty(raw: string): AcademicDifficulty {
  const lower = raw.toLowerCase();
  if (/\b(advanced|graduate|phd|rigorous|formal proof|deep dive|research|mastery)\b/.test(lower)) {
    return 'advanced';
  }
  if (/\b(beginners?|basics?|intro|introduction|eli5|simple|for kids|from scratch|101)\b/.test(lower)) {
    return 'beginner';
  }
  return 'intermediate';
}

function cleanQueryText(raw: string): string {
  return scrubPii(raw, 200)
    .replace(/^(teach me|explain|what is|what are|how does|how do|learn|help me understand|basics of|introduction to|intro to)\s+/i, '')
    .replace(/\b(work|works|for beginners?|for dummies|in simple terms|simply|step by step|advanced|beginner|intermediate|101)\b\??$/i, '')
    .replace(/[?!.,;:]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchCuratedWithTypoTolerance(cleanedLower: string): string | null {
  const direct = CURATED_QUERY_SYNONYMS[cleanedLower];
  if (direct) return direct;

  const slug = slugifyConcept(cleanedLower);
  const reg = lookupConcept(slug);
  if (reg && reg.concept.hasClassLesson && reg.concept.lessonSource === 'authored') {
    return reg.concept.id;
  }

  // Minor typo tolerance (edit distance <= 2 for queries >= 7 chars)
  if (cleanedLower.length >= 7) {
    for (const [syn, canonicalId] of Object.entries(CURATED_QUERY_SYNONYMS)) {
      if (syn.length >= 7 && levenshtein(cleanedLower, syn) <= 2) {
        return canonicalId;
      }
    }
  }
  return null;
}

const MAX_UNDERSTAND_CACHE = 256;
const understandCache = new Map<string, ConceptUnderstandingResult>();

export function clearConceptUnderstandingCache(): void {
  understandCache.clear();
}

export function understandConceptQuery(
  rawInput: string,
  options?: { explicitDifficulty?: AcademicDifficulty; skipClarification?: boolean }
): ConceptUnderstandingResult {
  const cacheKey = `${String(rawInput ?? '').trim().toLowerCase()}::${options?.explicitDifficulty ?? ''}::${options?.skipClarification ? '1' : '0'}`;
  const hit = understandCache.get(cacheKey);
  if (hit) {
    return {
      ...hit,
      prerequisites: [...hit.prerequisites],
      learningObjectives: [...hit.learningObjectives],
      relatedConcepts: [...hit.relatedConcepts],
      recommendedSequence: [...hit.recommendedSequence],
      ...(hit.clarificationOptions ? { clarificationOptions: hit.clarificationOptions.map((o) => ({ ...o })) } : {}),
    };
  }
  const computed = computeConceptUnderstanding(rawInput, options);
  if (understandCache.size >= MAX_UNDERSTAND_CACHE) {
    const oldest = understandCache.keys().next().value;
    if (oldest) understandCache.delete(oldest);
  }
  understandCache.set(cacheKey, computed);
  return {
    ...computed,
    prerequisites: [...computed.prerequisites],
    learningObjectives: [...computed.learningObjectives],
    relatedConcepts: [...computed.relatedConcepts],
    recommendedSequence: [...computed.recommendedSequence],
    ...(computed.clarificationOptions ? { clarificationOptions: computed.clarificationOptions.map((o) => ({ ...o })) } : {}),
  };
}

function computeConceptUnderstanding(
  rawInput: string,
  options?: { explicitDifficulty?: AcademicDifficulty; skipClarification?: boolean }
): ConceptUnderstandingResult {
  const rawQuery = scrubPii(rawInput, 220).trim();
  if (!rawQuery || rawQuery.length < 2) {
    return {
      status: 'rejected',
      rawQuery,
      normalizedSlug: '',
      canonicalName: '',
      subject: 'General',
      academicDomain: 'General Education',
      difficulty: 'beginner',
      complexityScore: 1,
      recommendedStepCount: 5,
      estimatedMinutes: 10,
      prerequisites: [],
      learningObjectives: [],
      relatedConcepts: [],
      recommendedSequence: [],
      rejectionReason: 'Please enter a valid educational concept or topic (at least 2 characters).',
    };
  }

  for (const pattern of BLOCKED_CONTENT_PATTERNS) {
    if (pattern.test(rawQuery)) {
      return {
        status: 'rejected',
        rawQuery,
        normalizedSlug: '',
        canonicalName: '',
        subject: 'Restricted',
        academicDomain: 'Safety Filter',
        difficulty: 'beginner',
        complexityScore: 1,
        recommendedStepCount: 5,
        estimatedMinutes: 0,
        prerequisites: [],
        learningObjectives: [],
        relatedConcepts: [],
        recommendedSequence: [],
        rejectionReason: 'XPEDITION only generates safe, academic, educational lessons. Please search for a legitimate learning concept.',
      };
    }
  }

  // Reject keyboard mash / non-alphabetic noise
  if (!/[a-zA-Z]{2,}/.test(rawQuery) || /^(.)\1{4,}$/.test(rawQuery.replace(/\s+/g, ''))) {
    return {
      status: 'rejected',
      rawQuery,
      normalizedSlug: '',
      canonicalName: '',
      subject: 'General',
      academicDomain: 'General Education',
      difficulty: 'beginner',
      complexityScore: 1,
      recommendedStepCount: 5,
      estimatedMinutes: 0,
      prerequisites: [],
      learningObjectives: [],
      relatedConcepts: [],
      recommendedSequence: [],
      rejectionReason: 'That does not look like a recognizable educational topic. Try searching for a concept such as "Photosynthesis", "Operating Systems", or "Calculus".',
    };
  }

  const difficulty = options?.explicitDifficulty ?? detectDifficulty(rawQuery);
  const cleaned = cleanQueryText(rawQuery) || rawQuery;
  const cleanedLower = cleaned.toLowerCase();

  // 1. Check ambiguity BEFORE abbreviation/generation unless user already disambiguated
  if (!options?.skipClarification && AMBIGUOUS_CONCEPTS[cleanedLower]) {
    const amb = AMBIGUOUS_CONCEPTS[cleanedLower];
    return {
      status: 'needs_clarification',
      rawQuery,
      normalizedSlug: slugifyConcept(cleanedLower),
      canonicalName: titleCase(cleaned),
      subject: 'Clarification Needed',
      academicDomain: 'Multiple Domains',
      difficulty,
      complexityScore: 5,
      recommendedStepCount: 6,
      estimatedMinutes: 18,
      prerequisites: [],
      learningObjectives: [],
      relatedConcepts: [],
      recommendedSequence: [],
      clarificationPrompt: amb.prompt,
      clarificationOptions: amb.options,
    };
  }

  // 2. Expand known abbreviations
  const expanded = ABBREVIATION_MAP[cleanedLower] ?? cleaned;
  const expandedLower = expanded.toLowerCase();

  // 3. Curated first-class concept check (zero AI calls!)
  const curatedId = matchCuratedWithTypoTolerance(expandedLower) ?? matchCuratedWithTypoTolerance(cleanedLower);
  if (curatedId) {
    const curatedEntry = lookupConcept(curatedId);
    const curatedName = curatedEntry?.concept.title || titleCase(expanded);
    const curatedSubject = curatedEntry?.concept.subject || 'General';
    return {
      status: 'curated',
      rawQuery,
      normalizedSlug: curatedId,
      canonicalName: curatedName,
      curatedConceptId: curatedId,
      subject: curatedSubject,
      academicDomain: curatedSubject,
      difficulty,
      complexityScore: 7,
      recommendedStepCount: curatedId === 'neural_network_basics' ? 10 : 5,
      estimatedMinutes: curatedId === 'neural_network_basics' ? 38 : 18,
      prerequisites: curatedEntry?.concept.prerequisites ?? [],
      learningObjectives: [`Master the core principles and visual intuition of ${curatedName}.`],
      relatedConcepts: [],
      recommendedSequence: ['Core Intuition', 'Mechanism', 'Worked Example', 'Check & Synthesis'],
    };
  }

  // 4. Subject, Domain & Complexity-Adaptive Step Sizing (5..14 steps, never fixed at 10)
  let subject = 'Interdisciplinary Studies';
  let academicDomain = 'General Academics';
  let complexityScore = 5;

  for (const rule of SUBJECT_RULES) {
    if (rule.keywords.some((kw) => expandedLower.includes(kw))) {
      subject = rule.subject;
      academicDomain = rule.domain;
      complexityScore += rule.complexityBias;
      break;
    }
  }

  const wordCount = expanded.split(/\s+/).filter(Boolean).length;
  const isBroadSystem = /\b(systems|architecture|computing|intelligence|learning|management|engineering|mathematics|mechanics|networks|calculus|programming|biology|chemistry|physics|blockchain)\b/i.test(
    expanded
  );
  if (isBroadSystem) complexityScore += 2;
  if (difficulty === 'advanced') complexityScore += 2;
  if (difficulty === 'beginner') complexityScore -= 1;
  if (wordCount >= 4 && !isBroadSystem) complexityScore -= 1; // Very narrow specific subtopic

  complexityScore = Math.max(2, Math.min(10, complexityScore));

  // Adaptive step count: atomic topics -> 5, standard -> 6-7, broad/advanced systems -> 8-12
  const recommendedStepCount =
    complexityScore <= 3 ? 5 : complexityScore <= 5 ? 6 : complexityScore <= 7 ? 7 : complexityScore <= 9 ? 9 : 11;

  const canonicalName = titleCase(expanded);
  const normalizedSlug = slugifyConcept(expanded);
  const estimatedMinutes = recommendedStepCount * 3 + 3;

  return {
    status: 'ready',
    rawQuery,
    normalizedSlug,
    canonicalName,
    subject,
    academicDomain,
    difficulty,
    complexityScore,
    recommendedStepCount,
    estimatedMinutes,
    prerequisites: [`Foundational ${subject} terminology`],
    learningObjectives: [
      `Explain the core intuition and purpose of ${canonicalName}.`,
      `Trace the internal mechanism of ${canonicalName} step by step.`,
      `Apply ${canonicalName} to a worked example and avoid common misconceptions.`,
    ],
    relatedConcepts: [],
    recommendedSequence: [
      'Real-World Motivation',
      'Core Foundations',
      'Step-by-Step Mechanism',
      'Worked Example',
      'Applications & Misconceptions',
      'Synthesis & Checkpoint',
    ],
  };
}

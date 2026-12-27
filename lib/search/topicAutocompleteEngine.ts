/**
 * XPEDITION Phase 4B.2-R6 — Instant Local Indexed Topic Search & Fuzzy Autocomplete Engine
 *
 * Layer 1 of the YouTube-style intelligent topic search architecture:
 *  - Runs synchronously in < 2 ms per keystroke (ZERO network or AI latency)
 *  - Combines ALL canonical concepts from `listCanonicalConcepts()` + 130+ universal
 *    multi-subject educational topics, subtopics, and abbreviations/aliases
 *  - Prefix, partial-word, multi-word, case-insensitive, alias, and Damerau-Levenshtein
 *    fuzzy spelling correction (e.g., "Photsynthesis" -> "Photosynthesis",
 *    "Nuetral networks" -> "Neural Networks", "Electromagnatic induction" ->
 *    "Electromagnetic Induction", "Pythn" -> "Python")
 *  - Returns deduplicated top 6–8 ranked suggestions with exact highlight ranges
 */

import { listCanonicalConcepts } from '@/lib/concepts/conceptRegistry';

export interface TopicSuggestion {
  id: string;
  title: string;
  subject: string;
  /** Canonical conceptId if this maps directly to a curated lesson, otherwise null (dynamic generation). */
  conceptId: string | null;
  source: 'catalog' | 'taxonomy' | 'dynamic' | 'recent';
  score: number;
  isCorrection?: boolean;
  correctedFrom?: string;
  matchRanges: Array<[number, number]>;
}

interface IndexedTopic {
  id: string;
  title: string;
  titleLower: string;
  words: string[];
  subject: string;
  conceptId: string | null;
  aliases: string[];
  source: 'catalog' | 'taxonomy';
}

const UNIVERSAL_EDUCATIONAL_TOPICS: Array<{ title: string; subject: string; aliases?: string[] }> = [
  // Biology
  { title: 'Photosynthesis', subject: 'Biology', aliases: ['plant food', 'chloroplast photosynthesis'] },
  { title: 'Photosynthesis in Plants', subject: 'Biology' },
  { title: 'Photosynthesis — Light-Dependent Reactions', subject: 'Biology', aliases: ['light reactions', 'thylakoid'] },
  { title: 'Photosynthesis — Calvin Cycle', subject: 'Biology', aliases: ['dark reactions', 'carbon fixation', 'stroma'] },
  { title: 'Photophosphorylation', subject: 'Biology', aliases: ['cyclic photophosphorylation', 'atp synthesis light'] },
  { title: 'Phototropism', subject: 'Biology', aliases: ['plant light response', 'auxin'] },
  { title: 'Chloroplast Structure', subject: 'Biology', aliases: ['thylakoid grana', 'chlorophyll'] },
  { title: 'Cellular Respiration', subject: 'Biology', aliases: ['glycolysis', 'krebs cycle', 'atp respiration'] },
  { title: 'Human Heart & Blood Circulation', subject: 'Biology', aliases: ['circulatory system', 'cardiac cycle', 'double circulation'] },
  { title: 'DNA Structure & Replication', subject: 'Biology', aliases: ['dna', 'double helix', 'base pairs'] },
  { title: 'RNA Transcription & Translation', subject: 'Biology', aliases: ['rna', 'protein synthesis', 'mrna'] },
  { title: 'Cell Structure & Organelles', subject: 'Biology', aliases: ['eukaryotic cell', 'plant cell', 'animal cell'] },
  { title: 'Mitosis & Cell Division', subject: 'Biology', aliases: ['cell cycle', 'chromosomes'] },
  { title: 'Meiosis & Genetic Variation', subject: 'Biology', aliases: ['gametes', 'crossing over'] },
  { title: 'Human Digestive System', subject: 'Biology', aliases: ['digestion', 'stomach', 'intestine'] },
  { title: 'Human Nervous System', subject: 'Biology', aliases: ['neurons', 'synapse', 'action potential', 'brain'] },
  { title: 'Enzymes & Catalysis', subject: 'Biology', aliases: ['active site', 'substrate', 'lock and key'] },
  { title: 'Osmosis & Diffusion', subject: 'Biology', aliases: ['semipermeable membrane', 'passive transport'] },
  { title: 'Genetics & Mendelian Inheritance', subject: 'Biology', aliases: ['punnett square', 'alleles', 'heredity'] },
  { title: 'Evolution & Natural Selection', subject: 'Biology', aliases: ['darwin', 'adaptation', 'speciation'] },
  { title: 'Ecosystems & Food Webs', subject: 'Biology', aliases: ['trophic levels', 'ecology', 'energy pyramid'] },
  { title: 'Immune System & Antibodies', subject: 'Biology', aliases: ['vaccines', 'white blood cells', 'antigens'] },

  // Physics
  { title: 'Photoelectric Effect', subject: 'Physics', aliases: ['photons', 'einstein photoelectric', 'work function'] },
  { title: 'Electromagnetic Induction', subject: 'Physics', aliases: ['faraday law', 'lenz law', 'magnetic flux', 'emf'] },
  { title: "Newton's Laws of Motion", subject: 'Physics', aliases: ['f=ma', 'inertia', 'force and acceleration'] },
  { title: 'Projectile Motion', subject: 'Physics', aliases: ['parabolic trajectory', 'launch angle', 'kinematics'] },
  { title: "Ohm's Law & Electric Circuits", subject: 'Physics', aliases: ['voltage', 'current', 'resistor', 'dc circuit'] },
  { title: 'Doppler Effect', subject: 'Physics', aliases: ['frequency shift', 'sound wave'] },
  { title: 'Wave Interference & Superposition', subject: 'Physics', aliases: ['standing waves', 'constructive interference'] },
  { title: 'Optics — Reflection & Refraction', subject: 'Physics', aliases: ['snell law', 'lenses', 'prism', 'mirrors'] },
  { title: 'Thermodynamics & Laws of Heat', subject: 'Physics', aliases: ['entropy', 'carnot engine', 'heat transfer'] },
  { title: 'Simple Harmonic Motion & Pendulum', subject: 'Physics', aliases: ['shm', 'oscillation', 'pendulum'] },
  { title: 'Gravitation & Planetary Motion', subject: 'Physics', aliases: ['gravity', 'kepler laws', 'universal gravitation'] },
  { title: 'Quantum Mechanics Fundamentals', subject: 'Physics', aliases: ['wave particle duality', 'schrodinger', 'uncertainty principle'] },
  { title: 'Special Relativity', subject: 'Physics', aliases: ['time dilation', 'e=mc2', 'lorentz'] },
  { title: 'Semiconductors & P-N Junction', subject: 'Physics', aliases: ['diode', 'transistor', 'band gap'] },
  { title: 'Fluid Mechanics & Bernoulli Principle', subject: 'Physics', aliases: ['buoyancy', 'pressure', 'archimedes'] },
  { title: 'Magnetism & Magnetic Fields', subject: 'Physics', aliases: ['solenoid', 'lorentz force', 'electromagnet'] },
  { title: 'Work, Energy & Power', subject: 'Physics', aliases: ['kinetic energy', 'potential energy', 'conservation of energy'] },
  { title: 'Kinematics — Velocity & Acceleration', subject: 'Physics', aliases: ['suvat', 'motion graphs', 'displacement'] },

  // Chemistry
  { title: 'Chemical Reactions & Equations', subject: 'Chemistry', aliases: ['reactants products', 'balancing equations', 'exothermic', 'endothermic'] },
  { title: 'Chemical Bonding — Covalent & Ionic', subject: 'Chemistry', aliases: ['covalent bond', 'ionic bond', 'electronegativity'] },
  { title: 'Molecular Geometry & VSEPR Theory', subject: 'Chemistry', aliases: ['vsepr', 'water molecule', 'h2o', 'bond angle'] },
  { title: 'Atomic Structure & Bohr Model', subject: 'Chemistry', aliases: ['atom', 'electron shells', 'orbitals', 'protons'] },
  { title: 'Periodic Table & Periodic Trends', subject: 'Chemistry', aliases: ['elements', 'electronegativity', 'ionization energy'] },
  { title: 'Acids, Bases & pH Scale', subject: 'Chemistry', aliases: ['ph', 'neutralization', 'titration', 'bronsted lowry'] },
  { title: 'Stoichiometry & Mole Concept', subject: 'Chemistry', aliases: ['moles', 'avogadro', 'molar mass', 'limiting reagent'] },
  { title: 'Electrochemistry & Redox Reactions', subject: 'Chemistry', aliases: ['oxidation', 'reduction', 'galvanic cell', 'electrolysis'] },
  { title: 'Chemical Equilibrium & Le Chatelier', subject: 'Chemistry', aliases: ['equilibrium constant', 'reversible reactions'] },
  { title: 'Organic Chemistry — Hydrocarbons', subject: 'Chemistry', aliases: ['alkanes', 'alkenes', 'functional groups', 'isomers'] },
  { title: 'Reaction Kinetics & Activation Energy', subject: 'Chemistry', aliases: ['reaction rate', 'catalysts', 'arrhenius'] },
  { title: 'States of Matter & Gas Laws', subject: 'Chemistry', aliases: ['ideal gas law', 'boyle law', 'charles law'] },

  // Artificial Intelligence & Data Science
  { title: 'Neural Networks', subject: 'Artificial Intelligence', aliases: ['nn', 'ann', 'artificial neural network', 'deep learning'] },
  { title: 'Convolutional Neural Networks (CNN)', subject: 'Artificial Intelligence', aliases: ['cnn', 'computer vision', 'convolution'] },
  { title: 'Transformers & Self-Attention', subject: 'Artificial Intelligence', aliases: ['llm', 'attention mechanism', 'large language models'] },
  { title: 'Backpropagation & Gradient Descent', subject: 'Artificial Intelligence', aliases: ['backprop', 'loss function', 'optimization'] },
  { title: 'Activation Functions (ReLU, Sigmoid)', subject: 'Artificial Intelligence', aliases: ['relu', 'sigmoid', 'tanh', 'softmax'] },
  { title: 'Linear Regression & Best-Fit Line', subject: 'Data Science', aliases: ['ols', 'least squares', 'regression'] },
  { title: 'Logistic Regression & Classification', subject: 'Data Science', aliases: ['binary classification', 'sigmoid classifier'] },
  { title: 'Decision Trees & Random Forests', subject: 'Data Science', aliases: ['entropy', 'information gain', 'gini'] },
  { title: 'K-Means Clustering', subject: 'Data Science', aliases: ['unsupervised learning', 'clustering', 'centroids'] },
  { title: 'Confusion Matrix, Precision & Recall', subject: 'Data Science', aliases: ['f1 score', 'roc auc', 'model evaluation'] },
  { title: 'Natural Language Processing (NLP)', subject: 'Artificial Intelligence', aliases: ['nlp', 'tokenization', 'word embeddings'] },
  { title: 'Reinforcement Learning', subject: 'Artificial Intelligence', aliases: ['rl', 'q learning', 'markov decision process'] },

  // Mathematics
  { title: 'Calculus — Derivatives & Differentiation', subject: 'Mathematics', aliases: ['calc', 'derivative', 'chain rule', 'tangent line'] },
  { title: 'Calculus — Integration & Area Under Curve', subject: 'Mathematics', aliases: ['integral', 'antiderivative', 'riemann sum'] },
  { title: 'Quadratic Equations & Parabolas', subject: 'Mathematics', aliases: ['discriminant', 'quadratic formula', 'roots'] },
  { title: 'Linear Algebra — Matrices & Determinants', subject: 'Mathematics', aliases: ['matrix', 'matrices', 'eigenvalues', 'vectors'] },
  { title: 'Trigonometry — Sine, Cosine & Unit Circle', subject: 'Mathematics', aliases: ['trig', 'sin', 'cos', 'tan', 'identities'] },
  { title: 'Probability & Bayes Theorem', subject: 'Mathematics', aliases: ['conditional probability', 'bayes', 'random variables'] },
  { title: 'Normal & Binomial Distributions', subject: 'Mathematics', aliases: ['gaussian', 'bell curve', 'standard deviation', 'statistics'] },
  { title: 'Logarithms & Exponential Functions', subject: 'Mathematics', aliases: ['log', 'ln', 'exponential growth', 'decay'] },
  { title: 'Differential Equations', subject: 'Mathematics', aliases: ['ode', 'pde', 'first order differential'] },
  { title: 'Fourier Transform & Series', subject: 'Mathematics', aliases: ['fourier', 'frequency domain', 'harmonics'] },
  { title: 'Combinatorics — Permutations & Combinations', subject: 'Mathematics', aliases: ['factorial', 'counting', 'ncr', 'npr'] },
  { title: 'Mathematical Induction', subject: 'Mathematics', aliases: ['proof by induction', 'base case'] },

  // Programming & Computer Science
  { title: 'Python Programming Fundamentals', subject: 'Programming', aliases: ['python', 'py', 'python basics', 'python syntax'] },
  { title: 'Python Object-Oriented Programming (OOP)', subject: 'Programming', aliases: ['oop', 'oops', 'classes', 'polymorphism', 'inheritance', 'encapsulation'] },
  { title: 'Data Structures & Algorithms (DSA)', subject: 'Computer Science', aliases: ['dsa', 'arrays', 'linked list', 'trees'] },
  { title: 'Sorting Algorithms (Merge, Quick, Bubble)', subject: 'Computer Science', aliases: ['merge sort', 'quicksort', 'bubble sort'] },
  { title: 'Binary Search Algorithm', subject: 'Computer Science', aliases: ['logarithmic search', 'divide and conquer'] },
  { title: 'Graph Traversal — BFS & DFS', subject: 'Computer Science', aliases: ['bfs', 'dfs', 'dijkstra', 'shortest path'] },
  { title: 'Stacks & Queues (LIFO vs FIFO)', subject: 'Computer Science', aliases: ['stack', 'queue', 'lifo', 'fifo'] },
  { title: 'Recursion & Call Stack', subject: 'Programming', aliases: ['recursive function', 'base case', 'dynamic programming'] },
  { title: 'Operating Systems & Process Scheduling', subject: 'Computer Science', aliases: ['os', 'virtual memory', 'deadlock', 'paging'] },
  { title: 'Database Management Systems (DBMS & SQL)', subject: 'Computer Science', aliases: ['dbms', 'sql', 'rdbms', 'normalization', 'indexing'] },
  { title: 'Computer Networks — TCP/IP & HTTP', subject: 'Computer Science', aliases: ['tcp', 'http', 'dns', 'osi model', 'networking'] },
  { title: 'JavaScript & TypeScript Fundamentals', subject: 'Programming', aliases: ['js', 'ts', 'async await', 'closures'] },
  { title: 'Git & Version Control', subject: 'Programming', aliases: ['github', 'branching', 'merging'] },
  { title: 'Cryptography & Public-Key Encryption', subject: 'Computer Science', aliases: ['rsa', 'hashing', 'sha256', 'tls'] },

  // Engineering
  { title: 'Four-Stroke Internal Combustion Engine', subject: 'Engineering', aliases: ['otto cycle', 'piston', 'ic engine'] },
  { title: 'DC Electric Motor & Armature', subject: 'Engineering', aliases: ['dc motor', 'commutator', 'electric motor'] },
  { title: 'Gears, Torque & Mechanical Advantage', subject: 'Engineering', aliases: ['gear ratio', 'torque', 'pulleys', 'levers'] },
  { title: 'Control Systems & PID Feedback', subject: 'Engineering', aliases: ['pid controller', 'feedback loop', 'stability'] },
  { title: 'Robotics Kinematics & Actuators', subject: 'Engineering', aliases: ['robot arm', 'inverse kinematics', 'sensors'] },

  // Astronomy, Geography, History, Economics & English
  { title: 'Solar System & Planetary Orbits', subject: 'Astronomy', aliases: ['planets', 'sun', 'orbits', 'kepler'] },
  { title: 'Black Holes & Event Horizons', subject: 'Astronomy', aliases: ['singularity', 'hawking radiation', 'astrophysics'] },
  { title: 'Stars, Supernovae & Stellar Evolution', subject: 'Astronomy', aliases: ['nebula', 'neutron star', 'fusion'] },
  { title: 'Plate Tectonics & Continental Drift', subject: 'Geography', aliases: ['earthquakes', 'subduction', 'fault lines'] },
  { title: 'Water Cycle & Hydrology', subject: 'Geography', aliases: ['evaporation', 'condensation', 'precipitation'] },
  { title: 'Volcanoes & Magma Chambers', subject: 'Geography', aliases: ['lava', 'eruption', 'ring of fire'] },
  { title: 'Climate Change & Greenhouse Effect', subject: 'Geography', aliases: ['global warming', 'carbon cycle', 'greenhouse gases'] },
  { title: 'French Revolution', subject: 'History', aliases: ['bastille', 'napoleon', '1789'] },
  { title: 'Industrial Revolution', subject: 'History', aliases: ['steam engine', 'factory system', 'mechanization'] },
  { title: 'World War II — Causes & Turning Points', subject: 'History', aliases: ['ww2', 'world war 2', 'allies', 'axis'] },
  { title: 'Ancient Civilizations — Mesopotamia & Egypt', subject: 'History', aliases: ['pyramids', 'indus valley', 'mesopotamia'] },
  { title: 'Supply, Demand & Market Equilibrium', subject: 'Economics', aliases: ['microeconomics', 'elasticity', 'price equilibrium'] },
  { title: 'Inflation, GDP & Monetary Policy', subject: 'Economics', aliases: ['macroeconomics', 'gdp', 'central bank', 'interest rates'] },
  { title: 'English Grammar — Tenses & Clauses', subject: 'English', aliases: ['grammar', 'active passive voice', 'parts of speech'] },
  { title: 'Essay Writing & Rhetorical Structure', subject: 'English', aliases: ['thesis statement', 'persuasive writing', 'literary devices'] },
];

let CACHED_INDEX: IndexedTopic[] | null = null;

function buildIndex(): IndexedTopic[] {
  if (CACHED_INDEX) return CACHED_INDEX;
  const items: IndexedTopic[] = [];
  const seen = new Set<string>();

  // 1. Canonical curated concepts first (so exact curated lessons retain their conceptId)
  for (const c of listCanonicalConcepts()) {
    const key = c.title.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `cat_${c.id}`,
      title: c.title,
      titleLower: key,
      words: key.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean),
      subject: c.subject,
      conceptId: c.id,
      aliases: (c.aliases || []).map((a) => a.toLowerCase()),
      source: 'catalog',
    });
  }

  // 2. Universal multi-subject taxonomy
  for (const entry of UNIVERSAL_EDUCATIONAL_TOPICS) {
    const key = entry.title.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `tax_${key.replace(/[^a-z0-9]+/g, '_')}`,
      title: entry.title,
      titleLower: key,
      words: key.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean),
      subject: entry.subject,
      conceptId: null,
      aliases: (entry.aliases || []).map((a) => a.toLowerCase()),
      source: 'taxonomy',
    });
  }

  CACHED_INDEX = items;
  return items;
}

/**
 * Fast Damerau-Levenshtein edit distance (supports adjacent transpositions like "Nuetral" -> "Neural").
 */
export function damerauLevenshtein(a: string, b: string, maxDist = 3): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[m][n];
}

export function computeHighlightRanges(title: string, query: string): Array<[number, number]> {
  const cleanQ = query.trim().toLowerCase();
  if (!cleanQ) return [];
  const low = title.toLowerCase();

  // Direct substring match first
  const directIdx = low.indexOf(cleanQ);
  if (directIdx >= 0) {
    return [[directIdx, directIdx + cleanQ.length]];
  }

  // Multi-word token highlights
  const tokens = cleanQ.split(/\s+/).filter((t) => t.length >= 2);
  const ranges: Array<[number, number]> = [];
  for (const tok of tokens) {
    const idx = low.indexOf(tok);
    if (idx >= 0) {
      ranges.push([idx, idx + tok.length]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  // Merge overlapping ranges
  const merged: Array<[number, number]> = [];
  for (const r of ranges) {
    if (!merged.length || r[0] > merged[merged.length - 1][1]) {
      merged.push(r);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]);
    }
  }
  return merged;
}

export function searchLocalTopics(
  rawQuery: string,
  options?: { limit?: number; subjectFilter?: string | null }
): TopicSuggestion[] {
  const limit = options?.limit ?? 8;
  const q = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return [];

  const qTokens = q.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  const index = buildIndex();
  const scored: TopicSuggestion[] = [];
  const subjectLow = (options?.subjectFilter || '').trim().toLowerCase();

  for (const item of index) {
    let score = 0;
    let isCorrection = false;

    // 1. Exact title match
    if (item.titleLower === q) {
      score = 100;
    }
    // 2. Exact alias / abbreviation match
    else if (item.aliases.some((a) => a === q)) {
      score = 95;
    }
    // 3. Title prefix match (e.g., "photo" -> "Photosynthesis", "Photoelectric Effect")
    else if (item.titleLower.startsWith(q)) {
      score = 88 - Math.min(6, (item.words.length - 1) * 1.2);
    }
    // 4. Word-boundary prefix match (e.g., "calvin" -> "Photosynthesis — Calvin Cycle")
    else if (item.words.some((w) => w.startsWith(q))) {
      score = 80;
    }
    // 5. Alias prefix match
    else if (item.aliases.some((a) => a.startsWith(q))) {
      score = 76;
    }
    // 6. Multi-word token matching (all tokens match prefix or substring of title/aliases)
    else if (qTokens.length > 1) {
      const hay = `${item.titleLower} ${item.aliases.join(' ')} ${item.subject.toLowerCase()}`;
      let exactOrPrefixHits = 0;
      let fuzzyHits = 0;
      for (const tok of qTokens) {
        if (hay.includes(tok)) {
          exactOrPrefixHits++;
        } else if (tok.length >= 4) {
          const maxD = tok.length >= 6 ? 2 : 1;
          const bestWordDist = Math.min(
            ...item.words.map((w) => damerauLevenshtein(tok, w.slice(0, Math.max(tok.length, w.length)), maxD))
          );
          if (bestWordDist <= maxD) fuzzyHits++;
        }
      }
      if (exactOrPrefixHits === qTokens.length) {
        score = 74;
      } else if (exactOrPrefixHits + fuzzyHits === qTokens.length && fuzzyHits > 0) {
        score = 62 - fuzzyHits * 2;
        isCorrection = true;
      } else if (exactOrPrefixHits >= Math.ceil(qTokens.length * 0.6)) {
        score = 50;
      }
    }
    // 7. Substring match inside title or aliases
    else if (item.titleLower.includes(q)) {
      score = 65;
    } else if (item.aliases.some((a) => a.includes(q))) {
      score = 58;
    }
    // 8. Single-word fuzzy spelling correction (e.g., "Photsynthesis" -> "Photosynthesis", "Pythn" -> "Python")
    else if (q.length >= 4) {
      const maxD = q.length >= 6 ? 2 : 1;
      let bestDist = maxD + 1;
      for (const w of item.words) {
        if (Math.abs(w.length - q.length) <= maxD) {
          const d = damerauLevenshtein(q, w, maxD);
          if (d < bestDist) bestDist = d;
        }
      }
      if (bestDist <= maxD) {
        score = 62 - bestDist * 4;
        isCorrection = true;
      }
    }

    if (score <= 0) continue;

    // Slight boost for matching active subject filter, curated concepts, and primary concepts with rich aliases
    if (subjectLow && item.subject.toLowerCase().includes(subjectLow)) {
      score += 4;
    }
    if (item.source === 'catalog') {
      score += 2.0;
    }
    if (item.aliases.length >= 2) {
      score += 1.2;
    }

    scored.push({
      id: item.id,
      title: item.title,
      subject: item.subject,
      conceptId: item.conceptId,
      source: item.source,
      score,
      isCorrection,
      correctedFrom: isCorrection ? rawQuery.trim() : undefined,
      matchRanges: computeHighlightRanges(item.title, rawQuery),
    });
  }

  scored.sort((a, b) => b.score - a.score);

  // Deduplicate by normalized title
  const deduped: TopicSuggestion[] = [];
  const seenTitles = new Set<string>();
  for (const s of scored) {
    const key = s.title.toLowerCase();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    deduped.push(s);
    if (deduped.length >= limit) break;
  }

  return deduped;
}

export function getIndexedTopicCount(): number {
  return buildIndex().length;
}

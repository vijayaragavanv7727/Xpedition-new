/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.4: Semantic Educational Query Planner
 *
 * Deterministically generates bounded (1–3) targeted, subject-aware, PII-scrubbed
 * multimedia search queries per lesson step — ZERO unnecessary LLM API calls.
 *
 * Privacy Invariant: NEVER includes student names, emails, userIds, or private
 * chat history in any external multimedia provider query.
 */

import { scrubPii } from '../../../security/piiScrubber';
import { isGenericLessonHeading } from '../../../classroom/semanticConceptResolver';
import type { MultimediaIntentDecision, MultimediaIntentInput } from './multimediaTypes';

const SCIENTIFIC_SYNONYM_MAP: Readonly<Record<string, string[]>> = Object.freeze({
  'electromagnetic induction': ['Faraday electromagnetic induction', 'magnetic flux solenoid coil', 'Faraday law experiment'],
  'doppler effect': ['Doppler effect wave diagram', 'Doppler shift sound wave'],
  'projectile motion': ['projectile motion trajectory diagram', 'parabolic trajectory physics'],
  'photosynthesis': ['Photosynthesis diagram', 'Chloroplast diagram', 'Calvin cycle diagram', 'Thylakoid light reaction', 'Plant stomata'],
  'chloroplast': ['Chloroplast diagram', 'Thylakoid stroma chloroplast', 'Photosynthesis diagram'],
  'human heart': ['Human heart diagram', 'Heart anatomy chambers', 'Circulatory system diagram'],
  'blood circulation': ['Circulatory system diagram', 'Human heart diagram', 'Pulmonary systemic circulation'],
  'cell division': ['Mitosis stages diagram', 'Cell cycle mitosis'],
  'cell structure': ['Plant cell diagram', 'Eukaryotic cell organelles'],
  'digestive system': ['Human digestive system diagram', 'Gastrointestinal tract anatomy'],
  'chemical bonding': ['Covalent bond diagram', 'Ionic bond diagram', 'Molecular geometry VSEPR'],
  'chemical reaction': ['Chemical reaction diagram', 'Activation energy reaction diagram', 'Reactants products chemistry'],
  'acids and bases': ['pH scale acids bases diagram', 'Acid base neutralization diagram'],
  'molecular geometry': ['Water molecule geometry', 'VSEPR molecular geometry', 'Covalent bond diagram'],
  'atomic structure': ['Bohr atom model diagram', 'Atomic structure electron shell'],
  'periodic table': ['Periodic table of elements', 'Periodic table groups'],
  'cellular respiration': ['Cellular respiration diagram', 'Mitochondria ATP respiration'],
  'enzymes': ['Enzyme substrate lock and key diagram', 'Enzyme catalysis activation energy'],
  'osmosis': ['Osmosis semipermeable membrane diagram', 'Diffusion osmosis cell'],
  'recursion': ['Recursion call stack diagram', 'Recursive tree algorithm'],
  'supply and demand': ['Supply and demand curve diagram', 'Market equilibrium economics'],
  'french revolution': ['French Revolution historical illustration', 'Storming of the Bastille'],
  'industrial revolution': ['Industrial Revolution steam engine', 'Industrial Revolution factory'],
  'volcano': ['Volcano cross section diagram', 'Magma chamber volcano'],
  'ecosystem': ['Ecosystem food web diagram', 'Energy pyramid trophic levels'],
  'internal combustion engine': ['Four stroke engine diagram', 'Otto cycle piston'],
  'solar system': ['Solar system planets NASA', 'Planetary orbits diagram'],
  'black hole': ['Black hole NASA', 'Accretion disk astrophysics'],
  'plate tectonics': ['Plate tectonics diagram', 'Subduction continental drift'],
  'water cycle': ['Water cycle diagram', 'Hydrologic cycle evaporation'],
  'dna': ['DNA double helix diagram', 'DNA replication fork'],
  'neural networks': ['Artificial neural network diagram', 'Perceptron neural network'],
  'operating systems': ['Operating system architecture diagram', 'CPU process scheduling'],
  'sorting algorithms': ['Sorting algorithm visualization', 'Merge sort diagram'],
  'electrical circuits': ['Electric circuit diagram', 'Ohm law resistor circuit'],
  'newton': ['Newtons laws of motion diagram', 'Free body force diagram'],
  'optics': ['Light refraction prism diagram', 'Convex lens ray diagram'],
  'wave motion': ['Transverse longitudinal wave diagram', 'Wave interference diagram'],
  'robotics': ['Robotic arm kinematics diagram', 'Actuator mechanism'],
  'thermodynamics': ['Carnot heat engine diagram', 'Thermodynamic cycle'],
});

const TAMIL_TO_ENGLISH_SCIENTIFIC: Array<[RegExp, string]> = [
  [/ஒளிச்சேர்க்கை/gu, 'photosynthesis chloroplast diagram'],
  [/மின்காந்த\s*தூண்டல்|மின்காந்தம்/gu, 'electromagnetic induction Faraday coil'],
  [/நியூட்டன்.*இயக்க|இயக்க\s*விதி/gu, 'Newtons laws of motion physics'],
  [/இரத்த\s*சுழற்சி|இதயம்/gu, 'human heart blood circulation anatomy'],
  [/வேதி\s*பிணைப்பு|மூலக்கூறு/gu, 'chemical bonding molecular structure'],
  [/சூரிய\s*குடும்பம்|சூரிய\s*மண்டலம்/gu, 'solar system planets NASA'],
  [/செல்\s*பகுப்பு/gu, 'mitosis cell division biology'],
  [/கணிதம்|வகைக்கெழு/gu, 'calculus derivative graph'],
];

const STOP_WORDS = new Set([
  'explain', 'what', 'is', 'are', 'how', 'does', 'do', 'the', 'a', 'an', 'of', 'in', 'on', 'to',
  'for', 'with', 'about', 'understand', 'learn', 'introduction', 'overview', 'step', 'module',
  'lesson', 'basics', 'guide', 'please', 'teach', 'me', 'my',
]);

export function sanitizeSearchQuery(raw: string, maxLen = 88): string {
  const noPii = scrubPii(String(raw || ''), 200);
  // Strip any leftover email-like or student-ID markers defensively
  const stripped = noPii
    .replace(/\buser_[a-z0-9_-]+\b/gi, '')
    .replace(/\bstudent\s+id\s*\S+/gi, '')
    .replace(/[<>"'`\\;|{}[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.slice(0, maxLen).trim();
}

export interface PlannedMultimediaQueries {
  primaryQuery: string;
  queries: string[];
  /** Concise 2-4 word visual search queries optimized for Wikimedia Commons, Openverse & NASA. */
  imageQueries: string[];
  queryTokens: string[];
  sanitizedPiiFree: true;
}

export function planStepMultimediaQueries(
  input: MultimediaIntentInput,
  intent: MultimediaIntentDecision
): PlannedMultimediaQueries {
  let baseConcept = sanitizeSearchQuery(input.conceptName, 64);
  const rawStep = sanitizeSearchQuery(input.stepTitle, 56);
  const cleanSubject = sanitizeSearchQuery(input.subject, 32);

  // Translate Tamil scientific anchors cleanly so global OER libraries retrieve accurate science media
  if (intent.language === 'tamil') {
    for (const [re, en] of TAMIL_TO_ENGLISH_SCIENTIFIC) {
      if (re.test(input.conceptName) || re.test(input.stepTitle)) {
        baseConcept = en;
        break;
      }
    }
  }

  const normalizedConceptKey = baseConcept.toLowerCase();
  const candidates: string[] = [];

  const pushUnique = (q: string) => {
    const clean = sanitizeSearchQuery(q, 88);
    if (clean.length < 3) return;
    const key = clean.toLowerCase();
    if (!candidates.some((c) => c.toLowerCase() === key)) {
      candidates.push(clean);
    }
  };

  // 1. Targeted step + concept query (NEVER use generic headings like Overview, Introduction, Part 1, Summary!)
  const stepDistinct =
    Boolean(rawStep) &&
    !isGenericLessonHeading(rawStep) &&
    !rawStep.toLowerCase().includes(normalizedConceptKey);

  const modalityHint =
    intent.primaryMediaType === 'experiment_video'
      ? 'experiment demonstration'
      : intent.primaryMediaType === 'gif_animation'
      ? 'animation diagram'
      : intent.primaryMediaType === 'procedural_3d'
      ? 'structure diagram'
      : intent.primaryMediaType === 'static_image'
      ? ''
      : 'diagram';

  if (stepDistinct) {
    pushUnique(`${baseConcept} ${rawStep}`);
  }

  // 2. Concept + subject / modality educational query
  const conceptWithHint = modalityHint ? `${baseConcept} ${modalityHint}` : `${baseConcept} ${cleanSubject}`;
  pushUnique(conceptWithHint);

  // 3. Scientific synonym expansion (bounded to 1 additional high-signal query)
  for (const [key, syns] of Object.entries(SCIENTIFIC_SYNONYM_MAP)) {
    if (normalizedConceptKey.includes(key) || rawStep.toLowerCase().includes(key)) {
      if (syns[0]) pushUnique(syns[0]);
      break;
    }
  }

  // Fallback bare concept query if still empty
  if (candidates.length === 0 && baseConcept) {
    pushUnique(baseConcept);
  }

  const boundedQueries = candidates.slice(0, 3);

  // Build concise 2-4 word image queries for strict indexers (Wikimedia Commons, Openverse, NASA)
  const imageCandidates: string[] = [];
  const pushImg = (q: string) => {
    const clean = sanitizeSearchQuery(q, 52);
    if (clean.length < 3) return;
    if (!imageCandidates.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      imageCandidates.push(clean);
    }
  };

  // Match concept-specific multi-stage visual storytelling queries first
  for (const [key, syns] of Object.entries(SCIENTIFIC_SYNONYM_MAP)) {
    if (normalizedConceptKey.includes(key) || rawStep.toLowerCase().includes(key)) {
      for (const s of syns.slice(0, 3)) pushImg(s);
      break;
    }
  }
  const shortConcept = baseConcept
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w.toLowerCase()))
    .slice(0, 3)
    .join(' ');
  if (shortConcept) {
    pushImg(`${shortConcept} diagram`);
    pushImg(shortConcept);
  }
  const imageQueries = imageCandidates.slice(0, 4);

  const tokenSource = `${baseConcept} ${stepDistinct ? rawStep : ''} ${cleanSubject}`.toLowerCase();
  const queryTokens = Array.from(
    new Set(
      tokenSource
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    )
  ).slice(0, 12);

  return {
    primaryQuery: boundedQueries[0] || baseConcept || 'science education',
    queries: boundedQueries,
    imageQueries: imageQueries.length > 0 ? imageQueries : [boundedQueries[0] || baseConcept || 'science diagram'],
    queryTokens,
    sanitizedPiiFree: true,
  };
}

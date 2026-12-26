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
import type { MultimediaIntentDecision, MultimediaIntentInput } from './multimediaTypes';

const SCIENTIFIC_SYNONYM_MAP: Readonly<Record<string, string[]>> = Object.freeze({
  'electromagnetic induction': ['Faraday law magnet coil experiment', 'magnetic flux induced current'],
  'doppler effect': ['Doppler shift wave frequency animation', 'sound wave moving source'],
  'projectile motion': ['parabolic trajectory launch angle', 'kinematics projectile'],
  'photosynthesis': ['chloroplast light reaction Calvin cycle', 'plant photosynthesis diagram'],
  'blood circulation': ['human heart pulmonary systemic circulation', 'cardiac cycle blood flow'],
  'cell division': ['mitosis stages chromosomes microscopy', 'cell cycle division'],
  'chemical bonding': ['covalent ionic molecular geometry', 'VSEPR molecule structure'],
  'internal combustion engine': ['four stroke engine piston cycle animation', 'Otto cycle diagram'],
  'solar system': ['planets solar system NASA', 'planetary orbits astronomy'],
  'black hole': ['black hole accretion disk NASA', 'event horizon astrophysics'],
  'plate tectonics': ['subduction fault continental drift diagram', 'tectonic plates earth'],
  'water cycle': ['hydrologic cycle evaporation condensation diagram'],
  'dna replication': ['DNA double helix replication fork', 'nucleotides base pairs'],
  'neural networks': ['artificial neural network layers diagram', 'perceptron forward propagation'],
  'operating systems': ['OS process scheduling virtual memory diagram'],
  'sorting algorithms': ['sorting algorithm comparison visualization'],
  'electrical circuits': ['electric circuit Ohm law resistor schematic'],
  'robotics': ['robotic arm kinematics actuator engineering'],
  'optics': ['light refraction prism lens ray diagram'],
  'thermodynamics': ['Carnot heat engine entropy cycle diagram'],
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

  // 1. Targeted step + concept query (when step adds meaningful focus beyond concept name)
  const stepDistinct =
    rawStep &&
    !rawStep.toLowerCase().includes(normalizedConceptKey) &&
    !/^(overview|introduction|summary|recap|quiz|assessment|checkpoint)$/i.test(rawStep);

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
    queryTokens,
    sanitizedPiiFree: true,
  };
}

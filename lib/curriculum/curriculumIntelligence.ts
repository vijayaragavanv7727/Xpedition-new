/**
 * XPEDITION Phase 7B.6 — Flexible Curriculum Intelligence Engine
 *
 * Maps structured educational tracks (School, Higher Secondary, Engineering,
 * AI & Data Science, Programming, Mathematics, Physics, Chemistry, Biology,
 * Competitive Exams) into Subjects -> Units -> Chapters -> Topics -> Outcomes.
 *
 * Strict integrity disclosure: XPEDITION curriculum mappings are structured
 * study frameworks — NOT official institutional accreditation or exhaustive
 * board syllabi unless mapped from a student's own uploaded syllabus document.
 */

export type CurriculumTrackId =
  | 'school_foundation'
  | 'higher_secondary_stem'
  | 'engineering_core'
  | 'ai_data_science'
  | 'programming_cs'
  | 'mathematics'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'competitive_exams';

export interface CurriculumTopicNode {
  conceptSlug: string;
  title: string;
  learningOutcomes: string[];
  estimatedMinutes: number;
}

export interface CurriculumChapter {
  id: string;
  title: string;
  topics: CurriculumTopicNode[];
}

export interface CurriculumUnit {
  id: string;
  unitNumber: number;
  title: string;
  chapters: CurriculumChapter[];
}

export interface CurriculumTrack {
  id: CurriculumTrackId;
  name: string;
  level: string;
  subjectArea: string;
  units: CurriculumUnit[];
  accreditationDisclosure: string;
}

const DISCLOSURE =
  'Structured study map for self-paced learning. Not an officially accredited board/university syllabus; upload your official syllabus PDF for custom alignment.';

export const CURRICULUM_TRACKS: readonly CurriculumTrack[] = Object.freeze([
  {
    id: 'school_foundation',
    name: 'School STEM & Literacy Foundation',
    level: 'Grades 6–10',
    subjectArea: 'Multi-Subject',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'sf_u1',
        unitNumber: 1,
        title: 'Foundations of Science & Algebra',
        chapters: [
          {
            id: 'sf_c1',
            title: 'Matter, Life & Equations',
            topics: [
              { conceptSlug: 'algebra_basics', title: 'Linear Equations', learningOutcomes: ['Isolate variables accurately'], estimatedMinutes: 10 },
              { conceptSlug: 'photosynthesis', title: 'Photosynthesis in Plants', learningOutcomes: ['Explain light and Calvin cycle stages'], estimatedMinutes: 12 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'higher_secondary_stem',
    name: 'Higher Secondary Physics, Chemistry & Calculus',
    level: 'Grades 11–12',
    subjectArea: 'STEM',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'hs_u1',
        unitNumber: 1,
        title: 'Mechanics, Electromagnetism & Derivatives',
        chapters: [
          {
            id: 'hs_c1',
            title: 'Motion & Rates of Change',
            topics: [
              { conceptSlug: 'kinematics_motion', title: 'Kinematics & Motion', learningOutcomes: ['Apply velocity and acceleration equations'], estimatedMinutes: 12 },
              { conceptSlug: 'calculus_derivatives', title: 'Derivatives & Rate of Change', learningOutcomes: ['Differentiate polynomial functions'], estimatedMinutes: 15 },
              { conceptSlug: 'electromagnetic_induction', title: 'Electromagnetic Induction', learningOutcomes: ['Apply Faraday and Lenz laws'], estimatedMinutes: 14 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'engineering_core',
    name: 'Engineering Core Fundamentals',
    level: 'Undergraduate Engineering',
    subjectArea: 'Engineering',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'eng_u1',
        unitNumber: 1,
        title: 'Systems, Fluids & Electromechanical Design',
        chapters: [
          {
            id: 'eng_c1',
            title: 'Energy & Control Foundations',
            topics: [
              { conceptSlug: 'electromagnetic_induction', title: 'Generators & Transformers', learningOutcomes: ['Relate magnetic flux change to induced EMF'], estimatedMinutes: 15 },
              { conceptSlug: 'fluid_mechanics', title: 'Fluid Mechanics & Pressure', learningOutcomes: ['Apply continuity and Bernoulli principles'], estimatedMinutes: 15 },
              { conceptSlug: 'robotics_basics', title: 'Robotics & Actuators', learningOutcomes: ['Connect sensors, controllers, and actuators'], estimatedMinutes: 15 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ai_data_science',
    name: 'Artificial Intelligence & Data Science',
    level: 'Undergraduate / Applied',
    subjectArea: 'AI & DS',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'ai_u1',
        unitNumber: 1,
        title: 'Probability, Regression & Neural Networks',
        chapters: [
          {
            id: 'ai_c1',
            title: 'Statistical & Deep Learning Core',
            topics: [
              { conceptSlug: 'probability_basics', title: 'Probability & Bayes Rule', learningOutcomes: ['Compute conditional probabilities'], estimatedMinutes: 12 },
              { conceptSlug: 'linear_regression', title: 'Linear Regression', learningOutcomes: ['Minimize squared residuals'], estimatedMinutes: 14 },
              { conceptSlug: 'neural_network_basics', title: 'Neural Networks & Backpropagation', learningOutcomes: ['Trace forward pass, loss, and gradients'], estimatedMinutes: 18 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'programming_cs',
    name: 'Programming & Computer Science',
    level: 'Beginner to Intermediate',
    subjectArea: 'Computer Science',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'cs_u1',
        unitNumber: 1,
        title: 'Python, OOP & Data Structures',
        chapters: [
          {
            id: 'cs_c1',
            title: 'Control Flow to Hash Tables',
            topics: [
              { conceptSlug: 'python_variables', title: 'Python Variables & Types', learningOutcomes: ['Distinguish assignment from equality'], estimatedMinutes: 10 },
              { conceptSlug: 'python_loops', title: 'Iteration & Accumulation', learningOutcomes: ['Write bug-free loop accumulators'], estimatedMinutes: 12 },
              { conceptSlug: 'polymorphism', title: 'OOP & Polymorphism', learningOutcomes: ['Design extensible interfaces'], estimatedMinutes: 14 },
              { conceptSlug: 'hash_tables', title: 'Hash Tables & Complexity', learningOutcomes: ['Analyze average vs worst-case lookup'], estimatedMinutes: 14 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'mathematics',
    name: 'Core Mathematics Pathway',
    level: 'Multi-Level',
    subjectArea: 'Mathematics',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'm_u1',
        unitNumber: 1,
        title: 'Algebra, Quadratics & Calculus',
        chapters: [
          {
            id: 'm_c1',
            title: 'Functions to Integration',
            topics: [
              { conceptSlug: 'algebra_basics', title: 'Linear Equations', learningOutcomes: ['Solve single-variable linear equations'], estimatedMinutes: 10 },
              { conceptSlug: 'quadratic_equation', title: 'Quadratic Equations', learningOutcomes: ['Compute discriminant and roots'], estimatedMinutes: 12 },
              { conceptSlug: 'calculus_derivatives', title: 'Derivatives', learningOutcomes: ['Compute instantaneous rates of change'], estimatedMinutes: 15 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'physics',
    name: 'Physics Mastery Track',
    level: 'Multi-Level',
    subjectArea: 'Physics',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'p_u1',
        unitNumber: 1,
        title: 'Kinematics, Projectiles & Electromagnetism',
        chapters: [
          {
            id: 'p_c1',
            title: 'Classical Mechanics & Fields',
            topics: [
              { conceptSlug: 'kinematics_motion', title: 'Kinematics', learningOutcomes: ['Distinguish velocity and acceleration'], estimatedMinutes: 12 },
              { conceptSlug: 'projectile_motion', title: 'Projectile Motion', learningOutcomes: ['Decompose horizontal and vertical motion'], estimatedMinutes: 14 },
              { conceptSlug: 'electromagnetic_induction', title: 'Electromagnetic Induction', learningOutcomes: ['Explain induced current from changing flux'], estimatedMinutes: 14 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'chemistry',
    name: 'Chemistry Mastery Track',
    level: 'Multi-Level',
    subjectArea: 'Chemistry',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'ch_u1',
        unitNumber: 1,
        title: 'Periodicity, Bonding & Stoichiometry',
        chapters: [
          {
            id: 'ch_c1',
            title: 'Atomic Structure & Reactions',
            topics: [
              { conceptSlug: 'periodic_table', title: 'Periodic Trends', learningOutcomes: ['Predict atomic radius and electronegativity'], estimatedMinutes: 12 },
              { conceptSlug: 'chemical_bonding', title: 'Chemical Bonding & Geometry', learningOutcomes: ['Predict molecular geometry using VSEPR'], estimatedMinutes: 14 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'biology',
    name: 'Biology & Life Sciences Track',
    level: 'Multi-Level',
    subjectArea: 'Biology',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'b_u1',
        unitNumber: 1,
        title: 'Cellular Bioenergetics & Human Physiology',
        chapters: [
          {
            id: 'b_c1',
            title: 'Energy & Circulation',
            topics: [
              { conceptSlug: 'photosynthesis', title: 'Photosynthesis', learningOutcomes: ['Trace light reactions and Calvin cycle'], estimatedMinutes: 12 },
              { conceptSlug: 'human_heart_circulation', title: 'Human Heart & Blood Circulation', learningOutcomes: ['Trace pulmonary and systemic loops'], estimatedMinutes: 14 },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'competitive_exams',
    name: 'Competitive & Entrance Exam Preparation',
    level: 'GATE / JEE / University Prep',
    subjectArea: 'Exam Prep',
    accreditationDisclosure: DISCLOSURE,
    units: [
      {
        id: 'ce_u1',
        unitNumber: 1,
        title: 'High-Yield Quantitative & Core CS/STEM',
        chapters: [
          {
            id: 'ce_c1',
            title: 'Timed Problem Solving & PYQ Mastery',
            topics: [
              { conceptSlug: 'probability_basics', title: 'Probability & Combinatorics', learningOutcomes: ['Solve Bayes and counting problems accurately'], estimatedMinutes: 15 },
              { conceptSlug: 'calculus_derivatives', title: 'Calculus Applications', learningOutcomes: ['Optimize functions using derivatives'], estimatedMinutes: 15 },
              { conceptSlug: 'hash_tables', title: 'Algorithms & Data Structures', learningOutcomes: ['Analyze time and space complexity'], estimatedMinutes: 15 },
            ],
          },
        ],
      },
    ],
  },
]);

export function getCurriculumTrack(id: CurriculumTrackId): CurriculumTrack | undefined {
  return CURRICULUM_TRACKS.find((t) => t.id === id);
}

/**
 * Parses a student-pasted syllabus text into structured units and topics.
 */
export function parseCustomSyllabusOutline(rawText: string): Array<{ unit: string; topics: string[] }> {
  const lines = (rawText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const units: Array<{ unit: string; topics: string[] }> = [];
  let current = { unit: 'Unit 1: General Topics', topics: [] as string[] };

  for (const line of lines) {
    if (/^(?:unit|module|chapter)\s*[\dIVX]+/i.test(line)) {
      if (current.topics.length > 0) units.push(current);
      current = { unit: line.slice(0, 100), topics: [] };
    } else {
      const splitTopics = line
        .split(/[;,•]/)
        .map((t) => t.replace(/^[-*\d.)\s]+/, '').trim())
        .filter((t) => t.length >= 3);
      current.topics.push(...splitTopics);
    }
  }
  if (current.topics.length > 0) units.push(current);
  return units;
}

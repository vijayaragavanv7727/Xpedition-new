/**
 * XPEDITION Phase 7B.9 — Knowledge-to-Reality Engine Foundation
 *
 * Defines the verified progression pipeline connecting academic learning to
 * future real-time 3D World functional buildings (Phase 7F) and Passport evidence:
 *
 *   Academic Concept -> Lesson -> Assessment -> Verified Mastery
 *     -> Practical Experiment -> World Application -> Passport Evidence
 *
 * Strict integrity rule:
 * - NEVER unlocks a World application from fabricated mastery, passive clicks,
 *   or unverified practical completion.
 * - Requires BOTH verified BKT mastery (>= minMastery, verifiedAttempts >= 3)
 *   AND verified practical experiment completion.
 */

import type { ConceptMasteryRecord } from './types';

export interface KnowledgeToRealityMapping {
  id: string;
  conceptSlug: string;
  academicConcept: string;
  subject: string;
  lessonRoute: string;
  practicalExperimentId: string;
  practicalExperimentTitle: string;
  worldApplicationId: string;
  worldApplicationTitle: string;
  passportCredentialTitle: string;
  minVerifiedMastery: number;
  minVerifiedAttempts: number;
  /** Phase 7F will activate 3D functional building integration */
  worldIntegrationPhase: 'phase_7f_planned';
}

export interface KnowledgeToRealityEvaluation {
  mapping: KnowledgeToRealityMapping;
  lessonCompleted: boolean;
  assessmentMasteryVerified: boolean;
  practicalExperimentVerified: boolean;
  worldApplicationEligible: boolean;
  passportEvidenceReady: boolean;
  blockingReasons: string[];
}

export const KNOWLEDGE_TO_REALITY_MAPPINGS: readonly KnowledgeToRealityMapping[] = Object.freeze([
  {
    id: 'k2r_photosynthesis_greenhouse',
    conceptSlug: 'photosynthesis',
    academicConcept: 'Photosynthesis',
    subject: 'Biology',
    lessonRoute: '/class/photosynthesis',
    practicalExperimentId: 'lab_photosynthesis_light_co2',
    practicalExperimentTitle: 'Light Intensity & CO2 Oxygen-Yield Virtual Lab',
    worldApplicationId: 'world_greenhouse',
    worldApplicationTitle: 'Botanical Greenhouse',
    passportCredentialTitle: 'Bioenergetics & Greenhouse Systems Verified',
    minVerifiedMastery: 0.78,
    minVerifiedAttempts: 3,
    worldIntegrationPhase: 'phase_7f_planned',
  },
  {
    id: 'k2r_em_induction_power_station',
    conceptSlug: 'electromagnetic_induction',
    academicConcept: 'Electromagnetic Induction',
    subject: 'Physics',
    lessonRoute: '/class/electromagnetic_induction',
    practicalExperimentId: 'lab_faraday_coil_generator',
    practicalExperimentTitle: 'Faraday Coil & AC Generator Virtual Lab',
    worldApplicationId: 'world_power_station',
    worldApplicationTitle: 'Hydroelectric Power Station',
    passportCredentialTitle: 'Electromagnetic Power Generation Verified',
    minVerifiedMastery: 0.78,
    minVerifiedAttempts: 3,
    worldIntegrationPhase: 'phase_7f_planned',
  },
  {
    id: 'k2r_fluid_mechanics_water_distribution',
    conceptSlug: 'fluid_mechanics',
    academicConcept: 'Fluid Mechanics',
    subject: 'Engineering',
    lessonRoute: '/class/fluid_mechanics',
    practicalExperimentId: 'lab_bernoulli_pipe_network',
    practicalExperimentTitle: 'Bernoulli Pressure & Pipe Network Simulation',
    worldApplicationId: 'world_water_distribution',
    worldApplicationTitle: 'Aqueduct & Water Distribution System',
    passportCredentialTitle: 'Applied Fluid Distribution Verified',
    minVerifiedMastery: 0.78,
    minVerifiedAttempts: 3,
    worldIntegrationPhase: 'phase_7f_planned',
  },
  {
    id: 'k2r_robotics_automated_manufacturing',
    conceptSlug: 'robotics_basics',
    academicConcept: 'Robotics',
    subject: 'Engineering',
    lessonRoute: '/class/robotics_basics',
    practicalExperimentId: 'lab_pid_robotic_arm',
    practicalExperimentTitle: 'Sensor-Actuator Feedback & Robotic Arm Lab',
    worldApplicationId: 'world_automated_manufacturing',
    worldApplicationTitle: 'Automated Manufacturing Workshop',
    passportCredentialTitle: 'Robotics & Automation Control Verified',
    minVerifiedMastery: 0.80,
    minVerifiedAttempts: 3,
    worldIntegrationPhase: 'phase_7f_planned',
  },
  {
    id: 'k2r_astronomy_observatory',
    conceptSlug: 'astronomy_orbits',
    academicConcept: 'Astronomy',
    subject: 'Physics',
    lessonRoute: '/class/astronomy_orbits',
    practicalExperimentId: 'lab_kepler_orbital_mechanics',
    practicalExperimentTitle: 'Keplerian Orbital Mechanics & Telescope Lab',
    worldApplicationId: 'world_observatory',
    worldApplicationTitle: 'Celestial Observatory',
    passportCredentialTitle: 'Observational Astronomy & Orbits Verified',
    minVerifiedMastery: 0.78,
    minVerifiedAttempts: 3,
    worldIntegrationPhase: 'phase_7f_planned',
  },
  {
    id: 'k2r_ai_research_center',
    conceptSlug: 'neural_network_basics',
    academicConcept: 'Artificial Intelligence',
    subject: 'Artificial Intelligence',
    lessonRoute: '/class/neural_network_basics',
    practicalExperimentId: 'lab_neural_backprop_trainer',
    practicalExperimentTitle: 'Neural Network Backpropagation & Generalization Lab',
    worldApplicationId: 'world_ai_research_center',
    worldApplicationTitle: 'Intelligent Research Center',
    passportCredentialTitle: 'Foundations of Artificial Intelligence Verified',
    minVerifiedMastery: 0.80,
    minVerifiedAttempts: 3,
    worldIntegrationPhase: 'phase_7f_planned',
  },
]);

/**
 * Evaluates whether a learner legitimately satisfies every verified gate in the
 * Knowledge-to-Reality chain. Never unlocks from unverified or fabricated inputs.
 */
export function evaluateKnowledgeToRealityGate(params: {
  mapping: KnowledgeToRealityMapping;
  masteryRecord?: ConceptMasteryRecord | null;
  lessonCompleted: boolean;
  verifiedPracticalExperimentIds: string[];
}): KnowledgeToRealityEvaluation {
  const { mapping, masteryRecord, lessonCompleted, verifiedPracticalExperimentIds } = params;
  const blockingReasons: string[] = [];

  if (!lessonCompleted) {
    blockingReasons.push(`Complete the ${mapping.academicConcept} interactive classroom lesson.`);
  }

  const assessmentMasteryVerified = Boolean(
    masteryRecord &&
      masteryRecord.verifiedAttempts >= mapping.minVerifiedAttempts &&
      masteryRecord.pMastery >= mapping.minVerifiedMastery &&
      masteryRecord.evidenceConfidence >= 0.55
  );

  if (!assessmentMasteryVerified) {
    const pct = masteryRecord ? Math.round(masteryRecord.pMastery * 100) : 0;
    blockingReasons.push(
      `Achieve verified mastery >= ${Math.round(mapping.minVerifiedMastery * 100)}% with at least ${mapping.minVerifiedAttempts} verified assessment items (current: ${pct}%, attempts: ${masteryRecord?.verifiedAttempts ?? 0}).`
    );
  }

  const practicalExperimentVerified = verifiedPracticalExperimentIds.includes(
    mapping.practicalExperimentId
  );
  if (!practicalExperimentVerified) {
    blockingReasons.push(`Complete verified practical experiment: ${mapping.practicalExperimentTitle}.`);
  }

  const worldApplicationEligible =
    lessonCompleted && assessmentMasteryVerified && practicalExperimentVerified;

  return {
    mapping,
    lessonCompleted,
    assessmentMasteryVerified,
    practicalExperimentVerified,
    worldApplicationEligible,
    passportEvidenceReady: worldApplicationEligible,
    blockingReasons,
  };
}

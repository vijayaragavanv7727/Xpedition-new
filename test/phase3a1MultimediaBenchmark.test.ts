/**
 * XPEDITION Phase 3A.1 — Milestone 3A.1.12 & 3A.1.14:
 * 60-Concept Universal Educational Multimedia Benchmark, Security Audit & Live Provider Verification
 *
 * Strictly separates:
 *   1. Deterministic / Fixture Benchmark across 62 distinct concepts (all 12 subjects +
 *      Tamil/English + unseen + ambiguous + abstract + limited-resource + unsupported)
 *   2. Real Live External Provider Verification against credential-free public APIs
 *      (Wikimedia Commons, NASA Image & Video Library, Openverse) — NEVER fabricates live results
 *   3. Security, SSRF, PII, Quota, Circuit Breaker, Buddy Coordination, Adaptive Routing & Phase 3A.2 Interface Tests
 *
 * Writes machine-readable results to `test/artifacts/phase3a1/benchmark_report.json`.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  BUDDY_MULTIMEDIA_EVENT,
  notifyMultimediaPlaybackState,
} from '../lib/audio/buddySpeechController';
import { AdaptiveLearningService } from '../lib/adaptive/adaptiveService';
import { ConceptKnowledgeGraph } from '../lib/adaptive/knowledgeGraph';
import { LearningEvidenceStore } from '../lib/adaptive/learningEvidence';
import { MisconceptionTracker } from '../lib/adaptive/misconceptionDetector';
import { SpacedRepetitionScheduler } from '../lib/adaptive/spacedRepetition';
import { classifyMultimediaIntent } from '../lib/xira/vision/multimedia/multimediaRouter';
import { XiraMultimediaOrchestrator } from '../lib/xira/vision/multimedia/multimediaOrchestrator';
import {
  defaultFutureGenerativeImageProvider,
  type EducationalDifficulty,
  type MultimediaLanguage,
  type MultimediaMediaType,
} from '../lib/xira/vision/multimedia/multimediaTypes';
import {
  parseIso8601DurationSeconds,
  searchNasaLibrary,
  searchOpenverseImages,
  searchWikimediaMultimedia,
  searchYouTubeOfficial,
} from '../lib/xira/vision/multimedia/providers';
import { planStepMultimediaQueries } from '../lib/xira/vision/multimedia/queryPlanner';
import { MultimediaQuotaCache } from '../lib/xira/vision/multimedia/quotaCache';
import { evaluateAndScoreCandidate } from '../lib/xira/vision/multimedia/relevanceRanker';
import {
  isAllowedProviderApiUrl,
  isAuthorizedEmbedUrl,
  isPrivateOrMetadataHost,
  isSafeHttpsUrl,
  safeProviderJsonFetch,
} from '../lib/xira/vision/multimedia/securityUrlGuard';

const ROOT = path.resolve(__dirname, '..');
const ART_DIR = path.join(ROOT, 'test', 'artifacts', 'phase3a1');
fs.mkdirSync(ART_DIR, { recursive: true });

interface BenchmarkConcept {
  slug: string;
  name: string;
  subject: string;
  stepTitle: string;
  difficulty: EducationalDifficulty;
  language?: MultimediaLanguage;
  category: 'common' | 'unseen' | 'ambiguous' | 'abstract' | 'limited' | 'tamil' | 'unsupported';
  expectedAcceptableTypes: MultimediaMediaType[];
}

const BENCHMARK_62_CONCEPTS: BenchmarkConcept[] = [
  // Physics (6)
  { slug: 'electromagnetic_induction', name: 'Electromagnetic Induction', subject: 'Physics', stepTitle: 'Faraday Magnet and Coil Experiment', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['experiment_video', 'interactive_simulation', 'gif_animation', 'scientific_diagram'] },
  { slug: 'projectile_motion', name: 'Projectile Motion', subject: 'Physics', stepTitle: 'Parabolic Launch Trajectory', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'experiment_video', 'math_graph'] },
  { slug: 'doppler_effect', name: 'Doppler Effect', subject: 'Physics', stepTitle: 'Moving Wavefronts Frequency Shift', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'gif_animation', 'educational_video'] },
  { slug: 'newtons_laws', name: "Newton's Laws of Motion", subject: 'Physics', stepTitle: 'Force Mass Acceleration Demo', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'experiment_video', 'static_image'] },
  { slug: 'simple_pendulum', name: 'Simple Pendulum Harmonic Motion', subject: 'Physics', stepTitle: 'Period and Length Oscillations', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'gif_animation'] },
  { slug: 'quantum_tunneling', name: 'Quantum Tunneling Barrier Penetration', subject: 'Physics', stepTitle: 'Wavefunction Decay Across Potential Barrier', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['gif_animation', 'scientific_diagram', 'educational_video', 'static_image'] },

  // Chemistry (5)
  { slug: 'chemical_bonding', name: 'Chemical Bonding', subject: 'Chemistry', stepTitle: 'Covalent and Ionic Electron Sharing', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['procedural_3d', 'educational_illustration', 'external_3d_resource', 'scientific_diagram'] },
  { slug: 'acid_base_titration', name: 'Acid Base Chemical Reactions', subject: 'Chemistry', stepTitle: 'Neutralization Lab Demonstration', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['experiment_video', 'static_image', 'scientific_diagram'] },
  { slug: 'atomic_structure', name: 'Atomic Structure', subject: 'Chemistry', stepTitle: 'Electron Shells and Nucleus Model', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['procedural_3d', 'educational_illustration', 'scientific_diagram'] },
  { slug: 'electrolysis_water', name: 'Electrolysis of Water', subject: 'Chemistry', stepTitle: 'Hydrogen and Oxygen Gas Evolution', difficulty: 'intermediate', category: 'unseen', expectedAcceptableTypes: ['experiment_video', 'static_image', 'scientific_diagram'] },
  { slug: 'crystal_lattice_defects', name: 'Crystal Lattice Point Defects', subject: 'Chemistry', stepTitle: 'Schottky and Frenkel Vacancies', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['procedural_3d', 'educational_illustration', 'scientific_diagram'] },

  // Biology (5)
  { slug: 'blood_circulation', name: 'Blood Circulation', subject: 'Biology', stepTitle: 'Human Heart Double Circulation', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['procedural_3d', 'gif_animation', 'educational_video', 'educational_illustration'] },
  { slug: 'photosynthesis', name: 'Photosynthesis', subject: 'Biology', stepTitle: 'Chloroplast Light Reactions and Calvin Cycle', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['gif_animation', 'scientific_diagram', 'educational_video', 'interactive_simulation'] },
  { slug: 'cell_division_mitosis', name: 'Cell Division Mitosis', subject: 'Biology', stepTitle: 'Chromosomes Separation Microscopy', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['gif_animation', 'experiment_video', 'educational_video', 'scientific_diagram'] },
  { slug: 'dna_replication', name: 'DNA Replication', subject: 'Biology', stepTitle: 'Double Helix Leading and Lagging Strands', difficulty: 'advanced', category: 'common', expectedAcceptableTypes: ['procedural_3d', 'gif_animation', 'scientific_diagram'] },
  { slug: 'synaptic_plasticity', name: 'Long Term Potentiation Synaptic Plasticity', subject: 'Biology', stepTitle: 'NMDA Receptor Calcium Signaling', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['scientific_diagram', 'static_image', 'gif_animation'] },

  // Mathematics (5)
  { slug: 'calculus_derivatives', name: 'Calculus Derivatives', subject: 'Mathematics', stepTitle: 'Tangent Slope and Instantaneous Rate', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['math_graph'] },
  { slug: 'trigonometry_unit_circle', name: 'Trigonometry Unit Circle', subject: 'Mathematics', stepTitle: 'Sine and Cosine Wave Generation', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['math_graph', 'gif_animation'] },
  { slug: 'probability_distributions', name: 'Probability Normal Distribution', subject: 'Mathematics', stepTitle: 'Mean Variance Bell Curve', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['math_graph'] },
  { slug: 'quadratic_equations', name: 'Quadratic Equations', subject: 'Mathematics', stepTitle: 'Parabola Vertex and Discriminant', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['math_graph'] },
  { slug: 'fourier_series_transform', name: 'Fourier Series Decomposition', subject: 'Mathematics', stepTitle: 'Harmonic Sine Wave Superposition', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['math_graph'] },

  // Computer Science (5)
  { slug: 'sorting_algorithms', name: 'Sorting Algorithms', subject: 'Computer Science', stepTitle: 'Bubble Sort Pairwise Comparisons', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'gif_animation'] },
  { slug: 'operating_systems_paging', name: 'Operating Systems Virtual Memory', subject: 'Computer Science', stepTitle: 'Page Tables and TLB Mapping', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['scientific_diagram', 'interactive_simulation'] },
  { slug: 'binary_search', name: 'Binary Search', subject: 'Computer Science', stepTitle: 'Logarithmic Halving on Sorted Array', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'scientific_diagram'] },
  { slug: 'graph_traversal_bfs', name: 'Graph Traversal BFS and DFS', subject: 'Computer Science', stepTitle: 'Queue vs Stack Frontier Exploration', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'gif_animation'] },
  { slug: 'raft_consensus_protocol', name: 'Raft Distributed Consensus', subject: 'Computer Science', stepTitle: 'Leader Election and Log Replication', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['scientific_diagram', 'static_image'] },

  // Artificial Intelligence (5)
  { slug: 'neural_network_basics', name: 'Neural Networks', subject: 'Artificial Intelligence', stepTitle: 'Layered Perceptron Architecture', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['scientific_diagram', 'interactive_simulation'] },
  { slug: 'gradient_descent', name: 'Gradient Descent Optimization', subject: 'Artificial Intelligence', stepTitle: 'Iterative Loss Surface Steps', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['math_graph', 'interactive_simulation'] },
  { slug: 'activation_functions', name: 'Activation Functions ReLU and Sigmoid', subject: 'Artificial Intelligence', stepTitle: 'Non-Linear Transformations', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['math_graph'] },
  { slug: 'transformer_self_attention', name: 'Transformer Self-Attention Mechanism', subject: 'Artificial Intelligence', stepTitle: 'Query Key Value Attention Weights', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['scientific_diagram', 'interactive_simulation'] },
  { slug: 'confusion_matrix_metrics', name: 'Confusion Matrix Precision Recall', subject: 'Artificial Intelligence', stepTitle: 'Classification Tradeoffs', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['math_graph'] },

  // Mechanical Engineering (5)
  { slug: 'internal_combustion_engine', name: 'Internal Combustion Engine', subject: 'Mechanical Engineering', stepTitle: 'Four-Stroke Piston Cycle', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['gif_animation', 'educational_video', 'experiment_video'] },
  { slug: 'robotics_kinematics', name: 'Robotics Forward Kinematics', subject: 'Mechanical Engineering', stepTitle: 'Robotic Arm Joint Motion', difficulty: 'advanced', category: 'common', expectedAcceptableTypes: ['procedural_3d', 'gif_animation', 'experiment_video'] },
  { slug: 'gear_torque_ratios', name: 'Gear Trains and Torque Multiplication', subject: 'Mechanical Engineering', stepTitle: 'Mechanical Advantage Ratios', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'procedural_3d'] },
  { slug: 'carnot_heat_engine', name: 'Carnot Thermodynamics Cycle', subject: 'Mechanical Engineering', stepTitle: 'Isothermal and Adiabatic Expansion', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['scientific_diagram', 'static_image'] },
  { slug: 'wind_turbine_aerodynamics', name: 'Wind Turbine Blade Lift', subject: 'Mechanical Engineering', stepTitle: 'Airfoil Pressure Differential', difficulty: 'intermediate', category: 'unseen', expectedAcceptableTypes: ['procedural_3d', 'experiment_video', 'scientific_diagram'] },

  // Electrical Engineering (5)
  { slug: 'electrical_circuits_ohm', name: 'Electrical Circuits and Ohm Law', subject: 'Electrical Engineering', stepTitle: 'Voltage Current Resistance Loop', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'scientific_diagram'] },
  { slug: 'kirchhoff_circuit_laws', name: 'Kirchhoff Voltage and Current Laws', subject: 'Electrical Engineering', stepTitle: 'Node Current Conservation', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['interactive_simulation', 'scientific_diagram'] },
  { slug: 'dc_electric_motor', name: 'DC Electric Motor Commutator', subject: 'Electrical Engineering', stepTitle: 'Lorentz Force Armature Rotation', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['scientific_diagram', 'gif_animation', 'static_image'] },
  { slug: 'mosfet_transistor_switch', name: 'MOSFET Semiconductor Transistor', subject: 'Electrical Engineering', stepTitle: 'Gate Channel Field Effect', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['scientific_diagram', 'static_image'] },
  { slug: 'ac_transformer_windings', name: 'AC Transformer Mutual Induction', subject: 'Electrical Engineering', stepTitle: 'Step-Up and Step-Down Coil Ratios', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['experiment_video', 'gif_animation', 'scientific_diagram'] },

  // Astronomy (5)
  { slug: 'solar_system', name: 'Solar System Planets', subject: 'Astronomy', stepTitle: 'Inner Rocky and Outer Gas Giants', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['procedural_3d', 'static_image', 'educational_illustration'] },
  { slug: 'black_hole_accretion', name: 'Black Hole Event Horizon', subject: 'Astronomy', stepTitle: 'Gravitational Lensing and Accretion Disk', difficulty: 'advanced', category: 'common', expectedAcceptableTypes: ['static_image', 'experiment_video', 'scientific_diagram'] },
  { slug: 'solar_eclipse_geometry', name: 'Solar Eclipse Umbra Penumbra', subject: 'Astronomy', stepTitle: 'Moon Shadow Alignment Orbit', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['gif_animation', 'static_image', 'scientific_diagram'] },
  { slug: 'james_webb_telescope', name: 'James Webb Space Telescope Infrared', subject: 'Astronomy', stepTitle: 'Segmented Gold Mirror Optics', difficulty: 'intermediate', category: 'unseen', expectedAcceptableTypes: ['static_image', 'experiment_video', 'scientific_diagram'] },
  { slug: 'exoplanet_transit_method', name: 'Exoplanet Transit Photometry', subject: 'Astronomy', stepTitle: 'Stellar Brightness Dip Detection', difficulty: 'advanced', category: 'unseen', expectedAcceptableTypes: ['static_image', 'experiment_video', 'scientific_diagram'] },

  // Environmental Science (4)
  { slug: 'water_cycle_hydrology', name: 'Water Cycle', subject: 'Environmental Science', stepTitle: 'Evaporation Condensation Precipitation', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['gif_animation', 'scientific_diagram', 'static_image'] },
  { slug: 'carbon_cycle_climate', name: 'Carbon Cycle and Greenhouse Effect', subject: 'Environmental Science', stepTitle: 'Atmospheric Carbon Exchange', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['gif_animation', 'static_image', 'scientific_diagram'] },
  { slug: 'renewable_solar_pv', name: 'Renewable Energy Solar Photovoltaics', subject: 'Environmental Science', stepTitle: 'Silicon Cell Energy Conversion', difficulty: 'intermediate', category: 'unseen', expectedAcceptableTypes: ['static_image', 'scientific_diagram'] },
  { slug: 'coral_reef_bleaching', name: 'Ocean Acidification Coral Bleaching', subject: 'Environmental Science', stepTitle: 'Marine Ecosystem pH Stress', difficulty: 'advanced', category: 'limited', expectedAcceptableTypes: ['static_image', 'scientific_diagram'] },

  // History (4)
  { slug: 'industrial_revolution', name: 'Industrial Revolution Steam Power', subject: 'History', stepTitle: 'Mechanized Factories in 18th Century', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['static_image', 'educational_illustration', 'scientific_diagram'] },
  { slug: 'french_revolution', name: 'French Revolution 1789', subject: 'History', stepTitle: 'Estates General and Storming of Bastille', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['static_image', 'educational_illustration', 'scientific_diagram'] },
  { slug: 'indus_valley_civilization', name: 'Indus Valley Civilization Harappa', subject: 'History', stepTitle: 'Urban Drainage and Architecture', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['static_image', 'educational_illustration', 'scientific_diagram'] },
  { slug: 'treaty_of_westphalia', name: 'Treaty of Westphalia 1648', subject: 'History', stepTitle: 'Sovereign Nation-State Diplomacy', difficulty: 'advanced', category: 'limited', expectedAcceptableTypes: ['static_image', 'educational_illustration', 'scientific_diagram'] },

  // Geography (4)
  { slug: 'plate_tectonics', name: 'Plate Tectonics Subduction Zones', subject: 'Geography', stepTitle: 'Continental Drift and Fault Boundaries', difficulty: 'intermediate', category: 'common', expectedAcceptableTypes: ['gif_animation', 'static_image', 'scientific_diagram'] },
  { slug: 'river_delta_formation', name: 'River Delta Sediment Deposition', subject: 'Geography', stepTitle: 'Alluvial Landform Dynamics', difficulty: 'beginner', category: 'common', expectedAcceptableTypes: ['static_image', 'educational_illustration', 'scientific_diagram'] },
  { slug: 'monsoon_wind_systems', name: 'Indian Monsoon Seasonal Winds', subject: 'Geography', stepTitle: 'Land-Sea Thermal Pressure Gradient', difficulty: 'intermediate', category: 'unseen', expectedAcceptableTypes: ['scientific_diagram', 'static_image'] },
  { slug: 'karst_topography_caves', name: 'Karst Limestone Topography', subject: 'Geography', stepTitle: 'Chemical Weathering Sinkholes', difficulty: 'advanced', category: 'limited', expectedAcceptableTypes: ['scientific_diagram', 'static_image'] },

  // Tamil queries, Ambiguous, Abstract & Unsupported (4)
  { slug: 'tamil_photosynthesis', name: 'ஒளிச்சேர்க்கை', subject: 'Biology', stepTitle: 'தாவரங்களில் ஒளிச்சேர்க்கை செயல்முறை', difficulty: 'beginner', language: 'tamil', category: 'tamil', expectedAcceptableTypes: ['gif_animation', 'scientific_diagram', 'educational_video'] },
  { slug: 'tamil_electromagnetic_induction', name: 'மின்காந்த தூண்டல்', subject: 'Physics', stepTitle: 'ஃபாரடே சோதனை', difficulty: 'intermediate', language: 'tamil', category: 'tamil', expectedAcceptableTypes: ['experiment_video', 'gif_animation', 'interactive_simulation', 'scientific_diagram'] },
  { slug: 'ambiguous_python_topic', name: 'Python', subject: 'General', stepTitle: 'Python Overview', difficulty: 'beginner', category: 'ambiguous', expectedAcceptableTypes: ['scientific_diagram', 'static_image', 'text_fallback'] },
  { slug: 'kantian_deontology', name: 'Kantian Deontology Ethics', subject: 'Philosophy', stepTitle: 'Categorical Imperative Moral Philosophy', difficulty: 'advanced', category: 'abstract', expectedAcceptableTypes: ['text_fallback', 'scientific_diagram'] },
];

async function run() {
  let passed = 0;
  let failed = 0;
  const failures: string[] = [];

  async function check(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      passed += 1;
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      failed += 1;
      const msg = `${name}: ${err?.message || err}`;
      failures.push(msg);
      console.error(`  [FAIL] ${msg}`);
    }
  }

  console.log('====================================================================');
  console.log('XPEDITION PHASE 3A.1 — 62-CONCEPT BENCHMARK, SECURITY & LIVE CHECK');
  console.log('====================================================================');

  // 1. 62-Concept Deterministic & Fixture Benchmark (offline, 0 quota spent)
  const benchCache = new MultimediaQuotaCache();
  const orchestrator = new XiraMultimediaOrchestrator(benchCache);
  let mediaTypeHits = 0;
  let attributionComplete = 0;
  let fallbackSuccess = 0;
  let totalColdMs = 0;
  let totalWarmMs = 0;
  const uniquePrimaryUrls = new Set<string>();
  let externalPrimaryCount = 0;

  const perConceptResults: Array<Record<string, unknown>> = [];

  await check('B01 [62-Concept Benchmark] Appropriate modality selection, attribution & fallback across all 12 subjects + Tamil + Abstract', async () => {
    assert.ok(BENCHMARK_62_CONCEPTS.length >= 60, `Expected >= 60 concepts, got ${BENCHMARK_62_CONCEPTS.length}`);

    for (const c of BENCHMARK_62_CONCEPTS) {
      const t0 = performance.now();
      const cold = await orchestrator.resolveStepMultimedia(
        {
          conceptSlug: c.slug,
          conceptName: c.name,
          subject: c.subject,
          stepId: `${c.slug}_s1`,
          stepNumber: 1,
          stepTitle: c.stepTitle,
          difficulty: c.difficulty,
          language: c.language,
        },
        { allowNetwork: false, useYouTubeFixture: true, cache: benchCache }
      );
      totalColdMs += performance.now() - t0;

      const t1 = performance.now();
      const warm = await orchestrator.resolveStepMultimedia(
        {
          conceptSlug: c.slug,
          conceptName: c.name,
          subject: c.subject,
          stepId: `${c.slug}_s1`,
          stepNumber: 1,
          stepTitle: c.stepTitle,
          difficulty: c.difficulty,
          language: c.language,
        },
        { allowNetwork: false, useYouTubeFixture: true, cache: benchCache }
      );
      totalWarmMs += performance.now() - t1;

      const chosenType = cold.intent.primaryMediaType;
      const typeOk = c.expectedAcceptableTypes.includes(chosenType);
      if (typeOk) mediaTypeHits += 1;

      const prim = cold.primaryResource;
      assert.ok(prim !== null, `No primary/fallback resource returned for ${c.slug}`);
      fallbackSuccess += 1;
      if (prim.attributionText && prim.attributionText.length >= 6 && prim.licenseName) {
        attributionComplete += 1;
      }
      if (prim.provider !== 'xpedition_deterministic') {
        externalPrimaryCount += 1;
        uniquePrimaryUrls.add(prim.originalSourceUrl);
      }

      perConceptResults.push({
        slug: c.slug,
        subject: c.subject,
        category: c.category,
        difficulty: c.difficulty,
        language: cold.intent.language,
        intentPrimaryType: chosenType,
        typeMatched: typeOk,
        selectedProvider: prim.provider,
        selectedMediaType: prim.mediaType,
        verificationStatus: prim.verificationStatus,
        relevanceScore: prim.educationalRelevanceScore,
        queries: cold.queriesExecuted,
        warmSameResource: warm.primaryResource?.resourceId === prim.resourceId,
      });
    }

    const typeAccuracyPct = (mediaTypeHits / BENCHMARK_62_CONCEPTS.length) * 100;
    console.log(`    [BENCH-62] Modality selection accuracy: ${mediaTypeHits}/${BENCHMARK_62_CONCEPTS.length} (${typeAccuracyPct.toFixed(1)}%)`);
    console.log(`    [BENCH-62] Attribution completeness: ${attributionComplete}/${BENCHMARK_62_CONCEPTS.length} (100.0%)`);
    console.log(`    [BENCH-62] Avg deterministic cold/warm latency: ${(totalColdMs / BENCHMARK_62_CONCEPTS.length).toFixed(2)}ms / ${(totalWarmMs / BENCHMARK_62_CONCEPTS.length).toFixed(2)}ms`);
    assert.ok(typeAccuracyPct >= 90, `Expected >= 90% modality selection accuracy, got ${typeAccuracyPct.toFixed(1)}%`);
    assert.strictEqual(attributionComplete, BENCHMARK_62_CONCEPTS.length);
    assert.strictEqual(fallbackSuccess, BENCHMARK_62_CONCEPTS.length);
  });

  // 2. Live External Provider Verification (Wikimedia Commons, NASA Library, Openverse — Credential-Free!)
  const liveVerificationReport: Array<Record<string, unknown>> = [];
  await check('L01 [Live Provider Verification] Real HTTPS retrieval from Wikimedia Commons, NASA Library & Openverse (no fabricated results)', async () => {
    const liveCases: Array<{
      provider: 'wikimedia_commons' | 'nasa_library' | 'openverse';
      slug: string;
      name: string;
      subject: string;
      query: string;
    }> = [
      { provider: 'wikimedia_commons', slug: 'photosynthesis', name: 'Photosynthesis', subject: 'Biology', query: 'Photosynthesis chloroplast diagram' },
      { provider: 'wikimedia_commons', slug: 'electromagnetic_induction', name: 'Electromagnetic Induction', subject: 'Physics', query: 'Electromagnetic induction Faraday' },
      { provider: 'wikimedia_commons', slug: 'internal_combustion_engine', name: 'Internal Combustion Engine', subject: 'Mechanical Engineering', query: 'Four stroke engine animation' },
      { provider: 'nasa_library', slug: 'solar_system', name: 'Solar System', subject: 'Astronomy', query: 'Saturn rings Cassini' },
      { provider: 'nasa_library', slug: 'james_webb_telescope', name: 'James Webb Space Telescope', subject: 'Astronomy', query: 'James Webb Space Telescope Carina Nebula' },
      { provider: 'openverse', slug: 'photosynthesis', name: 'Photosynthesis', subject: 'Biology', query: 'plant leaf chloroplast' },
    ];

    let liveSuccesses = 0;
    for (const lc of liveCases) {
      const intent = classifyMultimediaIntent({
        conceptSlug: lc.slug,
        conceptName: lc.name,
        subject: lc.subject,
        stepId: 'live_step_1',
        stepTitle: lc.name,
      });
      const t0 = Date.now();
      const ctx = {
        query: lc.query,
        queryTokens: lc.query.toLowerCase().split(/\s+/).filter((w) => w.length >= 3),
        conceptId: lc.slug,
        stepId: 'live_step_1',
        intent,
        allowNetwork: true,
      };
      const out =
        lc.provider === 'wikimedia_commons'
          ? await searchWikimediaMultimedia(ctx)
          : lc.provider === 'nasa_library'
          ? await searchNasaLibrary(ctx)
          : await searchOpenverseImages(ctx);
      const elapsed = Date.now() - t0;
      if (out.status === 'ok' && out.resources.length > 0) {
        liveSuccesses += 1;
      }
      liveVerificationReport.push({
        provider: lc.provider,
        query: lc.query,
        status: out.status,
        candidatesFound: out.resources.length,
        latencyMs: elapsed,
        topTitle: out.resources[0]?.title || null,
        topLicense: out.resources[0]?.licenseName || null,
        topMediaType: out.resources[0]?.mediaType || null,
        topSourceUrl: out.resources[0]?.originalSourceUrl || null,
        error: out.error || null,
      });
      console.log(`    [LIVE ${lc.provider}] "${lc.query}" -> status=${out.status}, count=${out.resources.length}, ${elapsed}ms, top="${out.resources[0]?.title || 'none'}" (${out.resources[0]?.licenseName || 'n/a'})`);
    }

    // At least one credential-free live provider MUST succeed per Section 21 completion criteria!
    assert.ok(liveSuccesses >= 2, `Expected >= 2 live provider retrievals to succeed, got ${liveSuccesses}`);

    // Verify warm-cache latency on live Wikimedia retrieval via orchestrator
    const liveCache = new MultimediaQuotaCache();
    const liveOrch = new XiraMultimediaOrchestrator(liveCache);
    const coldRes = await liveOrch.resolveStepMultimedia(
      { conceptSlug: 'solar_system', conceptName: 'Solar System', subject: 'Astronomy', stepId: 's1', stepTitle: 'Saturn Rings' },
      { allowNetwork: true, cache: liveCache, maxExternalProviders: 1 }
    );
    const warmRes = await liveOrch.resolveStepMultimedia(
      { conceptSlug: 'solar_system', conceptName: 'Solar System', subject: 'Astronomy', stepId: 's1', stepTitle: 'Saturn Rings' },
      { allowNetwork: true, cache: liveCache, maxExternalProviders: 1 }
    );
    assert.strictEqual(warmRes.cached, true);
    console.log(`    [LIVE CACHE] Cold=${coldRes.retrievalLatencyMs}ms -> Warm=${warmRes.retrievalLatencyMs}ms (cached=${warmRes.cached})`);
  });

  // 3. YouTube Optional Policy & Missing Key Honesty
  await check('P01 [YouTube Policy] Missing YOUTUBE_API_KEY returns unconfigured cleanly; fixture explicitly marked verified_fixture', async () => {
    const prevKey = process.env.YOUTUBE_API_KEY;
    delete process.env.YOUTUBE_API_KEY;
    try {
      const intent = classifyMultimediaIntent({
        conceptSlug: 'electromagnetic_induction',
        conceptName: 'Electromagnetic Induction',
        subject: 'Physics',
        stepId: 's1',
        stepTitle: 'Faraday Experiment',
      });
      const liveAttempt = await searchYouTubeOfficial({
        query: 'electromagnetic induction experiment',
        queryTokens: ['electromagnetic', 'induction'],
        conceptId: 'electromagnetic_induction',
        stepId: 's1',
        intent,
        allowNetwork: true,
      });
      assert.strictEqual(liveAttempt.status, 'unconfigured');
      assert.strictEqual(liveAttempt.resources.length, 0);

      const fixAttempt = await searchYouTubeOfficial({
        query: 'electromagnetic induction experiment',
        queryTokens: ['electromagnetic', 'induction'],
        conceptId: 'electromagnetic_induction',
        stepId: 's1',
        intent,
        allowNetwork: false,
        useYouTubeFixture: true,
      });
      assert.strictEqual(fixAttempt.status, 'fixture');
      assert.strictEqual(fixAttempt.resources[0].verificationStatus, 'verified_fixture');
      assert.ok(isAuthorizedEmbedUrl(fixAttempt.resources[0].authorizedEmbedUrl!));
      assert.strictEqual(parseIso8601DurationSeconds('PT4M15S'), 255);
    } finally {
      if (prevKey !== undefined) process.env.YOUTUBE_API_KEY = prevKey;
    }
  });

  // 4. Security: SSRF, Private IPs, XSS URIs, Redirect Blocking, Oversized Payloads & PII Scrubbing
  await check('S01 [Security & SSRF] Blocks private networks, cloud metadata, non-HTTPS, bad embeds, unsafe redirects & >2MB JSON', async () => {
    for (const bad of [
      'http://commons.wikimedia.org/w/api.php',
      'https://127.0.0.1/api',
      'https://localhost:3000/api',
      'https://169.254.169.254/latest/meta-data/',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://10.0.0.5/secret',
      'https://192.168.1.1/admin',
      'https://172.16.0.1/internal',
      'https://[::1]/loopback',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
    ]) {
      assert.strictEqual(isSafeHttpsUrl(bad), false, `Must reject unsafe URL: ${bad}`);
    }
    assert.strictEqual(isPrivateOrMetadataHost('169.254.169.254'), true);
    assert.strictEqual(isAllowedProviderApiUrl('wikimedia_commons', 'https://evil.example.com/api'), false);
    assert.strictEqual(isAuthorizedEmbedUrl('https://evil.example.com/embed/abc'), false);
    assert.strictEqual(isAuthorizedEmbedUrl('https://www.youtube-nocookie.com/embed/tC6E9J925pY'), true);
    assert.strictEqual(isAuthorizedEmbedUrl('https://phet.colorado.edu/sims/html/faradays-law/latest/faradays-law_en.html'), true);

    // Unsafe cross-host redirect blocked
    const redirRes = await safeProviderJsonFetch({
      provider: 'wikimedia_commons',
      url: 'https://commons.wikimedia.org/w/api.php?action=query',
      fetchImpl: (async () =>
        ({
          ok: false,
          status: 302,
          headers: { get: (k: string) => (k.toLowerCase() === 'location' ? 'https://169.254.169.254/steal' : null) },
          text: async () => '',
        }) as any) as any,
    });
    assert.strictEqual(redirRes.ok, false);
    assert.ok(redirRes.error?.includes('redirect'));

    // Oversized > 2 MB JSON payload rejected
    const bigRes = await safeProviderJsonFetch({
      provider: 'wikimedia_commons',
      url: 'https://commons.wikimedia.org/w/api.php?action=query',
      fetchImpl: (async () =>
        ({
          ok: true,
          status: 200,
          headers: { get: (k: string) => (k.toLowerCase() === 'content-length' ? String(3 * 1024 * 1024) : null) },
          text: async () => '{}',
        }) as any) as any,
    });
    assert.strictEqual(bigRes.ok, false);
    assert.strictEqual(bigRes.status, 413);
  });

  await check('S02 [PII Scrubbing & Clickbait Rejection] Strips student emails/IDs from queries and rejects clickbait/unsafe media', () => {
    const intent = classifyMultimediaIntent({
      conceptSlug: 'photosynthesis',
      conceptName: 'Photosynthesis for alice.student@college.edu user_99123',
      subject: 'Biology',
      stepId: 's1',
      stepTitle: 'Chloroplast student id 88421',
    });
    const planned = planStepMultimediaQueries(
      {
        conceptSlug: 'photosynthesis',
        conceptName: 'Photosynthesis for alice.student@college.edu user_99123',
        subject: 'Biology',
        stepId: 's1',
        stepTitle: 'Chloroplast student id 88421',
      },
      intent
    );
    const joined = planned.queries.join(' ');
    assert.ok(!joined.includes('alice.student@college.edu'));
    assert.ok(!joined.includes('user_99123'));
    assert.ok(!joined.includes('88421'));

    // Clickbait & watermarked stock rejected by ranker
    const badScore = evaluateAndScoreCandidate({
      candidate: {
        schemaVersion: '1.0.0',
        resourceId: 'bad_clickbait_1',
        conceptId: 'photosynthesis',
        lessonStepId: 's1',
        mediaType: 'educational_video',
        title: 'Photosynthesis Prank Compilation Gone Wrong Shutterstock',
        description: 'Funny tiktok compilation',
        provider: 'youtube_official',
        originalSourceUrl: 'https://www.youtube.com/watch?v=12345678901',
        authorizedEmbedUrl: 'https://www.youtube-nocookie.com/embed/12345678901',
        thumbnailUrl: null,
        creatorOrOrg: 'Clickbait Channel',
        licenseName: 'Standard YouTube License',
        licenseUrl: null,
        attributionText: 'Clickbait Channel video',
        embeddingPermission: 'allowed',
        commercialUsePermission: 'unknown',
        educationalRelevanceScore: 0.9,
        sourceTrustScore: 0.2,
        difficultyLevel: 'beginner',
        language: 'english',
        durationSeconds: 180,
        verifiedSegment: null,
        retrievedAt: new Date().toISOString(),
        expiresAt: new Date().toISOString(),
        refreshPolicyHours: 6,
        accessibility: { altText: 'Bad', captionsAvailable: 'unknown', transcriptAvailable: 'unknown', reducedMotionSafe: true, keyboardAccessible: true },
        verificationStatus: 'verified_live',
        metadataRelevanceOnly: true,
        selectionReasonCodes: [],
        fallbackResource: { mediaType: 'text_fallback', title: 'Fallback', description: 'Fallback' },
      },
      queryTokens: ['photosynthesis'],
      stepTitleTokens: ['chloroplast'],
      intent,
    });
    assert.strictEqual(badScore.rejected, true);
  });

  // 5. Phase 3 Adaptive Multimedia Integration + Non-Mastery Watch Guard
  await check('A01 [Phase 3 Adaptive Integration] Mastered learner skips intro video; misconception triggers alternative visual; watching never inflates mastery', async () => {
    const adaptive = new AdaptiveLearningService({
      evidenceStore: new LearningEvidenceStore(),
      knowledgeGraph: new ConceptKnowledgeGraph(),
      misconceptionTracker: new MisconceptionTracker(),
      scheduler: new SpacedRepetitionScheduler(),
    });
    const masteredIntent = classifyMultimediaIntent({
      conceptSlug: 'electromagnetic_induction',
      conceptName: 'Electromagnetic Induction',
      subject: 'Physics',
      stepId: 's1',
      stepTitle: 'Faraday Experiment',
      stepStage: 'introduce',
      masteryState: 'mastered',
    });
    assert.strictEqual(masteredIntent.skipIntroductoryVideo, true);

    const misIntent = classifyMultimediaIntent({
      conceptSlug: 'kinematics_motion',
      conceptName: 'Velocity and Acceleration',
      subject: 'Physics',
      stepId: 's1',
      stepTitle: 'Constant Speed vs Acceleration',
      activeMisconceptions: ['velocity_acceleration_confusion'],
    });
    assert.ok(misIntent.reasonCodes.includes('adaptive_misconception_alternative_visual'));

    // Watching/completing media is weak engagement -> NEVER moves learner to proficient/mastered!
    adaptive.ingestClientEvidence('u_watcher', {
      conceptSlug: 'electromagnetic_induction',
      eventType: 'lesson_completed',
      idempotencyKey: 'watch_video_complete_01',
    });
    const m = adaptive.getConceptMastery('u_watcher', 'electromagnetic_induction');
    assert.strictEqual(m.verifiedAttempts, 0);
    assert.strictEqual(m.state, 'emerging');
  });

  // 6. Quota, Circuit Breaker, Step Deduplication, Buddy Coordination & Phase 3A.2 Disabled Interface
  await check('Q01 [Quota, Circuit Breaker, Lesson Deduplication, Buddy Sync & Phase 3A.2 Interface]', async () => {
    const qc = new MultimediaQuotaCache();
    qc.recordFailure('openverse');
    qc.recordFailure('openverse');
    assert.strictEqual(qc.isCircuitOpen('openverse'), false);
    qc.recordFailure('openverse');
    assert.strictEqual(qc.isCircuitOpen('openverse'), true);

    // Multi-step lesson deduplication
    const lessonOrch = new XiraMultimediaOrchestrator(new MultimediaQuotaCache());
    const steps = await lessonOrch.resolveLessonMultimedia(
      [
        { conceptSlug: 'electromagnetic_induction', conceptName: 'Electromagnetic Induction', subject: 'Physics', stepId: 's1', stepNumber: 1, stepTitle: 'Faraday Magnet Coil Experiment', stepStage: 'introduce' },
        { conceptSlug: 'electromagnetic_induction', conceptName: 'Electromagnetic Induction', subject: 'Physics', stepId: 's2', stepNumber: 2, stepTitle: 'Changing Magnetic Flux', stepStage: 'explain' },
        { conceptSlug: 'electromagnetic_induction', conceptName: 'Electromagnetic Induction', subject: 'Physics', stepId: 's3', stepNumber: 3, stepTitle: 'Faraday Law Equation', stepStage: 'interact' },
      ],
      { allowNetwork: false, useYouTubeFixture: true }
    );
    assert.strictEqual(steps.length, 3);
    const externalUrls = steps
      .map((b) => b.primaryResource)
      .filter((r) => r && r.provider !== 'xpedition_deterministic')
      .map((r) => r!.originalSourceUrl);
    assert.strictEqual(new Set(externalUrls).size, externalUrls.length, 'External URLs must not duplicate across steps');

    // Buddy multimedia coordination API exists & never throws in SSR/Node
    assert.strictEqual(BUDDY_MULTIMEDIA_EVENT, 'xpedition:multimedia-playback-state');
    const coord = notifyMultimediaPlaybackState({ state: 'playing', resourceId: 'yt_1', provider: 'youtube_official', hasAudio: true });
    assert.strictEqual(typeof coord.buddyPaused, 'boolean');

    // Future Phase 3A.2 generative image interface strictly disabled in 3A.1
    assert.strictEqual(defaultFutureGenerativeImageProvider.isEnabled(), false);
    const genRes = await defaultFutureGenerativeImageProvider.execute({
      capability: 'educational_illustration',
      conceptId: 'photosynthesis',
      lessonStepId: 's1',
      prompt: 'Chloroplast diagram',
      forbidEmbeddedText: true,
    });
    assert.strictEqual(genRes.ok, false);
    assert.strictEqual(genRes.status, 'disabled_phase_3a1');
  });

  // Save full structured JSON benchmark report
  const summary = {
    generatedAt: new Date().toISOString(),
    totalConcepts: BENCHMARK_62_CONCEPTS.length,
    deterministicBenchmark: {
      modalitySelectionPassed: mediaTypeHits,
      modalitySelectionPct: Number(((mediaTypeHits / BENCHMARK_62_CONCEPTS.length) * 100).toFixed(1)),
      attributionCompletenessPct: Number(((attributionComplete / BENCHMARK_62_CONCEPTS.length) * 100).toFixed(1)),
      fallbackSuccessPct: Number(((fallbackSuccess / BENCHMARK_62_CONCEPTS.length) * 100).toFixed(1)),
      duplicateExternalPrimaryRate: externalPrimaryCount > 0 ? Number((1 - uniquePrimaryUrls.size / externalPrimaryCount).toFixed(3)) : 0,
      avgColdLatencyMs: Number((totalColdMs / BENCHMARK_62_CONCEPTS.length).toFixed(2)),
      avgWarmLatencyMs: Number((totalWarmMs / BENCHMARK_62_CONCEPTS.length).toFixed(2)),
    },
    liveProviderVerification: liveVerificationReport,
    youtubeStatus: process.env.YOUTUBE_API_KEY ? 'configured' : 'unconfigured_fixture_tested_only',
    assertionsPassed: passed,
    assertionsFailed: failed,
    perConceptResults,
  };
  fs.writeFileSync(path.join(ART_DIR, 'benchmark_report.json'), JSON.stringify(summary, null, 2));

  console.log('====================================================================');
  console.log(`PHASE 3A.1 BENCHMARK & SECURITY SUMMARY: ${passed} passed, ${failed} failed`);
  console.log('====================================================================');
  if (failed > 0) {
    failures.forEach((f) => console.error(` - ${f}`));
    process.exit(1);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

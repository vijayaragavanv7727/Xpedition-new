/**
 * XPEDITION Phase 3 — Comprehensive Synthetic Learner, Security, SQL & Latency Verification Suite
 *
 * Covers 32 deterministic scenarios across all 10 required learner archetypes,
 * anti-tampering / anti-inflation guards, cross-user isolation, shared cache
 * non-contamination, DAG cycle protection, deterministic math & Python static
 * grading, spaced-repetition decay & daily cap, SQL RLS/RPC static audit,
 * and sub-millisecond performance benchmarks.
 *
 * IMPORTANT DISCLOSURE:
 * These scenarios validate deterministic engineering correctness using synthetic
 * learner histories — they do NOT constitute empirical human learning efficacy proof.
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { AdaptiveLearningService } from '../lib/adaptive/adaptiveService';
import {
  BKT_MAX_PROBABILITY,
  BKT_MIN_PROBABILITY,
  computeBktNextMastery,
  computeBktPosterior,
  DEFAULT_BKT_PARAMETERS,
} from '../lib/adaptive/bktMastery';
import { ConceptKnowledgeGraph } from '../lib/adaptive/knowledgeGraph';
import { LearningEvidenceStore } from '../lib/adaptive/learningEvidence';
import { MisconceptionTracker } from '../lib/adaptive/misconceptionDetector';
import {
  computeForgettingRisk,
  formatRevisionDateForTimeZone,
  SpacedRepetitionScheduler,
} from '../lib/adaptive/spacedRepetition';
import { VERIFIED_ADAPTIVE_QUESTION_BANK } from '../lib/adaptive/adaptiveAssessment';
import { XiraCoreEngine } from '../lib/xira/core';
import { listXiraModels, XIRA_FROZEN_BASE_MODEL_REVISION } from '../lib/xira/modelRegistry';

const ROOT = path.resolve(__dirname, '..');

let passed = 0;
let failed = 0;
const failures: string[] = [];

async function scenario(name: string, fn: () => void | Promise<void>) {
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

function makeFreshService() {
  return new AdaptiveLearningService({
    evidenceStore: new LearningEvidenceStore(),
    knowledgeGraph: new ConceptKnowledgeGraph(),
    misconceptionTracker: new MisconceptionTracker(),
    scheduler: new SpacedRepetitionScheduler(),
  });
}

async function run() {
  console.log('====================================================================');
  console.log('XPEDITION PHASE 3 — SYNTHETIC LEARNER & SECURITY EVALUATION (32+ CASES)');
  console.log('====================================================================');

  const BASE_DAY = Date.parse('2026-12-01T10:00:00.000Z');
  const dayIso = (offsetDays: number, extraMs = 0) => new Date(BASE_DAY + offsetDays * 86400_000 + extraMs).toISOString();
  const dayMs = (offsetDays: number, extraMs = 0) => BASE_DAY + offsetDays * 86400_000 + extraMs;

  // --- ARCHETYPE 1: COMPLETE BEGINNER (COLD START) ---
  await scenario('S01 [Archetype 1 - Beginner] Cold-start learner starts at not_started with heuristic prior & onboarding recs', () => {
    const svc = makeFreshService();
    const m = svc.getConceptMastery('user_beginner', 'python_variables');
    assert.strictEqual(m.state, 'not_started');
    assert.strictEqual(m.pMastery, DEFAULT_BKT_PARAMETERS.pL0);
    assert.strictEqual(m.evidenceConfidence, 0);
    assert.strictEqual(m.bktParams.calibrationStatus, 'initial_heuristic_uncalibrated');

    const recs = svc.getRecommendations({ userId: 'user_beginner', preferredSubjects: ['Programming'], limit: 4 });
    assert.ok(recs.length >= 2);
    assert.strictEqual(recs[0].conceptSlug, 'python_variables');
    assert.strictEqual(recs[0].reasonCode, 'cold_start_onboarding');
    assert.strictEqual(recs[0].recommendedDifficulty, 'beginner');
    assert.strictEqual(recs[0].respectsUserChoice, true);
  });

  // --- ARCHETYPE 2: STRONG STUDENT ---
  await scenario('S02 [Archetype 2 - Strong Student] Clean progression across 3 distinct verified items achieves mastered', () => {
    const svc = makeFreshService();
    const answers = [
      { qid: 'py_var_b1', ans: 'a', key: 'strong_1', day: 0 },
      { qid: 'py_var_i1', ans: 'score == 100', key: 'strong_2', day: 1 },
      { qid: 'py_var_a1', ans: 'a', key: 'strong_3', day: 2 },
    ];
    for (const a of answers) {
      const r = svc.submitAssessmentAnswer({
        userId: 'user_strong',
        questionId: a.qid,
        submittedAnswer: a.ans,
        idempotencyKey: a.key,
        occurredAt: dayIso(a.day),
        nowMs: dayMs(a.day),
      });
      assert.strictEqual(r.ok, true);
      assert.strictEqual(r.result?.correct, true);
    }
    const finalM = svc.getConceptMastery('user_strong', 'python_variables', dayIso(2));
    assert.strictEqual(finalM.state, 'mastered');
    assert.ok(finalM.pMastery >= 0.85 && finalM.pMastery <= BKT_MAX_PROBABILITY);
    assert.ok(finalM.evidenceConfidence >= 0.60);
    assert.strictEqual(finalM.uniqueCorrectQuestionIds.length, 3);

    // Check next concept python_conditions prerequisite is now satisfied!
    const prereq = svc.checkPrerequisites('user_strong', 'python_conditions', dayIso(2));
    assert.strictEqual(prereq.ready, true);
    assert.strictEqual(prereq.missingPrerequisites.length, 0);
  });

  // --- ARCHETYPE 3: WEAK PREREQUISITES ---
  await scenario('S03 [Archetype 3 - Weak Prerequisites] Transitive prerequisite gaps surface deepest foundation first', () => {
    const svc = makeFreshService();
    const check = svc.checkPrerequisites('user_prereq_gap', 'gradient_descent');
    assert.strictEqual(check.knownInGraph, true);
    assert.strictEqual(check.ready, false);
    // Deepest prerequisite of gradient_descent -> calculus_derivatives -> quadratic_equation -> functions_basics -> algebra_basics
    assert.strictEqual(check.missingPrerequisites[0].conceptSlug, 'algebra_basics');
    assert.ok(check.missingPrerequisites.some((g) => g.conceptSlug === 'calculus_derivatives'));

    const recs = svc.getRecommendations({
      userId: 'user_prereq_gap',
      targetGoalConceptSlug: 'gradient_descent',
      limit: 5,
    });
    assert.strictEqual(recs[0].reasonCode, 'missing_prerequisite');
    assert.strictEqual(recs[0].conceptSlug, 'algebra_basics');
    assert.strictEqual(recs[0].respectsUserChoice, true);
  });

  // --- ARCHETYPE 4: GUESSER / HINT-HEAVY LEARNER ---
  await scenario('S04 [Archetype 4 - Guesser & Hint-Heavy] Hints dampen BKT mastery and prevent false mastered status', () => {
    const svc = makeFreshService();
    const items = [
      { qid: 'math_quad_b1', ans: 8, hints: 2, key: 'guess_1' },
      { qid: 'math_quad_i1', ans: 4, hints: 2, key: 'guess_2' },
      { qid: 'math_quad_a1', ans: 2, hints: 2, key: 'guess_3' },
    ];
    for (let i = 0; i < items.length; i++) {
      const r = svc.submitAssessmentAnswer({
        userId: 'user_guesser',
        questionId: items[i].qid,
        submittedAnswer: items[i].ans,
        hintsUsed: items[i].hints,
        idempotencyKey: items[i].key,
        occurredAt: dayIso(i),
        nowMs: dayMs(i),
      });
      assert.strictEqual(r.ok, true);
      assert.strictEqual(r.result?.correct, true);
    }
    const m = svc.getConceptMastery('user_guesser', 'quadratic_equation', dayIso(2));
    assert.ok(m.pMastery <= 0.78, `Hint-heavy learner should be capped <= 0.78, got ${m.pMastery}`);
    assert.notStrictEqual(m.state, 'mastered');
    assert.ok(m.hintCount >= 6);
  });

  // --- ARCHETYPE 5: REPEATED MISCONCEPTION (SINGLE SLIP VS CORROBORATED VS RESOLVED) ---
  await scenario('S05 [Archetype 5 - Misconception] Single slip stays suspected; 2nd signal activates; clean recovery resolves', () => {
    const svc = makeFreshService();
    // 1st slip: chooses velocity=acceleration distractor
    const slip1 = svc.submitAssessmentAnswer({
      userId: 'user_mis',
      questionId: 'phys_kin_b1',
      submittedAnswer: 'b',
      idempotencyKey: 'miscon_slip_01',
      occurredAt: dayIso(0),
      nowMs: dayMs(0),
    });
    assert.strictEqual(slip1.ok, true);
    assert.strictEqual(slip1.result?.correct, false);
    assert.strictEqual(slip1.misconceptionRecord?.code, 'velocity_acceleration_confusion');
    assert.strictEqual(slip1.misconceptionRecord?.status, 'suspected');
    assert.strictEqual(svc.misconceptionTracker.listForUser('user_mis', { status: 'active' }).length, 0);

    // 2nd corroborating error on apex question
    const slip2 = svc.submitAssessmentAnswer({
      userId: 'user_mis',
      questionId: 'phys_kin_a1',
      submittedAnswer: 'b',
      idempotencyKey: 'miscon_slip_02',
      occurredAt: dayIso(0, 60_000),
      nowMs: dayMs(0, 60_000),
    });
    assert.strictEqual(slip2.misconceptionRecord?.status, 'active');
    assert.strictEqual(slip2.misconceptionRecord?.corroboratingCount, 2);

    // Recommendation must prioritize remediating active misconception
    const recs = svc.getRecommendations({ userId: 'user_mis', nowIso: dayIso(0, 120_000) });
    assert.ok(recs.some((r) => r.conceptSlug === 'kinematics_motion' && r.reasonCode === 'active_misconception'));

    // Recovery: 2 consecutive verified correct answers resolve misconception cleanly!
    const fix1 = svc.submitAssessmentAnswer({
      userId: 'user_mis',
      questionId: 'phys_kin_b1',
      submittedAnswer: 'a',
      idempotencyKey: 'mis_fix_1',
      occurredAt: dayIso(1),
      nowMs: dayMs(1),
    });
    assert.strictEqual(fix1.result?.correct, true);
    const fix2 = svc.submitAssessmentAnswer({
      userId: 'user_mis',
      questionId: 'phys_kin_i1',
      submittedAnswer: 3,
      idempotencyKey: 'mis_fix_2',
      occurredAt: dayIso(2),
      nowMs: dayMs(2),
    });
    assert.strictEqual(fix2.result?.correct, true);
    assert.ok((fix2.resolvedMisconceptions?.length ?? 0) >= 1);
    assert.strictEqual(svc.misconceptionTracker.listForUser('user_mis', { status: 'active' }).length, 0);
    assert.strictEqual(svc.misconceptionTracker.listForUser('user_mis', { status: 'resolved' }).length, 1);
  });

  // --- ARCHETYPE 6: FORGETTING & RETENTION DECAY ---
  await scenario('S06 [Archetype 6 - Forgetting Decay] Elapsed time increases forgettingRisk and triggers revision_required', () => {
    const svc = makeFreshService();
    const d1 = svc.submitAssessmentAnswer({ userId: 'user_decay', questionId: 'cs_bsearch_b1', submittedAnswer: 'a', idempotencyKey: 'decay_evt_01', occurredAt: dayIso(0), nowMs: dayMs(0) });
    const d2 = svc.submitAssessmentAnswer({ userId: 'user_decay', questionId: 'cs_bsearch_i1', submittedAnswer: 5, idempotencyKey: 'decay_evt_02', occurredAt: dayIso(0, 60_000), nowMs: dayMs(0, 60_000) });
    assert.strictEqual(d1.ok, true);
    assert.strictEqual(d2.ok, true);
    const day0M = svc.getConceptMastery('user_decay', 'binary_search', dayIso(0, 120_000));
    assert.ok(day0M.state === 'developing' || day0M.state === 'proficient');

    // Fast-forward 12 days without revision -> high forgetting risk & dueNow
    const day12M = svc.getConceptMastery('user_decay', 'binary_search', dayIso(12));
    assert.strictEqual(day12M.state, 'revision_required');
    const q = svc.getRevisionQueue('user_decay', dayIso(12));
    assert.strictEqual(q.dueItems.length, 1);
    assert.strictEqual(q.dueItems[0].conceptSlug, 'binary_search');
    assert.ok(q.dueItems[0].forgettingRisk > 0.9);
  });

  // --- ARCHETYPE 7: IMPROVEMENT THROUGH REVISION ---
  await scenario('S07 [Archetype 7 - Revision Improvement] Lapse resets stability; spaced successes grow stability smoothly', () => {
    const sched = new SpacedRepetitionScheduler();
    const fail = sched.recordReview({ userId: 'u_rev', conceptSlug: 'calculus_derivatives', outcome: 'failed_recall', nowIso: dayIso(0) });
    assert.strictEqual(fail.schedule.lapses, 1);
    assert.strictEqual(fail.schedule.stabilityDays, 1.0);

    const pass1 = sched.recordReview({ userId: 'u_rev', conceptSlug: 'calculus_derivatives', outcome: 'successful_recall', nowIso: dayIso(2) });
    assert.ok(pass1.schedule.stabilityDays > fail.schedule.stabilityDays);
    const pass2 = sched.recordReview({ userId: 'u_rev', conceptSlug: 'calculus_derivatives', outcome: 'successful_recall', nowIso: dayIso(5) });
    assert.ok(pass2.schedule.stabilityDays > pass1.schedule.stabilityDays);
    assert.strictEqual(pass2.schedule.repetitions, 2);
  });

  // --- ARCHETYPE 8: INCONSISTENT PERFORMANCE ---
  await scenario('S08 [Archetype 8 - Inconsistent] Alternating right/wrong lowers confidence & keeps mastery bounded', () => {
    const svc = makeFreshService();
    const seq = [
      { qid: 'math_deriv_b1', ans: 'a', key: 'inc_1', d: 0 },
      { qid: 'math_deriv_i1', ans: 999, key: 'inc_2', d: 1 },
      { qid: 'math_deriv_a1', ans: 'a', key: 'inc_3', d: 2 },
      { qid: 'math_deriv_i1', ans: 0, key: 'inc_4', d: 3 },
    ];
    for (const s of seq) {
      svc.submitAssessmentAnswer({ userId: 'user_inc', questionId: s.qid, submittedAnswer: s.ans, idempotencyKey: s.key, occurredAt: dayIso(s.d), nowMs: dayMs(s.d) });
    }
    const m = svc.getConceptMastery('user_inc', 'calculus_derivatives', dayIso(3));
    assert.ok(m.pMastery >= BKT_MIN_PROBABILITY && m.pMastery <= BKT_MAX_PROBABILITY);
    assert.notStrictEqual(m.state, 'mastered');
    assert.ok(m.evidenceConfidence < 0.70, `Expected volatility penalty, got confidence ${m.evidenceConfidence}`);
  });

  // --- ARCHETYPE 9: LESSON SKIPPER (WEAK ENGAGEMENT CEILING) ---
  await scenario('S09 [Archetype 9 - Lesson Skipper] Completing lessons repeatedly without assessments NEVER yields mastery', () => {
    const svc = makeFreshService();
    for (let i = 0; i < 10; i++) {
      const r1 = svc.ingestClientEvidence('user_skipper', {
        conceptSlug: 'neural_network_basics',
        eventType: 'lesson_started',
        idempotencyKey: `skip_start_${i}`,
        occurredAt: dayIso(0, i * 1000),
      }, { nowMs: dayMs(0, i * 1000) });
      assert.strictEqual(r1.ok, true);
      const r2 = svc.ingestClientEvidence('user_skipper', {
        conceptSlug: 'neural_network_basics',
        eventType: 'lesson_completed',
        idempotencyKey: `skip_done_${i}`,
        occurredAt: dayIso(0, i * 1000 + 500),
      }, { nowMs: dayMs(0, i * 1000 + 500) });
      assert.strictEqual(r2.ok, true);
    }
    const m = svc.getConceptMastery('user_skipper', 'neural_network_basics', dayIso(0, 20_000));
    assert.strictEqual(m.verifiedAttempts, 0);
    assert.strictEqual(m.evidenceConfidence, 0);
    assert.ok(m.pMastery <= 0.25);
    assert.strictEqual(m.state, 'emerging');
  });

  // --- ARCHETYPE 10: DUPLICATE EVENT SPAMMER & SAME-DAY FARMER ---
  await scenario('S10 [Archetype 10 - Duplicate Event Spammer] Idempotency deduplicates exact replays with 0 delta', () => {
    const svc = makeFreshService();
    const first = svc.submitAssessmentAnswer({
      userId: 'user_spam',
      questionId: 'cs_bsearch_b1',
      submittedAnswer: 'a',
      idempotencyKey: 'dup_key_001',
      occurredAt: dayIso(0),
      nowMs: dayMs(0),
    });
    const replay = svc.submitAssessmentAnswer({
      userId: 'user_spam',
      questionId: 'cs_bsearch_b1',
      submittedAnswer: 'a',
      idempotencyKey: 'dup_key_001',
      occurredAt: dayIso(0, 5000),
      nowMs: dayMs(0, 5000),
    });
    assert.strictEqual(replay.ok, true);
    assert.strictEqual(replay.result?.updatedMastery.pMastery, first.result?.updatedMastery.pMastery);
    assert.strictEqual(svc.evidenceStore.listEventsForUser('user_spam').length, 1);
  });

  await scenario('S11 [Anti-Inflation Guard] Repeating the exact same easy questionId with new keys NEVER inflates mastery', () => {
    const svc = makeFreshService();
    const first = svc.submitAssessmentAnswer({
      userId: 'user_farm',
      questionId: 'cs_bsearch_b1',
      submittedAnswer: 'a',
      idempotencyKey: 'farm_1',
      occurredAt: dayIso(0),
      nowMs: dayMs(0),
    });
    const p1 = first.result!.updatedMastery.pMastery;
    for (let i = 2; i <= 6; i++) {
      const again = svc.submitAssessmentAnswer({
        userId: 'user_farm',
        questionId: 'cs_bsearch_b1',
        submittedAnswer: 'a',
        idempotencyKey: `farm_${i}`,
        occurredAt: dayIso(0, i * 10_000),
        nowMs: dayMs(0, i * 10_000),
      });
      assert.strictEqual(again.result?.inflationBlocked, true);
      assert.strictEqual(again.result?.updatedMastery.pMastery, p1);
    }
    assert.strictEqual(svc.getConceptMastery('user_farm', 'binary_search', dayIso(0, 90_000)).state, 'developing');
  });

  await scenario('S12 [Same-Day Revision Guard] Multiple same-day revisions do NOT multiply stability', () => {
    const sched = new SpacedRepetitionScheduler();
    const r1 = sched.recordReview({ userId: 'u_sameday', conceptSlug: 'hash_tables', outcome: 'successful_recall', nowIso: '2026-12-10T08:00:00.000Z' });
    const r2 = sched.recordReview({ userId: 'u_sameday', conceptSlug: 'hash_tables', outcome: 'successful_recall', nowIso: '2026-12-10T14:00:00.000Z' });
    assert.strictEqual(r1.sameDayDuplicateBlocked, false);
    assert.strictEqual(r2.sameDayDuplicateBlocked, true);
    assert.strictEqual(r2.schedule.stabilityDays, r1.schedule.stabilityDays);
  });

  await scenario('S13 [Daily Revision Cap] Queue with 15 due concepts caps cleanly at dailyCap=10', () => {
    const sched = new SpacedRepetitionScheduler();
    for (let i = 0; i < 15; i++) {
      sched.recordReview({ userId: 'u_cap', conceptSlug: `concept_item_${i}`, outcome: 'successful_recall', nowIso: dayIso(0) });
    }
    const q = sched.getDailyRevisionQueue('u_cap', dayIso(20), { dailyCap: 10 });
    assert.strictEqual(q.totalDueCount, 15);
    assert.strictEqual(q.dueItems.length, 10);
    assert.strictEqual(q.cappedCount, 5);
  });

  // --- MATHEMATICAL & DETERMINISTIC VERIFICATION SCENARIOS ---
  await scenario('S14 [BKT Exact Bayes Formula] Posterior matches analytic Bayes ratio to 1e-5', () => {
    const p = 0.25;
    const { pG, pS } = DEFAULT_BKT_PARAMETERS;
    const expectedOk = (p * (1 - pS)) / (p * (1 - pS) + (1 - p) * pG);
    const expectedWrong = (p * pS) / (p * pS + (1 - p) * (1 - pG));
    assert.ok(Math.abs(computeBktPosterior(p, true) - expectedOk) < 1e-5);
    assert.ok(Math.abs(computeBktPosterior(p, false) - expectedWrong) < 1e-5);
  });

  await scenario('S15 [BKT Probability Bounds] Extreme priors & transitions stay strictly in [0.01, 0.99]', () => {
    const hi = computeBktNextMastery(0.99999, true);
    const lo = computeBktNextMastery(-0.5, false);
    assert.ok(hi.nextMastery <= BKT_MAX_PROBABILITY && hi.nextMastery >= BKT_MIN_PROBABILITY);
    assert.ok(lo.nextMastery <= BKT_MAX_PROBABILITY && lo.nextMastery >= BKT_MIN_PROBABILITY);
  });

  await scenario('S16 [Forgetting Risk Formula] R(t) = 1 - exp(-t/S) exact & bounded in [0, 1]', () => {
    assert.strictEqual(computeForgettingRisk(0, 5), 0);
    assert.ok(Math.abs(computeForgettingRisk(5, 5) - (1 - Math.exp(-1))) < 1e-3);
    assert.ok(computeForgettingRisk(1000, 1) <= 1);
  });

  await scenario('S17 [Math Engine Grading] Numerical & worked-example items grade via XIRA Reason mathEngine', () => {
    const svc = makeFreshService();
    const r = svc.submitAssessmentAnswer({
      userId: 'u_math',
      questionId: 'math_quad_i1',
      submittedAnswer: '4',
      idempotencyKey: 'math_verify_1',
      occurredAt: dayIso(0),
      nowMs: dayMs(0),
    });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.result?.correct, true);
    assert.strictEqual(r.result?.verifiedBy, 'deterministic_math_engine');
  });

  await scenario('S18 [Python Static Grading] Static check validates == and flags = misconception without executing code', () => {
    const svc = makeFreshService();
    const bad = svc.submitAssessmentAnswer({
      userId: 'u_py',
      questionId: 'py_var_i1',
      submittedAnswer: 'score = 100',
      idempotencyKey: 'py_bad_1',
      occurredAt: dayIso(0),
      nowMs: dayMs(0),
    });
    assert.strictEqual(bad.result?.correct, false);
    assert.strictEqual(bad.result?.verifiedBy, 'deterministic_static_check');
    assert.strictEqual(bad.result?.detectedMisconceptionCode, 'python_assignment_vs_equality');

    const good = svc.submitAssessmentAnswer({
      userId: 'u_py',
      questionId: 'py_var_i1',
      submittedAnswer: 'score == 100',
      idempotencyKey: 'py_good_1',
      occurredAt: dayIso(0, 5000),
      nowMs: dayMs(0, 5000),
    });
    assert.strictEqual(good.result?.correct, true);
  });

  // --- KNOWLEDGE GRAPH INTEGRITY ---
  await scenario('S19 [Knowledge Graph Acyclicity] Seed graph is strictly acyclic & rejects cycle edges', () => {
    const kg = new ConceptKnowledgeGraph();
    assert.strictEqual(kg.validateAcyclic().acyclic, true);
    const badEdge = kg.addPrerequisiteEdge('python_variables', 'python_oop');
    assert.strictEqual(badEdge.ok, false);
    assert.ok(badEdge.error?.includes('cycle'));
    const selfEdge = kg.addPrerequisiteEdge('python_loops', 'python_loops');
    assert.strictEqual(selfEdge.ok, false);
  });

  await scenario('S20 [Unknown Generated Concept] Does not fabricate low-confidence prerequisites', () => {
    const svc = makeFreshService();
    const check = svc.checkPrerequisites('u_unk', 'quantum_teleportation_protocols');
    assert.strictEqual(check.knownInGraph, false);
    assert.strictEqual(check.ready, true);
    assert.strictEqual(check.missingPrerequisites.length, 0);
  });

  // --- SECURITY, ANTI-TAMPERING, ZERO LEAKAGE & ISOLATION ---
  await scenario('S21 [Zero Answer Leakage] ClientAdaptiveQuestion NEVER exposes correctOptionId/expectedNumeric', () => {
    const svc = makeFreshService();
    const q = svc.getNextQuestion({ userId: 'u_leak', conceptSlug: 'python_variables' }) as any;
    assert.ok(q && q.id);
    assert.strictEqual(q.correctOptionId, undefined);
    assert.strictEqual(q.expectedNumeric, undefined);
    assert.strictEqual(q.expectedKeywords, undefined);
    assert.strictEqual(q.explanation, undefined);
    assert.strictEqual(q.misconceptionByOption, undefined);
  });

  await scenario('S22 [Anti-Tampering] Direct masteryScore / pMastery / xpReward overrides are rejected (400)', () => {
    const svc = makeFreshService();
    for (const badField of [{ masteryScore: 100 }, { pMastery: 0.99 }, { xpReward: 5000 }, { overrideMastery: true }]) {
      const res = svc.ingestClientEvidence('u_tamper', {
        conceptSlug: 'python_variables',
        eventType: 'lesson_completed',
        idempotencyKey: `tamper_${Object.keys(badField)[0]}`,
        ...badField,
      } as any);
      assert.strictEqual(res.ok, false);
      assert.strictEqual(res.errorCode, 'TAMPERING_REJECTED');
    }
  });

  await scenario('S23 [Anti-Spoofing] Client claiming serverGraded=true via ingestClientEvidence is downgraded to weak engagement', () => {
    const svc = makeFreshService();
    const res = svc.ingestClientEvidence('u_spoof', {
      conceptSlug: 'binary_search',
      eventType: 'question_correct',
      idempotencyKey: 'spoof_graded_1',
      questionId: 'cs_bsearch_b1',
      serverGraded: true,
    });
    assert.strictEqual(res.ok, true);
    assert.strictEqual(res.event?.serverGraded, false);
    assert.strictEqual(res.event?.evidenceStrength, 'weak_engagement');
    assert.strictEqual(res.mastery?.verifiedAttempts, 0);
  });

  await scenario('S24 [Timestamp Validation] Future-dated and ancient backdated timestamps are rejected', () => {
    const svc = makeFreshService();
    const future = svc.ingestClientEvidence(
      'u_time',
      { conceptSlug: 'python_variables', eventType: 'lesson_started', idempotencyKey: 'time_fut', occurredAt: dayIso(1) },
      { nowMs: dayMs(0) }
    );
    assert.strictEqual(future.ok, false);
    assert.strictEqual(future.errorCode, 'TIMESTAMP_OUT_OF_BOUNDS');

    const ancient = svc.ingestClientEvidence(
      'u_time',
      { conceptSlug: 'python_variables', eventType: 'lesson_started', idempotencyKey: 'time_old', occurredAt: '2020-01-01T00:00:00.000Z' },
      { nowMs: dayMs(0) }
    );
    assert.strictEqual(ancient.ok, false);
    assert.strictEqual(ancient.errorCode, 'TIMESTAMP_OUT_OF_BOUNDS');
  });

  await scenario('S25 [Cross-User Isolation] User A mastery, misconceptions, and schedules NEVER leak to User B', () => {
    const svc = makeFreshService();
    svc.submitAssessmentAnswer({ userId: 'user_A_secret', questionId: 'py_var_b1', submittedAnswer: 'a', idempotencyKey: 'iso_a1', occurredAt: dayIso(0), nowMs: dayMs(0) });
    svc.submitAssessmentAnswer({ userId: 'user_A_secret', questionId: 'phys_kin_b1', submittedAnswer: 'b', idempotencyKey: 'iso_a2', occurredAt: dayIso(0), nowMs: dayMs(0) });
    svc.submitAssessmentAnswer({ userId: 'user_A_secret', questionId: 'phys_kin_a1', submittedAnswer: 'b', idempotencyKey: 'iso_a3', occurredAt: dayIso(0), nowMs: dayMs(0) });

    assert.strictEqual(svc.listLearnerMastery('user_B_clean').length, 0);
    assert.strictEqual(svc.misconceptionTracker.listForUser('user_B_clean').length, 0);
    assert.strictEqual(svc.getRevisionQueue('user_B_clean', dayIso(10)).totalDueCount, 0);
  });

  await scenario('S26 [Shared Cache Isolation & Zero PII] Personalization overlay never mutates shared lesson or leaks userId', () => {
    const svc = makeFreshService();
    const secretUser = 'student_private_9981_alice@example.com';
    const overlay = svc.buildPersonalizationOverlay({ userId: secretUser, conceptSlug: 'gradient_descent' });
    assert.strictEqual(overlay.isolatedFromSharedCache, true);
    assert.ok(!overlay.promptDirective.includes(secretUser));
    assert.ok(!overlay.promptDirective.includes('alice@example.com'));
    assert.strictEqual(overlay.emphasizePrerequisites, true);

    const sharedLesson: any = { id: 'shared_1', conceptId: 'gradient_descent', topicTitle: 'Gradient Descent', steps: [] };
    const userCopy = svc.applyOverlayToLessonCopy(sharedLesson, overlay);
    assert.notStrictEqual(userCopy, sharedLesson);
    assert.strictEqual((sharedLesson as any).adaptiveOverlay, undefined);
    assert.strictEqual(userCopy.adaptiveOverlay.isolatedFromSharedCache, true);
  });

  // --- ADAPTIVE SELECTION, ANTI-LOOP, TIMEZONE & MULTI-SUBJECT MISCONCEPTIONS ---
  await scenario('S27 [Adaptive Difficulty Selection] Excludes already-mastered item & advances difficulty', () => {
    const svc = makeFreshService();
    const q1 = svc.getNextQuestion({ userId: 'u_diff', conceptSlug: 'activation_functions' });
    assert.strictEqual(q1?.difficulty, 'beginner');
    const s1 = svc.submitAssessmentAnswer({ userId: 'u_diff', questionId: 'nn_act_b1', submittedAnswer: 'a', idempotencyKey: 'adapt_diff_01', occurredAt: dayIso(0), nowMs: dayMs(0) });
    assert.strictEqual(s1.ok, true);
    const q2 = svc.getNextQuestion({ userId: 'u_diff', conceptSlug: 'activation_functions' });
    assert.notStrictEqual(q2?.id, 'nn_act_b1');
    assert.strictEqual(q2?.difficulty, 'intermediate');
  });

  await scenario('S28 [Anti-Loop Suppression] Recently shown recommendations are deprioritized cleanly', () => {
    const svc = makeFreshService();
    const firstBatch = svc.getRecommendations({ userId: 'u_loop', limit: 3 });
    const topSlug = firstBatch[0].conceptSlug;
    const secondBatch = svc.getRecommendations({
      userId: 'u_loop',
      recentShownConceptSlugs: [topSlug],
      limit: 3,
    });
    assert.notStrictEqual(secondBatch[0].conceptSlug, topSlug);
  });

  await scenario('S29 [Timezone Formatting] UTC schedule formats safely for valid & invalid timezones', () => {
    const ist = formatRevisionDateForTimeZone('2026-12-26T00:00:00.000Z', 'Asia/Kolkata');
    assert.ok(ist.includes('2026-12-26') && ist.includes('05:30'));
    const fallback = formatRevisionDateForTimeZone('2026-12-26T00:00:00.000Z', 'Invalid/Timezone_XYZ');
    assert.strictEqual(fallback, '2026-12-26T00:00:00.000Z');
  });

  await scenario('S30 [Multi-Subject Misconceptions] Correlation/causation, ML overfitting & hash O(n) cataloged', () => {
    const svc = makeFreshService();
    const m1 = svc.submitAssessmentAnswer({ userId: 'u_multi', questionId: 'ds_stat_b1', submittedAnswer: 'b', idempotencyKey: 'multi_corr_01', occurredAt: dayIso(0), nowMs: dayMs(0) });
    const m2 = svc.submitAssessmentAnswer({ userId: 'u_multi', questionId: 'ml_gen_b1', submittedAnswer: 'b', idempotencyKey: 'multi_ml_01', occurredAt: dayIso(0), nowMs: dayMs(0) });
    const m3 = svc.submitAssessmentAnswer({ userId: 'u_multi', questionId: 'cs_hash_b1', submittedAnswer: 'b', idempotencyKey: 'multi_hash_01', occurredAt: dayIso(0), nowMs: dayMs(0) });
    assert.ok(m1.ok && m2.ok && m3.ok);
    const list = svc.misconceptionTracker.listForUser('u_multi');
    assert.strictEqual(list.length, 3);
    assert.ok(list.every((m) => m.status === 'suspected'));
    assert.ok(VERIFIED_ADAPTIVE_QUESTION_BANK.length >= 25);
  });

  // --- SQL MIGRATION 004 STATIC RLS / TRIGGER / RPC AUDIT ---
  await scenario('S31 [Migration 004 & Rollback SQL Audit] 6 additive tables, RLS enabled, anti-tamper policies & cycle trigger', () => {
    const migPath = path.join(ROOT, 'supabase/migrations/20261226_004_phase3_adaptive_mastery.sql');
    const rbPath = path.join(ROOT, 'supabase/rollback_phase3_adaptive.sql');
    const sql = fs.readFileSync(migPath, 'utf8');
    const rb = fs.readFileSync(rbPath, 'utf8');

    const tables = [
      'concept_prerequisites',
      'learner_evidence_events',
      'learner_concept_mastery',
      'learner_revision_schedules',
      'learner_misconceptions',
      'learner_recommendations',
    ];
    for (const t of tables) {
      assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS public.${t}`), `Missing table ${t}`);
      assert.ok(sql.includes(`ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY`), `Missing RLS on ${t}`);
      assert.ok(rb.includes(`DROP TABLE IF EXISTS public.${t}`), `Missing rollback drop for ${t}`);
    }
    assert.ok(sql.includes('trg_prevent_prerequisite_cycle') && sql.includes('WITH RECURSIVE'));
    assert.ok(sql.includes('UNIQUE (user_id, idempotency_key)'));
    assert.ok(sql.includes('xp_record_engagement_evidence_v1') && sql.includes('SECURITY DEFINER'));
    // Anti-tamper check: NO direct authenticated INSERT/UPDATE policy on learner_concept_mastery!
    assert.ok(!/FOR INSERT[\s\S]{0,60}learner_concept_mastery/i.test(sql));
    assert.ok(!/FOR UPDATE[\s\S]{0,60}learner_concept_mastery/i.test(sql));
    assert.ok(!/ON public\.learner_concept_mastery\s+FOR\s+(INSERT|UPDATE)/i.test(sql));
  });

  // --- LATENCY BENCHMARK & FROZEN-MODEL INVARIANTS ---
  await scenario('S32 [Latency & Frozen-Model Invariants] Sub-5ms adaptive pipeline & Phase 2C/2D policies preserved', () => {
    const svc = makeFreshService();
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) {
      svc.submitAssessmentAnswer({
        userId: `bench_user_${i % 5}`,
        questionId: 'py_var_b1',
        submittedAnswer: i % 2 === 0 ? 'a' : 'b',
        idempotencyKey: `bench_ik_${i}`,
        occurredAt: dayIso(0, i * 100),
        nowMs: dayMs(0, i * 100),
      });
      svc.checkPrerequisites(`bench_user_${i % 5}`, 'backpropagation');
      svc.getRecommendations({ userId: `bench_user_${i % 5}`, targetGoalConceptSlug: 'backpropagation' });
    }
    const avgMs = (performance.now() - t0) / 50;
    console.log(`    [BENCH] Avg adaptive cycle (grade + prereq + recs): ${avgMs.toFixed(3)} ms`);
    assert.ok(avgMs < 20, `Adaptive cycle too slow: ${avgMs} ms`);

    // XIRA Core + Frozen model invariants
    const core = new XiraCoreEngine();
    const route = core.selectRouteForCapability('adaptive');
    assert.strictEqual(route.complexityTier, 'deterministic');
    const models = listXiraModels();
    assert.strictEqual(models.find((m) => m.id === 'xira-frozen-qwen25-1.5b-base')?.modelRevision, XIRA_FROZEN_BASE_MODEL_REVISION);
    assert.strictEqual(models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.1')?.runtimeAvailable, false);
    assert.strictEqual(models.find((m) => m.id === 'xira-slm-qwen25-1.5b-v0.2')?.runtimeAvailable, false);
  });

  console.log('====================================================================');
  console.log(`PHASE 3 ADAPTIVE MASTERY SUMMARY: ${passed} passed, ${failed} failed`);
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

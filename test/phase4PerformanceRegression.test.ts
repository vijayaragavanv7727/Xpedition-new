/**
 * XPEDITION Phase 4 — Performance Optimization Regression & Engine Microbenchmark Suite
 *
 * Verifies:
 *   P4.1 XIRA AI single-flight deduplication, warm cache speedup & strict private/public isolation
 *   P4.2 Universal Lesson Engine concept normalization cache, invalidation & stale pruning
 *   P4.3 Adaptive Knowledge Graph & Recommendation Engine memoized DAG throughput
 *   P4.4 Bundle-splitting invariants, global preload removal & preserved disabled AI release gates
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { XiraCoreEngine } from '../lib/xira/core';
import { AiOrchestrator } from '../lib/ai/orchestrator';
import {
  clearConceptUnderstandingCache,
  understandConceptQuery,
} from '../lib/lessonEngine/conceptUnderstanding';
import { UniversalLessonRepository } from '../lib/lessonEngine/lessonRepository';
import { ConceptKnowledgeGraph } from '../lib/adaptive/knowledgeGraph';
import { generateAdaptiveRecommendations } from '../lib/adaptive/recommendationEngine';
import type { ConceptMasteryRecord } from '../lib/adaptive/types';

const ROOT = path.resolve(__dirname, '..');

async function run() {
  let passed = 0;
  let failed = 0;
  const failures: string[] = [];

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      passed += 1;
      console.log(`  [PASS] ${name}`);
    } catch (err: any) {
      failed += 1;
      failures.push(`${name}: ${err?.message || err}`);
      console.error(`  [FAIL] ${name}: ${err?.message || err}`);
    }
  }

  console.log('====================================================================');
  console.log('XPEDITION PHASE 4 — PERFORMANCE & ISOLATION REGRESSION SUITE');
  console.log('====================================================================');

  await test('P4.1 [XIRA AI Dedup, Cache & Private Isolation] Single-flights concurrent requests & isolates personal context', async () => {
    let providerCalls = 0;
    const mockOrchestrator = {
      generate: async () => {
        providerCalls += 1;
        await new Promise((r) => setTimeout(r, 40));
        return { ok: true, text: `Verified explanation #${providerCalls}`, provider: 'groq', modelUsed: 'mock-fast' };
      },
    } as unknown as AiOrchestrator;

    const xira = new XiraCoreEngine({ orchestrator: mockOrchestrator });

    // 5 concurrent identical requests from user_A -> single-flight deduplicates to 1 provider call!
    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () =>
        xira.explainOrChat({
          capability: 'explain',
          userId: 'user_A',
          message: 'Explain gradient descent intuition simply',
          stepContext: { conceptSlug: 'gradient_descent', conceptName: 'Gradient Descent', stepId: 's1', stepNumber: 1, stepTitle: 'Intuition' },
        })
      )
    );
    assert.strictEqual(providerCalls, 1, `Expected 1 provider call via single-flight dedup, got ${providerCalls}`);
    assert.ok(concurrent.every((r) => r.ok && r.data?.reply.includes('Verified explanation #1')));

    // Warm repeat from user_B (public non-personalized question, no adaptiveProfile) hits shared public cache in <5ms
    const t0 = performance.now();
    const warmHit = await xira.explainOrChat({
      capability: 'explain',
      userId: 'user_B',
      message: 'Explain gradient descent intuition simply',
      stepContext: { conceptSlug: 'gradient_descent', conceptName: 'Gradient Descent', stepId: 's1', stepNumber: 1, stepTitle: 'Intuition' },
    });
    const warmMs = performance.now() - t0;
    assert.strictEqual(warmHit.meta.cached, true);
    assert.strictEqual(providerCalls, 1, 'Warm public cache hit must make 0 extra LLM calls');
    assert.ok(warmMs < 25, `Warm cache lookup should be fast, got ${warmMs.toFixed(2)}ms`);

    // Personalized request for user_A (with adaptiveProfile) MUST NOT collide with user_B's personalized cache!
    const privA = await xira.explainOrChat({
      capability: 'explain',
      userId: 'user_A',
      message: 'Help me fix my specific mistake',
      adaptiveProfile: { preferredDifficulty: 'beginner', recentAccuracy: 0.25, misconceptionTopics: ['chain_rule'], explanationDepth: 'concise' },
      stepContext: { conceptSlug: 'backprop', conceptName: 'Backpropagation', stepId: 's2', stepNumber: 2, stepTitle: 'Chain Rule' },
    });
    assert.strictEqual(privA.meta.cached, false);
    assert.strictEqual(providerCalls, 2);

    const privB = await xira.explainOrChat({
      capability: 'explain',
      userId: 'user_B',
      message: 'Help me fix my specific mistake',
      adaptiveProfile: { preferredDifficulty: 'advanced', recentAccuracy: 0.85, misconceptionTopics: [], explanationDepth: 'deep' },
      stepContext: { conceptSlug: 'backprop', conceptName: 'Backpropagation', stepId: 's2', stepNumber: 2, stepTitle: 'Chain Rule' },
    });
    assert.strictEqual(privB.meta.cached, false, 'User B MUST NOT receive User A private cached response');
    assert.strictEqual(providerCalls, 3);
  });

  await test('P4.2 [Universal Lesson Engine Cache & Stale Recovery] Memoizes concept understanding & prunes expired cache cleanly', () => {
    clearConceptUnderstandingCache();
    const queries = ['Neural Networks', 'Binary Search', 'Photosynthesis', 'Quantum Computing', 'OOP', 'DBMS', 'Newton Laws', 'Calculus'];

    const tCold0 = performance.now();
    for (const q of queries) understandConceptQuery(q);
    const coldMs = performance.now() - tCold0;

    const tWarm0 = performance.now();
    for (let i = 0; i < 50; i++) {
      for (const q of queries) understandConceptQuery(q);
    }
    const warmTotalMs = performance.now() - tWarm0;
    const warmPerBatchMs = warmTotalMs / 50;
    assert.ok(warmPerBatchMs < 5, `Memoized batch should be <5ms, got ${warmPerBatchMs.toFixed(3)}ms`);

    // Verify mutation isolation of cached objects
    const u1 = understandConceptQuery('Photosynthesis');
    u1.prerequisites.push('MUTATED');
    const u2 = understandConceptQuery('Photosynthesis');
    assert.ok(!u2.prerequisites.includes('MUTATED'), 'Cached understanding must return defensive copies');

    // Verify stale cache pruning & explicit invalidation
    const repo = new UniversalLessonRepository(() => null);
    (repo as any).localLessons.set('k_expired', { lesson: {} as any, versionId: 'v1', expiresAt: Date.now() - 5000 });
    (repo as any).localLessons.set('k_live', { lesson: {} as any, versionId: 'v2', expiresAt: Date.now() + 60_000 });
    const pruned = repo.pruneExpiredLocalCache();
    assert.strictEqual(pruned.lessonsRemoved, 1);
    assert.strictEqual(repo.invalidateCachedLesson('k_live'), true);
    assert.strictEqual(repo.invalidateCachedLesson('k_live'), false);
    console.log(`    (Concept understanding: cold=${coldMs.toFixed(3)}ms, warmBatch=${warmPerBatchMs.toFixed(3)}ms for 8 concepts)`);
  });

  await test('P4.3 [Adaptive Knowledge Graph & Recommendation Throughput] Memoized DAG traversal stays fast & deterministic', () => {
    const graph = new ConceptKnowledgeGraph();
    const masteryRecords: ConceptMasteryRecord[] = [
      {
        userId: 'u_perf',
        conceptSlug: 'algebra_basics',
        pMastery: 0.88,
        state: 'mastered',
        evidenceConfidence: 0.9,
        verifiedAttempts: 4,
        verifiedCorrect: 4,
        verifiedIncorrect: 0,
        uniqueCorrectQuestionIds: ['q1', 'q2', 'q3', 'q4'],
        recentOutcomes: [true, true, true, true],
        consecutiveIncorrect: 0,
        weakEngagementCount: 2,
        hintCount: 0,
        bktParams: { pL0: 0.15, pT: 0.18, pG: 0.22, pS: 0.1, calibrationStatus: 'initial_heuristic_uncalibrated' },
        lastVerifiedAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        userId: 'u_perf',
        conceptSlug: 'gradient_descent',
        pMastery: 0.31,
        state: 'emerging',
        evidenceConfidence: 0.45,
        verifiedAttempts: 2,
        verifiedCorrect: 0,
        verifiedIncorrect: 2,
        uniqueCorrectQuestionIds: [],
        recentOutcomes: [false, false],
        consecutiveIncorrect: 2,
        weakEngagementCount: 1,
        hintCount: 1,
        bktParams: { pL0: 0.15, pT: 0.18, pG: 0.22, pS: 0.1, calibrationStatus: 'initial_heuristic_uncalibrated' },
        lastVerifiedAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const t0 = performance.now();
    let lastRecs: any[] = [];
    for (let i = 0; i < 200; i++) {
      lastRecs = generateAdaptiveRecommendations({
        userId: 'u_perf',
        masteryRecords,
        activeMisconceptions: [],
        dueRevisions: [],
        targetGoalConceptSlug: 'gradient_descent',
        preferredSubjects: ['Artificial Intelligence', 'Mathematics'],
        graph,
      });
    }
    const elapsedMs = performance.now() - t0;
    assert.ok(lastRecs.length >= 3);
    assert.strictEqual(lastRecs[0].reasonCode, 'missing_prerequisite');
    assert.ok(elapsedMs < 500, `200 adaptive recommendation runs should finish <500ms, took ${elapsedMs.toFixed(2)}ms`);
    console.log(`    (Adaptive recommendations: 200 full graph rankings in ${elapsedMs.toFixed(2)}ms -> ${(elapsedMs / 200).toFixed(3)}ms/call)`);
  });

  await test('P4.4 [Bundle Hygiene & Preserved Release Gates] Enforces code-splitting invariants & disabled experimental AI flags', () => {
    const rootLayout = fs.readFileSync(path.join(ROOT, 'app/layout.tsx'), 'utf8');
    assert.ok(!rootLayout.includes('learning-camp.png'), 'Global root layout must not preload World-only PNG');

    const buddySpeech = fs.readFileSync(path.join(ROOT, 'components/ui/BuddySpeech.tsx'), 'utf8');
    assert.ok(buddySpeech.includes("import('@/components/buddy/BuddyScene')"), 'BuddySpeech must dynamic-import BuddyScene');

    const learnDetail = fs.readFileSync(path.join(ROOT, 'app/learn/[conceptId]/page.tsx'), 'utf8');
    assert.ok(!learnDetail.includes("from '@/lib/pdf'"), 'Learn concept page must not statically import jsPDF');

    const sessionSummary = fs.readFileSync(path.join(ROOT, 'app/session-summary/page.tsx'), 'utf8');
    assert.ok(!sessionSummary.includes("from '@/lib/pdf'"), 'Session summary must not statically import jsPDF');

    const smartBoard = fs.readFileSync(path.join(ROOT, 'components/classroom/SmartBoard.tsx'), 'utf8');
    assert.ok(smartBoard.includes("import('./SmartBoardVisualRenderer')"), 'SmartBoard must lazy-load SmartBoardVisualRenderer');
    assert.ok(smartBoard.includes("import('./visuals/ProgrammaticVisualStage')"), 'SmartBoard must lazy-load ProgrammaticVisualStage');

    const worldStage = fs.readFileSync(path.join(ROOT, 'components/world/WorldStage.tsx'), 'utf8');
    assert.ok(worldStage.includes('visibilitychange') && worldStage.includes('React.memo'), 'WorldStage must pause on hidden tab and memoize entities');

    assert.notStrictEqual(process.env.PAID_AI_ENABLED, 'true');
    assert.notStrictEqual(process.env.XIRA_GENERATIVE_IMAGE_ENABLED, 'true');
    assert.notStrictEqual(process.env.XIRA_SLM_ENABLED, 'true');
  });

  console.log('====================================================================');
  console.log(`PHASE 4 PERFORMANCE SUITE SUMMARY: ${passed} passed, ${failed} failed`);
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

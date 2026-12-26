/**
 * XPEDITION Phase 3 — Milestone 3.5: Misconception Detection & Resolution Tracker
 *
 * Detects repeated conceptual error patterns from verified evidence without
 * permanently labeling learners from a single accidental slip:
 *   - 1 signal -> status: 'suspected' (monitored, not aggressively flagged)
 *   - >= 2 corroborating signals -> status: 'active' (triggers targeted remediation)
 *   - Subsequent verified mastery / consecutive clean answers -> status: 'resolved'
 */

import crypto from 'crypto';
import { normalizeConceptId } from '../concepts/conceptRegistry';
import type { MisconceptionRecord } from './types';

export interface MisconceptionCatalogEntry {
  code: string;
  conceptSlug: string;
  category: string;
  description: string;
  remediationStrategy: string;
}

export const MISCONCEPTION_CATALOG: Readonly<Record<string, MisconceptionCatalogEntry>> = Object.freeze({
  velocity_acceleration_confusion: {
    code: 'velocity_acceleration_confusion',
    conceptSlug: 'kinematics_motion',
    category: 'physics_kinematics',
    description: 'Confuses constant non-zero velocity with non-zero acceleration, or assumes zero velocity implies zero acceleration.',
    remediationStrategy: 'Contrast velocity (rate of position change) against acceleration (rate of velocity change) using a constant-speed car and a ball at its apex.',
  },
  python_assignment_vs_equality: {
    code: 'python_assignment_vs_equality',
    conceptSlug: 'python_variables',
    category: 'programming_syntax',
    description: 'Confuses the single `=` assignment operator with the double `==` equality comparison operator.',
    remediationStrategy: 'Show a memory-box analogy: `x = 5` places 5 inside box x, while `x == 5` asks a yes/no question without changing box x.',
  },
  loop_reassignment_vs_accumulation: {
    code: 'loop_reassignment_vs_accumulation',
    conceptSlug: 'python_loops',
    category: 'programming_iteration',
    description: 'Overwrites an accumulator variable (`total = n`) inside a loop instead of accumulating (`total = total + n`).',
    remediationStrategy: 'Trace iteration-by-iteration state table showing how `total = n` discards previous elements while `total += n` builds the sum.',
  },
  gamblers_fallacy_independence: {
    code: 'gamblers_fallacy_independence',
    conceptSlug: 'probability_basics',
    category: 'probability_reasoning',
    description: 'Assumes independent trials remember prior outcomes and are "due" to reverse or continue a streak.',
    remediationStrategy: 'Demonstrate memoryless independent trials: P(next outcome) depends only on the current mechanism, not past flips.',
  },
  correlation_implies_causation: {
    code: 'correlation_implies_causation',
    conceptSlug: 'statistics_basics',
    category: 'statistical_inference',
    description: 'Concludes that strong statistical correlation automatically proves direct cause-and-effect.',
    remediationStrategy: 'Introduce confounding third variables (e.g., summer temperature driving both ice cream sales and swimming incidents).',
  },
  training_accuracy_equals_generalization: {
    code: 'training_accuracy_equals_generalization',
    conceptSlug: 'machine_learning_basics',
    category: 'ml_evaluation',
    description: 'Treats high training accuracy as proof of real-world generalization while ignoring unseen test performance.',
    remediationStrategy: 'Compare memorization of practice questions against solving unseen exam questions; inspect train-vs-test gap.',
  },
  activation_function_purpose: {
    code: 'activation_function_purpose',
    conceptSlug: 'activation_functions',
    category: 'deep_learning_architecture',
    description: 'Misunderstands why neural networks need non-linear activation functions between linear matrix layers.',
    remediationStrategy: 'Show algebraically that W2(W1·x) = (W2W1)x stays linear unless a non-linearity like ReLU bends the space.',
  },
  hash_table_always_o1: {
    code: 'hash_table_always_o1',
    conceptSlug: 'hash_tables',
    category: 'algorithms_complexity',
    description: 'Assumes hash table lookups are always O(1) even under worst-case hash collisions.',
    remediationStrategy: 'Distinguish O(1) expected average time with uniform hashing from O(n) worst-case linear chain traversal under collisions.',
  },
});

export const CORROBORATION_THRESHOLD_ACTIVE = 2;

export class MisconceptionTracker {
  private recordsByUser = new Map<string, Map<string, MisconceptionRecord>>();

  private recKey(conceptSlug: string, code: string): string {
    return `${conceptSlug}::${code}`;
  }

  /**
   * Records a misconception signal from a verified incorrect attempt.
   * Requires >= 2 corroborating signals before promoting status from 'suspected' to 'active'.
   */
  recordSignal(params: {
    userId: string;
    conceptSlug: string;
    code: string;
    evidenceId: string;
    occurredAt?: string;
  }): MisconceptionRecord | null {
    const slug = normalizeConceptId(params.conceptSlug);
    const code = String(params.code || '').trim();
    if (!slug || !code) return null;

    const catalog = MISCONCEPTION_CATALOG[code];
    const nowIso = params.occurredAt || new Date().toISOString();
    const userMap = this.recordsByUser.get(params.userId) ?? new Map<string, MisconceptionRecord>();
    const key = this.recKey(slug, code);
    const existing = userMap.get(key);

    if (existing) {
      if (!existing.supportingEvidenceIds.includes(params.evidenceId)) {
        existing.supportingEvidenceIds.push(params.evidenceId);
      }
      existing.corroboratingCount = existing.supportingEvidenceIds.length;
      existing.lastObservedAt = nowIso;
      if (existing.corroboratingCount >= CORROBORATION_THRESHOLD_ACTIVE) {
        existing.status = 'active';
        existing.resolvedAt = null;
      }
      existing.confidence = Math.min(0.95, Number((0.35 + existing.corroboratingCount * 0.25).toFixed(3)));
      userMap.set(key, existing);
      this.recordsByUser.set(params.userId, userMap);
      return { ...existing, supportingEvidenceIds: [...existing.supportingEvidenceIds] };
    }

    const created: MisconceptionRecord = {
      id: crypto.randomUUID(),
      userId: params.userId,
      conceptSlug: slug,
      category: catalog?.category || 'conceptual_gap',
      code,
      description: catalog?.description || `Recurring conceptual error (${code}) observed in ${slug}.`,
      supportingEvidenceIds: [params.evidenceId],
      corroboratingCount: 1,
      confidence: 0.40,
      remediationStrategy:
        catalog?.remediationStrategy || 'Review the foundational contrast and complete a guided worked example.',
      status: 'suspected', // NEVER marked 'active' on a single slip!
      firstObservedAt: nowIso,
      lastObservedAt: nowIso,
      resolvedAt: null,
    };

    userMap.set(key, created);
    this.recordsByUser.set(params.userId, userMap);
    return { ...created, supportingEvidenceIds: [...created.supportingEvidenceIds] };
  }

  /**
   * Resolves active/suspected misconceptions for a concept once the learner demonstrates
   * genuine recovery (e.g., >= 2 consecutive verified correct answers or mastery >= 0.72).
   */
  evaluateResolution(params: {
    userId: string;
    conceptSlug: string;
    recentOutcomes: boolean[];
    pMastery: number;
    occurredAt?: string;
  }): MisconceptionRecord[] {
    const slug = normalizeConceptId(params.conceptSlug);
    const userMap = this.recordsByUser.get(params.userId);
    if (!userMap || !slug) return [];

    const lastTwoCorrect =
      params.recentOutcomes.length >= 2 &&
      params.recentOutcomes[params.recentOutcomes.length - 1] === true &&
      params.recentOutcomes[params.recentOutcomes.length - 2] === true;

    const shouldResolve = lastTwoCorrect || params.pMastery >= 0.75;
    if (!shouldResolve) return [];

    const nowIso = params.occurredAt || new Date().toISOString();
    const resolved: MisconceptionRecord[] = [];
    for (const [k, rec] of userMap.entries()) {
      if (rec.conceptSlug === slug && rec.status !== 'resolved') {
        rec.status = 'resolved';
        rec.resolvedAt = nowIso;
        rec.confidence = Number(Math.max(0.1, rec.confidence * 0.35).toFixed(3));
        userMap.set(k, rec);
        resolved.push({ ...rec, supportingEvidenceIds: [...rec.supportingEvidenceIds] });
      }
    }
    return resolved;
  }

  listForUser(userId: string, options?: { status?: MisconceptionRecord['status']; conceptSlug?: string }): MisconceptionRecord[] {
    const userMap = this.recordsByUser.get(userId);
    if (!userMap) return [];
    const targetSlug = options?.conceptSlug ? normalizeConceptId(options.conceptSlug) : undefined;
    return Array.from(userMap.values())
      .filter((r) => (!options?.status || r.status === options.status) && (!targetSlug || r.conceptSlug === targetSlug))
      .map((r) => ({ ...r, supportingEvidenceIds: [...r.supportingEvidenceIds] }));
  }

  clearUser(userId: string): void {
    this.recordsByUser.delete(userId);
  }
}

export const defaultMisconceptionTracker = new MisconceptionTracker();

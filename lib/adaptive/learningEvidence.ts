/**
 * XPEDITION Phase 3 — Milestone 3.1: Unified Learning Evidence Ingestion & Knowledge Store
 *
 * Provides:
 *   - Strict server-side input validation & concept slug normalization
 *   - Idempotency key deduplication scoped per (userId, idempotencyKey)
 *   - Timestamp sanity bounds (prevents future/spoofed backdated timestamps)
 *   - Clear separation between weak engagement and verified assessment evidence
 *   - Strict per-user isolation (User A can never inspect or mutate User B's state)
 *   - Transactional per-user state updates with rollback on error
 *   - Explicit rejection of client-supplied mastery/reward tampering fields
 */

import crypto from 'crypto';
import { normalizeConceptId } from '../concepts/conceptRegistry';
import { scrubPii } from '../security/piiScrubber';
import { applyEvidenceToMastery, createColdStartMasteryRecord } from './bktMastery';
import type {
  ConceptMasteryRecord,
  EvidenceProvenance,
  EvidenceStrength,
  LearningEvidenceEvent,
  LearningEvidenceEventInput,
  LearningEvidenceEventType,
} from './types';

export const ALLOWED_EVIDENCE_EVENT_TYPES: ReadonlySet<LearningEvidenceEventType> = new Set([
  'lesson_started',
  'lesson_completed',
  'question_attempted',
  'question_correct',
  'question_incorrect',
  'hint_requested',
  'concept_revised',
  'assessment_completed',
  'misconception_identified',
  'mastery_reassessed',
]);

const ALLOWED_PROVENANCE: ReadonlySet<EvidenceProvenance> = new Set([
  'classroom',
  'adaptive_assessment',
  'spaced_revision',
  'xira_tutor',
  'server_reassessment',
]);

/** Max allowed clock skew into the future: 5 minutes. */
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
/** Max allowed historical backdate: 2 years. */
const MAX_PAST_AGE_MS = 2 * 365 * 24 * 60 * 60 * 1000;

export function classifyEvidenceStrength(
  eventType: LearningEvidenceEventType,
  serverGraded: boolean
): EvidenceStrength {
  if (
    serverGraded &&
    (eventType === 'question_correct' ||
      eventType === 'question_incorrect' ||
      eventType === 'assessment_completed' ||
      eventType === 'concept_revised')
  ) {
    return 'verified_assessment';
  }
  if (eventType === 'misconception_identified' || eventType === 'mastery_reassessed') {
    return 'diagnostic_signal';
  }
  return 'weak_engagement';
}

export interface ValidatedEvidenceResult {
  ok: boolean;
  errorCode?: string;
  errorMessage?: string;
  event?: LearningEvidenceEvent;
}

/**
 * Validates and normalizes an incoming learning evidence payload for an authenticated user.
 * Never trusts client-computed mastery scores, XP, or arbitrary PII.
 */
export function validateLearningEvidenceInput(
  userId: string,
  raw: LearningEvidenceEventInput & Record<string, unknown>,
  options?: { nowMs?: number; allowServerGradedFlag?: boolean }
): ValidatedEvidenceResult {
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId || cleanUserId.length < 3 || cleanUserId.length > 128) {
    return { ok: false, errorCode: 'UNAUTHORIZED_USER', errorMessage: 'Authenticated userId is required.' };
  }

  // Reject explicit client attempts to directly inject masteryScore or reward overrides
  if (
    raw.masteryScore !== undefined ||
    raw.pMastery !== undefined ||
    raw.xpReward !== undefined ||
    raw.overrideMastery !== undefined
  ) {
    return {
      ok: false,
      errorCode: 'TAMPERING_REJECTED',
      errorMessage: 'Direct mastery score or reward overrides are prohibited; mastery is computed server-side from verified evidence.',
    };
  }

  const conceptSlug = normalizeConceptId(raw.conceptSlug);
  if (!conceptSlug || conceptSlug.length < 2 || conceptSlug.length > 80) {
    return { ok: false, errorCode: 'INVALID_CONCEPT', errorMessage: 'Valid canonical conceptSlug is required.' };
  }

  const eventType = raw.eventType as LearningEvidenceEventType;
  if (!ALLOWED_EVIDENCE_EVENT_TYPES.has(eventType)) {
    return { ok: false, errorCode: 'INVALID_EVENT_TYPE', errorMessage: `Unsupported eventType "${String(raw.eventType)}".` };
  }

  const idempotencyKey = String(raw.idempotencyKey || '').trim();
  if (!idempotencyKey || idempotencyKey.length < 6 || idempotencyKey.length > 128 || !/^[A-Za-z0-9:._-]+$/.test(idempotencyKey)) {
    return {
      ok: false,
      errorCode: 'INVALID_IDEMPOTENCY_KEY',
      errorMessage: 'idempotencyKey must be 6-128 safe characters ([A-Za-z0-9:._-]).',
    };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const receivedAt = new Date(nowMs).toISOString();
  let occurredAt = receivedAt;
  if (raw.occurredAt !== undefined) {
    const parsedMs = Date.parse(String(raw.occurredAt));
    if (!Number.isFinite(parsedMs)) {
      return { ok: false, errorCode: 'INVALID_TIMESTAMP', errorMessage: 'occurredAt must be a valid ISO-8601 timestamp.' };
    }
    if (parsedMs > nowMs + MAX_FUTURE_SKEW_MS || parsedMs < nowMs - MAX_PAST_AGE_MS) {
      return {
        ok: false,
        errorCode: 'TIMESTAMP_OUT_OF_BOUNDS',
        errorMessage: 'occurredAt is outside permitted clock skew window.',
      };
    }
    occurredAt = new Date(parsedMs).toISOString();
  }

  const provenance: EvidenceProvenance =
    raw.provenance && ALLOWED_PROVENANCE.has(raw.provenance) ? raw.provenance : 'classroom';

  // Only trusted server code paths (e.g., gradeAssessmentAttempt) may set serverGraded=true!
  const serverGraded = Boolean(options?.allowServerGradedFlag && raw.serverGraded);

  const hintsUsed =
    typeof raw.hintsUsed === 'number' && Number.isFinite(raw.hintsUsed)
      ? Math.max(0, Math.min(10, Math.floor(raw.hintsUsed)))
      : 0;

  const responseTimeMs =
    typeof raw.responseTimeMs === 'number' && Number.isFinite(raw.responseTimeMs)
      ? Math.max(0, Math.min(3600_000, Math.round(raw.responseTimeMs)))
      : undefined;

  const difficulty =
    raw.difficulty === 'beginner' || raw.difficulty === 'intermediate' || raw.difficulty === 'advanced'
      ? raw.difficulty
      : undefined;

  const questionId =
    typeof raw.questionId === 'string' && raw.questionId.trim()
      ? raw.questionId.trim().slice(0, 80)
      : undefined;

  const selectedOption =
    typeof raw.selectedOption === 'string' && raw.selectedOption.trim()
      ? scrubPii(raw.selectedOption.trim(), 120)
      : undefined;

  const misconceptionCode =
    typeof raw.misconceptionCode === 'string' && /^[a-z0-9_]{3,64}$/.test(raw.misconceptionCode.trim())
      ? raw.misconceptionCode.trim()
      : undefined;

  const assessmentAccuracy =
    typeof raw.assessmentAccuracy === 'number' && Number.isFinite(raw.assessmentAccuracy)
      ? Math.max(0, Math.min(1, Number(raw.assessmentAccuracy.toFixed(4))))
      : undefined;

  // Sanitize bounded metadata (no large blobs, no nested PII)
  const metadata: Record<string, string | number | boolean> = {};
  if (raw.metadata && typeof raw.metadata === 'object' && !Array.isArray(raw.metadata)) {
    for (const [k, v] of Object.entries(raw.metadata).slice(0, 12)) {
      const cleanKey = String(k).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40);
      if (!cleanKey) continue;
      if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) {
        metadata[cleanKey] = v;
      } else if (typeof v === 'string') {
        metadata[cleanKey] = scrubPii(v, 160);
      }
    }
  }

  const event: LearningEvidenceEvent = {
    id: crypto.randomUUID(),
    userId: cleanUserId,
    conceptSlug,
    eventType,
    evidenceStrength: classifyEvidenceStrength(eventType, serverGraded),
    idempotencyKey,
    occurredAt,
    receivedAt,
    provenance,
    questionId,
    difficulty,
    responseTimeMs,
    hintsUsed,
    selectedOption,
    misconceptionCode,
    serverGraded,
    assessmentAccuracy,
    metadata,
  };

  return { ok: true, event };
}

export interface IngestEvidenceResult {
  ok: boolean;
  deduplicated: boolean;
  inflationBlocked: boolean;
  errorCode?: string;
  errorMessage?: string;
  event?: LearningEvidenceEvent;
  mastery?: ConceptMasteryRecord;
  deltaMastery?: number;
}

/**
 * In-memory authoritative store (used cleanly in deterministic tests & local runtime,
 * mirroring the exact relational invariants of `learner_evidence_events` and
 * `learner_concept_mastery` in Supabase migration 004).
 */
export class LearningEvidenceStore {
  private eventsByUser = new Map<string, LearningEvidenceEvent[]>();
  private idempotencyIndex = new Map<string, LearningEvidenceEvent>();
  private masteryByUser = new Map<string, Map<string, ConceptMasteryRecord>>();

  private idempKey(userId: string, key: string): string {
    return `${userId}::${key}`;
  }

  getMastery(userId: string, conceptSlug: string): ConceptMasteryRecord {
    const slug = normalizeConceptId(conceptSlug) || conceptSlug;
    const userMap = this.masteryByUser.get(userId);
    const existing = userMap?.get(slug);
    if (existing) return { ...existing, uniqueCorrectQuestionIds: [...existing.uniqueCorrectQuestionIds], recentOutcomes: [...existing.recentOutcomes] };
    return createColdStartMasteryRecord(userId, slug);
  }

  listMasteryForUser(userId: string): ConceptMasteryRecord[] {
    const userMap = this.masteryByUser.get(userId);
    if (!userMap) return [];
    return Array.from(userMap.values()).map((r) => ({
      ...r,
      uniqueCorrectQuestionIds: [...r.uniqueCorrectQuestionIds],
      recentOutcomes: [...r.recentOutcomes],
    }));
  }

  listEventsForUser(userId: string, conceptSlug?: string): LearningEvidenceEvent[] {
    const list = this.eventsByUser.get(userId) || [];
    if (!conceptSlug) return list.map((e) => ({ ...e }));
    const slug = normalizeConceptId(conceptSlug) || conceptSlug;
    return list.filter((e) => e.conceptSlug === slug).map((e) => ({ ...e }));
  }

  /**
   * Transactionally validates, deduplicates, records evidence, and updates BKT mastery.
   * Rolls back cleanly if any unexpected failure occurs mid-update.
   */
  ingest(
    userId: string,
    raw: LearningEvidenceEventInput & Record<string, unknown>,
    options?: { nowMs?: number; allowServerGradedFlag?: boolean; forgettingRisk?: number }
  ): IngestEvidenceResult {
    const validated = validateLearningEvidenceInput(userId, raw, options);
    if (!validated.ok || !validated.event) {
      return {
        ok: false,
        deduplicated: false,
        inflationBlocked: false,
        errorCode: validated.errorCode,
        errorMessage: validated.errorMessage,
      };
    }

    const event = validated.event;
    const ik = this.idempKey(userId, event.idempotencyKey);
    const existing = this.idempotencyIndex.get(ik);
    if (existing) {
      return {
        ok: true,
        deduplicated: true,
        inflationBlocked: false,
        event: { ...existing },
        mastery: this.getMastery(userId, existing.conceptSlug),
        deltaMastery: 0,
      };
    }

    // Snapshot for atomic rollback safety
    const userMap = this.masteryByUser.get(userId) ?? new Map<string, ConceptMasteryRecord>();
    const prevMastery = userMap.get(event.conceptSlug);
    const currentMastery = prevMastery ?? createColdStartMasteryRecord(userId, event.conceptSlug, event.occurredAt);
    const userEvents = this.eventsByUser.get(userId) ?? [];
    const prevEventLen = userEvents.length;

    try {
      const bktOutcome = applyEvidenceToMastery(currentMastery, event, {
        forgettingRisk: options?.forgettingRisk ?? 0,
      });

      this.idempotencyIndex.set(ik, event);
      userEvents.push(event);
      this.eventsByUser.set(userId, userEvents);
      userMap.set(event.conceptSlug, bktOutcome.record);
      this.masteryByUser.set(userId, userMap);

      return {
        ok: true,
        deduplicated: false,
        inflationBlocked: bktOutcome.inflationBlocked,
        event: { ...event },
        mastery: {
          ...bktOutcome.record,
          uniqueCorrectQuestionIds: [...bktOutcome.record.uniqueCorrectQuestionIds],
          recentOutcomes: [...bktOutcome.record.recentOutcomes],
        },
        deltaMastery: bktOutcome.deltaMastery,
      };
    } catch (err: any) {
      // Atomic rollback
      this.idempotencyIndex.delete(ik);
      userEvents.length = prevEventLen;
      if (prevMastery) userMap.set(event.conceptSlug, prevMastery);
      else userMap.delete(event.conceptSlug);
      return {
        ok: false,
        deduplicated: false,
        inflationBlocked: false,
        errorCode: 'INGESTION_TRANSACTION_FAILED',
        errorMessage: String(err?.message || 'Transaction failed'),
      };
    }
  }

  /** Test helper to clear isolated learner state cleanly. */
  clearUser(userId: string): void {
    this.eventsByUser.delete(userId);
    this.masteryByUser.delete(userId);
    for (const key of Array.from(this.idempotencyIndex.keys())) {
      if (key.startsWith(`${userId}::`)) this.idempotencyIndex.delete(key);
    }
  }
}

export const defaultLearningEvidenceStore = new LearningEvidenceStore();

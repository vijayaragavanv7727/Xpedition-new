/**
 * XPEDITION Phase 7A + 7B — Unified Learning Intelligence & Verification API
 *
 * Route: POST /api/xira/intelligence
 * Actions:
 *   - 'verify_math_science' : Deterministic Neuro-Symbolic verification (zero eval)
 *   - 'digital_twin'        : Student Knowledge Digital Twin + Explainable AI (XAI)
 *   - 'fsrs_review'         : FSRS-4.5 spaced-repetition update & daily queue
 *   - 'curriculum_tracks'   : Flexible 10-track curriculum intelligence catalog
 *   - 'knowledge_to_reality': Verified Concept -> Practical -> World -> Passport gates
 *   - 'offline_manifest'    : Honest offline vs online-only capability manifest
 *
 * Security: Fail-closed Supabase auth (`requireServerAuth`) + rate limiting +
 * strict per-user isolation + 100% compatible with existing 60-table schema.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { runNeuroSymbolicVerification } from '@/lib/xira/reason/neuroSymbolicEngine';
import { buildStudentKnowledgeDigitalTwin } from '@/lib/adaptive/studentDigitalTwin';
import {
  buildDailyFsrsReviewQueue,
  createNewFsrsCard,
  reviewFsrsCard,
  type FsrsCard,
  type FsrsRating,
} from '@/lib/adaptive/fsrsScheduler';
import { CURRICULUM_TRACKS, parseCustomSyllabusOutline } from '@/lib/curriculum/curriculumIntelligence';
import {
  KNOWLEDGE_TO_REALITY_MAPPINGS,
  evaluateKnowledgeToRealityGate,
} from '@/lib/adaptive/knowledgeToReality';
import { XPEDITION_OFFLINE_CAPABILITY_MANIFEST } from '@/lib/offline/offlineFirstFoundation';
import { buildInteractiveKnowledgeMap } from '@/lib/adaptive/knowledgeGraph';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return (
        errorResponse ||
        NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 })
      );
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiChat);
    if (rateLimitResponse) return rateLimitResponse;

    const parsed = await readJsonBodyWithLimit(request, 64 * 1024);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    }

    const body = (parsed.value || {}) as Record<string, any>;
    const action = String(body.action || '').trim();

    switch (action) {
      case 'verify_math_science': {
        const query = String(body.query || '').trim().slice(0, 300);
        const result = runNeuroSymbolicVerification(query);
        return NextResponse.json({ ok: true, result }, { headers: { 'Cache-Control': 'no-store' } });
      }

      case 'digital_twin': {
        const twin = buildStudentKnowledgeDigitalTwin({
          userId: user.id,
          learningGoals: Array.isArray(body.learningGoals) ? body.learningGoals.slice(0, 10) : [],
          masteryRecords: Array.isArray(body.masteryRecords) ? body.masteryRecords.slice(0, 100) : [],
          prerequisiteGaps: Array.isArray(body.prerequisiteGaps) ? body.prerequisiteGaps.slice(0, 20) : [],
          misconceptions: Array.isArray(body.misconceptions) ? body.misconceptions.slice(0, 20) : [],
          fsrsCards: Array.isArray(body.fsrsCards) ? body.fsrsCards.slice(0, 100) : [],
          practicalEvidenceCount:
            typeof body.practicalEvidenceCount === 'number' ? Math.max(0, body.practicalEvidenceCount) : 0,
        });
        const knowledgeMap = buildInteractiveKnowledgeMap();
        return NextResponse.json(
          { ok: true, digitalTwin: twin, knowledgeMap },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      case 'fsrs_review': {
        const card: FsrsCard =
          body.card && typeof body.card === 'object'
            ? body.card
            : createNewFsrsCard({
                id: String(body.cardId || `card_${Date.now()}`),
                conceptSlug: String(body.conceptSlug || 'general_concept'),
                title: typeof body.title === 'string' ? body.title : undefined,
              });
        const ratingNum = Number(body.rating);
        const rating: FsrsRating =
          ratingNum === 1 || ratingNum === 2 || ratingNum === 3 || ratingNum === 4 ? ratingNum : 3;
        const examDateIso = typeof body.examDateIso === 'string' ? body.examDateIso : null;
        const { card: updatedCard, log } = reviewFsrsCard({ card, rating, examDateIso });
        const queue = buildDailyFsrsReviewQueue({
          cards: Array.isArray(body.allCards) ? [...body.allCards, updatedCard] : [updatedCard],
          dailyCap: typeof body.dailyCap === 'number' ? body.dailyCap : 15,
        });
        return NextResponse.json(
          { ok: true, card: updatedCard, log, dailyQueue: queue },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      case 'curriculum_tracks': {
        const customOutline =
          typeof body.customSyllabusText === 'string' && body.customSyllabusText.trim()
            ? parseCustomSyllabusOutline(body.customSyllabusText)
            : null;
        return NextResponse.json(
          { ok: true, tracks: CURRICULUM_TRACKS, customOutline },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      case 'knowledge_to_reality': {
        const verifiedPracticalIds = Array.isArray(body.verifiedPracticalExperimentIds)
          ? body.verifiedPracticalExperimentIds.map(String)
          : [];
        const completedLessons = new Set<string>(
          Array.isArray(body.completedConceptSlugs) ? body.completedConceptSlugs.map(String) : []
        );
        const masteryMap = new Map<string, any>();
        if (Array.isArray(body.masteryRecords)) {
          for (const rec of body.masteryRecords) {
            if (rec?.conceptSlug) masteryMap.set(String(rec.conceptSlug), rec);
          }
        }
        const evaluations = KNOWLEDGE_TO_REALITY_MAPPINGS.map((mapping) =>
          evaluateKnowledgeToRealityGate({
            mapping,
            masteryRecord: masteryMap.get(mapping.conceptSlug) || null,
            lessonCompleted: completedLessons.has(mapping.conceptSlug),
            verifiedPracticalExperimentIds: verifiedPracticalIds,
          })
        );
        return NextResponse.json(
          { ok: true, evaluations },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      case 'offline_manifest': {
        return NextResponse.json(
          { ok: true, manifest: XPEDITION_OFFLINE_CAPABILITY_MANIFEST },
          { headers: { 'Cache-Control': 'no-store' } }
        );
      }

      default:
        return NextResponse.json(
          {
            error:
              'Unsupported action. Expected one of: verify_math_science, digital_twin, fsrs_review, curriculum_tracks, knowledge_to_reality, offline_manifest.',
          },
          { status: 400 }
        );
    }
  } catch (err) {
    console.error('[API /api/xira/intelligence] Error:', err);
    return NextResponse.json(
      { error: 'Unable to process learning intelligence request.' },
      { status: 500 }
    );
  }
}

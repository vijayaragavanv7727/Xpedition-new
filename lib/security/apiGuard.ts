/**
 * Phase 0 Security: Unified API Route Rate Limiting & Free-Tier Quota Guardrails
 *
 * Uses the existing distributed per-learner limiter (`xp_rate_limit_hit` RPC
 * with fail-closed option `XPEDITION_RATE_LIMIT_REQUIRE_SHARED=1`) to enforce
 * both short burst windows and 24-hour free-tier daily budgets per user.
 */

import { NextResponse } from 'next/server';
import { checkUserRateLimit } from './distributedRateLimit';

export interface RateLimitRule {
  bucket: string;
  maxRequests: number;
  windowMs: number;
}

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

export const API_RATE_LIMITS = {
  aiChat: [
    { bucket: 'ai-chat-min', maxRequests: 20, windowMs: MINUTE },
    { bucket: 'ai-chat-day', maxRequests: 80, windowMs: DAY },
  ],
  aiLesson: [
    { bucket: 'ai-lesson-min', maxRequests: 6, windowMs: MINUTE },
    { bucket: 'ai-lesson-day', maxRequests: 25, windowMs: DAY },
  ],
  aiGoal: [
    { bucket: 'ai-goal-min', maxRequests: 4, windowMs: MINUTE },
    { bucket: 'ai-goal-day', maxRequests: 12, windowMs: DAY },
  ],
  aiCoach: [
    { bucket: 'ai-coach-min', maxRequests: 12, windowMs: MINUTE },
    { bucket: 'ai-coach-day', maxRequests: 40, windowMs: DAY },
  ],
  aiPlan: [
    { bucket: 'ai-plan-min', maxRequests: 5, windowMs: MINUTE },
    { bucket: 'ai-plan-day', maxRequests: 15, windowMs: DAY },
  ],
  aiExecute: [
    { bucket: 'ai-execute-min', maxRequests: 12, windowMs: MINUTE },
    { bucket: 'ai-execute-day', maxRequests: 40, windowMs: DAY },
  ],
  aiExtractSyllabus: [
    { bucket: 'ai-syllabus-min', maxRequests: 4, windowMs: MINUTE },
    { bucket: 'ai-syllabus-day', maxRequests: 15, windowMs: DAY },
  ],
  ttsSpeak: [
    { bucket: 'tts-speak-min', maxRequests: 10, windowMs: MINUTE },
    { bucket: 'tts-speak-day', maxRequests: 30, windowMs: DAY },
  ],
  visualIntelligence: [
    { bucket: 'visual-intel-min', maxRequests: 15, windowMs: MINUTE },
    { bucket: 'visual-intel-day', maxRequests: 60, windowMs: DAY },
  ],
  visualAssetRead: [
    { bucket: 'visual-read-min', maxRequests: 60, windowMs: MINUTE },
  ],
  userWrite: [
    { bucket: 'user-write-min', maxRequests: 30, windowMs: MINUTE },
  ],
  userRead: [
    { bucket: 'user-read-min', maxRequests: 60, windowMs: MINUTE },
  ],
  userDelete: [
    { bucket: 'user-delete-15m', maxRequests: 3, windowMs: 15 * MINUTE },
  ],
  adminCheck: [
    { bucket: 'admin-check-min', maxRequests: 20, windowMs: MINUTE },
  ],
} as const satisfies Record<string, readonly RateLimitRule[]>;

export async function enforceRateLimits(
  userId: string,
  rules: readonly RateLimitRule[],
  env?: Record<string, string | undefined>
): Promise<NextResponse | null> {
  for (const rule of rules) {
    const result = await checkUserRateLimit({
      userId,
      bucket: rule.bucket,
      maxRequests: rule.maxRequests,
      windowMs: rule.windowMs,
      env,
    });
    if (!result.allowed) {
      return NextResponse.json(
        {
          error: 'Rate limit exceeded. Please pause briefly before trying again.',
          code: 'RATE_LIMITED',
          bucket: rule.bucket,
          retryAfterSeconds: result.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(result.retryAfterSeconds),
            'X-RateLimit-Limit': String(result.limit),
            'X-RateLimit-Remaining': '0',
          },
        }
      );
    }
  }
  return null;
}

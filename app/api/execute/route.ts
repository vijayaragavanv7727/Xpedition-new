import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { sanitizePromptField, scrubPii } from '@/lib/security/piiScrubber';
import {
  executeLearningAction,
  LearningAction,
  ExecutionContext,
} from '@/lib/intelligence';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse || !user) {
      return errorResponse!;
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiExecute);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 32 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ success: false, error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = (parsedBody.value && typeof parsedBody.value === 'object' ? parsedBody.value : {}) as Record<string, any>;
    const { action, context = {} } = body;
    const safeCtx = context && typeof context === 'object' ? context : {};

    if (!action || typeof action !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Learning action is required.' },
        { status: 400 }
      );
    }

    const sanitizedContext: ExecutionContext = {
      learnerGoal: safeCtx.learnerGoal ? sanitizePromptField(safeCtx.learnerGoal, 200) : undefined,
      conceptId: safeCtx.conceptId ? sanitizePromptField(safeCtx.conceptId, 100) : undefined,
      conceptName: safeCtx.conceptName ? sanitizePromptField(safeCtx.conceptName, 200) : undefined,
      action: action as LearningAction,
      mastery: typeof safeCtx.mastery === 'number' ? Math.max(0, Math.min(100, safeCtx.mastery)) : undefined,
      recentAccuracy: typeof safeCtx.recentAccuracy === 'number' ? Math.max(0, Math.min(1, safeCtx.recentAccuracy)) : undefined,
      confidenceSignal: safeCtx.confidenceSignal,
      misconceptionSignal: safeCtx.misconceptionSignal ? sanitizePromptField(safeCtx.misconceptionSignal, 300) : undefined,
      language: safeCtx.language ? sanitizePromptField(safeCtx.language, 50, 'english') : 'english',
      learningPreference: safeCtx.learningPreference ? sanitizePromptField(safeCtx.learningPreference, 100) : undefined,
      userQuery: safeCtx.userQuery ? scrubPii(safeCtx.userQuery, 1000) : undefined,
      writingAnswer: safeCtx.writingAnswer ? scrubPii(safeCtx.writingAnswer, 5000) : undefined,
      writingPrompt: safeCtx.writingPrompt ? scrubPii(safeCtx.writingPrompt, 500) : undefined,
      mathExpression: safeCtx.mathExpression ? scrubPii(safeCtx.mathExpression, 500) : undefined,
    };

    const result = await executeLearningAction(action as LearningAction, sanitizedContext);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Capability Execution API Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'An internal error occurred while executing the learning capability.',
        learnerFacingMessage: 'Unable to complete this learning action at the moment.',
      },
      { status: 500 }
    );
  }
}

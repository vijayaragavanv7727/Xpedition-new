import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { callXiraChat } from '@/lib/xira/remote';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import {
  sanitizePromptField,
  UNTRUSTED_INPUT_SECURITY_RULE,
  wrapUntrustedInput,
} from '@/lib/security/piiScrubber';
import { defaultLessonRepository } from '@/lib/lessonEngine/lessonRepository';
import { reasonAboutQuery } from '@/lib/xira/reason/mathEngine';
import { XIRA_PRODUCT_INFO } from '@/lib/xira/types';
import {
  runIntelligence,
  defaultDecisionEngine,
  LearnerState,
  executeLearningAction,
  LearningAction,
  ExecutionContext,
} from '@/lib/intelligence';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const { user, errorResponse } = await requireServerAuth(request);
    if (errorResponse) {
      return errorResponse;
    }
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized: Valid session required' }, { status: 401 });
    }

    const rateLimitResponse = await enforceRateLimits(user.id, API_RATE_LIMITS.aiChat);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 32 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }
    const body = (parsedBody.value && typeof parsedBody.value === 'object' ? parsedBody.value : {}) as Record<string, any>;
    const { message = '', context = {} } = body;

    const rawTrimmed = String(message).trim();
    if (!rawTrimmed) {
      return NextResponse.json({ reply: "I'm here! What would you like to explore today?" });
    }
    const trimmedMessage = rawTrimmed.slice(0, 1000);
    const safeContext = context && typeof context === 'object' ? context : {};

    const remoteReply = await callXiraChat({ message: trimmedMessage, context: safeContext });
    if (remoteReply) {
      return NextResponse.json({ reply: remoteReply, provider: 'ungalthozhan' });
    }

    const rawScope = String(safeContext.scope || 'home');
    const scope = ['classroom', 'tutor', 'workspace', 'home'].includes(rawScope) ? rawScope : 'home';
    const concept = sanitizePromptField(safeContext.concept, 120, 'Core Topic');
    const conceptIdFromContext = sanitizePromptField(safeContext.conceptId, 100, '');
    const chunk = sanitizePromptField(safeContext.chunk, 400, '');
    const theta = Number.isFinite(Number(safeContext.theta)) ? Math.max(-4, Math.min(4, Number(safeContext.theta))) : -0.4;
    const rawLang = String(safeContext.language || 'english').toLowerCase().trim();
    const language: 'english' | 'tanglish' | 'tamil' =
      rawLang === 'tanglish' || rawLang === 'tamil' ? rawLang : 'english';
    // Phase 0 privacy: never forward student name/email PII to external AI providers.
    const goal = sanitizePromptField(safeContext.goal, 160, 'Skill Goal');
    const concepts = Array.isArray(safeContext.concepts)
      ? safeContext.concepts.slice(0, 12).map((c: any) => ({
          id: sanitizePromptField(c?.id, 64, ''),
          name: sanitizePromptField(c?.name, 80, ''),
          masteryPercentage: Number(c?.masteryPercentage ?? c?.mastery ?? 0) || 0,
        }))
      : [];
    const fadingConcepts = Array.isArray(safeContext.fadingConcepts)
      ? safeContext.fadingConcepts.slice(0, 10).map((f: any) => sanitizePromptField(f, 80, '')).filter(Boolean)
      : [];
    const executeAction = typeof safeContext.executeAction === 'string' ? safeContext.executeAction : undefined;
    const misconception = sanitizePromptField(safeContext.misconception, 240, '');
    const hintsUsed = Math.max(0, Math.min(50, Number(safeContext.hintsUsed) || 0));
    const stepTitle = sanitizePromptField(safeContext.stepTitle, 140, '');
    const stepId = sanitizePromptField(safeContext.stepId, 80, '');
    const learningObjective = sanitizePromptField(safeContext.learningObjective, 220, '');
    const keyIdea = sanitizePromptField(safeContext.keyIdea, 240, '');
    const theorySummary = sanitizePromptField(safeContext.theorySummary, 500, '');
    const visualExplanation = sanitizePromptField(safeContext.visualExplanation, 320, '');
    const visualLabels = Array.isArray(safeContext.visualLabels)
      ? safeContext.visualLabels.slice(0, 10).map((l: any) => sanitizePromptField(l, 80, '')).filter(Boolean)
      : [];
    const focusedVisualLabel = sanitizePromptField(safeContext.focusedVisualLabel, 100, '');
    const workedExampleSummary = sanitizePromptField(safeContext.workedExampleSummary, 280, '');
    const deterministicReason = reasonAboutQuery(trimmedMessage);
    const previousSteps = Array.isArray(safeContext.previousSteps)
      ? safeContext.previousSteps.slice(0, 3).map((s: any) => sanitizePromptField(s, 140, '')).filter(Boolean)
      : [];
    const actionType = ['why', 'simpler', 'example', 'hint', 'deeper'].includes(String(safeContext.actionType || ''))
      ? String(safeContext.actionType)
      : 'custom';

    // Shared non-PII XIRA explanation cache for standard classroom quick actions
    const cacheableXiraKey =
      scope === 'classroom' && conceptIdFromContext && stepId && actionType !== 'custom' && !misconception
        ? `${conceptIdFromContext}:${stepId}:${actionType}:${language}`.toLowerCase()
        : null;

    if (cacheableXiraKey) {
      const cachedXira = await defaultLessonRepository.getCachedXiraExplanation(cacheableXiraKey);
      if (cachedXira) {
        return NextResponse.json({
          reply: cachedXira.reply,
          conceptId: conceptIdFromContext,
          conceptName: concept,
          cached: true,
        });
      }
    }

    // Direct Capability Execution when explicitly requested
    if (executeAction) {
      const execContext: ExecutionContext = {
        learnerGoal: goal,
        conceptName: concept,
        language,
        userQuery: trimmedMessage,
        mastery: Math.round(100 / (1 + Math.exp(-Number(theta || -0.4)))),
      };
      const execResult = await executeLearningAction(executeAction as LearningAction, execContext);
      let replyText = execResult.learnerFacingMessage || "Here is your learning lesson.";
      if (execResult.content && typeof execResult.content === 'object') {
        const c: any = execResult.content;
        if (c.explanation) {
          replyText = `${c.title ? `### ${c.title}\n\n` : ''}${c.explanation}\n\n**Example:** ${c.example || ''}\n\n**Check:** ${c.checkQuestion || ''}`;
        } else if (c.findings) {
          replyText = `${c.findings}\n\n${c.sources?.length ? `*Sources:* ${c.sources.map((s: any) => s.title).join(', ')}` : ''}`;
        }
      }
      return NextResponse.json({
        reply: replyText,
        executionResult: execResult,
      });
    }

    // Direct Document-Grounded Learning when document context or notes query is detected
    if (safeContext.document || safeContext.documentChunks || (safeContext.documents && safeContext.documents.length > 0)) {
      const execContext: ExecutionContext = {
        learnerGoal: goal,
        conceptName: concept,
        language,
        userQuery: trimmedMessage,
        document: safeContext.document,
        documents: safeContext.documents,
        documentChunks: safeContext.documentChunks,
      };
      const docExecResult = await executeLearningAction('DOCUMENT_GROUNDED_QA', execContext);
      if (docExecResult.success && docExecResult.content) {
        const c: any = docExecResult.content;
        let replyText = c.answer || c.explanation;
        if (c.sourceReferences?.length > 0) {
          const sourcesStr = c.sourceReferences
            .map((s: any) => `${s.documentTitle}${s.pageNumber ? ` (p. ${s.pageNumber})` : ''}`)
            .join(', ');
          replyText += `\n\n*Source: ${sourcesStr}*`;
        }
        if (c.checkQuestion) {
          replyText += `\n\n**Check:** ${c.checkQuestion}`;
        }
        return NextResponse.json({
          reply: replyText,
          executionResult: docExecResult,
        });
      }
    }

    // Derive pedagogical next best action for XIRA companion guidance
    const partialState: Partial<LearnerState> = {
      goalText: goal,
      currentConceptId: conceptIdFromContext || undefined,
      currentConceptName: concept,
      language,
      masteryPercentage: Math.round(100 / (1 + Math.exp(-Number(theta || -0.4)))),
      fadingConcepts,
      weakConcepts: concepts.filter((c: any) => (c.masteryPercentage || 0) < 60),
    };

    const nextAction = defaultDecisionEngine.decideNextAction(partialState, trimmedMessage);

    let systemPrompt = '';

    if (scope === 'classroom') {
      systemPrompt = `You are XIRA, the cognitive classroom intelligence in Xpedition.
${UNTRUSTED_INPUT_SECURITY_RULE}
Active Lesson Topic: ${concept}
Current Lesson Step: "${stepTitle || chunk || 'Core Concept'}"
${learningObjective ? `Learning Objective: ${learningObjective}` : ''}
${theorySummary ? `Step Theory: ${theorySummary}` : ''}
${keyIdea ? `Step Key Idea: ${keyIdea}` : ''}
${visualExplanation ? `Smart Board Visual Explanation: ${visualExplanation}` : ''}
${visualLabels.length > 0 ? `Visible Smart Board Labels: ${visualLabels.join(', ')}` : ''}
${focusedVisualLabel ? `Highlighted Diagram Component: ${focusedVisualLabel}` : ''}
${deterministicReason.solved ? `Verified Deterministic Math Result (${deterministicReason.kind}): ${deterministicReason.resultText}` : ''}
${workedExampleSummary ? `Worked Example: ${workedExampleSummary}` : ''}
${previousSteps.length > 0 ? `Previous Steps Covered: ${previousSteps.join(' | ')}` : ''}
Preferred Language: ${language}
Learner Ability Level (theta): ${theta}
Pedagogical Action: ${nextAction.action} (${nextAction.reason})
${misconception ? `Detected Misconception to Clarify: ${misconception}` : ''}
${hintsUsed > 0 ? `Hints Requested by Learner: ${hintsUsed}` : ''}

Your task: Provide concise, targeted cognitive coaching that clears confusion and redirects the learner back to the Smart Board.
Structure your answer concisely:
- Key idea: Direct insight addressing the exact concept or misconception (under 30 words).
- Why this matters: The physical cause-and-effect relationship (1-2 sentences).
- Action in Class: Tell them what to look for on the Smart Board or test using the classroom tools.

Rules:
1. Ground answers strictly in ${concept} and the current lesson step.
2. Directly address misconceptions without lecturing.
3. Keep the total response under 80 words.
4. Encourage doing and observing on the Smart Board.`;
    } else if (scope === 'tutor') {
      systemPrompt = `You are XYRA, the classroom AI teacher in XPedition.
${UNTRUSTED_INPUT_SECURITY_RULE}
Current Concept: ${concept}
Current Lesson Chunk: "${chunk || 'Core Concept introduction'}"
Learner Ability Level (theta): ${theta}
Preferred Language: ${language}
Pedagogical Focus: ${nextAction.action} (${nextAction.reason})

Rules:
1. Answer ONLY about "${concept}" or directly related technical principles.
2. Keep answers concise, plain, and strictly under 80 words.
3. End with one engaging follow-up question to check their understanding.
4. Never reveal direct quiz answers — provide helpful scaffolding hints.
5. If the user asks something completely unrelated (e.g. general chit-chat, unrelated trivia): refuse kindly and redirect them back to ${concept} in ${language}.
6. Speak in a friendly, supportive teacher tone.`;
    } else if (scope === 'workspace') {
      systemPrompt = `You are XIRA, the cognitive intelligence and study guide in XPedition.
${UNTRUSTED_INPUT_SECURITY_RULE}
Target Topic: ${concept}
Learner Goal: ${goal}
Learner Ability Level (theta): ${theta}
Pedagogical Recommendation: ${nextAction.action} (${nextAction.reason})
Language: ${language}

Your task: Provide active learning guidance that moves the student toward DOING.
Structure your answer with these concise sections:
- A concise, intuitive explanation (1-2 sentences, strictly under 40 words).
- Key idea: State the single most important mental model or rule.
- Try this: A short concrete example, edge case, or thought experiment.
- Quick Check: Ask ONE active recall question to check their understanding.

Rules:
1. Never give a long generic dump.
2. Focus strictly on learning and comprehension of ${concept}.
3. Keep the total response under 90 words.
4. Maintain a supportive, inspiring educational tone.`;
    } else {
      systemPrompt = `You are XYRA, personal AI learning guide in XPedition.
${UNTRUSTED_INPUT_SECURITY_RULE}
Active Learning Goal: ${goal}
Recommended Next Move: ${nextAction.action} — ${nextAction.reason}
Skill Graph Concepts & Mastery: ${JSON.stringify(concepts)}
Fading Concepts (Retention Risk): ${JSON.stringify(fadingConcepts)}
Preferred Language: ${language}

Rules:
1. Answer questions about what to study today, which concept is weakest, overall progress, or explain any concept from their skill graph.
2. Align your guidance naturally with the recommended next move (${nextAction.action}) when asked what to do next.
3. Keep answers helpful, encouraging, and strictly under 80 words.
4. If the user asks something completely unrelated to their study plan or skills: refuse politely in ${language} and suggest a quick learning activity instead.
5. Maintain a warm, encouraging teacher voice.`;
    }

    const userPrompt = `Answer the learner's question inside the untrusted tag below:\n${wrapUntrustedInput('student_message', trimmedMessage, 1000)}`;

    // Dispatch through the Xpedition Intelligence Layer
    const { result } = await runIntelligence<string>({
      systemPrompt,
      userPrompt,
      query: trimmedMessage,
      json: false,
      temperature: 0.5,
      maxTokens: 200,
      route: '/api/chat',
      learnerContext: partialState,
    });

    const resolvedConceptId = nextAction.targetConceptId || conceptIdFromContext || 'neural_network_basics';

    if (result && result.text) {
      const replyText = result.text.trim();
      if (cacheableXiraKey && replyText.length > 10) {
        await defaultLessonRepository.saveCachedXiraExplanation({
          cacheKey: cacheableXiraKey,
          conceptSlug: conceptIdFromContext,
          stepId,
          actionType,
          language,
          replyText,
          providerUsed: result.provider || 'groq',
        });
      }
      return NextResponse.json({
        reply: replyText,
        nextAction,
        conceptId: resolvedConceptId,
        conceptName: nextAction.targetConceptName || concept,
      });
    }

    const fallback = scope === 'classroom'
      ? `Regarding ${concept} (${stepTitle || 'Current Step'}):\n\nKey idea: ${keyIdea || 'Focus on how the underlying variables interact.'}\n\nTry this: Observe the visual demonstration on the Smart Board to see the cause and effect in action!`
      : scope === 'workspace'
      ? `${concept} is a fundamental concept in your learning pathway. Key idea: Analyze the governing rules step by step. Try this: What changes if the primary parameter is doubled? Quick Check: How would you verify this in Class?`
      : scope === 'tutor'
      ? `Focus on the core mechanism of ${concept}. What happens when you apply this rule in practice?`
      : `Keep up your momentum on ${goal}! Would you like to practice your next concept today?`;

    return NextResponse.json({
      reply: fallback,
      nextAction,
      conceptId: resolvedConceptId,
      conceptName: nextAction.targetConceptName || concept,
      fallback: true,
    });
  } catch (err: any) {
    console.error('XYRA Chat API Error:', err);
    return NextResponse.json({
      reply: "I'm having a brief connection pause. Let's keep exploring our learning path!",
    });
  }
}

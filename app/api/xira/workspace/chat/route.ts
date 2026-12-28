/**
 * XPEDITION Phase 4B.1 — XIRA Unified Workspace Chat API
 *
 * Route: POST /api/xira/workspace/chat
 * Features:
 * - Fail-closed Supabase auth (`requireServerAuth`) + per-user rate limit.
 * - Multi-turn conversation history with token-budget trimming.
 * - Modes: `chat`, `research` (live Wikipedia/OpenAlex/arXiv citations),
 *   `document` (page-aware chunk retrieval + untrusted-data fencing), `exam_prep`.
 * - Provider chain: Groq Free Tier (primary) -> Gemini Free Tier (fallback) ->
 *   Deterministic educational fallback (never enables paid AI or rejected SLMs).
 * - Honest XIRA identity: XPEDITION's educational AI assistant powered by
 *   configured free-tier AI providers (never claims to be a custom foundation model).
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import {
  sanitizePromptField,
  scrubPii,
  UNTRUSTED_INPUT_SECURITY_RULE,
} from '@/lib/security/piiScrubber';
import { reasonAboutQuery } from '@/lib/xira/reason/mathEngine';
import { executeBoundedAgentPipeline } from '@/lib/xira/agents/agentOrchestrator';
import { buildIntelligentTutorPlan, type TutoringStyle } from '@/lib/xira/tutoring/intelligentTutorEngine';
import { runEducationalResearch } from '@/lib/xira/workspace/researchEngine';
import type { XiraCitation, XiraDocumentRecord, XiraWorkspaceMode } from '@/lib/xira/workspace/types';

export const runtime = 'nodejs';
export const maxDuration = 45;

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

async function callGroqChat(
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  deadlineMs: number
): Promise<{ text: string; model: string } | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || process.env.GROQ_ENABLED === 'false') return null;

  const configured = process.env.GROQ_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(configured && configured !== 'llama-3.3-70b-versatile' ? [configured] : []),
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
    ])
  );

  for (const model of candidates) {
    const remaining = deadlineMs - Date.now();
    if (remaining < 2500) break;
    const timeoutMs = Math.min(9000, remaining - 500);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const bodyPayload: Record<string, unknown> = {
        model,
        temperature: 0.35,
        max_tokens: 1400,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages,
        ],
      };
      if (model.startsWith('openai/gpt-oss')) {
        bodyPayload.reasoning_effort = 'low';
      }

      const res = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (res.status === 401 || res.status === 403) break;
      if (!res.ok) continue;
      const data = await res.json();
      const msgObj = data?.choices?.[0]?.message;
      const text = String(msgObj?.content || '').trim();
      if (text) {
        return { text, model };
      }
    } catch {
      // Try next candidate model within deadline budget
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function callGeminiChat(
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  deadlineMs: number
): Promise<{ text: string; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || process.env.GEMINI_ENABLED === 'false') return null;

  const configured = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(configured && configured !== 'gemini-2.5-flash' ? [configured] : []),
      'gemini-3.5-flash-lite',
      'gemini-2.5-flash',
    ])
  );

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  for (const model of candidates) {
    const remaining = deadlineMs - Date.now();
    if (remaining < 2500) break;
    const timeoutMs = Math.min(9000, remaining - 500);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 1400,
          },
        }),
        signal: controller.signal,
      });

      if (res.status === 401 || res.status === 403) break;
      if (!res.ok) continue;
      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts)
        ? parts.map((p: any) => p?.text || '').join('').trim()
        : '';
      if (text) {
        return { text, model };
      }
    } catch {
      // Try next candidate model within deadline budget
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function buildDeterministicFallback(params: {
  query: string;
  mode: XiraWorkspaceMode;
  citations: XiraCitation[];
  docExcerpts: Array<{ documentName: string; pageNumber: number; content: string }>;
  mathResult?: string | null;
}): string {
  const { query, mode, citations, docExcerpts, mathResult } = params;
  const sections: string[] = [];

  if (mathResult) {
    sections.push(`### Verified Calculation\n${mathResult}`);
  }

  if (docExcerpts.length > 0) {
    sections.push(
      `### Relevant Excerpts from Your Uploaded Study Material\n` +
        docExcerpts
          .slice(0, 3)
          .map((e) => `- **${e.documentName} (Page ${e.pageNumber}):** ${e.content.slice(0, 260)}…`)
          .join('\n')
    );
  }

  if (citations.length > 0) {
    sections.push(
      `### Verified Research Sources for "${query}"\n` +
        citations
          .slice(0, 4)
          .map(
            (c, i) =>
              `${i + 1}. **[${c.title}](${c.url})** *(${c.provider}${c.publishedAt ? `, ${c.publishedAt}` : ''})*${
                c.snippet ? ` — ${c.snippet.slice(0, 160)}` : ''
              }`
          )
          .join('\n')
    );
  }

  if (sections.length === 0) {
    sections.push(
      `### XIRA Educational Guidance (${mode})\n` +
        `I am currently running in **deterministic fallback mode** because the live AI provider quota is temporarily unavailable.\n\n` +
        `To explore **"${query}"** right now:\n` +
        `- Break the concept into its core definition, governing principle, and one worked example.\n` +
        `- Open **Learn / Class** from the sidebar to launch an interactive visual lesson on this topic.\n` +
        `- Retry in a moment once free-tier AI capacity resets.`
    );
  }

  return sections.join('\n\n');
}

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
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const parsedBody = await readJsonBodyWithLimit(request, 96 * 1024);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
    }

    const body = (parsedBody.value || {}) as Record<string, any>;
    const rawMessage = String(body.message || '').trim();
    if (!rawMessage) {
      return NextResponse.json({ error: 'Message cannot be empty.' }, { status: 400 });
    }

    const userMessage = scrubPii(rawMessage, 2000);
    const rawMode = String(body.mode || 'chat');
    const mode: XiraWorkspaceMode =
      rawMode === 'research' || rawMode === 'document' || rawMode === 'exam_prep'
        ? rawMode
        : 'chat';

    const language =
      body.language === 'tamil' || body.language === 'tanglish' ? body.language : 'english';
    const responseStyle =
      body.responseStyle === 'detailed' || body.responseStyle === 'exam_focused'
        ? body.responseStyle
        : 'concise';

    // Bounded, PII-scrubbed multi-turn history (last 8 turns, max 1000 chars each)
    const rawHistory: IncomingHistoryItem[] = Array.isArray(body.history) ? body.history : [];
    const safeHistory = rawHistory
      .slice(-8)
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({
        role: m.role,
        content: scrubPii(m.content, 1000),
      }));

    // Document chunk retrieval & bounded agent orchestration (owner-isolated Hybrid RAG + Neuro-Symbolic + Verification)
    const attachedDocs: Array<XiraDocumentRecord & { ownerId?: string }> = Array.isArray(body.documents)
      ? body.documents.slice(0, 5)
      : [];

    const agentOutput = executeBoundedAgentPipeline({
      query: userMessage,
      userId: user.id,
      explicitMode: rawMode,
      documents: attachedDocs,
      inClassroom: Boolean(body.classroomContext),
    });

    const docExcerpts = (agentOutput.ragResult?.passages || []).map((p) => ({
      documentName: p.documentName,
      pageNumber: p.pageNumber,
      content: p.compressedExcerpt || p.content,
    }));

    const tutorStyle: TutoringStyle | undefined =
      body.tutorStyle === 'socratic' ||
      body.tutorStyle === 'worked_example' ||
      body.tutorStyle === 'hint_ladder' ||
      body.tutorStyle === 'real_life_application' ||
      body.tutorStyle === 'direct_step_by_step'
        ? body.tutorStyle
        : undefined;

    const tutorPlan = buildIntelligentTutorPlan({
      query: userMessage,
      preferredStyle: tutorStyle,
      classroomContext: body.classroomContext || undefined,
    });

    // Live source-grounded research when mode === 'research'
    let citations: XiraCitation[] = [];
    let researchNotice: string | undefined;
    if (mode === 'research') {
      const research = await runEducationalResearch(userMessage);
      citations = research.citations;
      if (!research.onlineResearchAvailable) {
        researchNotice = research.limitationsNotice;
      }
    }

    // Add uploaded document citations
    if (docExcerpts.length > 0) {
      const docSeen = new Set<string>();
      for (const ex of docExcerpts) {
        const key = `${ex.documentName}#p${ex.pageNumber}`;
        if (!docSeen.has(key)) {
          docSeen.add(key);
          citations.push({
            id: `doc_cite_${docSeen.size}`,
            title: `${ex.documentName} (Page ${ex.pageNumber})`,
            url: `#doc-${encodeURIComponent(ex.documentName)}-p${ex.pageNumber}`,
            provider: 'uploaded_document',
            snippet: ex.content.slice(0, 140),
            verificationStatus: 'uploaded_document',
          });
        }
      }
    }

    // Deterministic math/science verification (Neuro-Symbolic primary, legacy fallback)
    const verifiedNeuro = agentOutput.neuroSymbolicResult?.verified ? agentOutput.neuroSymbolicResult : null;
    const legacyMathCheck = !verifiedNeuro ? reasonAboutQuery(userMessage) : null;
    const verifiedMathSummary = verifiedNeuro
      ? `${verifiedNeuro.resultText} (${verifiedNeuro.domain}/${verifiedNeuro.operation})`
      : legacyMathCheck?.verified
        ? legacyMathCheck.resultText
        : null;
    const mathVerificationBlock = verifiedMathSummary
      ? `DETERMINISTIC VERIFICATION: ${verifiedMathSummary}`
      : '';

    const citationsPromptBlock =
      citations.filter((c) => c.verificationStatus === 'verified_live').length > 0
        ? [
            'VERIFIED LIVE RESEARCH SOURCES (cite ONLY from these real URLs; NEVER invent URLs or papers):',
            ...citations
              .filter((c) => c.verificationStatus === 'verified_live')
              .map(
                (c, i) =>
                  `[${i + 1}] ${c.title} | ${c.provider} | ${c.publishedAt || 'n.d.'} | ${c.url}\nSnippet: ${c.snippet || ''}`
              ),
          ].join('\n')
        : mode === 'research'
          ? 'ONLINE RESEARCH STATUS: Live academic/web search returned no verified sources for this query. Explicitly state this limitation and NEVER fabricate URLs, papers, or citations.'
          : '';

    const currentTopic = sanitizePromptField(body.currentTopic, 100, '');
    const systemPrompt = [
      'You are XIRA, XPEDITION’s educational AI assistant.',
      'Identity transparency: If asked what you are, state accurately that you are XIRA, XPEDITION’s educational AI assistant powered by configured AI providers (not a separately trained foundation model).',
      `Language preference: ${language}. Response style: ${responseStyle}.`,
      currentTopic ? `Learner active topic: ${currentTopic}.` : '',
      'Formatting: Use clean Markdown with clear headings, bullet points, tables when comparing concepts, fenced code blocks with language tags for code, and LaTeX math ($...$ or $$...$$) for equations.',
      'Pedagogy: Teach clearly with intuition first, then structured explanation, worked example, and a brief check-for-understanding question when helpful.',
      UNTRUSTED_INPUT_SECURITY_RULE,
      tutorPlan.systemPromptDirectives,
      agentOutput.systemContextAddendum,
      mathVerificationBlock,
      citationsPromptBlock,
    ]
      .filter(Boolean)
      .join('\n\n');

    const turnMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [
      ...safeHistory,
      { role: 'user', content: userMessage },
    ];

    // Primary: Groq Free Tier -> Fallback: Gemini Free Tier -> Deterministic fallback
    // Hard 28s total provider budget so serverless requests NEVER hit Vercel's connection cutoff
    const providerDeadlineMs = Date.now() + 28000;
    let reply = '';
    let provider = 'deterministic';
    let model = 'xira-deterministic-v1';

    const groqResult = await callGroqChat(systemPrompt, turnMessages, providerDeadlineMs);
    if (groqResult) {
      reply = groqResult.text;
      provider = 'groq';
      model = groqResult.model;
    } else {
      const geminiResult = await callGeminiChat(systemPrompt, turnMessages, providerDeadlineMs);
      if (geminiResult) {
        reply = geminiResult.text;
        provider = 'gemini';
        model = geminiResult.model;
      } else {
        reply = buildDeterministicFallback({
          query: userMessage,
          mode,
          citations,
          docExcerpts,
          mathResult: verifiedMathSummary,
        });
      }
    }

    if (researchNotice && !reply.toLowerCase().includes('no verified')) {
      reply = `${reply}\n\n> **Research Availability Note:** ${researchNotice}`;
    }

    return NextResponse.json(
      {
        ok: true,
        reply,
        provider,
        model,
        mode,
        citations,
        agentPlan: {
          primaryAgent: agentOutput.plan.primaryAgent,
          supportingAgents: agentOutput.plan.supportingAgents,
          isSimpleFastPath: agentOutput.plan.isSimpleFastPath,
          verificationPassed: agentOutput.verificationPassed,
        },
        neuroSymbolic: verifiedNeuro
          ? {
              verified: verifiedNeuro.verified,
              domain: verifiedNeuro.domain,
              operation: verifiedNeuro.operation,
              resultText: verifiedNeuro.resultText,
              source: verifiedNeuro.source,
            }
          : null,
        ragConfidence: agentOutput.ragResult?.confidence ?? 'none',
        tutorDifficulty: tutorPlan.resolvedDifficulty,
        documentReferences: docExcerpts.map((d) => ({
          documentName: d.documentName,
          pageNumber: d.pageNumber,
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('[API /api/xira/workspace/chat] Error:', err);
    return NextResponse.json(
      { error: 'XIRA could not complete your request right now. Please retry.' },
      { status: 500 }
    );
  }
}

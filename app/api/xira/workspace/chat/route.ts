/**
 * XPEDITION Phase 4B.1 / 7D-R — XIRA Unified Workspace Chat API
 *
 * Route: POST /api/xira/workspace/chat
 * Features:
 * - Fail-closed Supabase auth (`requireServerAuth`) + per-user rate limit.
 * - Multi-turn conversation history with token-budget trimming.
 * - Modes: `chat`, `research` (live Wikipedia/OpenAlex/arXiv citations),
 *   `document` (page-aware chunk retrieval + untrusted-data fencing), `exam_prep`.
 * - Casual fast-path for greetings/short social messages (low latency, natural tone).
 * - Genuine SSE token streaming (`stream: true`) from Groq free tier, with automatic
 *   fallback to Gemini free tier and deterministic educational fallback.
 * - Zero unwanted third-party provider signatures in ordinary replies; truthful
 *   transparency when explicitly asked what powers XIRA.
 */

import '@/lib/supabase/serverDb';
import { NextResponse } from 'next/server';
import { requireServerAuth } from '@/lib/auth/serverAuth';
import { readJsonBodyWithLimit } from '@/lib/security/requestBody';
import { API_RATE_LIMITS, enforceRateLimits } from '@/lib/security/apiGuard';
import { sanitizePromptField, scrubPii } from '@/lib/security/piiScrubber';
import { reasonAboutQuery } from '@/lib/xira/reason/mathEngine';
import { executeBoundedAgentPipeline } from '@/lib/xira/agents/agentOrchestrator';
import {
  buildIntelligentTutorPlan,
  type TutoringStyle,
} from '@/lib/xira/tutoring/intelligentTutorEngine';
import { runEducationalResearch } from '@/lib/xira/workspace/researchEngine';
import {
  buildNaturalXiraSystemPrompt,
  isCasualOrSimpleMessage,
  stripUnwantedProviderSignatures,
} from '@/lib/xira/conversationSanitizer';
import type {
  XiraCitation,
  XiraDocumentRecord,
  XiraWorkspaceMode,
} from '@/lib/xira/workspace/types';

export const runtime = 'nodejs';
export const maxDuration = 45;

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

interface IncomingHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

function getGroqModelCandidates(isCasualFastPath: boolean): string[] {
  const configured = process.env.GROQ_MODEL?.trim();
  if (isCasualFastPath) {
    return Array.from(
      new Set([
        'llama-3.1-8b-instant',
        'llama-3.3-70b-versatile',
        ...(configured ? [configured] : []),
      ])
    );
  }
  return Array.from(
    new Set([
      'llama-3.3-70b-versatile',
      ...(configured ? [configured] : []),
      'llama-3.1-8b-instant',
    ])
  );
}

async function openGroqStream(
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  isCasualFastPath: boolean,
  deadlineMs: number
): Promise<{ response: Response; model: string } | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || process.env.GROQ_ENABLED === 'false') return null;

  const candidates = getGroqModelCandidates(isCasualFastPath);
  for (const model of candidates) {
    const remaining = deadlineMs - Date.now();
    if (remaining < 2500) break;
    const timeoutMs = Math.min(12000, remaining - 500);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const bodyPayload: Record<string, unknown> = {
        model,
        stream: true,
        temperature: isCasualFastPath ? 0.65 : 0.45,
        max_tokens: isCasualFastPath ? 280 : 1500,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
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

      clearTimeout(timer);
      if (res.status === 401 || res.status === 403) break;
      if (!res.ok || !res.body) continue;
      return { response: res, model };
    } catch {
      clearTimeout(timer);
    }
  }
  return null;
}

async function callGroqChat(
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  isCasualFastPath: boolean,
  deadlineMs: number
): Promise<{ text: string; model: string } | null> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey || process.env.GROQ_ENABLED === 'false') return null;

  const candidates = getGroqModelCandidates(isCasualFastPath);

  for (const model of candidates) {
    const remaining = deadlineMs - Date.now();
    if (remaining < 2500) break;
    const timeoutMs = Math.min(9000, remaining - 500);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const bodyPayload: Record<string, unknown> = {
        model,
        temperature: isCasualFastPath ? 0.65 : 0.45,
        max_tokens: isCasualFastPath ? 280 : 1500,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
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
  isCasualFastPath: boolean,
  deadlineMs: number
): Promise<{ text: string; model: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || process.env.GEMINI_ENABLED === 'false') return null;

  const configured = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(configured && configured !== 'gemini-2.5-flash' ? [configured] : []),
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
            temperature: isCasualFastPath ? 0.65 : 0.45,
            maxOutputTokens: isCasualFastPath ? 280 : 1500,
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
  isCasual: boolean;
  citations: XiraCitation[];
  docExcerpts: Array<{ documentName: string; pageNumber: number; content: string }>;
  mathResult?: string | null;
}): string {
  const { query, mode, isCasual, citations, docExcerpts, mathResult } = params;
  if (isCasual) {
    return "Hi! I'm XIRA, your XPEDITION learning assistant. What would you like to explore or practice today?";
  }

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
      `I’m temporarily unable to reach the live AI service (${mode} mode), so here’s how we can keep moving on **"${query}"**:\n\n` +
        `- Break the concept into its core definition, governing principle, and one worked example.\n` +
        `- Open **Learn / Class** from the sidebar to launch an interactive visual lesson on this topic.\n` +
        `- Try sending your question again in a moment.`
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

    const wantStream = body.stream === true;
    const userMessage = scrubPii(rawMessage, 2000);
    const rawMode = String(body.mode || 'chat');
    const mode: XiraWorkspaceMode =
      rawMode === 'research' || rawMode === 'document' || rawMode === 'exam_prep'
        ? rawMode
        : 'chat';

    const language: 'english' | 'tamil' | 'tanglish' =
      body.language === 'tamil' || body.language === 'tanglish' ? body.language : 'english';
    const responseStyle: 'concise' | 'detailed' | 'exam_focused' =
      body.responseStyle === 'detailed' || body.responseStyle === 'exam_focused'
        ? body.responseStyle
        : 'concise';

    // Bounded, PII-scrubbed multi-turn history (last 10 turns, max 1000 chars each)
    const rawHistory: IncomingHistoryItem[] = Array.isArray(body.history) ? body.history : [];
    const safeHistory = rawHistory
      .slice(-10)
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({
        role: m.role,
        content: scrubPii(m.content, 1000),
      }));

    const attachedDocs: Array<XiraDocumentRecord & { ownerId?: string }> = Array.isArray(body.documents)
      ? body.documents.slice(0, 5)
      : [];

    // Fast-path casual greetings & short social turns (skip heavy RAG / multi-agent overhead)
    const isCasualFastPath =
      mode === 'chat' &&
      attachedDocs.length === 0 &&
      !body.classroomContext &&
      isCasualOrSimpleMessage(userMessage);

    let agentOutput: ReturnType<typeof executeBoundedAgentPipeline> | null = null;
    let docExcerpts: Array<{ documentName: string; pageNumber: number; content: string }> = [];
    let tutorPlan: ReturnType<typeof buildIntelligentTutorPlan> | null = null;

    if (!isCasualFastPath) {
      agentOutput = executeBoundedAgentPipeline({
        query: userMessage,
        userId: user.id,
        explicitMode: rawMode,
        documents: attachedDocs,
        inClassroom: Boolean(body.classroomContext),
      });

      docExcerpts = (agentOutput.ragResult?.passages || []).map((p) => ({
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

      tutorPlan = buildIntelligentTutorPlan({
        query: userMessage,
        preferredStyle: tutorStyle,
        classroomContext: body.classroomContext || undefined,
      });
    }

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

    // Deterministic math/science verification (skipped on casual fast-path)
    const verifiedNeuro = !isCasualFastPath && agentOutput?.neuroSymbolicResult?.verified
      ? agentOutput.neuroSymbolicResult
      : null;
    const legacyMathCheck = !isCasualFastPath && !verifiedNeuro ? reasonAboutQuery(userMessage) : null;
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
    const systemPrompt = buildNaturalXiraSystemPrompt({
      language,
      responseStyle,
      isCasual: isCasualFastPath,
      currentTopic,
      tutorDirectives: tutorPlan?.systemPromptDirectives,
      agentContextAddendum: agentOutput?.systemContextAddendum,
      mathVerificationBlock,
      citationsPromptBlock,
    });

    const turnMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [
      ...safeHistory,
      { role: 'user', content: userMessage },
    ];

    const providerDeadlineMs = Date.now() + 28000;

    const buildMetaPayload = (replyText: string, provider: string, model: string) => ({
      ok: true,
      reply: replyText,
      provider,
      model,
      mode,
      citations,
      agentPlan: agentOutput
        ? {
            primaryAgent: agentOutput.plan.primaryAgent,
            supportingAgents: agentOutput.plan.supportingAgents,
            isSimpleFastPath: agentOutput.plan.isSimpleFastPath,
            verificationPassed: agentOutput.verificationPassed,
          }
        : {
            primaryAgent: 'conversation_fast_path',
            supportingAgents: [],
            isSimpleFastPath: true,
            verificationPassed: true,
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
      ragConfidence: agentOutput?.ragResult?.confidence ?? 'none',
      tutorDifficulty: tutorPlan?.resolvedDifficulty ?? 'adaptive',
      documentReferences: docExcerpts.map((d) => ({
        documentName: d.documentName,
        pageNumber: d.pageNumber,
      })),
    });

    // =========================================================================
    // GENUINE SSE TOKEN STREAMING PATH (when client sends `stream: true`)
    // =========================================================================
    if (wantStream) {
      const encoder = new TextEncoder();
      const groqStream = await openGroqStream(
        systemPrompt,
        turnMessages,
        isCasualFastPath,
        providerDeadlineMs
      );

      if (groqStream && groqStream.response.body) {
        const upstreamBody = groqStream.response.body;
        const modelUsed = groqStream.model;

        const sseStream = new ReadableStream({
          async start(controller) {
            const reader = upstreamBody.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let fullText = '';
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';
                for (const line of lines) {
                  const trimmed = line.trim();
                  if (!trimmed.startsWith('data:')) continue;
                  const payload = trimmed.slice(5).trim();
                  if (!payload || payload === '[DONE]') continue;
                  try {
                    const parsed = JSON.parse(payload);
                    const delta = parsed?.choices?.[0]?.delta?.content;
                    if (typeof delta === 'string' && delta.length > 0) {
                      fullText += delta;
                      controller.enqueue(
                        encoder.encode(`data: ${JSON.stringify({ type: 'token', token: delta })}\n\n`)
                      );
                    }
                  } catch {
                    // Ignore partial JSON frames
                  }
                }
              }

              let cleanedReply = stripUnwantedProviderSignatures(fullText, userMessage);
              if (!cleanedReply) {
                cleanedReply = buildDeterministicFallback({
                  query: userMessage,
                  mode,
                  isCasual: isCasualFastPath,
                  citations,
                  docExcerpts,
                  mathResult: verifiedMathSummary,
                });
              }
              if (researchNotice && !cleanedReply.toLowerCase().includes('no verified')) {
                cleanedReply = `${cleanedReply}\n\n> **Research Availability Note:** ${researchNotice}`;
              }

              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: 'done',
                    ...buildMetaPayload(cleanedReply, 'groq', modelUsed),
                  })}\n\n`
                )
              );
            } catch {
              const fallbackText = stripUnwantedProviderSignatures(fullText, userMessage) ||
                buildDeterministicFallback({
                  query: userMessage,
                  mode,
                  isCasual: isCasualFastPath,
                  citations,
                  docExcerpts,
                  mathResult: verifiedMathSummary,
                });
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: 'done',
                    ...buildMetaPayload(fallbackText, fullText ? 'groq' : 'deterministic', fullText ? modelUsed : 'xira-deterministic-v1'),
                  })}\n\n`
                )
              );
            } finally {
              reader.releaseLock();
              controller.close();
            }
          },
        });

        return new Response(sseStream, {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          },
        });
      }

      // Fallback when Groq stream is unavailable: Gemini -> Deterministic, streamed over SSE
      let fallbackReply = '';
      let fallbackProvider = 'deterministic';
      let fallbackModel = 'xira-deterministic-v1';

      const geminiResult = await callGeminiChat(
        systemPrompt,
        turnMessages,
        isCasualFastPath,
        providerDeadlineMs
      );
      if (geminiResult) {
        fallbackReply = stripUnwantedProviderSignatures(geminiResult.text, userMessage);
        fallbackProvider = 'gemini';
        fallbackModel = geminiResult.model;
      } else {
        fallbackReply = buildDeterministicFallback({
          query: userMessage,
          mode,
          isCasual: isCasualFastPath,
          citations,
          docExcerpts,
          mathResult: verifiedMathSummary,
        });
      }
      if (researchNotice && !fallbackReply.toLowerCase().includes('no verified')) {
        fallbackReply = `${fallbackReply}\n\n> **Research Availability Note:** ${researchNotice}`;
      }

      const fallbackStream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'token', token: fallbackReply })}\n\n`)
          );
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                type: 'done',
                ...buildMetaPayload(fallbackReply, fallbackProvider, fallbackModel),
              })}\n\n`
            )
          );
          controller.close();
        },
      });

      return new Response(fallbackStream, {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    }

    // =========================================================================
    // STANDARD JSON RESPONSE PATH (100% backward compatible)
    // =========================================================================
    let reply = '';
    let provider = 'deterministic';
    let model = 'xira-deterministic-v1';

    const groqResult = await callGroqChat(
      systemPrompt,
      turnMessages,
      isCasualFastPath,
      providerDeadlineMs
    );
    if (groqResult) {
      reply = stripUnwantedProviderSignatures(groqResult.text, userMessage);
      provider = 'groq';
      model = groqResult.model;
    } else {
      const geminiResult = await callGeminiChat(
        systemPrompt,
        turnMessages,
        isCasualFastPath,
        providerDeadlineMs
      );
      if (geminiResult) {
        reply = stripUnwantedProviderSignatures(geminiResult.text, userMessage);
        provider = 'gemini';
        model = geminiResult.model;
      } else {
        reply = buildDeterministicFallback({
          query: userMessage,
          mode,
          isCasual: isCasualFastPath,
          citations,
          docExcerpts,
          mathResult: verifiedMathSummary,
        });
      }
    }

    if (researchNotice && !reply.toLowerCase().includes('no verified')) {
      reply = `${reply}\n\n> **Research Availability Note:** ${researchNotice}`;
    }

    return NextResponse.json(buildMetaPayload(reply, provider, model), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    console.error('[API /api/xira/workspace/chat] Error:', err);
    return NextResponse.json(
      { error: 'XIRA could not complete your request right now. Please retry.' },
      { status: 500 }
    );
  }
}

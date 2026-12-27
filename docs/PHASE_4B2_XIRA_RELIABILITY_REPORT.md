# XPEDITION — Phase 4B.2: XIRA Reliability Regression Root-Cause Report

## Observed Defect
On the Preview Home page, XIRA displayed:
`"Connection interrupted before XIRA finished responding. Please retry."`

## Verified Root Causes (Live Provider Probes)
1. **Deprecated Default Groq Model:** `app/api/xira/workspace/chat/route.ts` fell back to `llama-3.3-70b-versatile`, which returned **`HTTP 404 model_not_found`** on the configured Groq key.
2. **Reasoning Token Budget on `openai/gpt-oss-120b`:** Without `reasoning_effort: "low"`, reasoning tokens could exhaust small token budgets and return empty `message.content`. With `reasoning_effort: "low"` and `max_tokens: 1400`, live Groq `openai/gpt-oss-120b` responded in **524 ms** with crisp educational content.
3. **Retired Default Gemini Model:** `gemini-2.5-flash` returned **`HTTP 404`** (`models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite`). Live `gemini-3.5-flash-lite` responded in **2,209 ms**.
4. **Client JSON Parse Masking:** `XiraUnifiedWorkspace.tsx` called `res.json()` directly, causing any non-JSON 401/504 response to fall into the generic `"Connection interrupted"` catch block, and omitted `credentials: 'same-origin'`.

## Fix Applied
- Updated `app/api/xira/workspace/chat/route.ts` with verified model fallback chains: Groq `openai/gpt-oss-120b` (`reasoning_effort: 'low'`) → `openai/gpt-oss-20b` → Gemini `gemini-3.5-flash-lite` → deterministic math/educational fallback, each bounded to 14s timeout.
- Updated `components/xira/XiraUnifiedWorkspace.tsx` and `components/classroom/ClassroomXiraAssistant.tsx` with `credentials: 'same-origin'`, safe text-then-JSON parsing, and clear HTTP status-specific messages (401/429/504).

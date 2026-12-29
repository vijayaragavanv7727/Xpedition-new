# XPEDITION — Phase 7D-R.5 Professor Knowledge & Teaching Intelligence

## 1. Source-Grounded Architecture (Zero Unverified Fine-Tuning)
- **Live Q&A Endpoint:** `app/api/professor/ask/route.ts`
- **Provider Order:** Existing free-tier `GROQ_API_KEY` (`llama-3.1-8b-instant`, `temperature: 0.25`, bounded `6.5s` timeout) → deterministic lesson-grounded fallback. Respects `PAID_AI_ENABLED=false` and keeps all 7 experimental AI flags disabled.
- **Grounding & Verification:**
  - Every student question is paired with the exact active chapter title, timestamp, and current Smartboard code.
  - All runnable Python examples on the Smartboard execute deterministically in our browser-isolated Code Lab runtime so the student sees verified execution output, never hallucinated output.
  - Prompt-injection patterns (`ignore previous instructions`, `reveal system prompt`, `api_key`, `service_role`, etc.) are blocked before reaching any LLM.
  - Retrieved or generated explanations are labeled honestly as `live_ai_response` with source attribution.

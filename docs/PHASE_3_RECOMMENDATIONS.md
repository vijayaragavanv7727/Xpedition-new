# XPEDITION + XIRA AI — Phase 3 Recommendations

1. **Execute Free-GPU Experimental SLM Fine-Tuning & Comparative Benchmarking:**
   - Run `xira/model-lab/notebooks/xira_slm_colab_kaggle.ipynb` on a free Google Colab/Kaggle T4 GPU after expanding `xira-edu-seed` from 34 verified seed records to 1,500–3,000 audited CC0/CC-BY educational examples (strictly concept-disjoint splits).
   - Compare held-out `seed_test.jsonl` scores across: (a) Base `Qwen/Qwen2.5-1.5B-Instruct`, (b) Fine-tuned XIRA LoRA v0.2, (c) Groq Free Tier, and (d) Gemini Free Tier before promoting any SLM adapter beyond Experimental status.
2. **Phase 3 Non-Intrusive Adaptive Learning Engine:**
   - Connect `lib/xira/adaptive.ts` (`computeAdaptiveGuidance`) to real per-learner `learner_lesson_progress` accuracy & misconception history (strictly isolated under `auth.uid()` RLS) to adapt explanation depth, review flashcards, and prerequisite nudges without ever leaking private student signals into shared caches.
3. **Distributed Serverless Rate Limiting & Embedding Hybrid RAG:**
   - Back `lib/security/rateLimiter.ts` with a free-tier Upstash Redis or Supabase counter table for strict cross-instance rate enforcement on Vercel serverless functions.
   - Optionally enable `pgvector` inside Supabase `xira_knowledge_chunks` using a compact open embedding model while keeping `XiraKnowledgeEngine`'s BM25 lexical fallback always active.
4. **Live Authenticated Playwright Browser QA Suite:**
   - Once `BLK-01` (`trkiwjifuaaeitvyxwpb` credentials) is configured, run automated headless browser journeys verifying live sign-in, curated Neural Networks steps 1–10, dynamic concept generation, Smart Board walkthrough animations, Wikimedia OER attribution drawer, Buddy Web Speech controls, and XIRA contextual Q&A across desktop & mobile viewports.
5. **Standalone XIRA SDK / Package Extraction:**
   - Extract `lib/xira/` and `/api/xira/v1/*` contracts into a versioned internal package (`@xpedition/xira-sdk`) once v0.1 Developer Preview schemas stabilize across 2+ consuming applications.

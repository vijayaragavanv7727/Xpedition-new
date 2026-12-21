# XIRA AI — Zero-Additional-Cost Hosting Feasibility Analysis

**Date:** 2026-12-21  
**Policy:** ₹0 additional expenditure; no paid GPUs, no credit card activations, no permanent Colab production hacks.

---

## 1. Comparative Hosting Matrix

| Option | Memory & Compute Limits | Cold Starts | Quotas / Concurrency | Reliability | Licensing & Privacy | Cost | Production Verdict |
|---|---|---|---|---|---|---|---|
| **Groq Free Tier API (`GPT-OSS-120B` / `20B`) + Gemini 2.5 Flash Free Tier** *(Current Default)* | Cloud-hosted; 0 MB local/Vercel RAM | None (~200–600 ms TTFT) | Provider-enforced RPM/RPD/TPD free ceilings; mitigated by XPEDITION shared Supabase lesson cache | **High** (multi-provider fallback + circuit breaker) | Apache 2.0 (GPT-OSS via Groq) & Gemini Free terms; PII scrubbed prior to send | **₹0** (within free limits) | **KEEP AS PRODUCTION DEFAULT** |
| **Local `llama.cpp` / Ollama (`Q4_K_M` GGUF on Laptop)** | ~2 GB RAM on 16 GB Windows laptop (CPU) | None once loaded | 1 concurrent user (developer only); machine must stay awake; never expose to public internet | Local dev only | Full local privacy (zero external egress); Apache 2.0 base | **₹0** (existing laptop) | **Dev / Offline Testing Only** |
| **Hugging Face Spaces (Free CPU Basic)** | 2 vCPU, 16 GB RAM, **no GPU** | **High** (sleeps after 48h inactivity; 30–90s model reload) | ~3–6 tok/s CPU for 1.5B `Q4_K_M`; queues collapse at >2–3 concurrent students | Low–Moderate (unmanaged free tier) | Public/private Space policies; no PII permitted | **₹0** | **Experimental Prototype Only** (too slow/cold for live classroom) |
| **Hugging Face Inference Endpoints / Modal / RunPod / Replicate** | Dedicated T4/L4/A10G GPU | Configurable | Scales to 10–100+ concurrent users | High | Dedicated tenant | **Paid** (requires billing/card) | **EXCLUDED** (violates ₹0 policy) |
| **Google Colab Free T4 Notebook** | 15 GB VRAM T4, ~12 GB RAM | Manual session startup | Session idle disconnect (~90 min) & dynamic daily GPU caps; ToS prohibits permanent web serving | **Unreliable** for serving | Experimental notebook only | **₹0** | **TRAINING & EVAL ONLY — NEVER USE AS PRODUCTION SERVER** |
| **Vercel Serverless Functions (Hobby)** | 1024 MB RAM, 10–60s max execution, 250 MB unzipped bundle | Fast | Cannot hold 1.5B weights in RAM or bundle | High for Next.js API | N/A | **₹0** | **Orchestration Layer Only** (zero weights embedded) |

---

## 2. Engineering Conclusion & Recommendation

1. **No Unlimited Free Production GPU Hosting Exists:** There is currently no legitimate, reliable, ₹0 permanent GPU inference host capable of serving a custom LoRA/GGUF SLM to concurrent public classroom students with low latency.
2. **Sustainable Zero-Cost Strategy:**
   - **Production XPEDITION (`https://xpedition-new.vercel.app`):** Retain **Groq Free Tier → Gemini Free Tier → Shared Supabase Lesson Cache → Deterministic XIRA Reason → 12 Programmatic SVG Renderers + Wikimedia OER** as the default architecture.
   - **XIRA SLM (`XIRA-SLM-0.2` and future versions):** Treat as an **experimental R&D and local/optional inference capability** gated behind `XIRA_SLM_ENABLED=false` and `XIRA_SLM_RELEASE_GATE_PASSED=false`.
   - **Colab Free T4:** Strictly reserved for batch fine-tuning, reproducible benchmarking, and artifact generation — never exposed via tunnels as a production backend.
   - **Future Scale Trigger:** Only evaluate dedicated GPU inference hosting if XPEDITION secures dedicated funding, institutional GPU servers, or university cloud credits in a future phase.

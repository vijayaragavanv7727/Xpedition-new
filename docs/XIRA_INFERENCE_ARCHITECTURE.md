# XIRA Inference Architecture & Local Quantization Analysis (Phase 2C.7)

**Date:** 2026-12-26  
**Core Implementation:** `lib/xira/slmAdapter.ts`, `lib/xira/modelRegistry.ts`, `lib/xira/core.ts`  
**Adopted Strategy:** **Frozen-Model XIRA Architecture** — operational defaults are Groq Free Tier → Gemini Free Tier → Deterministic XIRA Reason/Vision; unmodified `Qwen/Qwen2.5-1.5B-Instruct` pinned at revision `989aa7980e4cf806f80c7fef2b1adb7bc71aa306` is an optional local developer capability ONLY (`XIRA_SLM_ENABLED=false`, `XIRA_SLM_RELEASE_GATE_PASSED=false`). Rejected LoRA adapters (`XIRA-SLM-0.1`, `XIRA-SLM-0.2`) are permanently hard-blocked in code.

---

## 1. Layered XIRA Inference Architecture

```mermaid
flowchart LR
    UI["XPEDITION Classroom / XIRA API"] --> Core["XiraCoreEngine (lib/xira/core.ts)"]
    Core --> Reason["XIRA Reason (Deterministic Math/Physics)"]
    Core --> Vision["XIRA Vision (12 SVG Renderers + Wikimedia OER)"]
    Core --> Gate{"XIRA_SLM_ENABLED=true AND XIRA_SLM_RELEASE_GATE_PASSED=true AND Healthy?"}
    Gate -- "Yes (Lightweight Tasks Only)" --> SLM["XiraSlmInferenceAdapter (lib/xira/slmAdapter.ts)"]
    SLM -- "Timeout / 429 / 5xx / Bad JSON / XSS" --> Orch["AiOrchestrator (lib/ai/orchestrator.ts)"]
    Gate -- "No (Default)" --> Orch
    Orch --> Groq["Groq Free Tier (GPT-OSS-120B / 20B)"]
    Groq -- "Quota / Error" --> Gemini["Gemini 2.5 Flash Free Tier"]
```

---

## 2. Hardened `XiraSlmInferenceAdapter` Capabilities (`lib/xira/slmAdapter.ts`)

1. **Dual Activation, Release-Gate Lock & Rejected-Adapter Hard Block:**
   - Requires BOTH `XIRA_SLM_ENABLED=true` AND `XIRA_SLM_RELEASE_GATE_PASSED=true` plus a valid `XIRA_SLM_ENDPOINT`.
   - Both `XIRA-SLM-0.1` (−6.7pp) and `XIRA-SLM-0.2` (−21.4pp) are permanently classified as `rejected_regression` in `lib/xira/modelRegistry.ts` AND hard-blocked by `isRejectedSlmAdapter()` in `lib/xira/slmAdapter.ts` (even if env flags are misconfigured).
   - Unmodified frozen base `Qwen/Qwen2.5-1.5B-Instruct` is pinned to evaluated revision `989aa7980e4cf806f80c7fef2b1adb7bc71aa306` (`adapterVersion: 'frozen-base-no-lora'`).
2. **Base Model & Adapter Version Tracking:**
   - Exposes `XIRA_SLM_BASE_MODEL` (`Qwen/Qwen2.5-1.5B-Instruct`), `XIRA_SLM_MODEL`, and `XIRA_SLM_ADAPTER_VERSION` (sent via `X-Xira-Adapter-Version` request header for observability).
3. **Cached Health Probing (`checkHealth()`):**
   - Probes `/v1/models` with fallback to `/health` (3s default timeout, 30s TTL cache). If unhealthy, `isAvailable()` returns `false` so `XiraCoreEngine` fails fast to Groq/Gemini without adding timeout latency to every request.
4. **SSRF & Network Safety (`validateSlmEndpointUrl()`):**
   - Blocks AWS/GCP/Alibaba/IPv6 cloud metadata hosts (`169.254.169.254`, `metadata.google.internal`, `100.100.100.200`, `fd00:ec2::254`).
   - Enforces `https://` for any non-localhost endpoint; allows `http://127.0.0.1` / `http://localhost` for local developer testing only.
5. **Request Validation & Sliding-Window Rate Limiting:**
   - Rejects empty prompts or prompts exceeding `16,000` chars; clamps `max_tokens` to `[16, 2048]` and timeouts to `[1000ms, 20000ms]`.
   - Enforces configurable `XIRA_SLM_MAX_RPM` (default `30` RPM). Exceeding RPM returns HTTP `429` cleanly, triggering seamless fallback to Groq/Gemini.
6. **Output Schema & Safety Guards:**
   - Rejects empty strings, rejects XSS payloads (`<script`, `javascript:`, `onerror=`, `onload=`), and strictly validates JSON syntax (stripping optional markdown fences) whenever `json: true`.
7. **Privacy-Preserving Operational Telemetry (`getTelemetrySnapshot()`):**
   - Tracks aggregate counters ONLY (`totalRequests`, `successCount`, `fallbackTriggerCount`, `rateLimitedCount`, `timeoutCount`, `schemaValidationFailures`, `avgLatencyMs`, `activeModel`, `baseModel`, `adapterVersion`, `releaseGatePassed`, `lastErrorCode`).
   - **Zero prompt text, zero completion text, zero user IDs, and zero PII** are ever stored or exposed via `/api/xira/v1/status`.

---

## 3. Lightweight Local Quantized Inference Assessment (16 GB RAM, Intel iGPU Laptop)

To evaluate whether a verified future `XIRA-SLM-0.2` (1.54B parameters) can run locally on the development laptop (~16 GB system RAM, integrated Intel graphics, Windows, no CUDA GPU) without harming developer ergonomics:

| Format / Runtime | Approx. Disk Size | Approx. RAM Footprint | Expected CPU Speed (1.5B) | Practical Verdict for 16 GB Laptop |
|---|---:|---:|---|---|
| **GGUF `Q4_K_M` via `llama.cpp` (`llama-server`)** | ~1.05 GB | ~1.6–2.0 GB (w/ 4k ctx) | ~12–25 tok/s on modern x86 CPU | **Best local dev option** — OpenAI-compatible `/v1/chat/completions`, native `--lora` adapter support, zero Python/PyTorch overhead |
| **GGUF `Q8_0` via `llama.cpp`** | ~1.65 GB | ~2.3–2.8 GB | ~8–15 tok/s | Good accuracy reference, slightly heavier RAM |
| **Ollama (`qwen2.5:1.5b` + GGUF LoRA)** | ~1.1 GB | ~1.8–2.2 GB | ~12–25 tok/s | Convenient local wrapper over `llama.cpp`, exposes `http://127.0.0.1:11434/v1` |
| **FP16 PyTorch + Transformers + PEFT (CPU)** | ~3.1 GB | ~6.5–8.0 GB | ~1–3 tok/s | **Not recommended** on 16 GB laptop alongside Next.js + browser |

### Important Scope Caveat
- No multi-gigabyte model checkpoint or `llama.cpp` binary was downloaded during Phase 2C because `XIRA-SLM-0.1` regressed and `XIRA-SLM-0.2` has not yet been trained on Colab T4.
- **Local inference ≠ production scalability:** A local `llama-server` on a single laptop serves 1 developer for offline verification only; it cannot serve public multi-student web traffic on Vercel (see `docs/XIRA_HOSTING_FEASIBILITY.md`).
- **Deployment Bundle Guarantee:** `.vercelignore` excludes `xira/model-lab/`, `*.gguf`, `*.safetensors`, `*.zip`, and `*.pt`, keeping the Next.js / Vercel production bundle 100% free of model weights and ML libraries.

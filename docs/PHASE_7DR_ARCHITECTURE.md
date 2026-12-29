# XPEDITION — Phase 7D-R AI Professor Architecture

- **Selected Architecture:** **Architecture C — Hybrid Interactive Professor**
- **Rollback Checkpoint:** `rollback-pre-phase-7dr` (`5c86e10`, confirming legacy onboarding removal complete)
- **Additional Expenditure:** `₹0`

---

## 1. Three Architectures Evaluated

| Architecture | Verdict | Technical & Economic Feasibility |
|---|---|---|
| **A — Real-Time Generative Professor** | **REJECTED** | Requires dedicated A100/H100 inference GPUs (`$2–$4/hr` per concurrent stream), high glass-to-glass latency (>3–8 s), and cannot run on Vercel/Supabase free tiers at `₹0`. |
| **B — Pure Pre-Rendered Video** | **REJECTED** | Cannot answer live student questions interactively, cannot run student-edited code live on the Smartboard, and video-baked board text becomes blurry on mobile while multiplying storage/bandwidth. |
| **C — Hybrid Interactive Professor** | **SELECTED** | Combines pre-rendered original Colab Professor clips & gesture loops with a **Live Dynamic React Smartboard** (crisp vector text, live Pyodide/SQLite WASM execution, SVG flowcharts) and **Live Source-Grounded "Ask the Professor"** (`/api/professor/ask` via Groq/Gemini free tier + deterministic fallback), personalized 1–2 min Recall, and exact timestamp resume. |

## 2. Explicit Separation of Pre-Rendered vs Dynamic vs Live Layers
- **Pre-Rendered (Colab Pro GPU, Apache-2.0/MIT):** Canonical Professor identity portraits, Kokoro-82M voice narration, MuseTalk 1.5 lip-sync clips, and EchoMimicV2 upper-body gesture loops (`public/professor/clips/*.mp4`).
- **Dynamic Client-Side (React + WASM):** Center interactive Smartboard (`ProfessorSmartboard.tsx`), editable/runnable Python code, SVG execution flowcharts, syntax highlighting, captions, playback speed, and notes.
- **Live Interactive AI (`/api/professor/ask`):** Pauses the lesson at the exact timestamp, retrieves chapter/code context, generates a verified live AI explanation (honestly labeled as a live AI response — never pretending a prerecorded clip is answering live), updates the Smartboard, and resumes cleanly.

# XPEDITION — Phase 7D-R Cost, Storage & Production Feasibility Report

- **Current Phase 7D-R Additional Expenditure:** **`₹0`** (uses existing Colab Pro quota, Groq/Gemini free tier, Vercel Preview, Supabase).

## 1. Realistic Video Storage & Bandwidth Estimates (5 Flagship Courses)
Because **Architecture C (Hybrid Interactive Professor)** renders all readable code/diagrams/flowcharts live in React instead of baking 1080p screen recordings into video, only the compact **left-side Professor video track** (e.g., `540×720` or `720p` H.264/WebM at ~`850–1,200 kbps` + `96 kbps` AAC audio ≈ `1.0 Mbps`) needs to be delivered:

| Metric | Pure 1080p Full-Frame Video (Arch B) | Hybrid Professor Track Only (Arch C) |
|---|---:|---:|
| Target Bitrate | ~3.5 Mbps | ~1.0 Mbps (720p) / ~0.55 Mbps (mobile) |
| 1 Lesson (15 min) Size | ~394 MB | ~112 MB (desktop) / ~62 MB (mobile) |
| 5 Courses (40 Modules × 15 min = 10 hrs) | ~15.8 GB | **~4.5 GB** (or **< 150 MB** if using reusable gesture loops + Kokoro MP3 audio!) |
| 1,000 Student Lesson Views Bandwidth | ~394 GB | ~112 GB (full clips) or **~15 GB** (audio + reusable gesture loops) |

## 2. Honest Infrastructure Boundary Warning (Free Tier Limits)
- **Vercel Free/Hobby & Supabase Free Storage (1 GB storage / 2–5 GB egress):** **CANNOT** host 4.5 GB of full per-lesson MP4 video files or 100+ GB/month of video streaming.
- **Zero-Cost Path for Phase 7D-R Reference & Early Launch:**
  1. For the **Reference Lesson (Gate 2–5):** Store the short reusable gesture loops (~15–30 MB total) + compressed Kokoro-82M lesson audio (~8–12 MB MP3/Opus per 18-min lesson) — fits comfortably within free-tier limits (**total 5 courses audio + reusable gesture library ≈ 450–600 MB**!).
  2. For **Full Per-Lesson Lip-Synced Video at Scale (Phase 9 Commercial):** Requires dedicated object storage + CDN (e.g., Cloudflare R2 free 10 GB storage + zero egress fees, or equivalent commercial CDN) once approved in Phase 9.
- No paid infrastructure has been purchased or activated in Phase 7D-R.

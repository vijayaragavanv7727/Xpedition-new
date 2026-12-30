# XPEDITION — Phase 7D-R: AI Professor Model Comparison (Gate 1)

**Master Visual Reference:** `xira/professor-lab/inputs/XPEDITION_Professor_Master.mp4` (`1920x1080`, `24.0 fps`, `8.000 s`, H.264 + AAC 48 kHz, SHA-256 `DEE36E52D7AB7124283C05B4ACD6EE72FA04E681D373FE76939CE8FE2F63B32D`).  
**Compute Target:** Existing Google Colab Pro (NVIDIA L4 22.03 GB VRAM / Tesla T4 14.56 GB VRAM) — **₹0 additional expenditure**.

---

## 1. Candidate Comparison Matrix

| Model / Stack | Paradigm | Identity & Visual Realism | Lip-Sync Accuracy | Body / Studio Stability | Practical Duration | VRAM (Inference) | Speed on Colab L4 (22 GB) | Code / Weight License | Commercial Safe? | Decision |
|---|---|---|---|---|---|---|---|---|---|---|
| **MuseTalk v1.5** (`TMElyralab/MuseTalk`) | Video-to-Video lower-face lip-sync over approved MP4 | **High** — preserves 100% of original 1080p Flow eyes, blinks, hair, beard, teal polo, white X logo, wooden studio | **High** (v1.5 perceptual + sync loss) | **100% preserved** from source video | **Unlimited** (chunked offline render) | **~6–8 GB** | **~0.8–1.5 GPU sec / video sec** (120s demo in ~2–4 min) | MIT code; commercially usable weights; MIT/Apache-2.0 deps (Whisper, sd-vae-ft-mse, BiSeNet, DWPose) | **YES** (zero InsightFace) | **SELECTED PRIMARY** |
| **LatentSync v1.5 / v1.6** (`bytedance/LatentSync`) | Video-to-Video latent diffusion lip-sync (512×512 in v1.6) | **Very High** (sharp 512×512 mouth in v1.6) | **Very High** (Whisper + U-Net + SyncNet) | **100% preserved** from source video | **Long** (offline batch) | v1.5: ~8 GB; v1.6: **~18 GB** | **~8–15× slower** than MuseTalk (20 diffusion steps) | Apache-2.0 code; OpenRAIL++ weights; **default InsightFace is NON-COMMERCIAL** | **CONDITIONAL** — MUST swap InsightFace for MediaPipe (Apache-2.0) | **SECONDARY QUALITY BENCHMARK** |
| **InfiniteTalk** (`MeiGen-AI/InfiniteTalk`) | Sparse-frame audio-driven diffusion on Wan2.1-I2V-14B | High (full-body synthesis) | High | Good, but subtle drift on fine logos over long clips | Long (chunked) | **80 GB native**; L4 requires Q4 GGUF + block-swap at ≤480p | **Very slow** on L4 with block-swap (unscalable for 5 courses) | Apache-2.0 | YES | **REJECTED (Colab L4 unscalable)** |
| **Wan2.2-S2V-14B** (`Wan-AI/Wan2.2-S2V-14B`) | 14B MoE speech-to-video | High (480p/720p) | High | Synthetic background & logo drift risk | Short/chunked | **80 GB native**; FP8/GGUF offload on 22 GB L4 | **Multi-minute per short clip** under CPU offload | Apache-2.0 | YES | **REJECTED (Colab L4 unscalable)** |
| **LivePortrait** (`KwaiVGI/LivePortrait`) | Driving-video / expression retargeting | High | Not native audio-to-lip | Good | Unlimited | ~6–8 GB | Fast | MIT code; **InsightFace weights NON-COMMERCIAL** | Requires MediaPipe swap + separate audio driver | **NOT NEEDED (Flow video already has expressions)** |
| **EchoMimic V2** (`antgroup/echomimic_v2`) | Image-to-video pose + audio diffusion | **REJECTED BY OWNER** | Moderate | Noticeable synthetic artifacts | Short | ~14–20 GB | **Measured:** 4s in 160s (accel) / 3s in 794s (std) | Apache-2.0 code | Disqualified by quality & 265× slowdown | **REJECTED (Owner + Speed)** |

---

## 2. Architecture Selection Rationale
Because `XPEDITION_Professor_Master.mp4` is already an **owner-approved 1920×1080, 24fps real-motion video** containing natural blinking, facial realism, upper-body gestures, dark teal-green polo with white X logo, and wooden studio lighting, **full-frame generative diffusion (EchoMimic, InfiniteTalk, Wan2.2-S2V)** is both unnecessary and counterproductive: it throws away the 1080p fidelity, risks distorting the white X logo and facial identity, and consumes 40×–265× more GPU time.

**Selected Production Stack (Architecture C-V2):**
1. **Visual & Motion Master:** `XPEDITION_Professor_Master.mp4` (original resolution, lighting, clothing, and Flow watermark preserved).
2. **Audio Narration:** Owner-approved **Kokoro-82M (`bm_george`, `en-gb`, Apache-2.0)** — consistent university-lecturer delivery across all lessons with zero Flow voice-cloning legal risk.
3. **Lip-Sync Engine:** **MuseTalk v1.5** in an isolated Python 3.10 micromamba environment on Colab L4 — MIT/commercial-safe, zero InsightFace, ~6–8 GB VRAM, 2–4 minute render time for a 120-second demonstration.
4. **Classroom Delivery:** **Hybrid Interactive Smartboard** — Professor video plays on the studio stage while live Python code, flowcharts, Q&A, Notes, Flashcards, and Quizzes render natively in React.

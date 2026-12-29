# XPEDITION — Phase 7D-R Model Comparison Matrix

*All licenses verified against official repositories/model cards on 2026-12-29. Estimates vs measured Colab results are explicitly separated (Colab GPU execution is pending owner session).*

| Capability | Candidate Model | Official Source | License | Commercial Use | VRAM (Est.) | Colab Fit | Verdict |
|---|---|---|---|---|---|---|---|
| **Character Gen** | `FLUX.1-schnell` | `black-forest-labs/FLUX.1-schnell` | **Apache-2.0** | **YES** | ~14–16 GB (offload) | T4 / L4 | **SELECTED (Primary)** |
| **Character Gen** | `FLUX.1-dev` | `black-forest-labs/FLUX.1-dev` | Non-Commercial | **NO** | ~16–24 GB | L4 | **REJECTED (License)** |
| **TTS Voice** | `Kokoro-82M` | `hexgrad/Kokoro-82M` | **Apache-2.0** | **YES** | <2 GB (CPU/T4) | T4 / L4 / CPU | **SELECTED (Primary)** |
| **TTS Voice** | `Piper TTS` (`piper1-gpl`) | `OHF-Voice/piper1-gpl` | GPL-3.0 + mixed voice cards (`Lessac` research-only) | **Restricted** | <1 GB | CPU | **REJECTED (Copyleft + Voice Dataset)** |
| **Lip Sync** | `MuseTalk 1.5` | `TMElyralab/MuseTalk` | **MIT** (weights commercially usable; note HDTF dataset attribution) | **YES** | 8–16 GB | T4 / L4 | **SELECTED (Primary)** |
| **Lip Sync** | `LivePortrait` | `KwaiVGI/LivePortrait` | MIT code, **InsightFace weights NON-COMMERCIAL** | **NO (default)** | 6–8 GB | T4 / L4 | **REJECTED unless InsightFace swapped for MediaPipe** |
| **Semi-Body Gestures** | `EchoMimicV2` | `antgroup/echomimic_v2` | **Apache-2.0** (code; verify HF weight card before bulk render) | **YES (verify weights)** | 16–24 GB | **L4 / A100** | **SELECTED (Gesture Loops)** |
| **General Video** | `Wan2.1-1.3B / 14B` | `Wan-Video/Wan2.1` | **Apache-2.0** | **YES** | 10–24+ GB | L4 (slow on T4: ~50–60m/5s) | **DEFERRED (Too slow for full lessons)** |
| **General Video** | `LTX-Video / LTX-2.x` | `Lightricks/LTX-Video` | Custom ($10M ARR cap) | Conditional | 12–32 GB | L4 / A100 | **NOT SELECTED (Custom license)** |
| **ASR (Voice Q&A)** | Web Speech API + `faster-whisper` | Browser / `SYSTRAN/faster-whisper` | **MIT** | **YES** | 0–4 GB | Browser / T4 | **SELECTED** |

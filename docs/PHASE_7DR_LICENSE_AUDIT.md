# XPEDITION — Phase 7D-R Commercial License Audit

## 1. Cleared Commercial Dependencies (₹0)
- **`black-forest-labs/FLUX.1-schnell`:** Apache-2.0. Commercial asset generation and distribution permitted with standard Apache-2.0 notice.
- **`hexgrad/Kokoro-82M`:** Apache-2.0. Commercial audio synthesis and distribution permitted with attribution to `hexgrad`.
- **`TMElyralab/MuseTalk` (v1.5):** MIT code + commercially usable weights. Retain MIT notices and review upstream dependency notices (`Whisper`, `sd-vae-ft-mse`, `DWPose`).
- **`antgroup/echomimic_v2`:** Apache-2.0 code. Before Gate 7 bulk production, verify the exact Hugging Face weight card (`BadToBest/EchoMimicV2`) for any non-commercial weight addendum.
- **`FFmpeg`:** Used offline in Colab for MP4/WebM encoding (not linked into client binary).

## 2. Explicitly Rejected Models (Prevented Commercial Risk)
- **`FLUX.1-dev`:** Non-Commercial License — **rejected**.
- **`LivePortrait` (default InsightFace pipeline):** InsightFace pre-trained detection/alignment models are non-commercial research-only — **rejected** unless swapped for Apache-2.0 MediaPipe.
- **`Piper` default `Lessac` voices:** Derived from Blizzard Challenge research-only data + `piper1-gpl` GPL-3.0 copyleft — **rejected**.
- **`LTX-Video`:** Custom community license with $10M ARR cap — **not selected** in favor of pure Apache-2.0/MIT models.

## 3. Likeness & Content Compliance
- The XPEDITION AI Professor is a 100% original fictional synthetic persona and does not imitate any real human instructor or clone any real human voice.
- Zero third-party copyrighted courses, assessments, or unauthorized MNC logos are used.

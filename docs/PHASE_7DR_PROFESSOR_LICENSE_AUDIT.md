# XPEDITION — Phase 7D-R: Professor Stack License & Compliance Audit

**Audit Principle:** Never assume an open-source GitHub repository grants commercial rights to its model weights or third-party dependencies.

---

## 1. Component-by-Component License Audit

| Component | Repository / Source | Code License | Model Weight License | Commercial Use Status | Mandatory Compliance Conditions |
|---|---|---|---|---|---|
| **Google Flow Master Video** (`XPEDITION_Professor_Master.mp4`) | Google Flow / Veo | N/A (Generated Output) | Google Consumer / Labs Terms | **Permitted under Google Terms** (Google does not claim ownership of user-generated outputs; subject to Acceptable Use Policy) | **DO NOT remove visible Flow/Veo watermark** (unless upgraded to an eligible watermark-free tier). **Preserve SynthID** invisible watermark. Disclose synthetic AI instructor transparently. |
| **Kokoro-82M** (`kokoro-onnx v1.0`, voice `bm_george`) | `hexgrad/Kokoro-82M` / `thewh1teagle/kokoro-onnx` | MIT | **Apache-2.0** | **COMMERCIAL PERMITTED** | Retain Apache-2.0 & MIT attribution notices in project documentation. |
| **MuseTalk v1.5** (`unet.pth`, `musetalk.json`) | `TMElyralab/MuseTalk` | **MIT** | **Commercially usable** (explicitly permitted for academic & commercial use per HF/GitHub) | **COMMERCIAL PERMITTED** | Comply with local AIGC transparency rules and original dataset disclaimers. |
| **OpenAI Whisper (`whisper-tiny`)** | `openai/whisper` (used by MuseTalk) | **MIT** | **MIT** | **COMMERCIAL PERMITTED** | Retain MIT license notice. |
| **Stability `sd-vae-ft-mse`** | `stabilityai/sd-vae-ft-mse` (used by MuseTalk) | **MIT** | **MIT** | **COMMERCIAL PERMITTED** | Retain MIT license notice. |
| **BiSeNet Face Parsing** | `face-parse-bisent` (used by MuseTalk) | **MIT** | **MIT** | **COMMERCIAL PERMITTED** | Retain MIT license notice. |
| **DWPose / MMLab (`mmengine`, `mmcv`, `mmdet`, `mmpose`)** | OpenMMLab | **Apache-2.0** | **Apache-2.0** | **COMMERCIAL PERMITTED** | Retain Apache-2.0 notices. |
| **LatentSync v1.6** *(Secondary Benchmark Only)* | `bytedance/LatentSync` | Apache-2.0 | OpenRAIL++ | **BLOCKED UNLESS MODIFIED** | Default pipeline ships with **InsightFace** (`buffalo_l`), whose pretrained weights are **non-commercial research-only**. MUST swap InsightFace with **Google MediaPipe (Apache-2.0)** before any commercial distribution. |
| **Google Flow Voice Cloning** | N/A | N/A | N/A | **NOT USED** | **Policy:** Do NOT clone the Google Flow audio voice. Use our already owner-approved Apache-2.0 Kokoro-82M (`bm_george`) voice for 100% clean commercial rights and cross-course consistency. |

---

## 2. Watermark & Synthetic Media Disclosure Policy
1. `XPEDITION_Professor_Master.mp4` is stored untouched at `xira/professor-lab/inputs/XPEDITION_Professor_Master.mp4` (SHA-256 verified).
2. Neither `professor_video_engine.py` nor `xpedition_professor_master_production.ipynb` crops, blurs, or paints over any Google Flow / Veo corner watermark or strips SynthID.
3. XPEDITION's classroom UI explicitly identifies the instructor as **XPEDITION AI Professor** (an original fictional synthetic persona — never imitating a real human).

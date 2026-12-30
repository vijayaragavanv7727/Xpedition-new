# XPEDITION — Phase 7D-R: Weight-Level License & Compliance Audit (Preflight Verified)

**Audit Principle:** A permissive GitHub repository license (MIT / Apache-2.0) does **NOT** automatically grant commercial rights to downloaded model weights, training datasets, or auxiliary face detectors. Every single binary file downloaded in our pipeline is audited individually below.

---

## 1. Exact Binary Weight & Asset Audit

| Artifact / Binary File | Upstream Source | Code License | Weight / Asset License | Dataset / Legal Caveat | Commercial Status |
|---|---|---|---|---|---|
| `XPEDITION_Professor_Master.mp4` | Google Flow / Veo | N/A | Google Consumer / Labs Terms | Google does not claim ownership of outputs, subject to AUP & disclosure rules. **Must keep visible Flow watermark & invisible SynthID intact.** | **PERMITTED WITH WATERMARK & DISCLOSURE** |
| `kokoro-v1.0.onnx` & `voices-v1.0.bin` (`bm_george`) | `hexgrad/Kokoro-82M` / `kokoro-onnx` | MIT | **Apache-2.0** | Clean open-weight TTS; trained on permissive/public-domain/licensed speech. | **COMMERCIAL CLEAR** |
| `musetalkV15/unet.pth` & `musetalk.json` | `TMElyralab/MuseTalk` | MIT | **MIT / Commercial Permitted** (per official HF model card) | Trained on public talking-head datasets (incl. HDTF); deployer responsible for synthetic-media disclosure & AIGC compliance. | **COMMERCIAL PERMITTED (WITH AIGC DISCLOSURE)** |
| `sd-vae/diffusion_pytorch_model.safetensors` (`sd-vae-ft-mse`) | `stabilityai/sd-vae-ft-mse` | MIT | **MIT** | Permissive weights. | **COMMERCIAL CLEAR** |
| `whisper/model.safetensors` (`whisper-tiny`) | `openai/whisper` | MIT | **MIT** | Permissive weights. | **COMMERCIAL CLEAR** |
| `dwpose/dw-ll_ucoco_384.pth` | `yzd-v/DWPose` + OpenMMLab (`mmcv`/`mmdet`/`mmpose`) | Apache-2.0 | **Apache-2.0** | Permissive code & weights. | **COMMERCIAL CLEAR** |
| `face-parse-bisent/resnet18-5c106cde.pth` | PyTorch / TorchVision | BSD-3-Clause | **BSD-3-Clause** | Permissive ImageNet backbone. | **COMMERCIAL CLEAR** |
| `face-parse-bisent/79999_iter.pth` | `zllrunning/face-parsing.PyTorch` (BiSeNet) | MIT | **UNSPECIFIED / DATASET CAVEAT** | Code is MIT, **HOWEVER** `79999_iter.pth` was trained on **CelebAMask-HQ** (which carries non-commercial research restrictions on the dataset!). **Compliance Action Required Before Commercial Launch (Phase 9):** Replace BiSeNet face-parsing mask with **Google MediaPipe Selfie/Face Mesh (Apache-2.0)** before monetized public distribution. Safe for internal Phase 7D-R technical demo/prototype evaluation. | **DEMO-SAFE; SWAP TO MEDIAPIPE BEFORE COMMERCIAL LAUNCH** |
| `LatentSync` (`InsightFace buffalo_l`) | `bytedance/LatentSync` | Apache-2.0 | OpenRAIL++ + **NON-COMMERCIAL InsightFace** | Not used in our primary notebook. Disqualified for commercial use unless InsightFace is swapped for MediaPipe. | **NOT USED** |
| Google Flow Voice Cloning | N/A | N/A | Not licensed for cloning | **Strictly prohibited** in this pipeline; Kokoro-82M `bm_george` is used exclusively. | **NOT USED** |

---

## 2. Preflight Compliance Summary
- **Zero InsightFace** in the production notebook.
- **Zero Google Flow voice cloning**; uses Apache-2.0 Kokoro-82M exclusively.
- **Google Flow watermark & SynthID preserved 100% intact** (never cropped or blurred).
- **Honest Commercial Pre-Launch Action Item Recorded:** Before Phase 9 commercial monetization, replace MuseTalk's `face-parse-bisent/79999_iter.pth` (CelebAMask-HQ dataset caveat) with an Apache-2.0 MediaPipe face mask in `MuseTalk/utils/blending.py`.

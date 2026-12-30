# XPEDITION — Phase 7D-R: Independent Claude Code Technical Review

## 1. Honest Availability Disclosure (Mandatory Policy)
Per Section 13 of the Phase 7D-R Master Prompt (*"If Claude Code is unavailable, disclose this explicitly. Do not fabricate an independent review"*):

- **Verification Performed:** Checked `PATH`, `%APPDATA%\npm`, `%LOCALAPPDATA%\claude-cli-nodejs`, `%USERPROFILE%\.local\bin`, and `%ProgramFiles%` on `2026-12-30`.
- **Result:** **Claude Code CLI (`claude`) is NOT installed or executable in this environment.**
- **Policy Followed:** **NO independent Claude Code review was fabricated or simulated.**

---

## 2. Adversarial Self-Audit Risks Flagged for Future Claude Code Inspection
When Claude Code CLI is installed or run by the owner, it should independently challenge the following high-risk areas using the command below:

1. **8-Second Single-Clip Loop Risk:** Verify whether the eased ping-pong crossfade (`0.30s xfade`) in `professor_video_engine.py` produces any unnatural reverse-motion artifact on hand gestures when rendered for 120 seconds, and confirm whether 3 additional Google Flow clips should be generated before bulk course production.
2. **MuseTalk v1.5 Dependency Pinning on Colab:** Independently verify that `torch==2.1.2+cu121`, `mmcv==2.1.0`, `mmdet==3.2.0`, and `mmpose==1.3.1` install cleanly in the isolated Python 3.10 micromamba environment on current Colab L4 runtimes.
3. **LatentSync v1.6 InsightFace License Risk:** Confirm that LatentSync is NOT used commercially unless InsightFace (`buffalo_l`) is completely replaced with Google MediaPipe (Apache-2.0).
4. **Google Flow Watermark & Terms Compliance:** Verify that `professor_video_engine.py` and `xpedition_professor_master_production.ipynb` never crop, obscure, or remove the visible Flow/Veo watermark or SynthID.
5. **Hosting & Egress Scaling:** Verify that large MP4 course assets are NOT committed into the Vercel Git repository (`public/`) at bulk scale, and instead served from external object storage with HTTP Range support before Phase 9/10 launch.
6. **Honest Real-Time Q&A Disclosure:** Verify that `ProfessorClassroom.tsx` clearly states interactive Q&A uses live text & voice rather than real-time video generation.

## 3. Ready-to-Run Command Once Claude Code CLI Is Installed
```bash
claude -p "Act as an adversarial principal engineer reviewing XPEDITION Phase 7D-R. Inspect docs/PHASE_7DR_PROFESSOR_MODEL_COMPARISON.md, docs/PHASE_7DR_PROFESSOR_LICENSE_AUDIT.md, docs/PHASE_7DR_REUSABLE_AVATAR_ARCHITECTURE.md, docs/PHASE_7DR_RENDERING_FEASIBILITY.md, xira/professor-lab/professor_video_engine.py, xira/professor-lab/xpedition_professor_master_production.ipynb, components/professor/ProfessorClassroom.tsx, and app/api/professor/ask/route.ts. Challenge architecture flaws, licensing risks, Colab dependency failures, mobile performance risks, and any false success claims."
```

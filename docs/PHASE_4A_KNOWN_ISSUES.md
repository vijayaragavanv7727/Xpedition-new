# XPEDITION Phase 4A — Known Issues, Limitations & Pending Gates

- **Date:** 2026-12-27
- **Release-Blocking Critical/High Security Defects:** **0**

---

## 1. Documented Performance & Visual Limitations (Honest Assessment)

1. **Level 75–100 Draw Call & Texture Pressure on Integrated GPUs (Medium Priority — Phase 4B Optimization):**
   - At Level 1–10 (`MEDIUM`), Intel(R) Graphics achieves `33–34 FPS` (`60 FPS` on `LOW` fresh load). When all 22 buildings are mounted simultaneously at Level 100 (`663` draw calls, `397` textures), frame rate drops to `9 FPS` on integrated Intel graphics because each exported GLB carries its own embedded WebP material copy and distant chapters are not yet frustum/region-culled.
   - **Planned Fix (Phase 4B):** Share a unified runtime PBR texture atlas across Chapter 2–10 GLBs and enable camera-distance region culling so only visible districts submit draw calls.
2. **In-Session Texture Retention After Previewing Level 100:**
   - `useGLTF` caches loaded GLBs across the session; switching down from Level 100 back to `LOW` retains previously loaded textures (`400` textures) until unmount/reload. Calling `useGLTF.clear()` on chapter unload will reclaim VRAM dynamically.
3. **Stylized-Smooth Villager Detail:**
   - Multi-role villagers (`2,064` tris) feature clean medieval proportions, role-colored outfits, and skeletal animations, but remain stylized-smooth rather than high-poly sculpted characters.
4. **Short-Duration Stability Check Only:**
   - Repeated entry/exit was verified across `2` navigation cycles (`0` errors); a multi-hour soak test has not yet been performed and is not claimed.

---

## 2. Pending External / Production Gates (Intentionally Deferred)

1. **Physical Android Device Testing:** Mobile rendering (`60 FPS`, `0` overflow) was verified in Desktop Chromium `390×844` simulation; real Android hardware testing is pending.
2. **Live Supabase Migration 009 Application:** Migration `009` (`20261227_009_phase4a_world_kingdom.sql`) is verified on isolated Docker PostgreSQL 16 (including rollback & re-apply) and has NOT been applied to live Supabase (`trkiwjifuaaeitvyxwpb`) awaiting explicit owner authorization.
3. **GitHub Push & Vercel Production Deployment:** All commits remain strictly local on `phase-4a/realistic-3d-world` awaiting owner approval.
4. **Legacy `components/world/WorldStage.tsx` Preservation:** Preserved untouched until explicit owner authorization to remove it.
5. **Pre-Existing Non-Blocking ESLint Warnings:** Pre-existing `@next/next/no-img-element` and `react-hooks/exhaustive-deps` warnings in unrelated legacy files remain unchanged (`0` warnings in `components/world3d/*` and `lib/world3d/*`).

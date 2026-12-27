# XPEDITION Phase 4B — Known Issues & Pending Phase 5 Verifications

1. **Physical Android Device Testing Pending:** All 5 mobile viewports (`320×568`–`430×932`) were verified via Desktop Chromium emulation (`0` horizontal overflow, `60 FPS` World LOW); physical Android hardware testing remains pending for the Android phase.
2. **Hosted Supabase & Live Google OAuth Verification Pending (Phase 5):** Local unauthenticated requests to `/home`, `/passport`, `/profile` fail closed cleanly to `/login` as designed; live Google OAuth & hosted Supabase session persistence require Phase 5 production verification.
3. **World Level 100 MEDIUM Mode Draw-Call Burst:** Level 100 MEDIUM draw calls dropped from `679 -> 572` (`-107` calls) and Level 75 jumped `18 -> 39 FPS`, while Mobile LOW runs at `60 FPS`; during initial Level 100 async GLB load (`grand_reward_vault.glb`), a single-window p95 frame spike can still occur on Intel iGPU.
4. **Compact Icon Controls (P3):** `/experience/object` (`6` compact 3D controls) and `/login` password visibility toggle (`2` controls) are functional and labeled; increasing touch-target padding on mobile is scheduled for post-theme polish.

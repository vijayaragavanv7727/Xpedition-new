# XPEDITION — Phase 7E Owner Actions Required

The following items require explicit owner credentials, console access, or approval and were **not** performed autonomously:

1. **Configure `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in Vercel Preview (Phase 7E.1):**
   - Verified via `npx vercel env ls preview` that `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is not yet set in Preview.
   - Provide the public Google OAuth Client ID (and verify Authorized JavaScript Origins / Redirect URIs in Google Cloud Console & Supabase Auth settings for `https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app`).
   - Complete Google OAuth consent-screen brand verification in Google Cloud Console when ready.

2. **Authorize Hosted Supabase Rollout of Migrations `012`, `013`, `014` (Phase 7E.13):**
   - Review `docs/PHASE_7E_DATABASE_APPROVAL_PACKAGE.md`.
   - Confirm whether you authorize backup-first application of `012`, `013`, and `014` to `trkiwjifuaaeitvyxwpb`.

3. **Configure `ADMIN_EMAILS` in Vercel Preview (Phase 7E.10 / 7E.11):**
   - Set `ADMIN_EMAILS` (comma-separated admin email addresses) in Vercel Preview to unlock admin mutations in `/admin/course-studio`, `/admin/ambassadors`, and `/api/entitlements`.

4. **Physical Android Handset Verification (Phase 7E.12):**
   - Test the updated Preview deployment on a physical Android device to confirm World WebGL rendering, Virtual Lab touch controls, and Code Lab WASM execution.

5. **Authorize Phase 7D-R Start:**
   - Review this Phase 7E report and explicitly authorize starting **Phase 7D-R (AI Professor & 5 Flagship Video Courses)**.

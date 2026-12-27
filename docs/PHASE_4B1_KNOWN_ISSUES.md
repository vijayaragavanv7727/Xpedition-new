# XPEDITION — Phase 4B.1 Known Limitations

1. **Scanned-Image PDF OCR:** Scanned image-only PDFs without embedded selectable text cannot be OCR'd locally (zero paid OCR APIs). XIRA honestly detects and reports this limitation without fabricating text.
2. **Hosted Supabase Migration 010 Pending:** Until Migration 010 is approved and applied to live Supabase (`trkiwjifuaaeitvyxwpb`), XIRA conversation history persists per authenticated user in browser `localStorage` (`xpedition_xira_workspace_v1:<userId>`) and syncs live between Home and `/xira`.
3. **Preview Deployment Protection & OAuth:** Vercel Deployment Protection and Supabase Redirect URL allowlist settings on the external dashboards require owner action as documented in `docs/PHASE_4B1_OWNER_ACTIONS.md`.

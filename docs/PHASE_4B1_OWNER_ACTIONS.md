# XPEDITION — Phase 4B.1: Owner Actions & Approval Gate

1. **Visual Approval:** Review the local HTML comparison gallery (`comparison_gallery.html`) and deployed Preview URL (`https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app/home`).
2. **Supabase Auth Redirect URLs (₹0, Required for Google OAuth on Preview):**
   Add `https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app/**` and `https://*-solo-5eb0.vercel.app/**` under Supabase Project `trkiwjifuaaeitvyxwpb` → Authentication → URL Configuration → Redirect URLs.
3. **Live Database Migrations (Pending Approval):** Migrations `001`–`010` remain unapplied on live Supabase until explicitly approved. The Preview app operates safely with client-scoped persistence until Migration 010 is applied.
4. **Optional Replacement Search Key:** Previously exposed Tavily/Sarvam keys remain excluded. XIRA Research Mode works at ₹0 via Wikipedia, OpenAlex, and arXiv without any paid key.

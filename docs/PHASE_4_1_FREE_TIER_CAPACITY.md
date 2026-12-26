# XPEDITION Phase 4.1 — Free-Tier Capacity, Limits & Scaling Constraints (₹0 Audit)

All limits below were verified against official Supabase and Google OAuth documentation during Phase 4.1. No paid plans, custom auth domains, paid SMTP services, or billing upgrades were enabled.

---

## 1. Supabase Free Plan Auth & Infrastructure Limits

| Resource | Official Free-Tier Limit | Operational Impact for XPEDITION | Mitigation at ₹0 |
|---|---|---|---|
| **Monthly Active Users (MAU)** | **50,000 MAU** | Generous for college project, beta testing, and initial public launch | Monitor MAU in Supabase Dashboard (`trkiwjifuaaeitvyxwpb`) |
| **PostgreSQL Database Size** | **500 MB** | Covers tens of thousands of learners + cached lessons | Migration 007 cache pruning (`xp_prune_expired_caches_v1`) keeps ephemeral caches bounded |
| **Project Auto-Pause** | **Pauses after 7 days of inactivity** | Paused DB causes `/login` & API failures until manually resumed | Documented in owner checklist; normal weekly usage keeps project active |
| **Built-In Default Auth SMTP** | **2 emails / hour** (strictly for testing, authorized org recipients) | **CRITICAL:** Blocks public email/password signups & password resets if > 2 learners register/reset in an hour! | Use Google Sign-In as primary frictionless login (consumes 0 Supabase emails!) + configure a free-tier custom SMTP (e.g., Resend 3,000/mo or Brevo 300/day) before public email/password launch |
| **Custom Auth Domain** | **Paid add-on (\$10/mo, Pro plan required)** | Standard OAuth redirect shows `trkiwjifuaaeitvyxwpb.supabase.co` | Implemented **Option B: Google Identity Services (`signInWithIdToken`)** at **₹0** so sign-in shows XPEDITION on your origin |

---

## 2. Google Cloud OAuth Free-Tier & Publishing Limits

| Constraint | Official Limit | Impact | Mitigation at ₹0 |
|---|---|---|---|
| **OAuth Consent Screen in `Testing` Mode** | **100 test users max**; refresh tokens expire after **7 days** | Any 101st student or non-whitelisted email receives `Error 403: access_denied` | Publish app to **`In production`** in Google Cloud Console (free for `openid`, `email`, `profile`) |
| **Non-Sensitive Scopes (`openid`, `email`, `profile`)** | **₹0, no CASA audit required** | Full sign-in works for arbitrary Google users once published | Strictly enforced in `AuthCard.tsx` (`scopes: 'openid email profile'`) |
| **Custom Logo / Brand Verification** | Requires Google Search Console domain ownership verification | Shared `*.vercel.app` subdomains cannot be domain-verified for OAuth Brand Verification; showing an uploaded custom logo triggers verification review | Keep app logo blank on Google OAuth consent screen while on `vercel.app` (or verify a future owned custom domain when ready) |

---

## 3. Scaling Triggers (When Free Tier Will Need Action)

1. **Email/Password Volume > 2 signups or resets/hour:** Configure a free-tier Custom SMTP provider in Supabase Dashboard (`Authentication -> SMTP Settings`).
2. **Custom Domain Purchased Later:** Add domain to Vercel, verify in Google Search Console, upload official XPEDITION logo on Google OAuth Consent Screen, and add new origin/callback URLs to Supabase + Google Cloud.
3. **MAU > 40,000 or DB > 400 MB:** Evaluate Supabase Pro upgrade only with explicit owner approval.

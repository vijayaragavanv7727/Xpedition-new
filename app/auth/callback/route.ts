import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import type { EmailOtpType } from '@supabase/supabase-js';
import { resolveCallbackOrigin, sanitizeNextPath } from '@/lib/auth/redirectSafety';

const ALLOWED_OTP_TYPES: ReadonlySet<EmailOtpType> = new Set([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

function readRequestCookies(request: Request): Array<{ name: string; value: string }> {
  const maybeCookies = (
    request as unknown as {
      cookies?: { getAll?: () => Array<{ name: string; value: string }> };
    }
  ).cookies;
  if (maybeCookies?.getAll) {
    return maybeCookies.getAll();
  }
  const cookieHeader = request.headers.get('cookie') || '';
  return cookieHeader
    .split(';')
    .map((c) => {
      const [name, ...val] = c.trim().split('=');
      return { name, value: val.join('=') };
    })
    .filter((c) => Boolean(c.name));
}

function mapCallbackError(rawError: string | null): string {
  const lower = (rawError || '').toLowerCase();
  if (lower.includes('access_denied') || lower.includes('cancelled') || lower.includes('canceled')) {
    return 'Sign-in was cancelled. You can try again whenever you are ready.';
  }
  if (lower.includes('expired') || lower.includes('invalid') || lower.includes('otp')) {
    return 'That verification link has expired or was already used. Please request a new one.';
  }
  return 'Authentication could not be completed. Please try signing in again.';
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const tokenHash = requestUrl.searchParams.get('token_hash');
  const rawType = requestUrl.searchParams.get('type');
  const androidHandoff = requestUrl.searchParams.get('android_handoff') === '1';
  const safeNext = sanitizeNextPath(requestUrl.searchParams.get('next'), '/home');
  const errorParam = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');

  const origin = resolveCallbackOrigin(
    requestUrl,
    request.headers,
    process.env.NEXT_PUBLIC_APP_URL
  );

  // Android Chrome Custom Tabs OAuth Handoff:
  // When returning from Google OAuth inside Android Custom Tabs on the whitelisted
  // Preview origin, hand the PKCE code directly back to `com.xpedition.app://auth/callback`
  // WITHOUT consuming it in Custom Tabs' isolated cookie jar so the Android WebView
  // exchanges the code on the exact Preview origin and never falls back to old production.
  if (androidHandoff && code) {
    const deepLinkParams = new URLSearchParams({ code, next: safeNext });
    const deepLinkUrl = `com.xpedition.app://auth/callback?${deepLinkParams.toString()}`;
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>Returning to XPEDITION…</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#14543D;color:#F8F7F2;font-family:system-ui,sans-serif;text-align:center;padding:24px}a{display:inline-block;margin-top:16px;padding:12px 22px;border-radius:12px;background:#F8F7F2;color:#14543D;font-weight:700;text-decoration:none}</style></head><body><div><h2>Signing you into XPEDITION…</h2><p>Returning to the Android app.</p><a href="${deepLinkUrl.replace(/"/g, '&quot;')}">Open XPEDITION App</a></div><script>window.location.replace(${JSON.stringify(deepLinkUrl)});</script></body></html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  // 1. Handle OAuth provider error parameters cleanly without echoing raw provider internals
  if (errorParam || errorDescription) {
    console.warn('[Auth Callback] Provider error:', errorParam);
    const friendly = mapCallbackError(errorDescription || errorParam);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(friendly)}`);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(`${origin}/login?error=auth_unavailable`);
  }

  const destination =
    rawType === 'recovery' ? '/login?mode=recovery' : safeNext;
  const response = NextResponse.redirect(`${origin}${destination}`);
  response.headers.set('Cache-Control', 'no-store');

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return readRequestCookies(request);
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // 2. Handle PKCE OAuth authorization code exchange (`?code=...`)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return response;
    }

    // Replay / interrupted-tab recovery: if the browser already holds a valid
    // session (e.g. duplicate callback hit), proceed safely instead of erroring.
    try {
      const { data: existing } = await supabase.auth.getUser();
      if (existing?.user) {
        return response;
      }
    } catch {
      // Fall through to error redirect
    }

    console.warn('[Auth Callback] Code exchange failed:', error.code || error.message);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(mapCallbackError(error.message))}`
    );
  }

  // 3. Handle email confirmation / password recovery links (`?token_hash=...&type=...`)
  if (tokenHash && rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      type: rawType as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) {
      return response;
    }
    console.warn('[Auth Callback] OTP verification failed:', error.code || error.message);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(mapCallbackError(error.message))}`
    );
  }

  // 4. Fallback when neither code nor valid token_hash was supplied
  return NextResponse.redirect(`${origin}/login?error=missing_oauth_code`);
}

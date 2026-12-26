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
  const safeNext = sanitizeNextPath(requestUrl.searchParams.get('next'), '/home');
  const errorParam = requestUrl.searchParams.get('error');
  const errorDescription = requestUrl.searchParams.get('error_description');

  const origin = resolveCallbackOrigin(
    requestUrl,
    request.headers,
    process.env.NEXT_PUBLIC_APP_URL
  );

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

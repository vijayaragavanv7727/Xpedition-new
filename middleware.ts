import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { currentAuthMode } from '@/lib/auth/authMode';
import { isProtectedPath } from '@/lib/auth/routeProtection';
import { sanitizeNextPath } from '@/lib/auth/redirectSafety';

/**
 * Copies all mutated cookies from the Supabase middleware response onto a
 * redirect response while preserving full cookie attributes (httpOnly, secure,
 * sameSite, path, maxAge, expires).
 */
function copyCookiesWithOptions(source: NextResponse, target: NextResponse): void {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 0. Internal asset manifests (prompts, internal storage paths) are never public.
  if (pathname.endsWith('/assets-manifest.json')) {
    return new NextResponse(null, { status: 404 });
  }

  // 1. Exclude static files, images, auth callbacks, and signout routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/auth/callback') ||
    pathname.startsWith('/auth/signout') ||
    pathname.includes('.') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  // 2. Legacy route redirect: /arena -> /home
  if (pathname === '/arena' || pathname.startsWith('/arena/')) {
    return NextResponse.redirect(new URL('/home', request.url));
  }

  // 3. Allow public published passport URLs and static public legal/verification routes
  //    without paying a cross-region Supabase auth.getUser() network roundtrip.
  if (
    (pathname.startsWith('/passport/') && pathname !== '/passport') ||
    pathname === '/privacy' ||
    pathname === '/terms' ||
    pathname === '/trust' ||
    pathname === '/disclaimer' ||
    pathname.startsWith('/verify/')
  ) {
    return NextResponse.next();
  }

  // 4. Create base response object for cookie mutation
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  // Fail closed: without Supabase, only the explicit development-only bypass may
  // reach protected routes. Production with missing config never gets through.
  if (!supabaseUrl || !supabaseAnonKey) {
    const mode = currentAuthMode();
    if (pathname === '/') {
      // Root is not a page: it opens the current sign-in (or the learner's Home in the dev bypass).
      return NextResponse.redirect(new URL(mode === 'dev_local' ? '/home' : '/login', request.url));
    }
    if (mode === 'dev_local' || !isProtectedPath(pathname)) {
      return response;
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    url.searchParams.set('error', 'auth_unavailable');
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  // 5. Fast fail-closed check: @supabase/ssr reads sessions exclusively from `sb-*` cookies.
  //    If no Supabase auth cookie is present, skip the network roundtrip to `auth.getUser()`
  //    while keeping strict fail-closed protection on all protected routes.
  const hasSupabaseAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));

  let user = null;
  if (hasSupabaseAuthCookie) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    // 6. Refresh user session via getUser()
    try {
      const { data } = await supabase.auth.getUser();
      user = data?.user || null;
    } catch (err) {
      console.warn('[Middleware Auth Warning] getUser fetch failed:', err);
    }
  }

  // 7. Root entry & permanently removed legacy onboarding:
  //    Signed-in learners go directly to Home; unauthenticated users go to /login.
  if (pathname === '/' || pathname === '/onboarding' || pathname.startsWith('/onboarding/')) {
    const redirectResp = NextResponse.redirect(new URL(user ? '/home' : '/login', request.url));
    copyCookiesWithOptions(response, redirectResp);
    return redirectResp;
  }

  // 7b. Returning authenticated user visiting /login: automatically restore
  //     session destination unless explicitly switching accounts, handling an
  //     error, or completing a password-recovery link.
  if (pathname === '/login' && user) {
    const switchAccount = request.nextUrl.searchParams.get('switch') === '1';
    const hasError = Boolean(request.nextUrl.searchParams.get('error'));
    const isRecovery = request.nextUrl.searchParams.get('mode') === 'recovery';
    if (!switchAccount && !hasError && !isRecovery) {
      const safeNext = sanitizeNextPath(request.nextUrl.searchParams.get('next'), '/home');
      const redirectResp = NextResponse.redirect(new URL(safeNext, request.url));
      copyCookiesWithOptions(response, redirectResp);
      return redirectResp;
    }
  }

  // 8. Protected route check
  const isProtectedRoute = isProtectedPath(pathname);

  if (isProtectedRoute && !user) {
    const url = request.nextUrl.clone();
    const safeNext = sanitizeNextPath(
      `${pathname}${request.nextUrl.search}`,
      '/home'
    );
    url.pathname = '/login';
    url.search = '';
    url.searchParams.set('next', safeNext);
    const redirectResp = NextResponse.redirect(url);
    copyCookiesWithOptions(response, redirectResp);
    return redirectResp;
  }

  // Return mutated response object with updated cookies
  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files with extensions (e.g. .svg, .png, .jpg, .jpeg, .webp, .gif)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isModuleRoute } from '@/lib/modules'
import { verifyRevocation } from '@/lib/security/revocation'
import { authCookieOptions } from '@/lib/supabase/cookie-options'
import { buildCsp, newNonce } from '@/lib/security/csp'

/** Gives the request a nonce and the matching Content-Security-Policy, which Next uses to sign its own inline scripts. */
function withCsp(request: NextRequest) {
  const nonce = newNonce()
  const csp = buildCsp(nonce, {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    development: process.env.NODE_ENV === 'development',
  })
  const headers = new Headers(request.headers)
  headers.set('x-nonce', nonce)
  headers.set('content-security-policy', csp)
  return { headers, csp }
}

export async function proxy(request: NextRequest) {
  // The API answers JSON with its own rules (tokens, problem+json): no page nonce, no cookie session.
  if (request.nextUrl.pathname.startsWith('/api/v1/')) return NextResponse.next()
  const { headers, csp } = withCsp(request)
  const forward = () => {
    // Cookies refreshed by Supabase must reach the page being rendered, so the cookie header is rebuilt each time.
    const cookie = request.cookies.toString()
    if (cookie) headers.set('cookie', cookie)
    const next = NextResponse.next({ request: { headers } })
    next.headers.set('Content-Security-Policy', csp)
    return next
  }
  let response = forward()
  const { pathname } = request.nextUrl
  const isLogin = pathname.startsWith('/login')
  const isProtected = pathname === '/' || pathname.startsWith('/platform') || isModuleRoute(pathname)
  if (!isLogin && !isProtected) return response

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return new NextResponse('Supabase configuration is incomplete', { status: 500 })

  const supabase = createServerClient(url, key, {
    cookieOptions: authCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        values.forEach(({ name, value }) => request.cookies.set(name, value))
        response = forward()
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  const appMetadata = claims?.app_metadata
  const allowed = appMetadata?.role === 'admin' || appMetadata?.is_platform_admin === true

  if (isLogin) {
    // The page sent here because the role is gone: end the session instead of sending the person back to /. Only with
    // the proof the server adds, so a link from another site cannot sign anyone out.
    if (
      request.nextUrl.searchParams.get('error') === 'unauthorized' &&
      claims?.sub &&
      verifyRevocation(claims.sub, request.nextUrl.searchParams.get('r'))
    ) {
      await supabase.auth.signOut({ scope: 'local' })
      return response
    }
    if (!claims || error || !allowed) return response
    // A platform administrator who is not an administrator of an academy has no panel at /: sending them there would loop.
    return NextResponse.redirect(new URL(appMetadata?.role === 'admin' ? '/' : '/platform', request.url))
  }
  if (error || !claims) {
    // A server action fired after the session ended must answer "session expired" to the screen that is waiting for it
    // (every action checks the admin itself), not redirect the whole page and throw away what was just typed.
    if (request.headers.has('next-action')) return response
    return redirectToLogin(request, response)
  }
  if (!allowed) {
    await supabase.auth.signOut({ scope: 'local' })
    return redirectToLogin(request, response, 'unauthorized', true)
  }
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}

function redirectToLogin(request: NextRequest, response: NextResponse, error?: string, clearAuth = false) {
  const url = new URL('/login', request.url)
  if (error) url.searchParams.set('error', error)
  const redirect = NextResponse.redirect(url)
  for (const { name, value } of response.cookies.getAll()) {
    redirect.cookies.set(name, value, { ...authCookieOptions, ...(value ? {} : { maxAge: 0 }) })
  }
  if (clearAuth) {
    for (const { name } of request.cookies.getAll()) {
      if (name.startsWith('sb-') && name.includes('-auth-token')) {
        redirect.cookies.set(name, '', { ...authCookieOptions, maxAge: 0 })
      }
    }
  }
  redirect.headers.set('Cache-Control', 'private, no-store')
  return redirect
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)'],
}

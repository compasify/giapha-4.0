import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED_PREFIXES = ['/dashboard', '/lineage', '/person', '/events', '/settings'];
const AUTH_ROUTES = ['/login', '/register'];

function isLocalAuthBypassed(): boolean {
  return (
    process.env.LOCAL_AUTH_DISABLED === 'true' ||
    process.env.NEXT_PUBLIC_LOCAL_AUTH_DISABLED === 'true' ||
    process.env.DATA_MODE === 'local'
  );
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isLocalAuthBypassed()) {
    const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));
    if (isAuthRoute) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  const token = request.cookies.get('auth_token')?.value;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (isProtected && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute && token) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api/).*)',
  ],
};

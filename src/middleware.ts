import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { CORRELATION_HEADER, resolveCorrelationId } from '@/lib/correlation';

const within = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

async function redirectFor(request: NextRequest): Promise<URL | null> {
  const { pathname, search } = request.nextUrl;
  const staffArea = within(pathname, '/staff');
  if (!staffArea && !within(pathname, '/dashboard')) return null;

  const token = await getToken({ req: request });
  if (!token) {
    const login = new URL('/login', request.url);
    login.searchParams.set('callbackUrl', pathname + search);
    return login;
  }
  if (staffArea && token.role !== 'staff') return new URL('/dashboard?denied=staff', request.url);
  // Staff have no appointments of their own; the API's "mine" route is student only.
  if (!staffArea && token.role === 'staff') return new URL('/staff', request.url);
  return null;
}

export async function middleware(request: NextRequest) {
  const correlationId = resolveCorrelationId(request.headers.get(CORRELATION_HEADER));
  const redirect = await redirectFor(request);

  const headers = new Headers(request.headers);
  headers.set(CORRELATION_HEADER, correlationId);
  const response = redirect ? NextResponse.redirect(redirect) : NextResponse.next({ request: { headers } });
  response.headers.set(CORRELATION_HEADER, correlationId);
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|icon.svg).*)'] };

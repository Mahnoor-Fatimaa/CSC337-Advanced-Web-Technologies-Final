import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { getToken, type JWT } from 'next-auth/jwt';
import { ApiError } from './api';
import { CORRELATION_HEADER } from './correlation';
import { contextFrom, type RequestContext } from './logger';
import type { Role } from './types';

type Handler<P> = (request: NextRequest, context: RequestContext, params: P) => Promise<Response>;

/** Wraps a Route Handler with request logging, error mapping and the correlation header. */
export function withRequest<P = Record<string, never>>(handler: Handler<P>) {
  return async (request: NextRequest, { params }: { params: Promise<P> }) => {
    const context = contextFrom(request.headers);
    const started = Date.now();
    const details = { method: request.method, path: request.nextUrl.pathname };
    context.log.info(details, 'request received');

    let response: Response;
    try {
      response = await handler(request, context, await params);
    } catch (error) {
      if (error instanceof ApiError) {
        response = NextResponse.json({ message: error.message }, { status: error.status });
      } else {
        context.log.error({ err: error }, 'unhandled error');
        response = NextResponse.json({ message: 'Something went wrong. Please try again.' }, { status: 500 });
      }
    }
    response.headers.set(CORRELATION_HEADER, context.correlationId);
    context.log.info({ ...details, status: response.status, durationMs: Date.now() - started }, 'request completed');
    return response;
  };
}

/** Verifies the signed session on the server. Never relies on middleware having run. */
export async function requireRole(request: NextRequest, role: Role): Promise<JWT> {
  const token = await getToken({ req: request });
  if (!token) throw new ApiError(401, 'Please log in to continue.');
  if (token.role !== role) throw new ApiError(403, `Only ${role} accounts can do this.`);
  return token;
}

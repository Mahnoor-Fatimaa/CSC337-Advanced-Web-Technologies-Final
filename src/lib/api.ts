import 'server-only';
import { CORRELATION_HEADER } from './correlation';
import type { RequestContext } from './logger';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  token?: string;
  context?: RequestContext;
  /** Seconds to cache the response (ISR). Uncached when omitted. */
  revalidate?: number;
  timeoutMs?: number;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = 'GET', body, token, context, revalidate, timeoutMs = 10_000 } = options;
  const baseUrl = process.env.API_BASE_URL?.replace(/\/+$/, '');
  if (!baseUrl) throw new Error('API_BASE_URL is not set.');

  const started = Date.now();
  let response: Response;
  try {
    response = await fetch(baseUrl + path, {
      method,
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` }),
        ...(context && { [CORRELATION_HEADER]: context.correlationId }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
      ...(revalidate === undefined ? { cache: 'no-store' as const } : { next: { revalidate } }),
    });
  } catch (err) {
    context?.log.error({ err, method, path }, 'api call failed');
    throw new ApiError(503, 'The clinic service is not responding. Please try again shortly.');
  }
  context?.log.info({ method, path, status: response.status, durationMs: Date.now() - started }, 'api call completed');

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, payload?.message ?? `The clinic service returned an error (${response.status}).`);
  }
  return payload as T;
}

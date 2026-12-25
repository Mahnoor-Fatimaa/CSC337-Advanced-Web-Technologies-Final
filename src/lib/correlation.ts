export const CORRELATION_HEADER = 'x-correlation-id';

/** Accepts a caller's id only if it is short and safe to log; otherwise makes one. */
export function resolveCorrelationId(given: string | null | undefined): string {
  return given && /^[\w.:-]{1,128}$/.test(given) ? given : crypto.randomUUID();
}

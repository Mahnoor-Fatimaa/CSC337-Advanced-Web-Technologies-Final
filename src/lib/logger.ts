import 'server-only';
import { headers } from 'next/headers';
import pino, { type Logger } from 'pino';
import { CORRELATION_HEADER, resolveCorrelationId } from './correlation';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { service: 'web' },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export interface RequestContext {
  correlationId: string;
  log: Logger;
}

export function contextFrom(source: Headers): RequestContext {
  const correlationId = resolveCorrelationId(source.get(CORRELATION_HEADER));
  return { correlationId, log: logger.child({ correlationId }) };
}

/** Context for the current request inside a Server Component. */
export const requestContext = async () => contextFrom(await headers());

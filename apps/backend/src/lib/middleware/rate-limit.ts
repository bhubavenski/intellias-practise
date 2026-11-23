import type { Middleware } from 'koa';
import ratelimit from 'koa-ratelimit';

/**
 * Lets each client IP address send `max` requests in a window of `windowMs` that starts with its
 * first one, and answers the rest with 429 and `Retry-After`. Every call counts on its own, in the
 * memory of this process.
 */
export function createRateLimit({ max, windowMs }: RateLimit): Middleware {
  return ratelimit({
    driver: 'memory',
    db: new Map(),
    max,
    duration: windowMs,
    // Drops the X-RateLimit-* headers from every response; the 429 keeps its Retry-After.
    disableHeader: true,
    // The global exception handler turns the thrown 429 into the TOO_MANY_REQUESTS error body.
    throw: true,
  });
}

export type RateLimit = { max: number; windowMs: number };

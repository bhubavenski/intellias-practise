import type { Redis } from 'ioredis';
import type { Context, Middleware } from 'koa';
import ratelimit from 'koa-ratelimit';

/**
 * Lets each counter send `rateLimit.max` requests in a window of `rateLimit.windowMs` that starts
 * with its first one, and answers the rest with 429 and `Retry-After`. A counter is the client's IP
 * address, or what `rateLimit.getCounterKey` returns. The counts are kept in Redis under
 * `rateLimit.keyPrefix`, so that every copy of the service shares them and they outlive a restart.
 *
 * @example
 * // Two limits on one Redis count on their own, because their prefixes differ.
 * createRateLimit({ ...authRateLimit, keyPrefix: 'rate-limit:register' });
 * createRateLimit({ ...authRateLimit, keyPrefix: 'rate-limit:signin' });
 *
 * @example
 * // Counts each account name from each address, under `rate-limit:signin:<name>:<address>`.
 * createRateLimit({
 *   ...authRateLimit,
 *   keyPrefix: 'rate-limit:signin',
 *   getCounterKey: (ctx) => `${ctx.request.body.name}:${ctx.ip}`,
 * });
 */
export function createRateLimit(rateLimit: RateLimit): Middleware {
  return ratelimit({
    driver: 'redis',
    db: rateLimit.redis,
    namespace: rateLimit.keyPrefix,
    id: rateLimit.getCounterKey ?? ((ctx) => ctx.ip),
    max: rateLimit.max,
    duration: rateLimit.windowMs,
    // Drops the X-RateLimit-* headers from every response; the 429 keeps its Retry-After.
    disableHeader: true,
    // The global exception handler turns the thrown 429 into the TOO_MANY_REQUESTS error body.
    throw: true,
  });
}

export type RateLimit = {
  max: number;
  windowMs: number;
  redis: Redis;
  /** Starts the keys of the counts, which are `<keyPrefix>:<counter key>`. */
  keyPrefix: string;
  /** The counter a request counts toward; the client's IP address when it's left out. */
  getCounterKey?: (ctx: Context) => string;
};

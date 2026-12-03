import { logger } from '@library-community/service-lib';
import { Redis } from 'ioredis';
import { CONFIG } from './config.ts';

/**
 * Connects on its first command, so that importing it, e.g. in a test, opens no connection. While
 * Redis is down, a command fails after one attempt to connect of at most a second, so that a
 * rate-limited request gets its 500 quickly, not after ioredis's 20 attempts of 10 seconds each.
 */
export const redis = new Redis(CONFIG.REDIS_URL, {
  lazyConnect: true,
  connectTimeout: 1_000,
  maxRetriesPerRequest: 1,
});
redis.on('error', logConnectionError);
redis.on('ready', () => logger.info('[redis] connected', { url: CONFIG.REDIS_URL }));

const loggedConnectionErrors = new WeakSet<Error>();

/**
 * Whether the connection emitted this error and has logged it. A BullMQ queue on the connection
 * emits the connection's errors again, as the same objects.
 *
 * @example
 * redis.on('error', ...) // got `refused`, a failed attempt to connect
 * isLoggedConnectionError(refused); // true
 * isLoggedConnectionError(new Error('a queue failed')); // false
 */
export function isLoggedConnectionError(error: Error): boolean {
  return loggedConnectionErrors.has(error);
}

/**
 * ioredis emits `error` on every failed attempt to connect, and keeps trying, and Node stops the
 * process on an `error` that nothing listens to.
 */
function logConnectionError(error: NodeJS.ErrnoException) {
  loggedConnectionErrors.add(error);
  logger.error('[redis] connection failed', {
    error: { message: error.message, code: error.code },
  });
}

import { logger } from '@library-community/service-lib';
import { Redis } from 'ioredis';
import { CONFIG } from './config.ts';

/** Connects on its first command, so that importing it, e.g. in a test, opens no connection. */
export const redis = new Redis(CONFIG.REDIS_URL, { lazyConnect: true });
redis.on('error', logConnectionError);

/**
 * ioredis emits `error` on every failed attempt to connect, and keeps trying, and Node stops the
 * process on an `error` that nothing listens to.
 */
function logConnectionError(error: NodeJS.ErrnoException) {
  logger.error('[redis] connection failed', {
    error: { message: error.message, code: error.code },
  });
}

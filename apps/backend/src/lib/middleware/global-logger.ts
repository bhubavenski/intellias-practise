import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import type Koa from 'koa';
import type winston from 'winston';
import { logger } from '../logger.ts';

const asyncLocalStorage = new AsyncLocalStorage<Storage>();

/** Outside a request, e.g. at startup, in a script or in a unit test, the logs have no request's context. */
const OUTSIDE_A_REQUEST: Storage = { logger, logContext: {} };

/**
 * Gives each request a logger with its own `requestId`, and logs the request when it comes in and
 * when it's answered. It goes before the global exception handler, so that the answer it logs is
 * the one the client gets, also after an error.
 */
export const globalLogger: Koa.Middleware = async (ctx, next) => {
  const context: LogContext = {
    requestId: randomUUID(),
  };

  return asyncLocalStorage.run(
    {
      logger: logger.child({
        service: 'backend',
        context,
      }),
      logContext: context,
    },

    async () => {
      const { logger, logContext } = getCurrentLogger();
      const startedAt = performance.now();

      logger.info(`Incoming ${ctx.method} request to ${ctx.url}`, {
        source: { file: 'global-logger.ts' },

        context: {
          ...logContext,
          method: ctx.method,
          path: ctx.path,
          ip: ctx.ip,
        },
      });

      await next();

      const durationMs = Math.round(performance.now() - startedAt);
      logger.log(levelOfStatus(ctx.status), `Answered ${ctx.method} ${ctx.path} with ${ctx.status}`, {
        source: { file: 'global-logger.ts' },

        context: {
          ...logContext,
          method: ctx.method,
          path: ctx.path,
          status: ctx.status,
          code: errorCodeOf(ctx.body),
          durationMs,
        },
      });
    }
  );
};

/** The logger of the request being handled, and its context; outside a request, the app's logger. */
export function getCurrentLogger(): Storage {
  return asyncLocalStorage.getStore() ?? OUTSIDE_A_REQUEST;
}

/**
 * Adds fields to the context of the request's later logs, e.g. the signed-in user's id. Outside a
 * request it does nothing.
 */
export function addToLogContext(fields: LogContext): void {
  const storage = asyncLocalStorage.getStore();
  if (storage) Object.assign(storage.logContext, fields);
}

/** A client error is a warning, so that a burst of 401s or 429s stands out. */
function levelOfStatus(status: number): string {
  if (status >= 500) return 'error';
  if (status >= 400) return 'warn';
  return 'info';
}

/** Every error body of packages/openapi/openapi.yaml has a `code`. */
function errorCodeOf(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) return undefined;
  return typeof body.code === 'string' ? body.code : undefined;
}

type LogContext = Record<string, unknown>;

type Storage = {
  logger: winston.Logger;
  logContext: LogContext;
};

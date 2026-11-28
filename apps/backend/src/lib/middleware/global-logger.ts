import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';
import type Koa from 'koa';
import type winston from 'winston';
import { logger } from '../logger.ts';

const asyncLocalStorage = new AsyncLocalStorage<Storage>();

/** Outside a request, e.g. at startup, in a script or in a unit test, the logs have no request's context. */
const OUTSIDE_A_REQUEST: Storage = { logger, logContext: {} };

const HEALTH_CHECK_PATH = '/health';

const HEALTH_CHECK_SUMMARY_MS = 60_000;

/**
 * Gives each request a logger with its own `requestId`, and logs the request when it comes in and
 * when it's answered. It goes before the global exception handler, so that the answer it logs is
 * the one the client gets, also after an error.
 *
 * The requests to `/health` come every few seconds, so their answers are counted instead, and
 * logged as one entry a minute (see {@link createAnswerSummary}).
 */
export function createGlobalLogger(): Koa.Middleware {
  const healthChecks = createAnswerSummary(HEALTH_CHECK_PATH, HEALTH_CHECK_SUMMARY_MS);

  return async (ctx, next) => {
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
        if (ctx.path === HEALTH_CHECK_PATH) {
          await next();
          healthChecks.count(ctx.status);
          return;
        }

        await logRequest(ctx, next);
      }
    );
  };
}

export const globalLogger = createGlobalLogger();

async function logRequest(ctx: Koa.Context, next: Koa.Next) {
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

/**
 * Counts the answers to the requests for `path` by status. The first answer counted after
 * `windowMs` has passed since the window started first logs the window's counts as one entry, at
 * the level of its worst status, and then starts a new window. A window with no answers logs
 * nothing.
 *
 * @example
 * // A probe every 10 s: the answers at 0, 10, …, 50 s are counted, and the one at 60 s logs
 * // "Answered 6 requests to /health in the last 60 s" with { answersByStatus: { 204: 6 } }.
 * // A 503 among them makes the entry an error.
 */
function createAnswerSummary(path: string, windowMs: number) {
  let windowStartedAt = 0;
  let answersByStatus: Record<number, number> = {};

  return {
    count(status: number) {
      const now = Date.now();
      if (now - windowStartedAt >= windowMs) {
        logWindow(now - windowStartedAt);
        windowStartedAt = now;
        answersByStatus = {};
      }
      answersByStatus[status] = (answersByStatus[status] ?? 0) + 1;
    },
  };

  function logWindow(elapsedMs: number) {
    const statuses = Object.keys(answersByStatus).map(Number);
    if (statuses.length === 0) return;

    const total = Object.values(answersByStatus).reduce((sum, answers) => sum + answers, 0);
    const seconds = Math.round(elapsedMs / 1000);
    logger.log(
      levelOfStatus(Math.max(...statuses)),
      `Answered ${total} requests to ${path} in the last ${seconds} s`,
      {
        source: { file: 'global-logger.ts' },
        context: { path, answersByStatus },
      }
    );
  }
}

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

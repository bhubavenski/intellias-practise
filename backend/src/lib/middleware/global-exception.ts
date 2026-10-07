import type { Middleware } from 'koa';
import { STATUS_CODES } from 'node:http';
import { logger } from '../logger.js';

/** An error with a 4xx status; `expose` marks its message as safe to send. */
type ClientError = Error & { status: number; expose?: boolean };

function isClientError(error: unknown): error is ClientError {
  return (
    error instanceof Error &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}

/** Answers thrown errors with `{ errorMessage }`; any non-4xx is logged and becomes a 500. */
export const globalExceptionHandler: Middleware = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    if (isClientError(error)) {
      ctx.status = error.status;
      ctx.body = { errorMessage: error.expose ? error.message : STATUS_CODES[error.status] };
      return;
    }

    logger.error('[http] unhandled error', { method: ctx.method, path: ctx.path, error });
    ctx.status = 500;
    ctx.body = { errorMessage: 'Internal server error' };
  }
};

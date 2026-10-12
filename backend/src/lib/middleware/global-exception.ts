import type { Middleware } from 'koa';
import { STATUS_CODES } from 'node:http';
import { logger } from '../logger.js';

/** http-errors set `expose` for a 4xx, but co-body doesn't, and its error holds the raw body. */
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

import type { Middleware } from 'koa';
import { STATUS_CODES } from 'node:http';
import { getCurrentLogger } from './global-logger.ts';

function isClientError(error: unknown): error is ClientError {
  return (
    error instanceof Error &&
    'status' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}

/** The body parser's error for a body that isn't JSON, or is a JSON string or number. */
function isInvalidJson(error: ClientError) {
  return error instanceof SyntaxError && error.status === 400;
}

/** `Payload Too Large` becomes `PAYLOAD_TOO_LARGE`, for the client errors the spec doesn't name. */
function codeOfStatus(status: number) {
  const statusText = STATUS_CODES[status] ?? 'Client Error';
  return statusText.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function clientErrorBody(error: ClientError) {
  if (isInvalidJson(error)) {
    return { code: 'INVALID_JSON', message: 'The body is not valid JSON' };
  }

  const message = error.expose ? error.message : STATUS_CODES[error.status];
  return { code: codeOfStatus(error.status), message };
}

/**
 * Answers every error that a route throws with the error body of the services' API contracts,
 * `{ code, message }`: a client error with its status, and anything else with a 500, which only
 * the log explains.
 */
export const globalExceptionHandler: Middleware = async (ctx, next) => {
  try {
    await next();
  } catch (error) {
    if (isClientError(error)) {
      ctx.status = error.status;
      ctx.body = clientErrorBody(error);
      return;
    }

    const { logger, logContext } = getCurrentLogger();
    logger.error('Unhandled error', {
      source: { file: 'global-exception.ts' },
      context: { ...logContext, method: ctx.method, path: ctx.path },
      error,
    });
    ctx.status = 500;
    ctx.body = { code: 'INTERNAL_ERROR', message: 'Internal server error' };
  }
};

/** http-errors set `expose` for a 4xx, but co-body doesn't, and its error holds the raw body. */
type ClientError = Error & { status: number; expose?: boolean };

import Koa, { type Middleware } from 'koa';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { logger } from '../../logger.ts';
import { globalExceptionHandler } from '../global-exception.ts';
import { addToLogContext, getCurrentLogger, globalLogger } from '../global-logger.ts';

type Entry = { level: string; message: string; context: Record<string, unknown> };

let written: MockInstance<typeof logger.write>;

beforeEach(() => {
  written = vi.spyOn(logger, 'write').mockImplementation(() => true);
});

/** Every entry the request loggers wrote, as winston passes them to the app's logger. */
function entries(): Entry[] {
  return written.mock.calls.map(([entry]) => entry as Entry);
}

function entryOf(message: string): Entry | undefined {
  return entries().find((entry) => entry.message === message);
}

function appWith(route: Middleware) {
  const app = new Koa();
  app.use(globalLogger);
  app.use(globalExceptionHandler);
  app.use(route);
  return app.callback();
}

describe('globalLogger', () => {
  test('logs the incoming request and its answer, at info for a success', async () => {
    await request(appWith((ctx) => (ctx.body = { ok: true }))).get('/posts?page=2');

    expect(entryOf('Incoming GET request to /posts?page=2')).toMatchObject({
      level: 'info',
      context: { method: 'GET', path: '/posts' },
    });
    expect(entryOf('Answered GET /posts with 200')).toMatchObject({
      level: 'info',
      context: { status: 200, durationMs: expect.any(Number) },
    });
  });

  test("logs a client error's answer at warn, with the code of its body", async () => {
    const route: Middleware = (ctx) => {
      ctx.status = 409;
      ctx.body = { code: 'USER_TAKEN', message: 'User with this name or email already exists' };
    };

    await request(appWith(route)).post('/register');

    expect(entryOf('Answered POST /register with 409')).toMatchObject({
      level: 'warn',
      context: { status: 409, code: 'USER_TAKEN' },
    });
  });

  test('logs the 500 that the exception handler answers a thrown error with, at error', async () => {
    const route: Middleware = () => {
      throw new Error('connection lost');
    };

    await request(appWith(route)).get('/posts');

    expect(entryOf('Answered GET /posts with 500')).toMatchObject({
      level: 'error',
      context: { code: 'INTERNAL_ERROR' },
    });
  });

  test('gives the logs of one request one requestId, and another request another', async () => {
    const app = appWith((ctx) => (ctx.body = {}));

    await request(app).get('/a');
    await request(app).get('/b');

    const requestIdsOf = (path: string) =>
      new Set(
        entries()
          .filter((entry) => entry.context.path === path)
          .map((entry) => entry.context.requestId)
      );
    const [idOfA] = [...requestIdsOf('/a')];
    expect(requestIdsOf('/a')).toEqual(new Set([expect.any(String)]));
    expect(requestIdsOf('/b')).not.toContain(idOfA);
  });

  test('adds the fields of addToLogContext to the logs that come after it in the request', async () => {
    const route: Middleware = (ctx) => {
      addToLogContext({ userId: 7 });
      ctx.body = {};
    };

    await request(appWith(route)).get('/me');

    expect(entryOf('Incoming GET request to /me')?.context).not.toHaveProperty('userId');
    expect(entryOf('Answered GET /me with 200')?.context).toMatchObject({ userId: 7 });
  });
});

describe('getCurrentLogger', () => {
  test("returns the app's logger and no context outside a request", () => {
    expect(getCurrentLogger()).toEqual({ logger, logContext: {} });
  });
});

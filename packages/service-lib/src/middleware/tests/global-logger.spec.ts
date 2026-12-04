import Koa, { type Middleware } from 'koa';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest';
import { logger } from '../../logger.ts';
import { globalExceptionHandler } from '../global-exception.ts';
import {
  addToLogContext,
  createGlobalLogger,
  getCurrentLogger,
  getCurrentRequestId,
} from '../global-logger.ts';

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
  app.use(createGlobalLogger('core-service'));
  app.use(globalExceptionHandler);
  app.use(route);
  return app.callback();
}

describe('createGlobalLogger', () => {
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

  test("names the service in every entry of the request's", async () => {
    await request(appWith((ctx) => (ctx.body = { ok: true }))).get('/posts');

    expect(entryOf('Incoming GET request to /posts')).toMatchObject({ service: 'core-service' });
    expect(entryOf('Answered GET /posts with 200')).toMatchObject({ service: 'core-service' });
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

  test("logs a client error's answer without a code when its body's code isn't a string", async () => {
    const route: Middleware = (ctx) => {
      ctx.status = 400;
      ctx.body = { code: 400, message: 'Bad request' };
    };

    await request(appWith(route)).post('/register');

    expect(entryOf('Answered POST /register with 400')?.context.code).toBeUndefined();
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

  test("takes the requestId from the gateway's X-Request-Id", async () => {
    const gatewayRequestId = '5f2b1c9e8d7a6b5c4d3e2f1a0b9c8d7e';

    await request(appWith((ctx) => (ctx.body = {})))
      .get('/posts')
      .set('X-Request-Id', gatewayRequestId);

    expect(entryOf('Incoming GET request to /posts')?.context.requestId).toBe(gatewayRequestId);
    expect(entryOf('Answered GET /posts with 200')?.context.requestId).toBe(gatewayRequestId);
  });

  test('gives a new requestId when X-Request-Id is not an id, so that a client cannot write into the log', async () => {
    await request(appWith((ctx) => (ctx.body = {})))
      .get('/posts')
      .set('X-Request-Id', 'admin logged in from 10.0.0.1');

    const requestId = entryOf('Incoming GET request to /posts')?.context.requestId;
    expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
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

describe('createGlobalLogger on /health', () => {
  const probeIntervalMs = 10_000;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** An app answering `statuses`, with a logger of its own that counts no other test's answers. */
  function healthApp(statuses: number[]) {
    const app = new Koa();
    app.use(createGlobalLogger('core-service'));
    app.use((ctx) => {
      ctx.status = statuses.shift() ?? 204;
    });
    return app.callback();
  }

  async function probe(app: ReturnType<typeof healthApp>, times: number) {
    for (let i = 0; i < times; i++) {
      await request(app).get('/health');
      vi.advanceTimersByTime(probeIntervalMs);
    }
  }

  test('writes no entry for the requests of the first minute', async () => {
    await probe(healthApp([]), 6);

    expect(entries()).toEqual([]);
  });

  test('logs a minute of answers as one entry at info, at the next request', async () => {
    await probe(healthApp([]), 7);

    expect(entries()).toEqual([
      expect.objectContaining({
        level: 'info',
        message: 'Answered 6 requests to /health in the last 60 s',
        context: { path: '/health', answersByStatus: { 204: 6 } },
      }),
    ]);
  });

  test('logs the entry at error when one of the answers of its minute was a 503', async () => {
    await probe(healthApp([204, 503]), 7);

    expect(entries()).toEqual([
      expect.objectContaining({
        level: 'error',
        context: { path: '/health', answersByStatus: { 204: 5, 503: 1 } },
      }),
    ]);
  });
});

describe('getCurrentLogger', () => {
  test("returns the app's logger and no context outside a request", () => {
    expect(getCurrentLogger()).toEqual({ logger, logContext: {} });
  });
});

describe('getCurrentRequestId', () => {
  test("returns the id of the request being handled, the gateway's when it sent one", async () => {
    const gatewayRequestId = '5f2b1c9e8d7a6b5c4d3e2f1a0b9c8d7e';
    let seenRequestId: string | undefined;
    const route: Middleware = (ctx) => {
      seenRequestId = getCurrentRequestId();
      ctx.body = {};
    };

    await request(appWith(route)).get('/posts').set('X-Request-Id', gatewayRequestId);

    expect(seenRequestId).toBe(gatewayRequestId);
  });

  test('returns undefined outside a request', () => {
    expect(getCurrentRequestId()).toBeUndefined();
  });
});

type Entry = { level: string; message: string; context: Record<string, unknown> };

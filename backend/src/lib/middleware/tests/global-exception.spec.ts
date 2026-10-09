import bodyParser from '@koa/bodyparser';
import Koa, { type Middleware } from 'koa';
import request from 'supertest';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { globalExceptionHandler } from '../global-exception.js';

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Use to run `route` behind the handler and the body parser.
 * @param route the middleware under test
 */
function appWith(route: Middleware) {
  const app = new Koa();
  app.use(globalExceptionHandler);
  app.use(bodyParser());
  app.use(route);
  return app.callback();
}

describe('globalExceptionHandler', () => {
  test('passes a response through when nothing is thrown', async () => {
    const response = await request(appWith((ctx) => (ctx.body = { ok: true }))).get('/');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  test('keeps the status and message of an exposed client error', async () => {
    const response = await request(appWith((ctx) => ctx.throw(404, 'Post not found'))).get('/');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ errorMessage: 'Post not found' });
  });

  test("answers a client error that isn't exposed with its status text, not its message", async () => {
    const route: Middleware = (ctx) => {
      ctx.throw(400, 'An internal detail', { expose: false });
    };

    const response = await request(appWith(route)).get('/');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ errorMessage: 'Bad Request' });
  });

  test('answers 400 Bad Request when the request body is invalid JSON', async () => {
    const response = await request(appWith((ctx) => (ctx.body = ctx.request.body)))
      .post('/')
      .set('Content-Type', 'application/json')
      .send('{"name":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ errorMessage: 'Bad Request' });
  });

  test('answers any other error with a generic 500 and logs it', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('connection lost');
    const route: Middleware = () => {
      throw error;
    };

    const response = await request(appWith(route)).get('/posts');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ errorMessage: 'Internal server error' });
    expect(consoleError).toHaveBeenCalledWith(
      '[http] unhandled error',
      expect.objectContaining({ method: 'GET', path: '/posts', error })
    );
  });

  test('answers a 5xx http error like any other unexpected error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(appWith((ctx) => ctx.throw(503, 'Database down'))).get('/');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ errorMessage: 'Internal server error' });
  });
});

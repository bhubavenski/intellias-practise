import bodyParser from '@koa/bodyparser';
import Koa, { type Middleware } from 'koa';
import request from 'supertest';
import { describe, expect, test, vi } from 'vitest';
import { logger } from '../../logger.ts';
import { globalExceptionHandler } from '../global-exception.ts';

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

  test('keeps the status and message of an exposed client error, with a code named after the status', async () => {
    const response = await request(appWith((ctx) => ctx.throw(404, 'Post not found'))).get('/');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'NOT_FOUND', message: 'Post not found' });
  });

  test('gives a client error whose status Node has no text for the code CLIENT_ERROR', async () => {
    const response = await request(appWith((ctx) => ctx.throw(499, 'Client closed request'))).get(
      '/'
    );

    expect(response.status).toBe(499);
    expect(response.body).toEqual({ code: 'CLIENT_ERROR', message: 'Client closed request' });
  });

  test("answers a body over the parser's limit with 413 and a code built from the status", async () => {
    const app = new Koa();
    app.use(globalExceptionHandler);
    app.use(bodyParser({ jsonLimit: '1kb' }));
    const overTheLimit = JSON.stringify({ text: 'x'.repeat(2048) });

    const response = await request(app.callback())
      .post('/')
      .set('Content-Type', 'application/json')
      .send(overTheLimit);

    expect(response.status).toBe(413);
    expect(response.body).toEqual({ code: 'PAYLOAD_TOO_LARGE', message: expect.any(String) });
  });

  test("answers a client error that isn't exposed with its status text, not its message", async () => {
    const route: Middleware = (ctx) => {
      ctx.throw(400, 'An internal detail', { expose: false });
    };

    const response = await request(appWith(route)).get('/');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'BAD_REQUEST', message: 'Bad Request' });
  });

  test.each([
    ['broken JSON', '{"name":'],
    ['a JSON string, which the body parser rejects', '"ivan"'],
  ])('answers 400 INVALID_JSON for %s', async (_, body) => {
    const response = await request(appWith((ctx) => (ctx.body = ctx.request.body)))
      .post('/')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ code: 'INVALID_JSON', message: 'The body is not valid JSON' });
  });

  test('answers any other error with a generic 500 and logs it', async () => {
    const loggerError = vi.spyOn(logger, 'error').mockImplementation(() => logger);
    const error = new Error('connection lost');
    const route: Middleware = () => {
      throw error;
    };

    const response = await request(appWith(route)).get('/posts');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
    expect(loggerError).toHaveBeenCalledWith(
      'Unhandled error',
      expect.objectContaining({
        context: expect.objectContaining({ method: 'GET', path: '/posts' }),
        error,
      })
    );
  });

  test('answers a 5xx http error like any other unexpected error', async () => {
    vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const response = await request(appWith((ctx) => ctx.throw(503, 'Database down'))).get('/');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });
});

import Koa from 'koa';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { createCors } from '../cors.ts';

function preflightFrom(origin: string, docsOrigin: string | undefined) {
  const app = new Koa();
  app.use(createCors({ DOCS_ORIGIN: docsOrigin }, []));
  return request(app.callback())
    .options('/signin')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'POST');
}

describe('createCors', () => {
  test("lets the docs site's origin call with cookies when DOCS_ORIGIN is set", async () => {
    const response = await preflightFrom('http://localhost:3001', 'http://localhost:3001');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3001');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  test('sends no CORS headers to another origin', async () => {
    const response = await preflightFrom('https://evil.example.com', 'http://localhost:3001');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  test("sends no CORS headers to the docs site's origin when DOCS_ORIGIN isn't set", async () => {
    const response = await preflightFrom('http://localhost:3001', undefined);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

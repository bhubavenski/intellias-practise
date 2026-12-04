import Koa from 'koa';
import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { createCors } from '../cors.ts';

function preflightFrom(origin: string, docsOrigin: string | undefined) {
  const app = new Koa();
  app.use(createCors({ CORS_ORIGIN: 'http://localhost:5173', DOCS_ORIGIN: docsOrigin }, []));
  return request(app.callback())
    .options('/signin')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'POST');
}

describe('createCors', () => {
  test("lets the docs site's origin call when DOCS_ORIGIN is set", async () => {
    const response = await preflightFrom('http://localhost:3001', 'http://localhost:3001');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3001');
  });

  test("lets only the frontend's origin call when DOCS_ORIGIN isn't set", async () => {
    const frontend = await preflightFrom('http://localhost:5173', undefined);
    const docsSite = await preflightFrom('http://localhost:3001', undefined);

    expect(frontend.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(docsSite.headers['access-control-allow-origin']).toBeUndefined();
  });
});

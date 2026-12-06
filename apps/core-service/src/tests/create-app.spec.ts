import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { CONFIG } from '../config.ts';
import { createApp } from '../create-app.ts';

describe('CORS', () => {
  const app = createApp().callback();
  // vitest.config.ts sets DOCS_ORIGIN.
  const docsOrigin = CONFIG.DOCS_ORIGIN as string;

  function preflightSignIn(origin: string) {
    return request(app)
      .options('/signin')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST');
  }

  test("lets the docs site's origin send requests with cookies", async () => {
    const response = await preflightSignIn(docsOrigin);

    expect(response.headers['access-control-allow-origin']).toBe(docsOrigin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  test("sends no CORS headers to an origin other than the docs site's", async () => {
    const response = await preflightSignIn('https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

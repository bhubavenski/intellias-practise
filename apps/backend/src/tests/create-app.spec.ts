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

  test.each([
    { site: "the frontend's", origin: CONFIG.CORS_ORIGIN },
    { site: "the docs site's", origin: docsOrigin },
  ])('lets $site origin send requests with cookies', async ({ origin }) => {
    const response = await preflightSignIn(origin);

    expect(response.headers['access-control-allow-origin']).toBe(origin);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  test("sends no CORS headers to an origin that is neither the frontend's nor the docs site's", async () => {
    const response = await preflightSignIn('https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

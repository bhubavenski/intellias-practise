import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { CONFIG } from '../config.ts';
import { createApp } from '../create-app.ts';

describe('CORS', () => {
  const app = createApp().callback();

  function preflightUpload(origin: string) {
    return request(app)
      .options('/images')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization');
  }

  test("lets the docs site's origin upload an image with an access token", async () => {
    // vitest.config.ts sets DOCS_ORIGIN.
    const docsOrigin = CONFIG.DOCS_ORIGIN as string;

    const response = await preflightUpload(docsOrigin);

    expect(response.headers['access-control-allow-origin']).toBe(docsOrigin);
    expect(response.headers['access-control-allow-headers']).toContain('authorization');
  });

  test("sends no CORS headers to an origin other than the docs site's", async () => {
    const response = await preflightUpload('https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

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

  test("lets the frontend's origin upload an image with its access token", async () => {
    const response = await preflightUpload(CONFIG.CORS_ORIGIN);

    expect(response.headers['access-control-allow-origin']).toBe(CONFIG.CORS_ORIGIN);
    expect(response.headers['access-control-allow-headers']).toContain('authorization');
  });

  test("sends no CORS headers to an origin that is neither the frontend's nor the docs site's", async () => {
    const response = await preflightUpload('https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

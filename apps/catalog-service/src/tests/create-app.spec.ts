import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { CONFIG } from '../config.ts';
import { createApp } from '../create-app.ts';

describe('CORS', () => {
  const app = createApp().callback();

  function preflightReview(origin: string) {
    return request(app)
      .options('/books/OL17618370W/review')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'PUT')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
  }

  test("lets the frontend's origin save a review with its access token", async () => {
    const response = await preflightReview(CONFIG.CORS_ORIGIN);

    expect(response.headers['access-control-allow-origin']).toBe(CONFIG.CORS_ORIGIN);
    expect(response.headers['access-control-allow-headers']).toContain('authorization');
  });

  test("sends no CORS headers to an origin that is neither the frontend's nor the docs site's", async () => {
    const response = await preflightReview('https://evil.example.com');

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});

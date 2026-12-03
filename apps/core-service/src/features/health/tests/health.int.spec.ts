import request from 'supertest';
import { describe, expect, test } from 'vitest';
import { createApp } from '../../../create-app.ts';

describe('GET /health', () => {
  test('answers 204 when the test database answers, through the real service and repo', async () => {
    const response = await request(createApp().callback()).get('/health');

    expect(response.status).toBe(204);
  });
});

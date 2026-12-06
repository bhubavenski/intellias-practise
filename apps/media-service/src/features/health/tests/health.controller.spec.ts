import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { createApp } from '../../../create-app.ts';
import { DATABASE_UNREACHABLE } from '../health.errors.ts';
import type { HealthService } from '../health.service.ts';

let healthService: Mocked<HealthService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  healthService = { checkDatabase: vi.fn(async () => ok(undefined)) };
  app = createApp({ healthService }).callback();
});

describe('GET /live', () => {
  test('answers 204 without querying the database', async () => {
    healthService.checkDatabase.mockResolvedValue(err(DATABASE_UNREACHABLE));

    const response = await request(app).get('/live');

    expect(response.status).toBe(204);
    expect(healthService.checkDatabase).not.toHaveBeenCalled();
  });
});

describe('GET /health', () => {
  test('answers 204 without a body when the database answers', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
  });

  test('answers 503 DATABASE_UNREACHABLE when the database does not answer', async () => {
    healthService.checkDatabase.mockResolvedValue(err(DATABASE_UNREACHABLE));

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      code: 'DATABASE_UNREACHABLE',
      message: 'The database does not answer',
    });
  });
});

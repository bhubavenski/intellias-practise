import type Koa from 'koa';
import { ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { TagService } from '../tag.service.ts';

const tags = [{ id: 1, name: 'Software Architecture' }];
const accessToken = createAccessToken(7, CONFIG.JWT_SECRET);

let tagService: Mocked<TagService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  tagService = { searchTags: vi.fn(async () => ok(tags)), findOrCreateTags: vi.fn() };
  app = createApp({ tagService }).callback();
});

function searchTags(query: Record<string, string>) {
  return request(app).get('/tags').query(query).set('Authorization', `Bearer ${accessToken}`);
}

describe('GET /tags', () => {
  test('returns 200 with the tags found for the normalized query, 10 by default', async () => {
    const response = await searchTags({ query: '  Software  ARCHITEC ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ tags });
    expect(tagService.searchTags).toHaveBeenCalledExactlyOnceWith('software architec', 10);
  });

  test('passes the limit from the query string', async () => {
    await searchTags({ query: 'law', limit: '20' });

    expect(tagService.searchTags).toHaveBeenCalledExactlyOnceWith('law', 20);
  });

  test('answers 400 INVALID_QUERY for a query under 2 characters, without searching', async () => {
    const response = await searchTags({ query: 'a' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_QUERY',
      message: 'Invalid query',
      issues: [expect.objectContaining({ path: ['query'] })],
    });
    expect(tagService.searchTags).not.toHaveBeenCalled();
  });

  test('answers 400 INVALID_QUERY for a limit over 20', async () => {
    const response = await searchTags({ query: 'law', limit: '21' });

    expect(response.status).toBe(400);
    expect(response.body.issues).toEqual([expect.objectContaining({ path: ['limit'] })]);
  });

  test('answers 401 MISSING_ACCESS_TOKEN without a token, without searching', async () => {
    const response = await request(app).get('/tags').query({ query: 'law' });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(tagService.searchTags).not.toHaveBeenCalled();
  });
});

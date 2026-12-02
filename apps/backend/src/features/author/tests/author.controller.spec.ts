import type Koa from 'koa';
import { err, ok } from 'neverthrow';
import request from 'supertest';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { CONFIG } from '../../../config.ts';
import { createApp } from '../../../create-app.ts';
import { createAccessToken } from '../../auth/tokens.ts';
import type { AuthorService } from '../author.service.ts';

const martin = {
  id: 1,
  name: 'Robert C. Martin',
  openLibraryKey: 'OL2653686A',
  topWork: 'Clean Code',
};
const authors = [martin];
const accessToken = createAccessToken(7, CONFIG.JWT_PRIVATE_KEY);

let authorService: Mocked<AuthorService>;
let app: ReturnType<Koa['callback']>;

beforeEach(() => {
  authorService = {
    getAuthorsBy: vi.fn(async () => ok(authors)),
    getAuthorBy: vi.fn(async () => ok(martin)),
    saveAuthorCopies: vi.fn(),
  };
  app = createApp({ authorService }).callback();
});

function searchAuthors(query: Record<string, string>) {
  return request(app).get('/authors').query(query).set('Authorization', `Bearer ${accessToken}`);
}

describe('GET /authors', () => {
  test('returns 200 with the authors found for the normalized query, 10 by default', async () => {
    const response = await searchAuthors({ query: '  Robert  MARTIN ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ authors });
    expect(authorService.getAuthorsBy).toHaveBeenCalledExactlyOnceWith('robert martin', 10);
  });

  test('passes the limit from the query string', async () => {
    await searchAuthors({ query: 'martin', limit: '20' });

    expect(authorService.getAuthorsBy).toHaveBeenCalledExactlyOnceWith('martin', 20);
  });

  test('answers 400 INVALID_QUERY for a query under 2 characters, without searching', async () => {
    const response = await searchAuthors({ query: 'm' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'INVALID_QUERY',
      message: 'Invalid query',
      issues: [expect.objectContaining({ path: ['query'] })],
    });
    expect(authorService.getAuthorsBy).not.toHaveBeenCalled();
  });

  test('answers 401 MISSING_ACCESS_TOKEN without a token, without searching', async () => {
    const response = await request(app).get('/authors').query({ query: 'martin' });

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('MISSING_ACCESS_TOKEN');
    expect(authorService.getAuthorsBy).not.toHaveBeenCalled();
  });
});

describe('GET /authors/:openLibraryKey', () => {
  function getAuthor(key: string) {
    return request(app).get(`/authors/${key}`).set('Authorization', `Bearer ${accessToken}`);
  }

  test('returns 200 with the author', async () => {
    const response = await getAuthor('OL2653686A');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ author: martin });
    expect(authorService.getAuthorBy).toHaveBeenCalledExactlyOnceWith('OL2653686A');
  });

  test('answers 404 AUTHOR_NOT_FOUND for a key that no author has', async () => {
    authorService.getAuthorBy.mockResolvedValue(err({ type: 'AUTHOR_NOT_FOUND' }));

    const response = await getAuthor('OL999A');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ code: 'AUTHOR_NOT_FOUND', message: 'Author not found' });
  });

  test("answers 404 AUTHOR_NOT_FOUND for a book's key, without looking it up", async () => {
    const response = await getAuthor('OL17618370W');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('AUTHOR_NOT_FOUND');
    expect(authorService.getAuthorBy).not.toHaveBeenCalled();
  });
});

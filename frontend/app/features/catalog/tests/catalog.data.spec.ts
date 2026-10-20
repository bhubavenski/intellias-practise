import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import { fetchAuthor, findTags } from '../catalog.data';

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

describe('findTags', () => {
  test('sends GET /tags with the query in the URL and the access token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(jsonResponse(200, { tags: [] }));

    await findTags('software arch');

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      authorization: request.headers.get('Authorization'),
    }).toEqual({
      url: 'http://localhost:3000/tags?query=software%20arch',
      method: 'GET',
      authorization: 'Bearer access-token',
    });
  });

  test('returns the tags found, for 200', async () => {
    const tags = [{ id: 3, name: 'Software Architecture' }];
    fetchAnswering(jsonResponse(200, { tags }));

    const result = await findTags('architec');

    expect(result._unsafeUnwrap()).toEqual(tags);
  });

  test('returns the error body of a 400', async () => {
    const invalidQuery = {
      code: 'INVALID_QUERY',
      message: 'Invalid query',
      issues: [{ code: 'too_small', path: ['query'], message: 'Too small' }],
    };
    fetchAnswering(jsonResponse(400, invalidQuery));

    const result = await findTags('a');

    expect(result._unsafeUnwrapErr()).toEqual(invalidQuery);
  });
});

describe('fetchAuthor', () => {
  const beck = { id: 30, name: 'Kent Beck', openLibraryKey: 'OL239963A', topWork: null };

  test('returns the author of GET /authors/:openLibraryKey, for 200', async () => {
    const fetch = fetchAnswering(jsonResponse(200, { author: beck }));

    const result = await fetchAuthor('OL239963A');

    expect(result._unsafeUnwrap()).toEqual(beck);
    const request = fetch.mock.calls[0]![0] as Request;
    expect(request.url).toBe('http://localhost:3000/authors/OL239963A');
  });

  test('returns the error body of a 404', async () => {
    const notFound = { code: 'AUTHOR_NOT_FOUND', message: 'Author not found' };
    fetchAnswering(jsonResponse(404, notFound));

    const result = await fetchAuthor('OL999A');

    expect(result._unsafeUnwrapErr()).toEqual(notFound);
  });
});

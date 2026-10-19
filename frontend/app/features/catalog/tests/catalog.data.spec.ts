import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import { findTags } from '../catalog.data';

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

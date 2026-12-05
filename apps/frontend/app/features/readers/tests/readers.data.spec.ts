import { afterEach, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { fetchAnswering, jsonResponse } from '~/tests/fake-fetch';
import { fetchUsers } from '../readers.data';

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

test('fetchUsers sends GET /users with each interest and author as a parameter of its own', async () => {
  setAccessToken('access-token');
  const fetch = fetchAnswering(jsonResponse(200, { users: [], nextOffset: null }));

  await fetchUsers({ tagId: [5, 7], authorKey: ['OL239963A'], match: 'partial', offset: 20 });

  const request = fetch.mock.calls[0]![0] as Request;
  expect({ url: request.url, authorization: request.headers.get('Authorization') }).toEqual({
    url: 'http://localhost:3000/api/users?tagId=5&tagId=7&authorKey=OL239963A&match=partial&offset=20',
    authorization: 'Bearer access-token',
  });
});

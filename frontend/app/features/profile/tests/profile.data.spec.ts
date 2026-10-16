import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import { deleteUserAccount } from '../profile.data';

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

function fetchAnswering(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('deleteUserAccount', () => {
  test('sends DELETE /me with the password as JSON and the access token as a bearer token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    await deleteUserAccount('secret-1');

    const request = fetch.mock.calls[0]![0] as Request;
    expect({
      url: request.url,
      method: request.method,
      credentials: request.credentials,
      authorization: request.headers.get('Authorization'),
      contentType: request.headers.get('Content-Type'),
      body: await request.text(),
    }).toEqual({
      url: 'http://localhost:3000/me',
      method: 'DELETE',
      credentials: 'include',
      authorization: 'Bearer access-token',
      contentType: 'application/json',
      body: JSON.stringify({ password: 'secret-1' }),
    });
  });

  test('returns ok for 204', async () => {
    fetchAnswering(new Response(null, { status: 204 }));

    const result = await deleteUserAccount('secret-1');

    expect(result.isOk()).toBe(true);
  });

  test.each([
    [403, { code: 'WRONG_PASSWORD', message: 'Password is incorrect' }],
    [401, { code: 'ACCESS_TOKEN_EXPIRED', message: 'Access token expired' }],
    [
      400,
      {
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: [{ code: 'too_small', path: ['password'], message: 'Too small' }],
      },
    ],
  ])('returns the error body of a %i: %j', async (status, body) => {
    fetchAnswering(json(status, body));

    const result = await deleteUserAccount('secret-1');

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });

  test('returns NETWORK_ERROR when fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const result = await deleteUserAccount('secret-1');

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });
});

import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAccessToken } from '~/api/client';
import {
  fetchCurrentUser,
  refreshAccessToken,
  registerUser,
  signinUser,
  signoutUser,
} from '../auth.data';

/*
 * The calls go through the SDK generated from openapi/openapi.yaml, down to a stubbed `fetch`, so
 * these tests check the requests it builds and how each answer of the spec comes back.
 */

afterEach(() => {
  vi.unstubAllGlobals();
  setAccessToken(undefined);
});

const credentials = { name: 'ivan', password: 'secret-1' };
const session = { user: { id: 1, name: 'ivan' }, accessToken: 'access-token' };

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

/** The one request the SDK sent: it passes `fetch` a Request. */
async function sentRequest(fetch: ReturnType<typeof fetchAnswering>) {
  expect(fetch).toHaveBeenCalledOnce();
  const request = fetch.mock.calls[0]![0] as Request;
  return {
    url: request.url,
    method: request.method,
    credentials: request.credentials,
    contentType: request.headers.get('Content-Type'),
    authorization: request.headers.get('Authorization'),
    body: await request.text(),
  };
}

describe('registerUser', () => {
  test('posts the credentials as JSON to /register, with the cookies', async () => {
    const fetch = fetchAnswering(json(201, session));

    await registerUser(credentials);

    expect(await sentRequest(fetch)).toEqual({
      url: 'http://localhost:3000/register',
      method: 'POST',
      credentials: 'include',
      contentType: 'application/json',
      authorization: null,
      body: JSON.stringify(credentials),
    });
  });

  test('returns the user and the access token for 201', async () => {
    fetchAnswering(json(201, session));

    const result = await registerUser(credentials);

    expect(result._unsafeUnwrap()).toEqual(session);
  });

  test.each([
    [409, { code: 'NAME_TAKEN', message: 'User with this name already exists' }],
    [
      400,
      {
        code: 'INVALID_BODY',
        message: 'Invalid body',
        issues: [{ code: 'too_small', path: ['name'], message: 'Too small' }],
      },
    ],
    [400, { code: 'INVALID_JSON', message: 'The body is not valid JSON' }],
    [500, { code: 'INTERNAL_ERROR', message: 'Internal server error' }],
  ])('returns the error body of a %i as it is: %j', async (status, body) => {
    fetchAnswering(json(status, body));

    const result = await registerUser(credentials);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('signinUser', () => {
  test('posts the credentials as JSON to /signin, with the cookies', async () => {
    const fetch = fetchAnswering(json(200, { accessToken: 'access-token' }));

    await signinUser(credentials);

    expect(await sentRequest(fetch)).toEqual({
      url: 'http://localhost:3000/signin',
      method: 'POST',
      credentials: 'include',
      contentType: 'application/json',
      authorization: null,
      body: JSON.stringify(credentials),
    });
  });

  test('returns the access token for 200', async () => {
    fetchAnswering(json(200, { accessToken: 'access-token' }));

    const result = await signinUser(credentials);

    expect(result._unsafeUnwrap()).toEqual({ accessToken: 'access-token' });
  });

  test('returns WRONG_CREDENTIALS for 401', async () => {
    const body = { code: 'WRONG_CREDENTIALS', message: 'Username or password is incorrect' };
    fetchAnswering(json(401, body));

    const result = await signinUser(credentials);

    expect(result._unsafeUnwrapErr()).toEqual(body);
  });
});

describe('refreshAccessToken', () => {
  test('posts to /refresh with the cookies and no body', async () => {
    const fetch = fetchAnswering(json(200, { accessToken: 'access-token' }));

    await refreshAccessToken();

    expect(await sentRequest(fetch)).toMatchObject({
      url: 'http://localhost:3000/refresh',
      method: 'POST',
      credentials: 'include',
      body: '',
    });
  });

  test('returns the new access token for 200', async () => {
    fetchAnswering(json(200, { accessToken: 'access-token' }));

    const result = await refreshAccessToken();

    expect(result._unsafeUnwrap()).toEqual({ accessToken: 'access-token' });
  });

  test.each(['MISSING_REFRESH_TOKEN', 'REFRESH_TOKEN_EXPIRED', 'INVALID_REFRESH_TOKEN'])(
    'returns %s for 401',
    async (code) => {
      const body = { code, message: 'Not signed in' };
      fetchAnswering(json(401, body));

      const result = await refreshAccessToken();

      expect(result._unsafeUnwrapErr()).toEqual(body);
    }
  );
});

describe('signoutUser', () => {
  test('posts to /signout with the cookies and no body', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    await signoutUser();

    expect(await sentRequest(fetch)).toMatchObject({
      url: 'http://localhost:3000/signout',
      method: 'POST',
      credentials: 'include',
      body: '',
    });
  });

  test('returns ok for 204', async () => {
    fetchAnswering(new Response(null, { status: 204 }));

    const result = await signoutUser();

    expect(result.isOk()).toBe(true);
  });
});

describe('fetchCurrentUser', () => {
  test('gets /me with the access token as a bearer token', async () => {
    setAccessToken('access-token');
    const fetch = fetchAnswering(json(200, { user: session.user }));

    await fetchCurrentUser();

    expect(await sentRequest(fetch)).toMatchObject({
      url: 'http://localhost:3000/me',
      method: 'GET',
      authorization: 'Bearer access-token',
      body: '',
    });
  });

  test('returns the user for 200', async () => {
    fetchAnswering(json(200, { user: session.user }));

    const result = await fetchCurrentUser();

    expect(result._unsafeUnwrap()).toEqual(session.user);
  });

  test.each(['MISSING_ACCESS_TOKEN', 'ACCESS_TOKEN_EXPIRED', 'INVALID_ACCESS_TOKEN'])(
    'returns %s for 401',
    async (code) => {
      const body = { code, message: 'Not signed in' };
      fetchAnswering(json(401, body));

      const result = await fetchCurrentUser();

      expect(result._unsafeUnwrapErr()).toEqual(body);
    }
  );
});

describe('every call', () => {
  const calls = [
    ['registerUser', () => registerUser(credentials)],
    ['signinUser', () => signinUser(credentials)],
    ['refreshAccessToken', () => refreshAccessToken()],
    ['signoutUser', () => signoutUser()],
    ['fetchCurrentUser', () => fetchCurrentUser()],
  ] as const;

  test.each(calls)('%s returns NETWORK_ERROR when fetch rejects', async (_name, call) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const result = await call();

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });

  test.each(calls)(
    '%s returns UNEXPECTED_STATUS for an error without the spec’s body',
    async (_name, call) => {
      fetchAnswering(new Response('<html>Bad Gateway</html>', { status: 502 }));

      const result = await call();

      expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNEXPECTED_STATUS', status: 502 });
    }
  );
});

describe('every call that reads a JSON body', () => {
  test.each([
    ['registerUser', 201, () => registerUser(credentials)],
    ['signinUser', 200, () => signinUser(credentials)],
    ['refreshAccessToken', 200, () => refreshAccessToken()],
    ['fetchCurrentUser', 200, () => fetchCurrentUser()],
  ] as const)(
    '%s returns INVALID_JSON when the body of its %i isn’t JSON, whatever its Content-Type',
    async (_name, status, call) => {
      for (const contentType of ['application/json', 'text/html', undefined]) {
        const headers = contentType ? { 'Content-Type': contentType } : undefined;
        fetchAnswering(new Response('<html></html>', { status, headers }));

        const result = await call();

        expect(result._unsafeUnwrapErr(), String(contentType)).toEqual({ type: 'INVALID_JSON' });
      }
    }
  );
});

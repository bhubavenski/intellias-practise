import { afterEach, describe, expect, test, vi } from 'vitest';
import { refreshAccessToken, registerUser, signinUser, signoutUser } from '../auth.data';

afterEach(() => {
  vi.unstubAllGlobals();
});

const credentials = { name: 'ivan', password: 'secret-1' };
const registered = { user: { id: 1, name: 'ivan' }, accessToken: 'access-token' };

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

describe('registerUser', () => {
  test('posts the credentials as JSON to /register, with the cookies', async () => {
    const fetch = fetchAnswering(json(201, registered));

    await registerUser(credentials);

    expect(fetch).toHaveBeenCalledExactlyOnceWith('http://localhost:3000/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
  });

  test('returns the user and the access token for 201', async () => {
    fetchAnswering(json(201, registered));

    const result = await registerUser(credentials);

    expect(result._unsafeUnwrap()).toEqual(registered);
  });

  test('returns NAME_TAKEN with the message for 409', async () => {
    fetchAnswering(json(409, { errorMessage: 'User with this name already exists' }));

    const result = await registerUser(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({
      type: 'NAME_TAKEN',
      message: 'User with this name already exists',
    });
  });

  test('returns INVALID_BODY with the issues for 400', async () => {
    const issues = [{ path: ['name'], message: 'Too small' }];
    fetchAnswering(json(400, { error: issues }));

    const result = await registerUser(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'INVALID_BODY', issues });
  });
});

describe('signinUser', () => {
  test('posts the credentials as JSON to /signin, with the cookies', async () => {
    const fetch = fetchAnswering(json(200, { accessToken: 'access-token' }));

    await signinUser(credentials);

    expect(fetch).toHaveBeenCalledExactlyOnceWith('http://localhost:3000/signin', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
  });

  test('returns the access token for 200', async () => {
    fetchAnswering(json(200, { accessToken: 'access-token' }));

    const result = await signinUser(credentials);

    expect(result._unsafeUnwrap()).toEqual({ accessToken: 'access-token' });
  });

  test('returns WRONG_CREDENTIALS with the message for 401', async () => {
    fetchAnswering(json(401, { error: 'Username or password is incorrect' }));

    const result = await signinUser(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({
      type: 'WRONG_CREDENTIALS',
      message: 'Username or password is incorrect',
    });
  });

  test('returns UNEXPECTED_STATUS for 400, since its body names no field', async () => {
    fetchAnswering(json(400, { error: 'Invalid body' }));

    const result = await signinUser(credentials);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNEXPECTED_STATUS', status: 400 });
  });
});

describe('refreshAccessToken', () => {
  test('posts to /refresh with the cookies and no body', async () => {
    const fetch = fetchAnswering(json(200, { accessToken: 'access-token' }));

    await refreshAccessToken();

    expect(fetch).toHaveBeenCalledExactlyOnceWith('http://localhost:3000/refresh', {
      method: 'POST',
      credentials: 'include',
    });
  });

  test('returns the new access token for 200', async () => {
    fetchAnswering(json(200, { accessToken: 'access-token' }));

    const result = await refreshAccessToken();

    expect(result._unsafeUnwrap()).toEqual({ accessToken: 'access-token' });
  });

  test('returns NOT_SIGNED_IN with the message for 401', async () => {
    fetchAnswering(json(401, { errorMessage: 'Refresh token expired' }));

    const result = await refreshAccessToken();

    expect(result._unsafeUnwrapErr()).toEqual({
      type: 'NOT_SIGNED_IN',
      message: 'Refresh token expired',
    });
  });
});

describe('signoutUser', () => {
  test('posts to /signout with the cookies and no body', async () => {
    const fetch = fetchAnswering(new Response(null, { status: 204 }));

    await signoutUser();

    expect(fetch).toHaveBeenCalledExactlyOnceWith('http://localhost:3000/signout', {
      method: 'POST',
      credentials: 'include',
    });
  });

  test('returns ok for 204', async () => {
    fetchAnswering(new Response(null, { status: 204 }));

    const result = await signoutUser();

    expect(result.isOk()).toBe(true);
  });
});

describe('every request', () => {
  const requests = [
    ['registerUser', () => registerUser(credentials)],
    ['signinUser', () => signinUser(credentials)],
    ['refreshAccessToken', () => refreshAccessToken()],
    ['signoutUser', () => signoutUser()],
  ] as const;

  test.each(requests)('%s returns NETWORK_ERROR when fetch rejects', async (_name, send) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const result = await send();

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });

  test.each(requests)('%s returns UNEXPECTED_STATUS for a status it does not expect', async (_name, send) => {
    fetchAnswering(json(500, { errorMessage: 'Internal server error' }));

    const result = await send();

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNEXPECTED_STATUS', status: 500 });
  });
});

describe('every request that reads a JSON body', () => {
  test.each([
    ['registerUser', 201, () => registerUser(credentials)],
    ['signinUser', 200, () => signinUser(credentials)],
    ['refreshAccessToken', 200, () => refreshAccessToken()],
  ] as const)('%s returns INVALID_JSON when the body of its %i is not JSON', async (_name, status, send) => {
    fetchAnswering(new Response('<html></html>', { status }));

    const result = await send();

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'INVALID_JSON' });
  });
});

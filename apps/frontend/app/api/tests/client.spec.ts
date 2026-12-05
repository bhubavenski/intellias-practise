import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { send, setAccessToken, toResult } from '../client';
import { getMe, refresh } from '../generated';

const request = new Request('http://localhost:3000/api/register', { method: 'POST' });

function response(status: number) {
  return new Response(null, { status });
}

describe('send', () => {
  test('passes a resolved result through, with its response', async () => {
    const result = { data: { accessToken: 'a' }, error: undefined, request, response: response(200) };

    const sent = await send(Promise.resolve(result));

    expect(sent._unsafeUnwrap()).toEqual(result);
  });

  test('passes an error response through, for the caller to read', async () => {
    const error = { code: 'USER_TAKEN', message: 'User with this name or email already exists' };
    const result = { data: undefined, error, request, response: response(409) };

    const sent = await send(Promise.resolve(result));

    expect(sent._unsafeUnwrap()).toEqual(result);
  });

  test('gives NETWORK_ERROR when there is no response, as when fetch fails', async () => {
    const result = { error: new TypeError('Failed to fetch'), request, response: undefined };

    const sent = await send(Promise.resolve(result));

    expect(sent._unsafeUnwrapErr()).toEqual({ type: 'NETWORK_ERROR' });
  });

  test('gives INVALID_JSON for an error on an ok response, as when a 2xx body isn’t JSON', async () => {
    const result = { error: new SyntaxError('Unexpected token <'), request, response: response(200) };

    const sent = await send(Promise.resolve(result));

    expect(sent._unsafeUnwrapErr()).toEqual({ type: 'INVALID_JSON' });
  });
});

describe('toResult', () => {
  test('gives the data of a 2xx', () => {
    const data = { accessToken: 'a' };

    expect(toResult({ data, error: undefined, response: response(200) })._unsafeUnwrap()).toBe(data);
  });

  test('gives the error body of another status as it is', () => {
    const error = { code: 'USER_TAKEN', message: 'User with this name or email already exists' };

    expect(toResult({ data: undefined, error, response: response(409) })._unsafeUnwrapErr()).toBe(
      error
    );
  });

  test.each([
    ['an empty body, which hey-api reads as {}', {}],
    ['a body that isn’t JSON, e.g. an HTML page', '<html>Bad Gateway</html>'],
    ['a JSON body without a code and a message', { errorMessage: 'Internal server error' }],
  ])('gives UNEXPECTED_STATUS for %s', (_, error) => {
    const result = toResult({ data: undefined, error, response: response(502) });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNEXPECTED_STATUS', status: 502 });
  });
});

describe('setAccessToken', () => {
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
  });

  afterEach(() => {
    setAccessToken(undefined);
    vi.unstubAllGlobals();
  });

  function sentHeaders() {
    const request = fetch.mock.calls[0]![0] as Request;
    return request.headers;
  }

  test('sends the token as a bearer token to an operation with bearerAuth', async () => {
    setAccessToken('access-token');

    await getMe();

    expect(sentHeaders().get('Authorization')).toBe('Bearer access-token');
  });

  test('keeps the token from an operation that takes the refresh token cookie', async () => {
    setAccessToken('access-token');

    await refresh();

    expect(sentHeaders().get('Authorization')).toBeNull();
    expect(sentHeaders().get('Cookie')).toBeNull();
  });

  test('sends no Authorization header once the token is cleared', async () => {
    setAccessToken('access-token');
    setAccessToken(undefined);

    await getMe();

    expect(sentHeaders().get('Authorization')).toBeNull();
  });
});

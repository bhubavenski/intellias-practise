import { err, ok, ResultAsync, type Result } from 'neverthrow';
import type { InvalidJson, NetworkError, UnexpectedStatus } from './errors';
import type { Auth } from './generated/client';
import { client } from './generated/client.gen';

/** Where the gateway serves the API, on the frontend's own origin. */
export const API_PATH = '/api';

let accessToken: string | undefined;

// The API answers JSON or 204. Without parseAs, the client would pick the parser by Content-Type, and
// a 2xx HTML page would come back as data instead of failing as INVALID_JSON.
client.setConfig({
  baseUrl: apiBaseUrl(),
  parseAs: 'json',
  auth: bearerToken,
});

/**
 * The access token that the operations with `bearerAuth` send, or `undefined` once signed out. It's
 * kept in memory only, so a new page load gets a new one from the refresh token cookie.
 */
export function setAccessToken(token: string | undefined): void {
  accessToken = token;
}

/**
 * The API's full address on the page's origin: the client builds a `Request`, which outside a
 * browser, as in the unit tests, takes only a full URL. The server renders pages without calling the
 * API, so there the path alone does.
 */
function apiBaseUrl(): string {
  if (typeof location === 'undefined') return API_PATH;
  return `${location.origin}${API_PATH}`;
}

/** hey-api asks for a token for each security scheme of an operation, the refresh token cookie too. */
function bearerToken(auth: Auth) {
  return auth.scheme === 'bearer' ? accessToken : undefined;
}

/**
 * Turns a call of the generated SDK into a ResultAsync. hey-api's client never rejects: a failed
 * `fetch` resolves with no `response`, and a 2xx body that isn't valid JSON resolves with an
 * `error` on an ok response. Those two become errors; everything else passes through, with
 * `response` no longer optional.
 */
export function send<T extends { response?: Response; error?: unknown }>(
  request: Promise<T>
): ResultAsync<T & { response: Response }, NetworkError | InvalidJson> {
  return ResultAsync.fromSafePromise(request).andThen((result) => {
    const { response } = result;
    if (!response) return err<never, NetworkError>({ type: 'NETWORK_ERROR' });
    if (response.ok && result.error) return err<never, InvalidJson>({ type: 'INVALID_JSON' });
    return ok({ ...result, response });
  });
}

function isErrorBody(error: unknown): error is ErrorBody {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  );
}

/**
 * The data of a 2xx, or the error body of any other status, typed as the spec gives it for the
 * operation. An error that isn't an error body, e.g. an empty one or a proxy's HTML page, is an
 * `UNEXPECTED_STATUS`. A code the spec doesn't give the operation would still get through typed as
 * one it does, so branch on `code` with a `default`.
 */
export function toResult<T extends { data?: unknown; error?: unknown; response: Response }>(
  result: T
): Result<DataOf<T>, ErrorOf<T> | UnexpectedStatus> {
  const { response } = result;
  if (response.ok) return ok(result.data as DataOf<T>);
  if (isErrorBody(result.error)) return err(result.error as ErrorOf<T>);
  return err({ type: 'UNEXPECTED_STATUS', status: response.status });
}

type DataOf<T> = T extends { data: infer D } ? Exclude<D, undefined> : never;
type ErrorOf<T> = T extends { error: infer E } ? Exclude<E, undefined> : never;

type ErrorBody = { code: string; message: string };

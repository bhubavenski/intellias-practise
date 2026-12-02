import { getCurrentLogger, getCurrentRequestId } from '@library-community/service-lib';
import { err, ok, ResultAsync, safeTry } from 'neverthrow';
import { BACKEND_UNAVAILABLE, type BackendUnavailable } from './backend-client.errors.ts';
import type {
  Author,
  CopiedBook,
  FindOrCreateTagsData,
  FindOrCreateTagsResponses,
  GetUsersWithInterestsData,
  GetUsersWithInterestsResponses,
  SaveAuthorCopiesData,
  SaveBookCopiesData,
  Tag,
  UserWithInterests,
} from './generated/index.ts';

const LOG_SOURCE = { file: 'backend-client.ts' };

/**
 * Calls the internal routes of the backend, which apps/backend/openapi.internal.yaml describes. The
 * id of the request being handled goes along in `X-Request-Id`, so that both services log the call
 * under one id.
 *
 * A call is `BACKEND_UNAVAILABLE`, logged as a warning, when the backend can't be reached, doesn't
 * answer within `settings.timeoutMs`, or answers with a 5xx. Any other answer that the call doesn't
 * expect, such as a 400, is thrown: it means that the request broke the contract.
 *
 * @example
 * const backendClient = createBackendClient({ baseUrl: 'http://backend:3000', timeoutMs: 3_000 });
 *
 * await backendClient.getUsersBy({ userIds: [7], names: [] });
 * // ok([{ id: 7, name: 'ivan', avatar: null, interestTagIds: [3, 1] }])
 * // ok([]) when the backend has no user 7
 * // err(BACKEND_UNAVAILABLE) when the backend takes over 3 seconds to answer
 *
 * await backendClient.findOrCreateTags(['React', 'react ']); // ok([{ id: 4, name: 'React' }])
 * await backendClient.saveBookCopies([cleanCode]); // ok(undefined)
 * await backendClient.saveAuthorCopies([robertMartin]); // ok(undefined)
 */
export function createBackendClient(settings: BackendClientSettings) {
  return {
    getUsersBy(lookup: UserLookup): ResultAsync<UserWithInterests[], BackendUnavailable> {
      const path: GetUsersWithInterestsData['url'] = '/internal/users';
      const url = new URL(path, settings.baseUrl);
      for (const userId of lookup.userIds) url.searchParams.append('userId', String(userId));
      for (const name of lookup.names) url.searchParams.append('name', name);

      return readJson<GetUsersWithInterestsResponses[200]>('GET', url).map(
        (answer) => answer.users
      );
    },

    findOrCreateTags(names: string[]): ResultAsync<Tag[], BackendUnavailable> {
      const path: FindOrCreateTagsData['url'] = '/internal/tags';
      const body: FindOrCreateTagsData['body'] = { names };

      const url = new URL(path, settings.baseUrl);

      return readJson<FindOrCreateTagsResponses[200]>('POST', url, body).map(
        (answer) => answer.tags
      );
    },

    saveBookCopies(books: CopiedBook[]): ResultAsync<void, BackendUnavailable> {
      const path: SaveBookCopiesData['url'] = '/internal/books';
      const body: SaveBookCopiesData['body'] = { books };

      return send('PUT', new URL(path, settings.baseUrl), body).map((response) =>
        expectStatus(response, 204)
      );
    },

    saveAuthorCopies(authors: Author[]): ResultAsync<void, BackendUnavailable> {
      const path: SaveAuthorCopiesData['url'] = '/internal/authors';
      const body: SaveAuthorCopiesData['body'] = { authors };

      return send('PUT', new URL(path, settings.baseUrl), body).map((response) =>
        expectStatus(response, 204)
      );
    },
  };

  /** The answer's body, read under the same timeout as the answer, of a 200. */
  function readJson<Answer>(
    method: Method,
    url: URL,
    body?: object
  ): ResultAsync<Answer, BackendUnavailable> {
    return safeTry(async function* () {
      const response = yield* await send(method, url, body);
      await expectStatus(response, 200);
      const answer = yield* await ResultAsync.fromPromise(
        response.json() as Promise<Answer>,
        (error) => logUnavailable(method, url, { error })
      );
      return ok(answer);
    });
  }

  /** The answer, unless it's a 5xx or there's none. */
  function send(
    method: Method,
    url: URL,
    body?: object
  ): ResultAsync<Response, BackendUnavailable> {
    const headers = new Headers();
    const requestId = getCurrentRequestId();
    if (requestId !== undefined) headers.set('X-Request-Id', requestId);
    const init: RequestInit = { method, headers, signal: AbortSignal.timeout(settings.timeoutMs) };
    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
      init.body = JSON.stringify(body);
    }

    return safeTry(async function* () {
      const response = yield* await ResultAsync.fromPromise(fetch(url, init), (error) =>
        logUnavailable(method, url, { error })
      );
      if (response.status >= 500) {
        await response.body?.cancel();
        return err(logUnavailable(method, url, { status: response.status }));
      }
      return ok(response);
    });
  }
}

async function expectStatus(response: Response, status: number): Promise<void> {
  if (response.status === status) return;

  await response.body?.cancel();
  throw new Error(`The backend answered ${response.status} to ${response.url}`);
}

function logUnavailable(
  method: Method,
  url: URL,
  failure: { error: unknown } | { status: number }
): BackendUnavailable {
  const { logger, logContext } = getCurrentLogger();
  logger.warn('The backend did not answer', {
    source: LOG_SOURCE,
    context: { ...logContext, method, path: url.pathname },
    ...failure,
  });
  return BACKEND_UNAVAILABLE;
}

/** Where the backend is, e.g. `http://backend:3000`, and how long a call waits for it. */
export type BackendClientSettings = { baseUrl: string; timeoutMs: number };

/** The users to get: those with any of the ids and those with any of the names. */
export type UserLookup = { userIds: number[]; names: string[] };

export type BackendClient = ReturnType<typeof createBackendClient>;

type Method = 'GET' | 'POST' | 'PUT';

import http, { type ObjectBatchRequest } from 'k6/http';
import { check, fail } from 'k6';
import type {
  AuthSession,
  NewPost,
  Post,
  Registration,
} from '../../frontend/app/api/generated/types.gen.ts';
import { API_URL } from './env.ts';
import { randomUuid, uniqueName } from './random.ts';

export function newRegistration(): Registration {
  const name = uniqueName();
  return { name, email: `${name.toLowerCase()}@example.com`, password: 'secret-password-1' };
}

/** Registers a reader, and fails the run when the API doesn't create it. */
export function register(registration: Registration = newRegistration()): Reader {
  const response = send(registerRequest(registration));
  const registered = check(response, {
    'registers the reader with 201': (answer) => answer.status === 201,
  });
  if (!registered) fail(`Registering ${registration.name} answered ${response.status}`);

  const session = readBody<AuthSession>(response);
  return { id: session.user.id, name: registration.name, accessToken: session.accessToken };
}

/** Publishes a post, and fails the run when the API doesn't create it. */
export function publishPost(reader: Reader, post: NewPost): Post {
  const response = send(publishPostRequest(reader, post, randomUuid()));
  const published = check(response, {
    'publishes the post with 201': (answer) => answer.status === 201,
  });
  if (!published) fail(`Publishing a post answered ${response.status}`);

  return readBody<{ post: Post }>(response).post;
}

export function send(request: ObjectBatchRequest): ApiResponse {
  return http.request(request.method, request.url, request.body, request.params);
}

/** Sends the requests at once, each on a connection of its own. */
export function sendAtOnce(requests: ObjectBatchRequest[]): ApiResponse[] {
  return http.batch(requests);
}

export function readBody<Body>(response: ApiResponse): Body {
  return response.json() as Body;
}

export function registerRequest(registration: Registration): ObjectBatchRequest {
  return toRequest('POST', '/register', { body: registration });
}

export function publishPostRequest(
  reader: Reader,
  post: NewPost,
  idempotencyKey: string
): ObjectBatchRequest {
  return toRequest('POST', '/posts', {
    reader,
    body: post,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

export function getPostRequest(reader: Reader, postId: number): ObjectBatchRequest {
  return toRequest('GET', `/posts/${postId}`, { reader, name: 'GET /posts/{id}' });
}

export function likePostRequest(reader: Reader, postId: number): ObjectBatchRequest {
  return toRequest('PUT', `/posts/${postId}/like`, { reader, name: 'PUT /posts/{id}/like' });
}

export function commentOnPostRequest(
  reader: Reader,
  postId: number,
  text: string
): ObjectBatchRequest {
  return toRequest('POST', `/posts/${postId}/comments`, {
    reader,
    body: { text },
    name: 'POST /posts/{id}/comments',
  });
}

export function getCommentsRequest(reader: Reader, postId: number): ObjectBatchRequest {
  return toRequest('GET', `/posts/${postId}/comments`, {
    reader,
    name: 'GET /posts/{id}/comments',
  });
}

export function getTrendingFeedRequest(reader: Reader, page: FeedPage): ObjectBatchRequest {
  const query = [`period=all`, `limit=20`];
  if (page.rankedAt !== undefined) query.push(`rankedAt=${encodeURIComponent(page.rankedAt)}`);
  if (page.offset !== undefined) query.push(`offset=${page.offset}`);

  return toRequest('GET', `/feed/trending?${query.join('&')}`, {
    reader,
    name: 'GET /feed/trending',
  });
}

export function getBooksRequest(reader: Reader): ObjectBatchRequest {
  return toRequest('GET', '/books?limit=20', { reader, name: 'GET /books' });
}

export function getBookRequest(reader: Reader, openLibraryKey: string): ObjectBatchRequest {
  return toRequest('GET', `/books/${openLibraryKey}`, { reader, name: 'GET /books/{key}' });
}

function toRequest(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  options: RequestOptions = {}
): ObjectBatchRequest {
  const headers: Record<string, string> = { ...options.headers };
  if (options.reader) headers.Authorization = `Bearer ${options.reader.accessToken}`;
  if (options.body) headers['Content-Type'] = 'application/json';

  // k6 groups its metrics by the `name` tag, so that /posts/1 and /posts/2 are one route
  const params = { headers, tags: { name: options.name ?? `${method} ${path}` } };
  const body = options.body ? JSON.stringify(options.body) : null;
  return { method, url: `${API_URL}${path}`, body, params };
}

/** A signed-in reader, as the API's tokens identify one. */
export type Reader = {
  id: number;
  name: string;
  accessToken: string;
};

export type ApiResponse = ReturnType<typeof http.get>;

/** The place of a page of the trending feed; the first page has neither. */
export type FeedPage = {
  rankedAt?: string;
  offset?: number;
};

type RequestOptions = {
  reader?: Reader;
  body?: object;
  headers?: Record<string, string>;
  name?: string;
};

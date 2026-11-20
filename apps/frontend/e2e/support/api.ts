import { expect, type APIRequestContext, type Page, type Request } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import type { Visibility } from '~/api/generated';
import { API_URL, BASE_URL } from './env';

export type Credentials = { name: string; password: string };

export type Registration = Credentials & { email: string };

/** The calls the tests fake, pause or record, by path: each path's call that changes something. */
const METHODS = {
  '/register': 'POST',
  '/signin': 'POST',
  '/signout': 'POST',
  '/me': 'DELETE',
  '/posts': 'POST',
} as const;

type ApiPath = keyof typeof METHODS;

const LATIN = 'abcdefghijklmnopqrstuvwxyz';

function toLetters(value: number, alphabet: string) {
  return value
    .toString(alphabet.length)
    .split('')
    .map((digit) => alphabet[parseInt(digit, alphabet.length)])
    .join('');
}

/**
 * A name nobody has registered yet, of letters only, as sign-up requires. The tests run against the
 * real database, so every user gets its own name; the prefix makes them easy to find and delete.
 */
export function uniqueName() {
  const random = Math.floor(Math.random() * 1_000_000);
  return `Playwright${toLetters(Date.now(), LATIN)}${toLetters(random, LATIN)}`;
}

/**
 * A word of random letters, to search posts by. The search also finds similar words, and the names
 * of `uniqueName()` are alike, since they start with the time.
 */
export function randomWord() {
  return Array.from({ length: 12 }, () => LATIN[Math.floor(Math.random() * LATIN.length)]).join('');
}

export function newUser(): Registration {
  const name = uniqueName();
  return { name, email: `${name.toLowerCase()}@example.com`, password: 'secret-password-1' };
}

export type RegisteredUser = Registration & { id: number; accessToken: string };

export type SocialLinks = { linkedin: string | null; x: string | null };

/** Registers a user straight through the API, to set up a test faster than the form would. */
export async function createUser(
  request: APIRequestContext,
  user: Registration = newUser()
): Promise<RegisteredUser> {
  const response = await request.post(`${API_URL}/register`, { data: user });
  expect(response.status(), 'registering the test user').toBe(201);
  const { user: registered, accessToken } = await response.json();
  return { ...user, id: registered.id, accessToken };
}

/** Saves a user's social links straight through the API, as the user. */
export async function saveSocialLinks(
  request: APIRequestContext,
  user: RegisteredUser,
  links: SocialLinks
) {
  const response = await request.put(`${API_URL}/me/social-links`, {
    data: links,
    headers: { Authorization: `Bearer ${user.accessToken}` },
  });
  expect(response.status(), "saving the test user's social links").toBe(200);
}

export type NewPost = {
  title: string;
  summary?: string;
  body?: string;
  visibility?: Visibility;
};

/** Publishes a post straight through the API, as the user, and returns its id. */
export async function createPost(
  request: APIRequestContext,
  user: RegisteredUser,
  post: NewPost
): Promise<number> {
  const response = await request.post(`${API_URL}/posts`, {
    data: post,
    headers: { Authorization: `Bearer ${user.accessToken}`, 'Idempotency-Key': randomUUID() },
  });
  expect(response.status(), "publishing the test user's post").toBe(201);
  const { post: created } = await response.json();
  return created.id;
}

/** Reposts a post straight through the API, as the user, without a text of its own. */
export async function repostPost(request: APIRequestContext, user: RegisteredUser, postId: number) {
  const response = await request.post(`${API_URL}/posts`, {
    data: { repostOfId: postId },
    headers: { Authorization: `Bearer ${user.accessToken}`, 'Idempotency-Key': randomUUID() },
  });
  expect(response.status(), 'reposting the post as the test user').toBe(201);
}

/** Comments on a post straight through the API, as the user. */
export async function addComment(
  request: APIRequestContext,
  user: RegisteredUser,
  postId: number,
  text: string
) {
  const response = await request.post(`${API_URL}/posts/${postId}/comments`, {
    data: { text },
    headers: { Authorization: `Bearer ${user.accessToken}` },
  });
  expect(response.status(), 'commenting on the post as the test user').toBe(201);
}

/** Saves the user's review of a book straight through the API, with only its overall score. */
export async function saveBookReview(
  request: APIRequestContext,
  user: RegisteredUser,
  openLibraryKey: string,
  overall: number
) {
  const response = await request.put(`${API_URL}/books/${openLibraryKey}/review`, {
    data: { scores: { overall } },
    headers: { Authorization: `Bearer ${user.accessToken}` },
  });
  expect(response.status(), "saving the test user's review").toBe(200);
}

/** Makes `follower` follow `followed` straight through the API. */
export async function followUser(
  request: APIRequestContext,
  follower: RegisteredUser,
  followed: RegisteredUser
) {
  const response = await request.put(`${API_URL}/users/${followed.id}/follow`, {
    headers: { Authorization: `Bearer ${follower.accessToken}` },
  });
  expect(response.status(), 'following the reader as the test user').toBe(204);
}

/** Saves a user's interests straight through the API, as the user. */
export async function saveInterests(
  request: APIRequestContext,
  user: RegisteredUser,
  names: string[]
) {
  const response = await request.put(`${API_URL}/me/interests`, {
    data: { interests: names },
    headers: { Authorization: `Bearer ${user.accessToken}` },
  });
  expect(response.status(), "saving the test user's interests").toBe(200);
}

/**
 * Registers a user through the page's own request context, which shares the browser's cookies: the
 * refresh token cookie lands in the browser, so the next page load is signed in.
 */
export function createSignedInUser(page: Page) {
  return createUser(page.request);
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': new URL(BASE_URL).origin,
  'Access-Control-Allow-Credentials': 'true',
};

type FakeResponse =
  | { status: number; json: unknown }
  | { status: number; body: string }
  | 'network-error';

/**
 * Answers the API's requests to `path` with `response`, or fails them like a lost connection,
 * for the failures the real API can't be made to produce. With `times`, only that many requests are
 * faked and the rest reach the API.
 */
export async function fakeApi(page: Page, path: ApiPath, response: FakeResponse, times = Infinity) {
  let faked = 0;
  await page.route(`${API_URL}${path}`, async (route) => {
    if (route.request().method() !== METHODS[path] || faked >= times) return route.continue();
    faked += 1;

    if (response === 'network-error') return route.abort('failed');

    const body = 'json' in response ? JSON.stringify(response.json) : response.body;
    return route.fulfill({
      status: response.status,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body,
    });
  });
}

/**
 * Sends the first request to `path` on to the API, then fails it on the page like a connection lost
 * before the answer arrived: the API did the work, but the page doesn't know.
 */
export async function loseApiAnswer(page: Page, path: ApiPath) {
  let lost = 0;
  await page.route(`${API_URL}${path}`, async (route) => {
    if (route.request().method() !== METHODS[path] || lost >= 1) return route.continue();
    lost += 1;

    await route.fetch();
    await route.abort('failed');
  });
}

/** Pauses the requests to `path` until `release()`, to check the page while one is pending. */
export async function pauseApiRequests(page: Page, path: ApiPath) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));

  await page.route(`${API_URL}${path}`, async (route) => {
    if (route.request().method() === METHODS[path]) await released;
    await route.continue();
  });

  return release;
}

/** Collects the requests the page sends to the API's `path`. */
export function recordApiRequests(page: Page, path: ApiPath) {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === METHODS[path] && request.url() === `${API_URL}${path}`) {
      requests.push(request);
    }
  });
  return requests;
}

export async function refreshTokenCookie(page: Page) {
  const cookies = await page.context().cookies(API_URL);
  return cookies.find((cookie) => cookie.name === 'refreshToken');
}

import { expect, type APIRequestContext, type Page, type Request } from '@playwright/test';
import { API_URL, BASE_URL } from './env';

export type Credentials = { name: string; password: string };

type ApiPath = '/register' | '/signin';

const LATIN = 'abcdefghijklmnopqrstuvwxyz';
const CYRILLIC = 'абвгдежзийклмнопрстуфхцчшщ';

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
export function uniqueName(alphabet: 'latin' | 'cyrillic' = 'latin') {
  const [prefix, letters] = alphabet === 'latin' ? ['Playwright', LATIN] : ['Читател', CYRILLIC];
  const random = Math.floor(Math.random() * 1_000_000);
  return `${prefix}${toLetters(Date.now(), letters)}${toLetters(random, letters)}`;
}

export function newUser(): Credentials {
  return { name: uniqueName(), password: 'secret-password-1' };
}

/** Registers a user straight through the API, to set up a test faster than the form would. */
export async function createUser(request: APIRequestContext, user: Credentials = newUser()) {
  const response = await request.post(`${API_URL}/register`, { data: user });
  expect(response.status(), 'registering the test user').toBe(201);
  return user;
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
 * Answers the API's POST requests to `path` with `response`, or fails them like a lost connection,
 * for the failures the real API can't be made to produce. With `times`, only that many requests are
 * faked and the rest reach the API.
 */
export async function fakeApi(page: Page, path: ApiPath, response: FakeResponse, times = Infinity) {
  let faked = 0;
  await page.route(`${API_URL}${path}`, async (route) => {
    if (route.request().method() !== 'POST' || faked >= times) return route.continue();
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

/** Pauses POST requests to `path` until `release()`, to check the page while one is pending. */
export async function pauseApiRequests(page: Page, path: ApiPath) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));

  await page.route(`${API_URL}${path}`, async (route) => {
    if (route.request().method() === 'POST') await released;
    await route.continue();
  });

  return release;
}

/** Collects the POST requests the page sends to the API's `path`. */
export function recordApiRequests(page: Page, path: ApiPath) {
  const requests: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url() === `${API_URL}${path}`) {
      requests.push(request);
    }
  });
  return requests;
}

export async function refreshTokenCookie(page: Page) {
  const cookies = await page.context().cookies(API_URL);
  return cookies.find((cookie) => cookie.name === 'refreshToken');
}

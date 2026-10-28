import { vi } from 'vitest';

/** Stubs the global `fetch`, which the generated SDK calls, to answer `response`. */
export function fetchAnswering(response: Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => response);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** Stubs `fetch` to never answer, as over a dropped connection, until its request is aborted. */
export function fetchNeverAnswering() {
  const fetch = vi.fn<typeof globalThis.fetch>(
    (input) =>
      new Promise((_resolve, reject) => {
        const { signal } = input as Request;
        if (signal.aborted) reject(signal.reason);
        signal.addEventListener('abort', () => reject(signal.reason));
      })
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

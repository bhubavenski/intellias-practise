import { createGlobalLogger } from '@library-community/service-lib';
import Koa from 'koa';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { createCoreServiceClient, type CoreServiceClient } from '../core-service-client.ts';
import type { CopiedBook } from '../generated/index.ts';

const TIMEOUT_MS = 200;

const ivan = { id: 7, name: 'ivan', avatar: null, interestTagIds: [3, 1] };

const cleanCode: CopiedBook = {
  id: 12,
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverId: 8065615,
  area: 'architecture',
};

let fakeBackend: Server;
let baseUrl: string;
let answerNextRequest: (req: IncomingMessage, res: ServerResponse) => void;
let receivedRequests: ReceivedRequest[];
let coreServiceClient: CoreServiceClient;

/** A port that a server just let go of, so that nothing listens on it. */
async function findClosedPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

function answerJson(status: number, body: object) {
  answerNextRequest = (_req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  };
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString();
}

beforeAll(async () => {
  fakeBackend = createServer(async (req, res) => {
    const body = await readBody(req);
    receivedRequests.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: body === '' ? undefined : JSON.parse(body),
    });
    answerNextRequest(req, res);
  });
  await new Promise<void>((resolve) => fakeBackend.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(fakeBackend.address() as AddressInfo).port}`;
});

afterAll(async () => {
  fakeBackend.closeAllConnections();
  await new Promise((resolve) => fakeBackend.close(resolve));
});

beforeEach(() => {
  receivedRequests = [];
  coreServiceClient = createCoreServiceClient({ baseUrl, timeoutMs: TIMEOUT_MS });
});

describe('getUsersBy', () => {
  test('answers the users of a 200, asked for with every id and name', async () => {
    answerJson(200, { users: [ivan] });

    const result = await coreServiceClient.getUsersBy({ userIds: [7, 8], names: ['maria'] });

    expect(result._unsafeUnwrap()).toEqual([ivan]);
    expect(receivedRequests[0]?.method).toBe('GET');
    expect(receivedRequests[0]?.url).toBe('/internal/users?userId=7&userId=8&name=maria');
  });

  test('returns CORE_SERVICE_UNAVAILABLE for a 500', async () => {
    answerJson(500, { code: 'INTERNAL_ERROR', message: 'Internal server error' });

    const result = await coreServiceClient.getUsersBy({ userIds: [7], names: [] });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'CORE_SERVICE_UNAVAILABLE' });
  });

  test('returns CORE_SERVICE_UNAVAILABLE when the connection drops before the answer', async () => {
    answerNextRequest = (req) => req.socket.destroy();

    const result = await coreServiceClient.getUsersBy({ userIds: [7], names: [] });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'CORE_SERVICE_UNAVAILABLE' });
  });

  test('returns CORE_SERVICE_UNAVAILABLE when nothing listens at the address', async () => {
    const unreachableClient = createCoreServiceClient({
      baseUrl: `http://127.0.0.1:${await findClosedPort()}`,
      timeoutMs: TIMEOUT_MS,
    });

    const result = await unreachableClient.getUsersBy({ userIds: [7], names: [] });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'CORE_SERVICE_UNAVAILABLE' });
  });

  test('returns CORE_SERVICE_UNAVAILABLE when the answer comes after the timeout', async () => {
    answerNextRequest = (_req, res) => {
      setTimeout(() => res.writeHead(200).end('{"users":[]}'), TIMEOUT_MS * 3);
    };

    const startedAt = performance.now();
    const result = await coreServiceClient.getUsersBy({ userIds: [7], names: [] });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'CORE_SERVICE_UNAVAILABLE' });
    expect(performance.now() - startedAt).toBeLessThan(TIMEOUT_MS * 2);
  });

  test('throws for a 400, which the request gets only when it breaks the contract', async () => {
    answerJson(400, { code: 'INVALID_QUERY', message: 'Invalid query', issues: [] });

    await expect(coreServiceClient.getUsersBy({ userIds: [7], names: [] })).rejects.toThrow(
      'core-service answered 400'
    );
  });

  test('sends the id of the request being handled in X-Request-Id', async () => {
    answerJson(200, { users: [ivan] });
    const gatewayRequestId = '5f2b1c9e8d7a6b5c4d3e2f1a0b9c8d7e';
    const app = new Koa();
    app.use(createGlobalLogger('catalog-service'));
    app.use(async (ctx) => {
      await coreServiceClient.getUsersBy({ userIds: [7], names: [] });
      ctx.body = {};
    });

    await request(app.callback())
      .get('/books/recommendations')
      .set('X-Request-Id', gatewayRequestId);

    expect(receivedRequests[0]?.headers['x-request-id']).toBe(gatewayRequestId);
  });
});

describe('findOrCreateTags', () => {
  test('posts the names, and answers the tags of a 200', async () => {
    const tags = [{ id: 4, name: 'React' }];
    answerJson(200, { tags });

    const result = await coreServiceClient.findOrCreateTags(['React']);

    expect(result._unsafeUnwrap()).toEqual(tags);
    expect(receivedRequests[0]).toMatchObject({
      method: 'POST',
      url: '/internal/tags',
      body: { names: ['React'] },
    });
  });
});

describe('saveBookCopies', () => {
  test('puts the books, and answers ok for a 204', async () => {
    answerNextRequest = (_req, res) => res.writeHead(204).end();

    const result = await coreServiceClient.saveBookCopies([cleanCode]);

    expect(result.isOk()).toBe(true);
    expect(receivedRequests[0]).toMatchObject({
      method: 'PUT',
      url: '/internal/books',
      body: { books: [cleanCode] },
    });
  });

  test('returns CORE_SERVICE_UNAVAILABLE for a 503', async () => {
    answerJson(503, { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' });

    const result = await coreServiceClient.saveBookCopies([cleanCode]);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'CORE_SERVICE_UNAVAILABLE' });
  });
});

describe('saveAuthorCopies', () => {
  test('puts the authors, and answers ok for a 204', async () => {
    const robertMartin = {
      id: 3,
      name: 'Robert C. Martin',
      openLibraryKey: 'OL2653686A',
      topWork: null,
    };
    answerNextRequest = (_req, res) => res.writeHead(204).end();

    const result = await coreServiceClient.saveAuthorCopies([robertMartin]);

    expect(result.isOk()).toBe(true);
    expect(receivedRequests[0]).toMatchObject({
      method: 'PUT',
      url: '/internal/authors',
      body: { authors: [robertMartin] },
    });
  });
});

type ReceivedRequest = Pick<IncomingMessage, 'method' | 'url' | 'headers'> & { body: unknown };

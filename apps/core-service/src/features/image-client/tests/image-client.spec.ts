import { createGlobalLogger } from '@library-community/service-lib';
import Koa from 'koa';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { createImageClient, type ImageClient } from '../image-client.ts';

const TIMEOUT_MS = 200;

const imageId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';

let fakeMediaService: Server;
let baseUrl: string;
let answerNextRequest: (req: IncomingMessage, res: ServerResponse) => void;
let receivedRequests: IncomingMessage[];
let imageClient: ImageClient;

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

beforeAll(async () => {
  fakeMediaService = createServer((req, res) => {
    receivedRequests.push(req);
    answerNextRequest(req, res);
  });
  await new Promise<void>((resolve) => fakeMediaService.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(fakeMediaService.address() as AddressInfo).port}`;
});

afterAll(async () => {
  fakeMediaService.closeAllConnections();
  await new Promise((resolve) => fakeMediaService.close(resolve));
});

beforeEach(() => {
  receivedRequests = [];
  imageClient = createImageClient({ baseUrl, timeoutMs: TIMEOUT_MS });
});

describe('getOwnImageBy', () => {
  test("answers the image of a 200, asked for with the owner's id", async () => {
    const image = { id: imageId, ownerId: 7, width: 1600, height: 900 };
    answerJson(200, { image });

    const result = await imageClient.getOwnImageBy(imageId, 7);

    expect(result._unsafeUnwrap()).toEqual(image);
    expect(receivedRequests[0]?.method).toBe('GET');
    expect(receivedRequests[0]?.url).toBe(`/internal/images/${imageId}?ownerId=7`);
  });

  test('returns UNKNOWN_IMAGE for a 404', async () => {
    answerJson(404, { code: 'UNKNOWN_IMAGE', message: 'The user has no such image' });

    const result = await imageClient.getOwnImageBy(imageId, 7);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
  });

  test('returns IMAGE_SERVICE_UNAVAILABLE for a 500', async () => {
    answerJson(500, { code: 'INTERNAL_ERROR', message: 'Internal server error' });

    const result = await imageClient.getOwnImageBy(imageId, 7);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_SERVICE_UNAVAILABLE' });
  });

  test('returns IMAGE_SERVICE_UNAVAILABLE when the connection drops before the answer', async () => {
    answerNextRequest = (req) => req.socket.destroy();

    const result = await imageClient.getOwnImageBy(imageId, 7);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_SERVICE_UNAVAILABLE' });
  });

  test('returns IMAGE_SERVICE_UNAVAILABLE when nothing listens at the address', async () => {
    const unreachableClient = createImageClient({
      baseUrl: `http://127.0.0.1:${await findClosedPort()}`,
      timeoutMs: TIMEOUT_MS,
    });

    const result = await unreachableClient.getOwnImageBy(imageId, 7);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_SERVICE_UNAVAILABLE' });
  });

  test('returns IMAGE_SERVICE_UNAVAILABLE when the answer comes after the timeout', async () => {
    answerNextRequest = (_req, res) => {
      setTimeout(() => res.writeHead(200).end('{}'), TIMEOUT_MS * 3);
    };

    const startedAt = performance.now();
    const result = await imageClient.getOwnImageBy(imageId, 7);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_SERVICE_UNAVAILABLE' });
    expect(performance.now() - startedAt).toBeLessThan(TIMEOUT_MS * 2);
  });

  test('throws for a 400, which the request gets only when it breaks the contract', async () => {
    answerJson(400, { code: 'INVALID_QUERY', message: 'Invalid query', issues: [] });

    await expect(imageClient.getOwnImageBy(imageId, 7)).rejects.toThrow(
      'media-service answered 400'
    );
  });

  test('sends the id of the request being handled in X-Request-Id', async () => {
    answerJson(200, { image: { id: imageId, ownerId: 7, width: 1600, height: 900 } });
    const gatewayRequestId = '5f2b1c9e8d7a6b5c4d3e2f1a0b9c8d7e';
    const app = new Koa();
    app.use(createGlobalLogger('core-service'));
    app.use(async (ctx) => {
      await imageClient.getOwnImageBy(imageId, 7);
      ctx.body = {};
    });

    await request(app.callback()).get('/posts').set('X-Request-Id', gatewayRequestId);

    expect(receivedRequests[0]?.headers['x-request-id']).toBe(gatewayRequestId);
  });
});

describe('deleteImage', () => {
  test('sends a DELETE, and answers ok for a 204', async () => {
    answerNextRequest = (_req, res) => res.writeHead(204).end();

    const result = await imageClient.deleteImage(imageId);

    expect(result.isOk()).toBe(true);
    expect(receivedRequests[0]?.method).toBe('DELETE');
    expect(receivedRequests[0]?.url).toBe(`/internal/images/${imageId}`);
  });

  test('returns IMAGE_SERVICE_UNAVAILABLE for a 503', async () => {
    answerJson(503, { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' });

    const result = await imageClient.deleteImage(imageId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_SERVICE_UNAVAILABLE' });
  });
});

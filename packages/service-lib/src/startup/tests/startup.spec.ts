import Koa from 'koa';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterEach, describe, expect, test } from 'vitest';
import { PORT_IN_USE } from '../startup.errors.ts';
import { closeServer, listen } from '../startup.ts';

const servers: Server[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => closeServer(server)));
});

function createHelloApp(): Koa {
  const app = new Koa();
  app.use((ctx) => {
    ctx.body = 'hello';
  });
  return app;
}

async function listenOnFreePort(): Promise<Server> {
  const server = (await listen(createHelloApp(), 0))._unsafeUnwrap();
  servers.push(server);
  return server;
}

describe('listen', () => {
  test('serves the app on a free port for port 0', async () => {
    const server = await listenOnFreePort();

    const response = await request(server).get('/');

    expect(response.text).toBe('hello');
  });

  test('returns PORT_IN_USE for a port that another server listens on', async () => {
    const takenPort = ((await listenOnFreePort()).address() as AddressInfo).port;

    const result = await listen(createHelloApp(), takenPort);

    expect(result._unsafeUnwrapErr()).toEqual(PORT_IN_USE);
  });
});

describe('closeServer', () => {
  test("rejects for a server that isn't listening, such as one closed before", async () => {
    const server = (await listen(createHelloApp(), 0))._unsafeUnwrap();
    await closeServer(server);

    await expect(closeServer(server)).rejects.toMatchObject({ code: 'ERR_SERVER_NOT_RUNNING' });
  });

  test('releases the port, for another server to listen on', async () => {
    const server = (await listen(createHelloApp(), 0))._unsafeUnwrap();
    const port = (server.address() as AddressInfo).port;

    await closeServer(server);

    const reopened = (await listen(createHelloApp(), port))._unsafeUnwrap();
    servers.push(reopened);
    expect(reopened.listening).toBe(true);
  });
});

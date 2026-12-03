import {
  closeServer,
  listen,
  PORT_IN_USE,
  type RunningService,
} from '@library-community/service-lib';
import Koa from 'koa';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterEach, describe, expect, test } from 'vitest';
import { startService } from '../start-service.ts';

let runningService: RunningService | undefined;

afterEach(async () => {
  await runningService?.stop();
  runningService = undefined;
});

async function startOnFreePort(): Promise<RunningService> {
  runningService = (await startService(0))._unsafeUnwrap();
  return runningService;
}

function portOf(service: RunningService): number {
  return (service.server.address() as AddressInfo).port;
}

describe('startService', () => {
  test('serves the API on a free port for port 0', async () => {
    const service = await startOnFreePort();

    const response = await request(service.server).get('/health');

    expect(response.status).toBe(204);
  });

  test('returns PORT_IN_USE for a port that another server listens on', async () => {
    const otherServer = (await listen(new Koa(), 0))._unsafeUnwrap();
    const takenPort = (otherServer.address() as AddressInfo).port;

    const result = await startService(takenPort);
    await closeServer(otherServer);

    expect(result._unsafeUnwrapErr()).toEqual(PORT_IN_USE);
  });
});

describe('stop', () => {
  test('releases the port, for another server to listen on', async () => {
    const service = await startOnFreePort();
    const port = portOf(service);

    await service.stop();
    runningService = undefined;

    const reopened = await listen(new Koa(), port);
    expect(reopened.isOk()).toBe(true);
    await closeServer(reopened._unsafeUnwrap());
  });
});

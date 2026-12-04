import {
  closeServer,
  listen,
  logger,
  PORT_IN_USE,
  type RunningService,
} from '@library-community/service-lib';
import Koa from 'koa';
import { sql } from 'kysely';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { db } from '../db/db.ts';
import { redis } from '../redis.ts';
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

  test('returns PENDING_MIGRATIONS for a migration that the database has not run', async () => {
    const latest = await sql<KnexMigration>`
      select * from knex_migrations order by id desc limit 1
    `.execute(db);
    const migration = latest.rows[0]!;
    await sql`delete from knex_migrations where id = ${migration.id}`.execute(db);

    try {
      const result = await startService(0);

      expect(result._unsafeUnwrapErr()).toEqual({
        type: 'PENDING_MIGRATIONS',
        pending: [migration.name],
      });
    } finally {
      await sql`
        insert into knex_migrations (id, name, batch, migration_time)
        values (${migration.id}, ${migration.name}, ${migration.batch}, ${migration.migration_time})
      `.execute(db);
    }
  });
});

describe('a failed attempt to reach Redis while the service runs', () => {
  test("is logged once, by the connection, and not again by the outbox's queues", async () => {
    await startOnFreePort();
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => logger);

    const refused = Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    redis.emit('error', refused);

    expect(logError).toHaveBeenCalledExactlyOnceWith(
      '[redis] connection failed',
      expect.anything()
    );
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

/** A row of the table where knex keeps the migrations that it has run. */
type KnexMigration = { id: number; name: string; batch: number; migration_time: Date };

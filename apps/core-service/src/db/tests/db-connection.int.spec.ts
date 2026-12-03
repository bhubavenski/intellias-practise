import { checkDbConnection } from '@library-community/service-lib';
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { afterAll, describe, expect, test } from 'vitest';
import { db } from '../db.ts';
import type { DB } from '../generated/schema.generated.ts';

const closedPortDb = new Kysely<DB>({
  dialect: new PostgresDialect({ pool: new Pool({ host: '127.0.0.1', port: 1 }) }),
});

afterAll(async () => {
  await closedPortDb.destroy();
});

describe('checkDbConnection', () => {
  test('resolves when the database answers', async () => {
    await expect(checkDbConnection(db)).resolves.toBeUndefined();
  });

  test('throws the connection error when nothing listens on the database port', async () => {
    await expect(checkDbConnection(closedPortDb)).rejects.toMatchObject({ code: 'ECONNREFUSED' });
  });
});

import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import { describe, expect, test } from 'vitest';
import { db } from '../../../db/db.ts';
import type { DB } from '../../../db/generated/schema.generated.ts';
import { DATABASE_UNREACHABLE } from '../health.errors.ts';
import { createHealthRepo } from '../health.repo.ts';

describe('pingDatabase', () => {
  test('returns ok when the database answers select 1', async () => {
    const result = await createHealthRepo(db).pingDatabase();

    expect(result.isOk()).toBe(true);
  });

  test('returns DATABASE_UNREACHABLE when nothing listens on the database port', async () => {
    const closedPortDb = new Kysely<DB>({
      dialect: new PostgresDialect({ pool: new Pool({ host: '127.0.0.1', port: 1 }) }),
    });

    const result = await createHealthRepo(closedPortDb).pingDatabase();
    await closedPortDb.destroy();

    expect(result._unsafeUnwrapErr()).toEqual(DATABASE_UNREACHABLE);
  });
});

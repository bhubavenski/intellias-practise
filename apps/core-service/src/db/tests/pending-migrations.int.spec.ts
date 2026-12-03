import { checkPendingMigrations } from '@library-community/service-lib';
import type { Knex } from 'knex';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import knexConfig from '../../../knexfile.ts';

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'migrations-'));
});

afterEach(async () => {
  await rm(folder, { recursive: true });
});

/** The app's knex config, with a migrations folder that holds empty files with these names. */
async function configWithMigrationFiles(names: string[]): Promise<Knex.Config> {
  await Promise.all(names.map((name) => writeFile(join(folder, name), '')));
  return { ...knexConfig.development, migrations: { directory: folder } };
}

describe('checkPendingMigrations', () => {
  test('returns ok for a database that has run every migration', async () => {
    const result = await checkPendingMigrations(knexConfig.development);

    expect(result.isOk()).toBe(true);
  });

  test('returns PENDING_MIGRATIONS with a migration in the folder that the database has not run', async () => {
    const config = await configWithMigrationFiles([
      '20261005075638_create_user.ts',
      '20990101000000_create_book.ts',
    ]);

    const result = await checkPendingMigrations(config);

    expect(result._unsafeUnwrapErr()).toEqual({
      type: 'PENDING_MIGRATIONS',
      pending: ['20990101000000_create_book.ts'],
    });
  });

  test('returns ok when the folder lacks migrations that the database has run, as on an older branch', async () => {
    const config = await configWithMigrationFiles(['20261005075638_create_user.ts']);

    const result = await checkPendingMigrations(config);

    expect(result.isOk()).toBe(true);
  });
});

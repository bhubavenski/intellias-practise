import { findPendingMigrations } from '@library-community/service-lib';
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

describe('findPendingMigrations', () => {
  test('finds none on a database that has run every migration', async () => {
    expect(await findPendingMigrations(knexConfig.development)).toEqual([]);
  });

  test('finds a migration in the folder that the database has not run', async () => {
    const config = await configWithMigrationFiles([
      '20261005075638_create_user.ts',
      '20990101000000_create_book.ts',
    ]);

    expect(await findPendingMigrations(config)).toEqual(['20990101000000_create_book.ts']);
  });

  test('leaves out the migrations that the database has run and the folder lacks, as on an older branch', async () => {
    const config = await configWithMigrationFiles(['20261005075638_create_user.ts']);

    expect(await findPendingMigrations(config)).toEqual([]);
  });
});

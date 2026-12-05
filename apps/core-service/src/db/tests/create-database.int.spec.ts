import { createDatabaseIfMissing } from '@library-community/service-lib';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { afterEach, describe, expect, test } from 'vitest';
import { CONFIG } from '../../config.ts';

const connection = {
  host: CONFIG.DB_HOST,
  port: CONFIG.DB_PORT,
  user: CONFIG.DB_USERNAME,
  password: CONFIG.DB_PASSWORD,
};

const createdDatabases: string[] = [];

afterEach(async () => {
  const client = await connectTo('postgres');
  try {
    for (const name of createdDatabases.splice(0)) {
      await client.query(`drop database if exists ${client.escapeIdentifier(name)}`);
    }
  } finally {
    await client.end();
  }
});

async function connectTo(database: string): Promise<Client> {
  const client = new Client({ ...connection, database });
  await client.connect();
  return client;
}

/** A database name that no other test run uses, dropped after the test. */
function newDatabaseName(prefix: string): string {
  const name = `${prefix}_${randomUUID().slice(0, 8)}`;
  createdDatabases.push(name);
  return name;
}

describe('createDatabaseIfMissing', () => {
  test('creates a database that the server does not have', async () => {
    const name = newDatabaseName('create_database_test');

    await createDatabaseIfMissing({ ...connection, database: name });

    const client = await connectTo(name);
    const result = await client.query<{ name: string }>('select current_database() as name');
    await client.end();
    expect(result.rows[0]?.name).toBe(name);
  });

  test('resolves for a database that exists, which create database would reject', async () => {
    const name = newDatabaseName('create_database_test');
    await createDatabaseIfMissing({ ...connection, database: name });

    const secondCall = createDatabaseIfMissing({ ...connection, database: name });

    await expect(secondCall).resolves.toBeUndefined();
  });

  test('creates a database whose name needs quotes, such as one with a hyphen', async () => {
    const name = newDatabaseName('Create-Database-Test');

    await createDatabaseIfMissing({ ...connection, database: name });

    const client = await connectTo('postgres');
    const result = await client.query('select 1 from pg_database where datname = $1', [name]);
    await client.end();
    expect(result.rowCount).toBe(1);
  });
});

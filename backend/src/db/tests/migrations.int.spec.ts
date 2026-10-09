import { afterAll, expect, test } from 'vitest';
import { createTestKnex } from '../../../test/knex.js';
import { CONFIG } from '../../config.js';

const knex = createTestKnex(CONFIG);

afterAll(async () => {
  await knex.destroy();
});

test('the migrations run down to an empty schema and up again', async () => {
  await knex.migrate.rollback(undefined, true);
  expect(await knex.schema.hasTable('user')).toBe(false);

  await knex.migrate.latest();
  expect(await knex.schema.hasTable('user')).toBe(true);
});

test('the user table has the unique name constraint the repo errors rely on', async () => {
  const { rows } = await knex.raw<{ rows: { conname: string }[] }>(
    "select conname from pg_constraint where conname = 'user_name_key'"
  );

  expect(rows).toEqual([{ conname: 'user_name_key' }]);
});

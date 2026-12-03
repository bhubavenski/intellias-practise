import { afterAll, expect, test } from 'vitest';
import { createTestKnex } from '../../../test/knex.ts';
import { CONFIG } from '../../config.ts';

const knex = createTestKnex(CONFIG);

afterAll(async () => {
  await knex.destroy();
});

test('the migrations run down to an empty schema and up again', async () => {
  await knex.migrate.rollback(undefined, true);
  expect(await knex.schema.hasTable('image')).toBe(false);

  await knex.migrate.latest();
  expect(await knex.schema.hasTable('image')).toBe(true);
});

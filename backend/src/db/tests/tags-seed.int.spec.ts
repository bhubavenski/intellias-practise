import { afterAll, expect, test } from 'vitest';
import { createTestKnex } from '../../../test/knex.ts';
import { CONFIG } from '../../config.ts';
import { insertTags, seed, TAG_NAMES } from '../seeds/tags.ts';

const knex = createTestKnex(CONFIG);

afterAll(async () => {
  await knex.destroy();
});

async function tagNames(): Promise<string[]> {
  const rows: { name: string }[] = await knex('tag').select('name').orderBy('id');
  return rows.map((row) => row.name);
}

test('adds every tag of the seed, and keeps one row each when run again', async () => {
  await seed(knex);
  await seed(knex);

  expect(await tagNames()).toEqual(TAG_NAMES);
});

test('keeps the spelling of a tag that a user added before the seed', async () => {
  await insertTags(knex, ['software ENGINEERING']);

  await insertTags(knex, ['Software engineering', 'Testing']);

  expect(await tagNames()).toEqual(['software ENGINEERING', 'Testing']);
});

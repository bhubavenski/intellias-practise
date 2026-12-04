import { expect, test } from 'vitest';
import { db } from '../db.ts';
import { insertTags, seed, TAG_NAMES } from '../seeds/tags.ts';

async function tagNames(): Promise<string[]> {
  const rows = await db.selectFrom('tag').select('name').orderBy('id').execute();
  return rows.map((row) => row.name);
}

test('adds every tag of the seed, and keeps one row each when run again', async () => {
  await seed(db);
  await seed(db);

  expect(await tagNames()).toEqual(TAG_NAMES);
});

test('adds no tag for an empty list of names', async () => {
  await insertTags(db, []);

  expect(await tagNames()).toEqual([]);
});

test('keeps the spelling of a tag that a user added before the seed', async () => {
  await insertTags(db, ['software ENGINEERING']);

  await insertTags(db, ['Software engineering', 'Testing']);

  expect(await tagNames()).toEqual(['software ENGINEERING', 'Testing']);
});

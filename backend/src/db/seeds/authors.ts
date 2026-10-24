import fs from 'node:fs/promises';
import type { Knex } from 'knex';
import type { SeedAuthor } from '../scripts/open-library-authors.ts';

const AUTHORS_FILE = new URL('../generated/open-library-authors.generated.json', import.meta.url);

/** Keeps a query's parameters under Postgres's limit of 65,535. */
const BATCH_SIZE = 1000;

export async function seed(knex: Knex): Promise<void> {
  const authors: SeedAuthor[] = JSON.parse(await fs.readFile(AUTHORS_FILE, 'utf8'));
  await upsertAuthors(knex, authors);
}

/** Adds the authors whose key is new, and updates the name and the top work of the others. */
export async function upsertAuthors(knex: Knex, authors: SeedAuthor[]): Promise<void> {
  for (let start = 0; start < authors.length; start += BATCH_SIZE) {
    await knex('author')
      .insert(authors.slice(start, start + BATCH_SIZE))
      .onConflict('openLibraryKey')
      .merge(['name', 'topWork']);
  }
}

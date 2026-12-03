import fs from 'node:fs/promises';
import type { Kysely } from 'kysely';
import { CONFIG } from '../../config.ts';
import { createCoreServiceClient, type CoreServiceClient } from '../../features/core-service-client/index.ts';
import type { DB } from '../generated/schema.generated.ts';
import type { SeedAuthor } from '../scripts/open-library-authors.ts';

const AUTHORS_FILE = new URL('../generated/open-library-authors.generated.json', import.meta.url);

/**
 * Keeps a query's parameters under Postgres's limit of 65,535, and a request under core-service's
 * limit of 1000 authors.
 */
const BATCH_SIZE = 1000;

export async function seed(db: Kysely<DB>): Promise<void> {
  const coreServiceClient = createCoreServiceClient({
    baseUrl: CONFIG.CORE_SERVICE_URL,
    timeoutMs: CONFIG.CORE_SERVICE_TIMEOUT_MS,
  });
  const authors: SeedAuthor[] = JSON.parse(await fs.readFile(AUTHORS_FILE, 'utf8'));
  await upsertAuthors(db, coreServiceClient, authors);
}

/**
 * Adds the authors whose key is new, and updates the name and the top work of the others. Each
 * batch is then saved in core-service's copy, with the catalog's ids, which the users follow.
 */
export async function upsertAuthors(
  db: Kysely<DB>,
  coreServiceClient: Pick<CoreServiceClient, 'saveAuthorCopies'>,
  authors: SeedAuthor[]
): Promise<void> {
  for (let start = 0; start < authors.length; start += BATCH_SIZE) {
    const saved = await db
      .insertInto('author')
      .values(authors.slice(start, start + BATCH_SIZE))
      .onConflict((conflict) =>
        conflict.column('openLibraryKey').doUpdateSet((eb) => ({
          name: eb.ref('excluded.name'),
          topWork: eb.ref('excluded.topWork'),
        }))
      )
      .returning(['id', 'name', 'openLibraryKey', 'topWork'])
      .execute();

    const copied = await coreServiceClient.saveAuthorCopies(saved);
    if (copied.isErr()) {
      throw new Error(
        "Could not save the authors in core-service's copy: core-service does not answer"
      );
    }
  }
}

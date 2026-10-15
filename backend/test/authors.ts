import { db } from '../src/db/db.ts';
import type { Author } from '../src/features/author/author.schemas.ts';

let keyCount = 0;

/** Adds an author for each name to the catalog, as the seed would, with a key of its own. */
export async function insertAuthors(names: string[]): Promise<Author[]> {
  const rows = names.map((name) => {
    keyCount += 1;
    return { openLibraryKey: `OL${keyCount}A`, name, topWork: `A book by ${name}` };
  });

  return db
    .insertInto('author')
    .values(rows)
    .returning(['id', 'name', 'openLibraryKey', 'topWork'])
    .execute();
}

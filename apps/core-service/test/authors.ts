import { db } from '../src/db/db.ts';
import type { Author } from '../src/features/author/author.schemas.ts';

let keyCount = 0;


/**
 * TODO: unclear comment - which catalog? You have to explicitly tell and not imply that the user will know it. Also 'name' should be putted in '', as it is reffering to code. Better one would be  'Adds an author for each `name` in `names` to the author db catalog, as the seed would, with a key of its own.'
 *  Adds an author for each name to the catalog, as the seed would, with a key of its own. */
export async function insertAuthors(names: string[]): Promise<Author[]> {
  const rows = names.map((name) => {
    keyCount += 1;
    return { id: keyCount, openLibraryKey: `OL${keyCount}A`, name, topWork: `A book by ${name}` };
  });

  return db
    .insertInto('author')
    .values(rows)
    .returning(['id', 'name', 'openLibraryKey', 'topWork'])
    .execute();
}

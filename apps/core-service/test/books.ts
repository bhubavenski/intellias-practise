import { db } from '../src/db/db.ts';
import type { CatalogBook } from '../src/features/book/book.schemas.ts';

let keyCount = 0;
let idCount = 0;

/** A book of the catalog with a key of its own, and the given fields. */
export function makeCatalogBook(fields: Partial<CatalogBook> = {}): CatalogBook {
  keyCount += 1;
  return {
    openLibraryKey: `OL${keyCount}W`,
    title: 'Clean Code',
    authorNames: ['Robert C. Martin'],
    firstPublishYear: 2008,
    coverId: 8065615,
    area: 'architecture',
    ...fields,
  };
}

/**
 * Adds the books to core-service's copy, each with an id of its own, as catalog-service's seed
 * would, and answers their ids in their order.
 */
export async function insertBooks(books: CatalogBook[]): Promise<number[]> {
  const rows = await db
    .insertInto('book')
    .values(
      books.map((book) => {
        idCount += 1;
        return { id: idCount, ...book };
      })
    )
    .returning('id')
    .execute();
  return rows.map((row) => row.id);
}

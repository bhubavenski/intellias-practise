import type { Knex } from 'knex';
import { searchTextOf } from '../../features/book/book.schemas.ts';
import { DEMO_BOOKS } from '../demo-data/books.ts';
import { refuseInProduction } from '../demo-data/lookups.ts';

/** The books the demo posts are about, as the app stores a book the first time a post links it. */
export async function seed(knex: Knex): Promise<void> {
  refuseInProduction();

  await knex('book')
    .insert(DEMO_BOOKS.map((book) => ({ ...book, searchText: searchTextOf(book) })))
    .onConflict('openLibraryKey')
    .merge(['title', 'authorNames', 'firstPublishYear', 'coverId', 'searchText']);
}

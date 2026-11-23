import { db } from '../src/db/db.ts';
import {
  searchTextOf,
  type BookFilters,
  type CatalogBook,
  type ReviewScale,
} from '../src/features/book/book.schemas.ts';
import type { Tag } from '../src/features/tag/index.ts';

let keyCount = 0;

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

/** Adds the books to the catalog, as the seed would, and answers their ids in their order. */
export async function insertBooks(books: CatalogBook[]): Promise<number[]> {
  const rows = await db
    .insertInto('book')
    .values(books.map((book) => ({ ...book, searchText: searchTextOf(book) })))
    .returning('id')
    .execute();
  return rows.map((row) => row.id);
}

export async function insertTags(names: string[]): Promise<Tag[]> {
  return db
    .insertInto('tag')
    .values(names.map((name) => ({ name })))
    .returning(['id', 'name'])
    .execute();
}

export async function tagBook(bookId: number, tags: Tag[]): Promise<void> {
  await db
    .insertInto('book_tag_xref')
    .values(tags.map((tag) => ({ bookId, tagId: tag.id })))
    .execute();
}

/** The filters of a list that keeps every book, with the given ones. */
export function makeBookFilters(filters: Partial<BookFilters> = {}): BookFilters {
  return {
    query: undefined,
    areas: [],
    tagIds: [],
    scoreRanges: [],
    publishedFrom: undefined,
    publishedTo: undefined,
    ...filters,
  };
}

/** Adds a review of the book by the user for each scores, as the API would store it. */
export async function insertReviews(
  reviews: { userId: number; bookId: number; scores: ReviewScores; text?: string }[]
): Promise<void> {
  await db
    .insertInto('book_review')
    .values(
      reviews.map(({ userId, bookId, scores, text = '' }) => ({ userId, bookId, ...scores, text }))
    )
    .execute();
}

/** Makes the tags the user's interests, in their order. */
export async function addInterests(userId: number, tags: Tag[]): Promise<void> {
  await db
    .insertInto('user_tag_xref')
    .values(tags.map((tag, position) => ({ userId, tagId: tag.id, position })))
    .execute();
}

type ReviewScores = { overall: number } & Partial<Record<ReviewScale, number>>;

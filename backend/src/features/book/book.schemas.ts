import { z } from 'zod';
import { rowIdParamSchema } from '../../lib/row-id.ts';
import { searchQuerySchema } from '../../lib/search-query.ts';
import type { Tag } from '../tag/index.ts';

export const BOOK_AREAS = [
  'languages',
  'frontend',
  'backend',
  'mobile',
  'databases',
  'security',
  'devops',
  'architecture',
  'testing',
  'algorithms',
  'ai',
] as const;

export type BookArea = (typeof BOOK_AREAS)[number];

/** A book as the API answers it. */
export type Book = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverUrl: string | null;
  area: BookArea;
};

export type BookDetails = Book & { tags: Tag[] };

/** A book as the book table stores it. */
export type CatalogBook = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverId: number | null;
  area: BookArea;
};

/** An Open Library work's key, such as OL17618370W. */
export const bookKeySchema = z.string().regex(/^OL\d+W$/, 'Choose a book from the search.');

export const bookAreaSchema = z.enum(BOOK_AREAS);

export const bookSearchSchema = searchQuerySchema.partial({ query: true }).extend({
  area: bookAreaSchema.optional(),
  tagId: rowIdParamSchema.optional(),
});

export type BookFilters = Omit<z.output<typeof bookSearchSchema>, 'limit'>;

export function toBook({ coverId, ...book }: CatalogBook): Book {
  const coverUrl = coverId === null ? null : `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
  return { ...book, coverUrl };
}

/** The title and the authors, lowercased and with their runs of whitespace collapsed. */
export function searchTextOf({
  title,
  authorNames,
}: Pick<CatalogBook, 'title' | 'authorNames'>): string {
  return [title, ...authorNames].join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

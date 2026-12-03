import { rowIdSchema } from '@library-community/service-lib';
import { z } from 'zod';
import { BOOK_AREAS, type BookArea } from './book-area.ts';

/** An Open Library work's key, such as OL17618370W. */
export const bookKeySchema = z.string().regex(/^OL\d+W$/, 'Choose a book from the search.');

export const bookAreaSchema = z.enum(BOOK_AREAS);

/** The books that catalog-service sends for core-service's copy, with the catalog's ids. */
export const copiedBooksSchema = z.object({
  books: z
    .array(
      z.object({
        id: rowIdSchema,
        openLibraryKey: bookKeySchema,
        title: z.string().min(1),
        authorNames: z.array(z.string()),
        firstPublishYear: z.number().int().nullable(),
        coverId: z.number().int().nullable(),
        area: bookAreaSchema,
      })
    )
    .min(1)
    .max(1000),
});

export function toBook({ coverId, ...book }: CatalogBook): Book {
  const coverUrl = coverId === null ? null : `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
  return { ...book, coverUrl };
}

/** A book as the API answers it. */
export type Book = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverUrl: string | null;
  area: BookArea;
};

/** A book of the catalog with its id, as core-service's copy stores it. */
export type CopiedBook = CatalogBook & { id: number };

/** A book as catalog-service keeps it, which the copy stores with the cover's id. */
export type CatalogBook = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverId: number | null;
  area: BookArea;
};

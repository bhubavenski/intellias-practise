import { z } from 'zod';

/** A book as the API answers it. */
export type Book = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverUrl: string | null;
};

/** A book as Open Library gives it and the book table stores it. */
export type CatalogBook = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverId: number | null;
};

/** An Open Library work's key, such as OL17618370W. */
export const bookKeySchema = z.string().regex(/^OL\d+W$/, 'Choose a book from the search.');

export function toBook({ coverId, ...book }: CatalogBook): Book {
  const coverUrl = coverId === null ? null : `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
  return { ...book, coverUrl };
}

/** The title and the authors, lowercased and with their runs of whitespace collapsed. */
export function searchTextOf({ title, authorNames }: CatalogBook): string {
  return [title, ...authorNames].join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

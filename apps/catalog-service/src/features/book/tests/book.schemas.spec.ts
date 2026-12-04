import { describe, expect, test } from 'vitest';
import { toBook, type CatalogBook } from '../book.schemas.ts';

const cleanCode: CatalogBook = {
  openLibraryKey: 'OL17618370W',
  title: 'Clean Code',
  authorNames: ['Robert C. Martin'],
  firstPublishYear: 2008,
  coverId: 8065615,
  area: 'architecture',
};

describe('toBook', () => {
  test("gives a book the URL of its medium cover on Open Library's cover server", () => {
    expect(toBook(cleanCode).coverUrl).toBe('https://covers.openlibrary.org/b/id/8065615-M.jpg');
  });

  test('gives a book without a cover id no cover URL', () => {
    expect(toBook({ ...cleanCode, coverId: null }).coverUrl).toBeNull();
  });
});

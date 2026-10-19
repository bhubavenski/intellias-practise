import { describe, expect, test } from 'vitest';
import { bookRepo } from '../book.repo.ts';
import type { CatalogBook } from '../book.schemas.ts';

let keyCount = 0;

function makeBook(title: string, authorNames: string[] = []): CatalogBook {
  keyCount += 1;
  return {
    openLibraryKey: `OL${keyCount}W`,
    title,
    authorNames,
    firstPublishYear: 2008,
    coverId: 1,
  };
}

async function storeBooks(books: CatalogBook[]) {
  for (const book of books) (await bookRepo.upsert(book))._unsafeUnwrap();
}

async function searchTitles(query: string, limit = 10) {
  const found = (await bookRepo.search(query, limit))._unsafeUnwrap();
  return found.map((book) => book.title);
}

describe('upsert', () => {
  test('stores a new book, and finds its id by its key', async () => {
    const book = makeBook('Clean Code', ['Robert C. Martin']);

    const id = (await bookRepo.upsert(book))._unsafeUnwrap();

    expect((await bookRepo.findIdByKey(book.openLibraryKey))._unsafeUnwrap()).toBe(id);
  });

  test('refreshes the stored book with the same key, keeping its id', async () => {
    const book = makeBook('Clean code');
    const id = (await bookRepo.upsert(book))._unsafeUnwrap();

    const again = (await bookRepo.upsert({ ...book, title: 'Clean Code' }))._unsafeUnwrap();

    expect(again).toBe(id);
    expect(await searchTitles('clean code')).toEqual(['Clean Code']);
  });
});

describe('search', () => {
  test('finds a book by part of a word in its title', async () => {
    await storeBooks([makeBook('Clean Code'), makeBook('Refactoring')]);

    expect(await searchTitles('refact')).toEqual(['Refactoring']);
  });

  test("finds a book by its author's name", async () => {
    await storeBooks([
      makeBook('Clean Code', ['Robert C. Martin']),
      makeBook('Refactoring', ['Martin Fowler']),
    ]);

    expect(await searchTitles('fowler')).toEqual(['Refactoring']);
  });

  test('finds "Refactoring" from the misspelled "refactorng"', async () => {
    await storeBooks([makeBook('Refactoring'), makeBook('Clean Code')]);

    expect(await searchTitles('refactorng')).toEqual(['Refactoring']);
  });

  test('orders the exact title, then titles starting with the query, then the rest', async () => {
    await storeBooks([
      makeBook('The Clean Coder'),
      makeBook('Clean Code in Python'),
      makeBook('Clean Code'),
    ]);

    expect(await searchTitles('clean code')).toEqual([
      'Clean Code',
      'Clean Code in Python',
      'The Clean Coder',
    ]);
  });

  test('returns at most `limit` books', async () => {
    await storeBooks([
      makeBook('Clean Code'),
      makeBook('Clean Architecture'),
      makeBook('Clean Agile'),
    ]);

    expect(await searchTitles('clean', 2)).toHaveLength(2);
  });

  test('matches % and _ in the query as themselves', async () => {
    await storeBooks([makeBook('100% Rust'), makeBook('1000 Rust'), makeBook('snake_case')]);

    expect(await searchTitles('0%')).toEqual(['100% Rust']);
  });
});

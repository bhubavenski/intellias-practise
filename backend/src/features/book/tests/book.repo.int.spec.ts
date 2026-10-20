import { describe, expect, test } from 'vitest';
import { insertBooks, insertTags, makeCatalogBook, tagBook } from '../../../../test/books.ts';
import { bookRepo } from '../book.repo.ts';
import type { BookFilters, CatalogBook } from '../book.schemas.ts';

function makeBook(title: string, authorNames: string[] = []): CatalogBook {
  return makeCatalogBook({ title, authorNames });
}

async function searchTitles(filters: BookFilters, limit = 10) {
  const found = (await bookRepo.search(filters, limit))._unsafeUnwrap();
  return found.map((book) => book.title);
}

describe('search', () => {
  test('finds a book by part of a word in its title', async () => {
    await insertBooks([makeBook('Clean Code'), makeBook('Refactoring')]);

    expect(await searchTitles({ query: 'refact' })).toEqual(['Refactoring']);
  });

  test("finds a book by its author's name", async () => {
    await insertBooks([
      makeBook('Clean Code', ['Robert C. Martin']),
      makeBook('Refactoring', ['Martin Fowler']),
    ]);

    expect(await searchTitles({ query: 'fowler' })).toEqual(['Refactoring']);
  });

  test('finds "Refactoring" from the misspelled "refactorng"', async () => {
    await insertBooks([makeBook('Refactoring'), makeBook('Clean Code')]);

    expect(await searchTitles({ query: 'refactorng' })).toEqual(['Refactoring']);
  });

  test('orders the exact title, then titles starting with the query, then the rest', async () => {
    await insertBooks([
      makeBook('The Clean Coder'),
      makeBook('Clean Code in Python'),
      makeBook('Clean Code'),
    ]);

    expect(await searchTitles({ query: 'clean code' })).toEqual([
      'Clean Code',
      'Clean Code in Python',
      'The Clean Coder',
    ]);
  });

  test('returns at most `limit` books', async () => {
    await insertBooks([
      makeBook('Clean Code'),
      makeBook('Clean Architecture'),
      makeBook('Clean Agile'),
    ]);

    expect(await searchTitles({ query: 'clean' }, 2)).toHaveLength(2);
  });

  test('matches % and _ in the query as themselves', async () => {
    await insertBooks([makeBook('100% Rust'), makeBook('1000 Rust'), makeBook('snake_case')]);

    expect(await searchTitles({ query: '0%' })).toEqual(['100% Rust']);
  });

  test('finds the books of an area, by title, without a query', async () => {
    await insertBooks([
      makeCatalogBook({ title: 'Learning React', area: 'frontend' }),
      makeCatalogBook({ title: 'Clean Code', area: 'architecture' }),
      makeCatalogBook({ title: 'CSS Secrets', area: 'frontend' }),
    ]);

    expect(await searchTitles({ area: 'frontend' })).toEqual(['CSS Secrets', 'Learning React']);
  });

  test('finds the books with a tag', async () => {
    const [learningReact, fullStack] = await insertBooks([
      makeBook('Learning React'),
      makeBook('Full-Stack React Projects'),
      makeBook('Learning Angular'),
    ]);
    const [react, mongoDb] = await insertTags(['React', 'MongoDB']);
    await tagBook(learningReact!, [react!]);
    await tagBook(fullStack!, [react!, mongoDb!]);

    expect(await searchTitles({ tagId: react!.id })).toEqual([
      'Full-Stack React Projects',
      'Learning React',
    ]);
  });

  test('finds only the books that match the query, the area and the tag together', async () => {
    const [frontendReact, backendReact] = await insertBooks([
      makeCatalogBook({ title: 'Learning React', area: 'frontend' }),
      makeCatalogBook({ title: 'React and Node', area: 'backend' }),
      makeCatalogBook({ title: 'React Hooks', area: 'frontend' }),
    ]);
    const [react] = await insertTags(['React']);
    await tagBook(frontendReact!, [react!]);
    await tagBook(backendReact!, [react!]);

    expect(await searchTitles({ query: 'react', area: 'frontend', tagId: react!.id })).toEqual([
      'Learning React',
    ]);
  });
});

describe('findByKey', () => {
  test('answers the book with its id', async () => {
    const book = makeCatalogBook();
    const [id] = await insertBooks([book]);

    expect((await bookRepo.findByKey(book.openLibraryKey))._unsafeUnwrap()).toEqual({
      id,
      ...book,
    });
  });

  test('answers undefined for a key the catalog has no book for', async () => {
    expect((await bookRepo.findByKey('OL1W'))._unsafeUnwrap()).toBeUndefined();
  });
});

describe('findTags', () => {
  test("answers the book's tags by name, without the other books' tags", async () => {
    const [cleanCode, refactoring] = await insertBooks([
      makeBook('Clean Code'),
      makeBook('Refactoring'),
    ]);
    const [testing, cleanCodeTag, java] = await insertTags(['Testing', 'clean code', 'Java']);
    await tagBook(cleanCode!, [testing!, cleanCodeTag!]);
    await tagBook(refactoring!, [java!]);

    expect((await bookRepo.findTags(cleanCode!))._unsafeUnwrap()).toEqual([cleanCodeTag, testing]);
  });
});

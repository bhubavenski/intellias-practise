import { describe, expect, test } from 'vitest';
import { insertAuthors } from '../../../../test/authors.ts';
import type { Author } from '../author.schemas.ts';
import { authorRepo } from '../../../../test/repos.ts';

async function searchNames(query: string, limit = 10) {
  const found = (await authorRepo.search(query, limit))._unsafeUnwrap();
  return found.map((author) => author.name);
}

describe('search', () => {
  test('finds an author by part of a word in their name, in any case', async () => {
    await insertAuthors(['Robert C. Martin', 'Martin Fowler', 'Eric Evans']);

    expect(await searchNames('fowl')).toEqual(['Martin Fowler']);
  });

  test('finds "Fyodor Dostoevsky" from the misspelled "dostoyevsky"', async () => {
    await insertAuthors(['Fyodor Dostoevsky', 'Leo Tolstoy']);

    expect(await searchNames('dostoyevsky')).toEqual(['Fyodor Dostoevsky']);
  });

  test('finds an author by a name in Cyrillic', async () => {
    await insertAuthors(['Иван Вазов', 'Елин Пелин']);

    expect(await searchNames('вазов')).toEqual(['Иван Вазов']);
  });

  test('orders the exact match, then names starting with the query, then the rest', async () => {
    await insertAuthors(['Robert C. Martin', 'Martin Fowler', 'Martin']);

    expect(await searchNames('martin')).toEqual(['Martin', 'Martin Fowler', 'Robert C. Martin']);
  });

  test('returns every field of the authors found', async () => {
    const [evans] = await insertAuthors(['Eric Evans']);

    const found = (await authorRepo.search('evans', 10))._unsafeUnwrap();

    expect(found).toEqual([evans]);
  });

  test('returns at most `limit` authors', async () => {
    await insertAuthors(['Martin', 'Martin Fowler', 'Robert C. Martin']);

    expect(await searchNames('martin', 2)).toEqual(['Martin', 'Martin Fowler']);
  });

  test('matches % and _ in the query as themselves', async () => {
    await insertAuthors(['100% Press', '1000 Press', 'snake_case', 'Excel']);

    expect(await searchNames('0%')).toEqual(['100% Press']);
    expect(await searchNames('e_c')).toEqual(['snake_case']);
  });
});

describe('findByKey', () => {
  test('returns the author with the key, and undefined for a key that no author has', async () => {
    const [evans] = (await insertAuthors(['Eric Evans', 'Kent Beck'])) as [Author, Author];

    expect((await authorRepo.findByKey(evans.openLibraryKey))._unsafeUnwrap()).toEqual(evans);
    expect((await authorRepo.findByKey('OL999999A'))._unsafeUnwrap()).toBeUndefined();
  });
});

import { beforeEach, describe, expect, test } from 'vitest';
import {
  insertBooks,
  insertReviews,
  insertTags,
  makeBookFilters,
  makeCatalogBook,
  tagBook,
} from '../../../../test/books.ts';
import { bookRepo } from '../../../../test/repos.ts';
import { insertUserCopy } from '../../../../test/users.ts';
import type { BookFilters, BookOrder, CatalogBook } from '../book.schemas.ts';

let readerIds: number[];

beforeEach(async () => {
  readerIds = [];
  for (let reader = 1; reader <= 10; reader += 1) {
    await insertUserCopy({ id: reader, name: `reader${reader}`, avatar: null });
    readerIds.push(reader);
  }
});

function makeBook(title: string, authorNames: string[] = []): CatalogBook {
  return makeCatalogBook({ title, authorNames });
}

async function searchTitles(
  filters: Partial<BookFilters>,
  order: BookOrder = 'relevance',
  limit = 10,
  offset = 0
) {
  const found = await bookRepo.search(makeBookFilters(filters), order, limit, offset);
  return found._unsafeUnwrap().books.map((book) => book.title);
}

/** One review by each of the first readers, with these overall scores. */
async function reviewOverall(bookId: number, scores: number[]) {
  await insertReviews(
    scores.map((overall, reader) => ({ userId: readerIds[reader]!, bookId, scores: { overall } }))
  );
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

  test('matches % and _ in the query as themselves', async () => {
    await insertBooks([makeBook('100% Rust'), makeBook('1000 Rust'), makeBook('snake_case')]);

    expect(await searchTitles({ query: '0%' })).toEqual(['100% Rust']);
  });

  test('keeps the books of any of the areas', async () => {
    await insertBooks([
      makeCatalogBook({ title: 'Learning React', area: 'frontend' }),
      makeCatalogBook({ title: 'Clean Code', area: 'architecture' }),
      makeCatalogBook({ title: 'Flutter Apprentice', area: 'mobile' }),
    ]);

    expect(await searchTitles({ areas: ['frontend', 'mobile'] }, 'title')).toEqual([
      'Flutter Apprentice',
      'Learning React',
    ]);
  });

  test('keeps the books that have every one of the tags', async () => {
    const [reactOnly, reactAndTypeScript] = await insertBooks([
      makeBook('Learning React'),
      makeBook('Full-Stack React, TypeScript, and Node'),
    ]);
    const [react, typeScript] = await insertTags(['React', 'TypeScript']);
    await tagBook(reactOnly!, [react!]);
    await tagBook(reactAndTypeScript!, [react!, typeScript!]);

    expect(await searchTitles({ tagIds: [react!.id, typeScript!.id] })).toEqual([
      'Full-Stack React, TypeScript, and Node',
    ]);
  });

  test("keeps the books whose average score on a scale is in the range, without unscored books", async () => {
    const [easy, hard] = await insertBooks([
      makeBook('Head First Java'),
      makeBook('The Art of Computer Programming'),
      makeBook('Unreviewed'),
    ]);
    await insertReviews([
      { userId: readerIds[0]!, bookId: easy!, scores: { overall: 4, difficulty: 1 } },
      { userId: readerIds[1]!, bookId: easy!, scores: { overall: 4, difficulty: 2 } },
      { userId: readerIds[0]!, bookId: hard!, scores: { overall: 5, difficulty: 5 } },
    ]);

    const difficultyUpTo2 = { scale: 'difficulty' as const, min: undefined, max: 2 };

    expect(await searchTitles({ scoreRanges: [difficultyUpTo2] })).toEqual(['Head First Java']);
  });

  test("keeps the books whose average on each chosen scale is between the range's min and max", async () => {
    const [cleanCode, artOfProgramming, headFirstJava, sicp] = await insertBooks([
      makeBook('Clean Code'),
      makeBook('The Art of Computer Programming'),
      makeBook('Head First Java'),
      makeBook('Structure and Interpretation of Computer Programs'),
    ]);
    await insertReviews([
      {
        userId: readerIds[0]!,
        bookId: cleanCode!,
        scores: { overall: 4, depth: 4, difficulty: 2 },
      },
      {
        userId: readerIds[0]!,
        bookId: artOfProgramming!,
        scores: { overall: 5, depth: 5, difficulty: 2 },
      },
      {
        userId: readerIds[0]!,
        bookId: headFirstJava!,
        scores: { overall: 4, depth: 2, difficulty: 1 },
      },
      { userId: readerIds[0]!, bookId: sicp!, scores: { overall: 5, depth: 4, difficulty: 5 } },
    ]);

    const depthFrom3To4 = { scale: 'depth' as const, min: 3, max: 4 };
    const difficultyUpTo3 = { scale: 'difficulty' as const, min: undefined, max: 3 };

    expect(await searchTitles({ scoreRanges: [depthFrom3To4, difficultyUpTo3] })).toEqual([
      'Clean Code',
    ]);
  });

  test('keeps the books first published between the two years, without books without a year', async () => {
    await insertBooks([
      makeCatalogBook({ title: 'The Mythical Man-Month', firstPublishYear: 1975 }),
      makeCatalogBook({ title: 'Clean Code', firstPublishYear: 2008 }),
      makeCatalogBook({ title: 'Unknown year', firstPublishYear: null }),
    ]);

    expect(await searchTitles({ publishedFrom: 2000, publishedTo: 2010 })).toEqual(['Clean Code']);
  });

  test('answers a page of `limit` books after `offset`, and how many match in all', async () => {
    await insertBooks(['A', 'B', 'C', 'D', 'E'].map((title) => makeBook(title)));

    const found = (await bookRepo.search(makeBookFilters(), 'title', 2, 2))._unsafeUnwrap();

    expect(found.books.map((book) => book.title)).toEqual(['C', 'D']);
    expect(found.total).toBe(5);
  });

  test('puts a book with ten reviews of 4.6 on average above a book with one review of 5', async () => {
    const [single, many, poor] = await insertBooks([
      makeBook('One review of 5'),
      makeBook('Ten reviews of 4.6'),
      makeBook('Five reviews of 1'),
    ]);
    await reviewOverall(single!, [5]);
    await reviewOverall(many!, [5, 5, 5, 5, 5, 5, 4, 4, 4, 4]);
    await reviewOverall(poor!, [1, 1, 1, 1, 1]);

    expect(await searchTitles({}, 'rating')).toEqual([
      'Ten reviews of 4.6',
      'One review of 5',
      'Five reviews of 1',
    ]);
  });

  test('puts the books without reviews after a reviewed book of 1, by title', async () => {
    const [poor] = await insertBooks([makeBook('Reviewed 1'), makeBook('B'), makeBook('A')]);
    await reviewOverall(poor!, [1]);

    expect(await searchTitles({}, 'rating')).toEqual(['Reviewed 1', 'A', 'B']);
  });

  test("answers each book's average overall score and its number of reviews", async () => {
    const [bookId] = await insertBooks([makeBook('Clean Code')]);
    await reviewOverall(bookId!, [5, 4]);

    const [book] = (await bookRepo.search(makeBookFilters(), 'title', 10, 0))._unsafeUnwrap().books;

    expect(book).toMatchObject({ overallAverage: 4.5, reviewCount: 2 });
  });

  test('orders by the number of reviews for `reviews`', async () => {
    const [one, two] = await insertBooks([makeBook('One review'), makeBook('Two reviews')]);
    await reviewOverall(one!, [5]);
    await reviewOverall(two!, [3, 3]);

    expect(await searchTitles({}, 'reviews')).toEqual(['Two reviews', 'One review']);
  });

  test('orders by the latest first publication for `newest`, the books without a year last', async () => {
    await insertBooks([
      makeCatalogBook({ title: 'Unknown year', firstPublishYear: null }),
      makeCatalogBook({ title: 'The Mythical Man-Month', firstPublishYear: 1975 }),
      makeCatalogBook({ title: 'Clean Code', firstPublishYear: 2008 }),
    ]);

    expect(await searchTitles({}, 'newest')).toEqual([
      'Clean Code',
      'The Mythical Man-Month',
      'Unknown year',
    ]);
  });
});

describe('count', () => {
  test('counts the books of every area, leaving the area filter out', async () => {
    await insertBooks([
      makeCatalogBook({ area: 'frontend' }),
      makeCatalogBook({ area: 'frontend' }),
      makeCatalogBook({ area: 'mobile' }),
    ]);

    const counts = (await bookRepo.count(makeBookFilters({ areas: ['mobile'] })))._unsafeUnwrap();

    expect(counts.areas).toHaveLength(11);
    expect(counts.areas).toContainEqual(
      expect.objectContaining({ area: 'frontend', bookCount: 2 })
    );
    expect(counts.areas).toContainEqual(expect.objectContaining({ area: 'mobile', bookCount: 1 }));
    expect(counts.areas).toContainEqual({ area: 'security', bookCount: 0, topBook: null });
  });

  test("answers each area's best rated book that matches the other filters, or null", async () => {
    const [good, better, other] = await insertBooks([
      makeCatalogBook({ title: 'Good', area: 'frontend', firstPublishYear: 2020 }),
      makeCatalogBook({ title: 'Better', area: 'frontend', firstPublishYear: 2020 }),
      makeCatalogBook({ title: 'Too old', area: 'frontend', firstPublishYear: 1990 }),
    ]);
    await reviewOverall(good!, [3]);
    await reviewOverall(better!, [5]);
    await reviewOverall(other!, [5, 5]);

    const filters = makeBookFilters({ areas: ['mobile'], publishedFrom: 2000 });
    const { areas } = (await bookRepo.count(filters))._unsafeUnwrap();

    const titleOfTopBook = (area: string) => areas.find((row) => row.area === area)?.topBook?.title;
    expect(titleOfTopBook('frontend')).toBe('Better');
    expect(areas.find((row) => row.area === 'mobile')?.topBook).toBeNull();
  });

  test('counts the books that match every filter and have the tag, the most first', async () => {
    const [frontendReact, frontendBoth, backendReact] = await insertBooks([
      makeCatalogBook({ area: 'frontend' }),
      makeCatalogBook({ area: 'frontend' }),
      makeCatalogBook({ area: 'backend' }),
    ]);
    const [react, typeScript] = await insertTags(['React', 'TypeScript']);
    await tagBook(frontendReact!, [react!]);
    await tagBook(frontendBoth!, [react!, typeScript!]);
    await tagBook(backendReact!, [react!]);

    const counts = (await bookRepo.count(makeBookFilters({ areas: ['frontend'] })))._unsafeUnwrap();

    expect(counts.tags).toEqual([
      { tag: react, bookCount: 2 },
      { tag: typeScript, bookCount: 1 },
    ]);
  });
});

describe('findRatingSummary', () => {
  test('answers the average and the number of scores on each scale', async () => {
    const [bookId] = await insertBooks([makeBook('Clean Code')]);
    await insertReviews([
      { userId: readerIds[0]!, bookId: bookId!, scores: { overall: 5, difficulty: 2 } },
      { userId: readerIds[1]!, bookId: bookId!, scores: { overall: 4 } },
    ]);

    const summary = (await bookRepo.findRatingSummary(bookId!))._unsafeUnwrap();

    expect(summary).toEqual({
      overall: { average: 4.5, count: 2 },
      difficulty: { average: 2, count: 1 },
      depth: { average: null, count: 0 },
      relevance: { average: null, count: 0 },
      applicability: { average: null, count: 0 },
      timeliness: { average: null, count: 0 },
    });
  });
});

describe('recommend', () => {
  test("puts the books with the most of the user's interests first, without the reviewed ones", async () => {
    const [both, one, , reviewed] = await insertBooks([
      makeBook('React and TypeScript'),
      makeBook('React'),
      makeBook('Clean Code'),
      makeBook('Reviewed React'),
    ]);
    const [react, typeScript] = await insertTags(['React', 'TypeScript']);
    await tagBook(both!, [react!, typeScript!]);
    await tagBook(one!, [react!]);
    await tagBook(reviewed!, [react!, typeScript!]);
    const userId = readerIds[0]!;
    await insertReviews([{ userId, bookId: reviewed!, scores: { overall: 5 } }]);

    const interestTagIds = [react!.id, typeScript!.id];

    const books = (await bookRepo.recommend(userId, interestTagIds, 10))._unsafeUnwrap();

    expect(books.map((book) => book.title)).toEqual([
      'React and TypeScript',
      'React',
      'Clean Code',
    ]);
  });
});

describe('findTagsAmongInterests', () => {
  test("answers each book's tags that are among the interests, by name", async () => {
    const [bookId] = await insertBooks([makeBook('Full-Stack React')]);
    const [typeScript, react, node] = await insertTags(['TypeScript', 'React', 'Node.js']);
    await tagBook(bookId!, [typeScript!, react!, node!]);
    const interestTagIds = [typeScript!.id, react!.id];

    const tags = (
      await bookRepo.findTagsAmongInterests(interestTagIds, [bookId!])
    )._unsafeUnwrap();

    expect(tags.get(bookId!)).toEqual([react, typeScript]);
  });

  test('answers no tags when there are no interests', async () => {
    const [bookId] = await insertBooks([makeBook('Full-Stack React')]);
    await tagBook(bookId!, await insertTags(['React']));

    const tags = (await bookRepo.findTagsAmongInterests([], [bookId!]))._unsafeUnwrap();

    expect(tags.size).toBe(0);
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

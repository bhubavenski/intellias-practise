import { describe, expect, test } from 'vitest';
import {
  collectBooks,
  searchPageSchema,
  type CollectOptions,
  type SearchWork,
  type Topic,
} from '../scripts/open-library-books.ts';

const python: Topic = { tagName: 'Python', area: 'languages', query: 'title:python' };
const dataScience: Topic = { tagName: 'Data science', area: 'ai', query: 'title:"data science"' };
const machineLearning: Topic = {
  tagName: 'Machine learning',
  area: 'ai',
  query: 'subject:"machine learning"',
};

const options: CollectOptions = { minReaders: 3, excludedKeys: new Set() };

function makeWork(key: string, title: string, readers = 10): SearchWork {
  return {
    key,
    title,
    author_name: ['Wes McKinney'],
    first_publish_year: 2012,
    cover_i: 1,
    readinglog_count: readers,
  };
}

describe('searchPageSchema', () => {
  test("keeps a work's key from its path", () => {
    const page = searchPageSchema.parse({
      docs: [{ key: '/works/OL17618370W', title: 'Clean Code', readinglog_count: 120 }],
    });

    expect(page.docs.map((work) => work.key)).toEqual(['OL17618370W']);
  });

  test('leaves out a document whose path is not a work', () => {
    const page = searchPageSchema.parse({
      docs: [
        { key: '/works/OL17618370W', title: 'Clean Code' },
        { key: '/books/OL7353617M', title: 'Clean Code' },
      ],
    });

    expect(page.docs).toHaveLength(1);
  });

  test('counts no readers for a work that Open Library gives no count for', () => {
    const page = searchPageSchema.parse({ docs: [{ key: '/works/OL1W', title: 'Clean Code' }] });

    expect(page.docs[0]?.readinglog_count).toBe(0);
  });
});

describe('collectBooks', () => {
  test('keeps no year and no cover for a work that Open Library gives neither for', () => {
    const work: SearchWork = { key: 'OL1W', title: 'Pandas', author_name: [], readinglog_count: 10 };

    const [book] = collectBooks([{ topic: python, works: [work] }], options);

    expect(book).toMatchObject({ firstPublishYear: null, coverId: null });
  });

  test('keeps a work that two topics found once, with the tags of both', () => {
    const books = collectBooks(
      [
        { topic: python, works: [makeWork('OL1W', 'Python for Data Analysis')] },
        { topic: dataScience, works: [makeWork('OL1W', 'Python for Data Analysis')] },
      ],
      options
    );

    expect(books.map((book) => book.tagNames)).toEqual([['Data science', 'Python']]);
  });

  test('gives a work the area that most of the topics that found it are in', () => {
    const books = collectBooks(
      [
        { topic: python, works: [makeWork('OL1W', 'Python for Data Analysis')] },
        {
          topic: dataScience,
          works: [makeWork('OL2W', 'Pandas'), makeWork('OL1W', 'Python for Data Analysis')],
        },
        {
          topic: machineLearning,
          works: [makeWork('OL3W', 'Deep Learning'), makeWork('OL1W', 'Python for Data Analysis')],
        },
      ],
      options
    );

    expect(books.find((book) => book.openLibraryKey === 'OL1W')?.area).toBe('ai');
  });

  test('gives a work found as often in two areas the area where it ranks highest', () => {
    const books = collectBooks(
      [
        {
          topic: python,
          works: [
            makeWork('OL2W', 'Learning Python'),
            makeWork('OL1W', 'Python for Data Analysis'),
          ],
        },
        { topic: dataScience, works: [makeWork('OL1W', 'Python for Data Analysis')] },
      ],
      options
    );

    expect(books.find((book) => book.openLibraryKey === 'OL1W')?.area).toBe('ai');
  });

  test('leaves out a work with fewer readers than `minReaders`', () => {
    const books = collectBooks(
      [{ topic: python, works: [makeWork('OL1W', 'Learning Python', 2)] }],
      options
    );

    expect(books).toEqual([]);
  });

  test('leaves out a work whose key is excluded', () => {
    const books = collectBooks([{ topic: python, works: [makeWork('OL1W', 'Monty Python')] }], {
      ...options,
      excludedKeys: new Set(['OL1W']),
    });

    expect(books).toEqual([]);
  });

  test('sorts the books by key, whatever the order of the works', () => {
    const books = collectBooks(
      [{ topic: python, works: [makeWork('OL9W', 'Fluent Python'), makeWork('OL10W', 'Python')] }],
      options
    );

    expect(books.map((book) => book.openLibraryKey)).toEqual(['OL10W', 'OL9W']);
  });

  test('turns a work into a row of the book table with its tag names, its title cleaned', () => {
    const books = collectBooks(
      [{ topic: python, works: [makeWork('OL1W', ' Python  for Data Analysis ')] }],
      options
    );

    expect(books).toEqual([
      {
        openLibraryKey: 'OL1W',
        title: 'Python for Data Analysis',
        authorNames: ['Wes McKinney'],
        firstPublishYear: 2012,
        coverId: 1,
        area: 'languages',
        tagNames: ['Python'],
      },
    ]);
  });
});

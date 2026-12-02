import { describe, expect, test } from 'vitest';
import { collectAuthors, subjectPageSchema, type SubjectWork } from '../scripts/open-library-authors.ts';

function makeWork(title: string, editions: number, authors: [key: string, name: string][]) {
  const work: SubjectWork = {
    title,
    edition_count: editions,
    authors: authors.map(([key, name]) => ({ key, name })),
  };
  return work;
}

describe('subjectPageSchema', () => {
  test("keeps an author's key from their path", () => {
    const page = subjectPageSchema.parse({
      works: [
        {
          title: 'Clean Code',
          edition_count: 27,
          authors: [{ key: '/authors/OL2653686A', name: 'Robert C. Martin' }],
          cover_id: 1,
        },
      ],
    });

    expect(page.works[0]?.authors).toEqual([{ key: 'OL2653686A', name: 'Robert C. Martin' }]);
  });

  test("rejects a page with an author's path that isn't /authors/<key>", () => {
    const parsed = subjectPageSchema.safeParse({
      works: [{ title: 'Clean Code', edition_count: 27, authors: [{ key: 'OL1A', name: 'A' }] }],
    });

    expect(parsed.success).toBe(false);
  });
});

describe('collectAuthors', () => {
  test('keeps an author once, with the title of their work with the most editions', () => {
    const authors = collectAuthors([
      makeWork('The Clean Coder', 12, [['OL1A', 'Robert C. Martin']]),
      makeWork('Clean Code', 27, [['OL1A', 'Robert C. Martin']]),
      makeWork('Clean Architecture', 9, [['OL1A', 'Robert C. Martin']]),
    ]);

    expect(authors).toEqual([
      { openLibraryKey: 'OL1A', name: 'Robert C. Martin', topWork: 'Clean Code' },
    ]);
  });

  test('keeps every author of a work with several', () => {
    const authors = collectAuthors([
      makeWork('Design Patterns', 40, [
        ['OL1A', 'Erich Gamma'],
        ['OL2A', 'Richard Helm'],
      ]),
    ]);

    expect(authors.map((author) => author.name)).toEqual(['Erich Gamma', 'Richard Helm']);
  });

  test('sorts the authors by key, whatever the order of the works', () => {
    const authors = collectAuthors([
      makeWork('Refactoring', 30, [['OL9A', 'Martin Fowler']]),
      makeWork('Domain-Driven Design', 20, [['OL10A', 'Eric Evans']]),
    ]);

    expect(authors.map((author) => author.openLibraryKey)).toEqual(['OL10A', 'OL9A']);
  });

  test('trims a name and collapses its runs of whitespace', () => {
    const authors = collectAuthors([makeWork('Refactoring', 30, [['OL1A', ' Martin   Fowler ']])]);

    expect(authors[0]?.name).toBe('Martin Fowler');
  });

  test('leaves out an author whose name is empty', () => {
    const authors = collectAuthors([makeWork('Anonymous notes', 3, [['OL1A', '  ']])]);

    expect(authors).toEqual([]);
  });
});

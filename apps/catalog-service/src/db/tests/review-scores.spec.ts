import { describe, expect, test } from 'vitest';
import { makeDemoScores, stableFraction } from '../demo-data/review-scores.ts';

const cleanCode = { openLibraryKey: 'OL17618370W', firstPublishYear: 2008 };

describe('stableFraction', () => {
  test('answers the same number from 0 to 1 for the same words', () => {
    const first = stableFraction('ivan', 'OL17618370W');

    expect(stableFraction('ivan', 'OL17618370W')).toBe(first);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(1);
  });

  test('answers another number for other words', () => {
    expect(stableFraction('ivan', 'OL17618370W')).not.toBe(stableFraction('maria', 'OL17618370W'));
  });
});

describe('makeDemoScores', () => {
  test("gives the same scores for the same reader and book, every one from 1 to 5", () => {
    const scores = makeDemoScores('ivan', cleanCode);

    expect(makeDemoScores('ivan', cleanCode)).toEqual(scores);
    for (const score of Object.values(scores)) {
      expect(score).toBeGreaterThanOrEqual(1);
      expect(score).toBeLessThanOrEqual(5);
    }
  });

  test('scores the timeliness of a book from 2018 on as 5, and of one before 1990 as 1', () => {
    const readers = Array.from({ length: 40 }, (_, reader) => `reader${reader}`);

    const newBook = readers.map((reader) =>
      makeDemoScores(reader, { openLibraryKey: 'OL1W', firstPublishYear: 2020 })
    );
    const oldBook = readers.map((reader) =>
      makeDemoScores(reader, { openLibraryKey: 'OL1W', firstPublishYear: 1975 })
    );

    expect(new Set(newBook.flatMap((scores) => scores.timeliness ?? []))).toEqual(new Set([5]));
    expect(new Set(oldBook.flatMap((scores) => scores.timeliness ?? []))).toEqual(new Set([1]));
  });

  test('leaves the timeliness out for a book without a year', () => {
    const scores = makeDemoScores('ivan', { openLibraryKey: 'OL1W', firstPublishYear: null });

    expect(scores.timeliness).toBeUndefined();
  });
});

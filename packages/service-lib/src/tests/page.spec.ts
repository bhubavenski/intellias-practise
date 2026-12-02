import { describe, expect, test } from 'vitest';
import { toOffsetPage, toPage } from '../page.ts';

const rows = [{ id: 30 }, { id: 20 }, { id: 10 }];

describe('toPage', () => {
  test('keeps `limit` rows, and the last one’s id as next, when a row more was found', () => {
    expect(toPage(rows, 2)).toEqual({ items: [{ id: 30 }, { id: 20 }], next: 20 });
  });

  test('gives next null on the last page', () => {
    expect(toPage(rows, 3)).toEqual({ items: rows, next: null });
  });

  test('gives next null for no rows', () => {
    expect(toPage([], 20)).toEqual({ items: [], next: null });
  });
});

describe('toOffsetPage', () => {
  test('keeps `limit` rows, and the offset after them as next, when a row more was found', () => {
    expect(toOffsetPage(rows, 40, 2)).toEqual({ items: [{ id: 30 }, { id: 20 }], nextOffset: 42 });
  });

  test('gives nextOffset null on the last page', () => {
    expect(toOffsetPage(rows, 40, 3)).toEqual({ items: rows, nextOffset: null });
  });

  test('gives nextOffset null for no rows', () => {
    expect(toOffsetPage([], 0, 20)).toEqual({ items: [], nextOffset: null });
  });
});

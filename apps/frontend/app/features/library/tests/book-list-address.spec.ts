import { describe, expect, test } from 'vitest';
import {
  bookListPath,
  readBookListAddress,
  toCountParams,
  toListParams,
} from '../book-list-address';

function read(search: string) {
  return readBookListAddress(new URLSearchParams(search));
}

describe('readBookListAddress', () => {
  test('reads the search, the tags, the filters, the order and the page', () => {
    const address = read('query=clean&area=mobile&tagId=4&tagId=9&rating=4&sort=newest&page=3');

    expect(address).toEqual({
      query: 'clean',
      area: 'mobile',
      tagIds: [4, 9],
      sort: 'newest',
      filters: { rating: '4' },
      page: 3,
    });
  });

  test("leaves out an area, an order, a filter's choice and a tag that the list doesn't have", () => {
    const address = read('area=cooking&sort=popular&difficulty=extreme&tagId=react&page=0');

    expect(address).toEqual({
      query: '',
      area: undefined,
      tagIds: [],
      sort: undefined,
      filters: {},
      page: 1,
    });
  });
});

describe('toListParams', () => {
  test("turns each filter's choice into the API's parameters, and the page into an offset", () => {
    const params = toListParams(read('difficulty=medium&published=before-2000&page=2'));

    expect(params).toEqual({
      difficultyMin: 2,
      difficultyMax: 3.5,
      publishedTo: 1999,
      limit: 20,
      offset: 20,
    });
  });
});

describe('toCountParams', () => {
  test('leaves out a query under 2 characters, which the API refuses', () => {
    expect(toCountParams(read('query=c&area=ai'))).toEqual({ area: ['ai'] });
  });
});

describe('bookListPath', () => {
  test('is /books without filters, and has only the given ones', () => {
    expect(bookListPath()).toBe('/books');
    expect(bookListPath({ area: 'frontend' })).toBe('/books?area=frontend');
  });
});

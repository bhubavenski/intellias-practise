import { describe, expect, test } from 'vitest';
import { searchQuerySchema } from '../search-query.ts';

describe('searchQuerySchema', () => {
  test(
    'trims and lowercases the query, collapses its runs of whitespace, and limits it to 10 by default',
    () => {
      expect(searchQuerySchema.parse({ query: '  Software   ARCHITEC ' })).toEqual({
        query: 'software architec',
        limit: 10,
      });
    }
  );

  test('takes the limit from the query string', () => {
    expect(searchQuerySchema.parse({ query: 'law', limit: '20' }).limit).toBe(20);
  });

  test.each([
    { params: {}, why: 'without a query' },
    { params: { query: ' a ' }, why: 'with a query under 2 characters once trimmed' },
    { params: { query: 'a'.repeat(101) }, why: 'with a query over 100 characters' },
    { params: { query: ['law', 'ethics'] }, why: 'with two queries' },
    { params: { query: 'law', limit: '0' }, why: 'with a limit under 1' },
    { params: { query: 'law', limit: '21' }, why: 'with a limit over 20' },
    { params: { query: 'law', limit: 'ten' }, why: 'with a limit that is not a number' },
    { params: { query: 'law', limit: '2.5' }, why: 'with a limit that is not an integer' },
  ])('rejects a search $why', ({ params }) => {
    expect(searchQuerySchema.safeParse(params).success).toBe(false);
  });
});

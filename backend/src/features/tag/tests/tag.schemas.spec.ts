import { describe, expect, test } from 'vitest';
import { tagNameSchema, tagSearchSchema } from '../tag.schemas.ts';

describe('tagNameSchema', () => {
  test('trims a name and collapses its runs of whitespace, keeping its case', () => {
    expect(tagNameSchema.parse('  Domain-Driven \t Design ')).toBe('Domain-Driven Design');
  });

  test('takes 50 characters once trimmed', () => {
    expect(tagNameSchema.safeParse(` ${'a'.repeat(50)} `).success).toBe(true);
  });

  test.each([
    { name: '   ', why: 'empty once trimmed' },
    { name: 'a'.repeat(51), why: 'over 50 characters' },
  ])('rejects a name $why, with the length it takes', ({ name }) => {
    const parsed = tagNameSchema.safeParse(name);

    expect(parsed.error?.issues.map((issue) => issue.message)).toEqual([
      'Write a name of 1 to 50 characters.',
    ]);
  });
});

describe('tagSearchSchema', () => {
  test('normalizes the query as tag names are compared, and limits it to 10 by default', () => {
    expect(tagSearchSchema.parse({ query: '  Software   ARCHITEC ' })).toEqual({
      query: 'software architec',
      limit: 10,
    });
  });

  test('takes the limit from the query string', () => {
    expect(tagSearchSchema.parse({ query: 'law', limit: '20' }).limit).toBe(20);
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
    expect(tagSearchSchema.safeParse(params).success).toBe(false);
  });
});

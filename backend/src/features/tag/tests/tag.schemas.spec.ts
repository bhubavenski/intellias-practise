import { describe, expect, test } from 'vitest';
import { tagNameSchema } from '../tag.schemas.ts';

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

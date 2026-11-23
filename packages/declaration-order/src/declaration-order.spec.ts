import { describe, expect, test } from 'vitest';
import { findMisplacedDeclarations, reorderDeclarations } from './declaration-order.ts';

describe('findMisplacedDeclarations', () => {
  test('finds runtime code below a type', () => {
    const text = [
      'type PostDeps = { postRepo: PostRepo };',
      '',
      'export function createPostService(postRepo: PostRepo) {}',
    ].join('\n');

    expect(findMisplacedDeclarations({ path: 'post.service.ts', text })).toEqual([
      {
        declaration: { group: 'runtime', name: 'createPostService', line: 3 },
        below: { group: 'localType', name: 'PostDeps', line: 1 },
      },
    ]);
  });

  test('finds an exported type below an unexported type', () => {
    const text = ['type ProfileLink = { url: string };', '', 'export type Profile = {};'].join(
      '\n'
    );

    expect(findMisplacedDeclarations({ path: 'profile.schemas.ts', text })).toEqual([
      {
        declaration: { group: 'exportedType', name: 'Profile', line: 3 },
        below: { group: 'localType', name: 'ProfileLink', line: 1 },
      },
    ]);
  });

  test('finds nothing in a file ordered as imports, runtime code, exported types, unexported types', () => {
    const text = [
      "import { z } from 'zod';",
      "export { POST_NOT_FOUND } from './post.errors.ts';",
      'const postSchema = z.object({});',
      'export type Post = z.infer<typeof postSchema>;',
      'export type { PostRow };',
      'type PostRow = {};',
    ].join('\n');

    expect(findMisplacedDeclarations({ path: 'post.schemas.ts', text })).toEqual([]);
  });

  test('finds a re-export from another module below runtime code', () => {
    const text = ['const limit = 20;', "export { POST_NOT_FOUND } from './post.errors.ts';"].join(
      '\n'
    );

    expect(findMisplacedDeclarations({ path: 'index.ts', text })).toEqual([
      {
        declaration: { group: 'import', name: expect.any(String), line: 2 },
        below: { group: 'runtime', name: 'limit', line: 1 },
      },
    ]);
  });

  test('counts a namespace with runtime code as runtime code', () => {
    const text = ['namespace Limits {', '  export const page = 20;', '}', 'type Page = {};'].join(
      '\n'
    );

    expect(findMisplacedDeclarations({ path: 'limits.ts', text })).toEqual([]);
  });
});

describe('reorderDeclarations', () => {
  test('moves the types below the runtime code, the exported ones first', () => {
    const text = [
      "import { z } from 'zod';",
      '',
      'type Row = { id: number };',
      '',
      'export type Post = { id: number };',
      '',
      'export function toPost(row: Row): Post {',
      '  return { id: row.id };',
      '}',
      '',
    ].join('\n');

    expect(reorderDeclarations({ path: 'post.ts', text })).toBe(
      [
        "import { z } from 'zod';",
        '',
        'export function toPost(row: Row): Post {',
        '  return { id: row.id };',
        '}',
        '',
        'export type Post = { id: number };',
        '',
        'type Row = { id: number };',
        '',
      ].join('\n')
    );
  });

  test('keeps the order of the runtime code that a type stood between', () => {
    const text = [
      'const first = 1;',
      'type Between = {};',
      'const second = first + 1;',
      'console.log(second);',
    ].join('\n');

    expect(reorderDeclarations({ path: 'order.ts', text })).toBe(
      [
        'const first = 1;',
        '',
        'const second = first + 1;',
        'console.log(second);',
        '',
        'type Between = {};',
      ].join('\n')
    );
  });

  test('moves the comments right above a type and on its last line together with the type', () => {
    const text = [
      '/** A post by its author and title. */',
      'export type PostRef = { author: string }; // no id yet',
      '',
      'export const POSTS: PostRef[] = [];',
    ].join('\n');

    expect(reorderDeclarations({ path: 'posts.ts', text })).toBe(
      [
        'export const POSTS: PostRef[] = [];',
        '',
        '/** A post by its author and title. */',
        'export type PostRef = { author: string }; // no id yet',
      ].join('\n')
    );
  });

  test('keeps at the top a comment that a blank line separates from the first type', () => {
    const text = [
      '// @vitest-environment jsdom',
      '',
      'type Props = {};',
      '',
      "test('renders', () => {});",
    ].join('\n');

    expect(reorderDeclarations({ path: 'button.test.tsx', text })).toBe(
      [
        '// @vitest-environment jsdom',
        '',
        "test('renders', () => {});",
        '',
        'type Props = {};',
      ].join('\n')
    );
  });

  test('returns the text unchanged for a file already in order', () => {
    const text = [
      '',
      "import ts from 'typescript';",
      '',
      'export const kind = ts.ScriptKind.TS;',
      'export type Kind = typeof kind;',
      '',
    ].join('\n');

    expect(reorderDeclarations({ path: 'kind.ts', text })).toBe(text);
  });

  test('leaves no declaration out of order', () => {
    const text = [
      'type Local = {};',
      'export type Exported = {};',
      "import { x } from './x.ts';",
      'const value = x;',
    ].join('\n');

    const reordered = reorderDeclarations({ path: 'mixed.ts', text });

    expect(findMisplacedDeclarations({ path: 'mixed.ts', text: reordered })).toEqual([]);
  });
});

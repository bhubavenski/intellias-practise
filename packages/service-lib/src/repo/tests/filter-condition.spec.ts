import {
  DummyDriver,
  expressionBuilder,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
} from 'kysely';
import { describe, expect, test } from 'vitest';
import { filterCondition } from '../filter-condition.ts';

const db = new Kysely<PostDb>({
  dialect: {
    createAdapter: () => new PostgresAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (kysely) => new PostgresIntrospector(kysely),
    createQueryCompiler: () => new PostgresQueryCompiler(),
  },
});

function compilePostQuery(postTableFilter: PostTableFilter) {
  const eb = expressionBuilder<PostDb, 'post'>();
  const condition = filterCondition<Omit<PostTableFilter, 'limit'>>(postTableFilter, {
    contentIds: (contentIds) =>
      contentIds.length === 0 ? undefined : eb('post.contentId', 'in', contentIds),
    isRepost: (isRepost) => eb('post.isRepost', '=', isRepost),
    repostOfId: (repostOfId) =>
      repostOfId === null
        ? eb('post.repostOfId', 'is', null)
        : eb('post.repostOfId', '=', repostOfId),
  });
  const { sql, parameters } = db
    .selectFrom('post')
    .select('post.contentId')
    .where(condition)
    .compile();
  return { sql, parameters };
}

describe('filterCondition', () => {
  test('matches every row when the filter gives no field', () => {
    expect(compilePostQuery({})).toEqual({
      sql: 'select "post"."contentId" from "post" where 1 = 1',
      parameters: [],
    });
  });

  test('adds no condition for a field whose value is undefined', () => {
    expect(compilePostQuery({ contentIds: undefined, repostOfId: 4 })).toEqual({
      sql: 'select "post"."contentId" from "post" where "post"."repostOfId" = $1',
      parameters: [4],
    });
  });

  test('adds the condition of a field whose value is false', () => {
    expect(compilePostQuery({ isRepost: false })).toEqual({
      sql: 'select "post"."contentId" from "post" where "post"."isRepost" = $1',
      parameters: [false],
    });
  });

  test('adds the condition of a field whose value is null', () => {
    expect(compilePostQuery({ repostOfId: null })).toEqual({
      sql: 'select "post"."contentId" from "post" where "post"."repostOfId" is null',
      parameters: [],
    });
  });

  test("adds no condition when the field's function answers undefined", () => {
    expect(compilePostQuery({ contentIds: [], isRepost: true })).toEqual({
      sql: 'select "post"."contentId" from "post" where "post"."isRepost" = $1',
      parameters: [true],
    });
  });

  test('joins the conditions of several fields with and', () => {
    expect(compilePostQuery({ contentIds: [1, 2], isRepost: true })).toEqual({
      sql: 'select "post"."contentId" from "post" where ("post"."contentId" in ($1, $2) and "post"."isRepost" = $3)',
      parameters: [1, 2, true],
    });
  });

  test('skips a field of the filter that has no function', () => {
    expect(compilePostQuery({ isRepost: false, limit: 3 })).toEqual({
      sql: 'select "post"."contentId" from "post" where "post"."isRepost" = $1',
      parameters: [false],
    });
  });
});

type PostTableFilter = {
  contentIds?: number[] | undefined;
  isRepost?: boolean | undefined;
  repostOfId?: number | null | undefined;
  limit?: number | undefined;
};

/** The columns of a `post` table that the conditions compare. */
type PostDb = {
  post: { contentId: number; isRepost: boolean; repostOfId: number | null };
};

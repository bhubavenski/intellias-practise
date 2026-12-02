import { escapeLike, filterCondition } from '@library-community/service-lib';
import { expressionBuilder, sql, type Kysely, type RawBuilder } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';
import { BOOK_AREAS, type BookArea } from './book-area.ts';
import {
  REVIEW_SCALES,
  searchTextOf,
  type BookFilters,
  type BookOrder,
  type CatalogBook,
  type CopiedBook,
  type RatingSummary,
  type ScoreRange,
} from './book.schemas.ts';

const CATALOG_COLUMNS = [
  'book.openLibraryKey',
  'book.title',
  'book.authorNames',
  'book.firstPublishYear',
  'book.coverId',
  'book.area',
] as const;

/**
 * How many reviews of the catalog's average score a book's rating starts from. A book with few
 * reviews stays close to the catalog's average, so that one review of 5 doesn't put it above a book
 * with 40 reviews of 4.6 on average.
 */
const CATALOG_AVERAGE_WEIGHT = 5;

/** The catalog's average when nobody has reviewed a book yet: the middle of the scale. */
const MIDDLE_SCORE = 3;

export function createBookRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('book');

  return {
    /** Adds the books whose id is new, and updates the others. */
    saveCopies(books: CopiedBook[]) {
      return run(
        async () => {
          await db
            .insertInto('book')
            .values(books.map((book) => ({ ...book, searchText: searchTextOf(book) })))
            .onConflict((conflict) =>
              conflict.column('id').doUpdateSet((eb) => ({
                openLibraryKey: eb.ref('excluded.openLibraryKey'),
                title: eb.ref('excluded.title'),
                authorNames: eb.ref('excluded.authorNames'),
                firstPublishYear: eb.ref('excluded.firstPublishYear'),
                coverId: eb.ref('excluded.coverId'),
                area: eb.ref('excluded.area'),
                searchText: eb.ref('excluded.searchText'),
              }))
            )
            .execute();
        },
        { errorHandlers: {} }
      );
    },

    findIdByKey(openLibraryKey: string) {
      return run(
        async () => {
          const found = await db
            .selectFrom('book')
            .select('id')
            .where('openLibraryKey', '=', openLibraryKey)
            .executeTakeFirst();
          return found?.id;
        },
        { errorHandlers: {} }
      );
    },

    findByKey(openLibraryKey: string) {
      return run(
        () =>
          db
            .selectFrom('book')
            .select(['book.id', ...CATALOG_COLUMNS])
            .where('openLibraryKey', '=', openLibraryKey)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    /** The book's tags, by name. */
    findTags(bookId: number) {
      return run(
        () =>
          db
            .selectFrom('book_tag_xref')
            .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
            .select(['tag.id', 'tag.name'])
            .where('book_tag_xref.bookId', '=', bookId)
            .orderBy('tag.normalizedName')
            .execute(),
        { errorHandlers: {} }
      );
    },

    /**
     * A page of the books that match every filter, and how many match in all. `query` is
     * normalized as searchQuerySchema leaves it; a book matches it when its title or authors
     * contain it, or when pg_trgm finds it close to a part of them (`<%`). `relevance` without a
     * query orders as `rating`.
     */
    search(filters: BookFilters, order: BookOrder, limit: number, offset: number) {
      return run(
        async () => {
          const matching = matchingBooks(filters);

          const counted = await matching
            .select(sql<number>`count(*)::int`.as('total'))
            .executeTakeFirstOrThrow();

          const sortKeys = [
            ...sortKeysByOrder(filters.query)[order],
            sql.ref('book.title'),
            sql.ref('book.id'),
          ];

          const rows = await matching
            .select(['book.id', ...CATALOG_COLUMNS, ...RATING_COLUMNS])
            .orderBy(sql.join(sortKeys))
            .limit(limit)
            .offset(offset)
            .execute();
          return { books: rows, total: counted.total };
        },
        { errorHandlers: {} }
      );
    },

    /**
     * For each area, the books of the area that match the other filters, and the best rated of
     * them; for each tag, the books that match every filter and have the tag.
     */
    count(filters: BookFilters) {
      return run(
        async () => {
          const byArea = await matchingBooks({ ...filters, areas: [] })
            .select(['book.area', sql<number>`count(*)::int`.as('bookCount')])
            .groupBy('book.area')
            .execute();

          const byTag = await matchingBooks(filters)
            .innerJoin('book_tag_xref', 'book_tag_xref.bookId', 'book.id')
            .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
            .select(['tag.id', 'tag.name', sql<number>`count(*)::int`.as('bookCount')])
            .groupBy(['tag.id', 'tag.name'])
            .orderBy('bookCount', 'desc')
            .orderBy('tag.normalizedName')
            .execute();

          // The best rated book of each area: the first row of each area, in the order of `rating`.
          const topBooks = await matchingBooks({ ...filters, areas: [] })
            .distinctOn('book.area')
            .select(['book.id', ...CATALOG_COLUMNS, ...RATING_COLUMNS])
            .orderBy('book.area')
            .orderBy(ratingOrder)
            .orderBy('book.title')
            .orderBy('book.id')
            .execute();

          const areaCounts = new Map(byArea.map((row) => [row.area, row.bookCount]));
          const topBookOfArea = new Map(topBooks.map((book) => [book.area, book]));
          return {
            areas: BOOK_AREAS.map((area) => ({
              area,
              bookCount: areaCounts.get(area) ?? 0,
              topBook: topBookOfArea.get(area) ?? null,
            })),
            tags: byTag.map(({ id, name, bookCount }) => ({ tag: { id, name }, bookCount })),
          };
        },
        { errorHandlers: {} }
      );
    },

    /** The scores of the book's reviews on each scale. */
    findRatingSummary(bookId: number) {
      return run(
        async () => {
          const row = await db
            .selectFrom('book_review')
            .select(
              REVIEW_SCALES.flatMap((scale) => [
                sql<number | null>`avg(${sql.ref(scale)})::float8`.as(`${scale}Average`),
                sql<number>`count(${sql.ref(scale)})::int`.as(`${scale}Count`),
              ])
            )
            .where('bookId', '=', bookId)
            .executeTakeFirstOrThrow();

          const summary = Object.fromEntries(
            REVIEW_SCALES.map((scale) => [
              scale,
              { average: row[`${scale}Average`], count: row[`${scale}Count`] },
            ])
          );
          return summary as RatingSummary;
        },
        { errorHandlers: {} }
      );
    },

    /**
     * The books that the user hasn't reviewed, those with the most tags among the user's
     * interests first, then as `rating` orders them.
     */
    recommend(userId: number, limit: number) {
      return run(
        async () => {
          const rows = await withRatingStats()
            .selectFrom('book')
            .leftJoin('stats', 'stats.bookId', 'book.id')
            .select(['book.id', ...CATALOG_COLUMNS, ...RATING_COLUMNS])
            .select(
              sql<number>`(
                select count(*)::int from book_tag_xref
                join user_tag_xref on user_tag_xref."tagId" = book_tag_xref."tagId"
                where book_tag_xref."bookId" = book.id and user_tag_xref."userId" = ${userId}
              )`.as('matchCount')
            )
            .where((eb) =>
              eb.not(
                eb.exists(
                  eb
                    .selectFrom('book_review')
                    .whereRef('book_review.bookId', '=', 'book.id')
                    .where('book_review.userId', '=', userId)
                )
              )
            )
            .orderBy('matchCount', 'desc')
            .orderBy(ratingOrder)
            .orderBy('book.title')
            .orderBy('book.id')
            .limit(limit)
            .execute();
          return rows.map(({ matchCount: _matchCount, ...row }) => row);
        },
        { errorHandlers: {} }
      );
    },

    /** The tags of each book that are among the user's interests, by name. */
    findTagsAmongInterests(userId: number, bookIds: number[]) {
      return run(
        async () => {
          if (bookIds.length === 0) return new Map<number, Tag[]>();

          const rows = await db
            .selectFrom('book_tag_xref')
            .innerJoin('user_tag_xref', 'user_tag_xref.tagId', 'book_tag_xref.tagId')
            .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
            .select(['book_tag_xref.bookId', 'tag.id', 'tag.name'])
            .where('user_tag_xref.userId', '=', userId)
            .where('book_tag_xref.bookId', 'in', bookIds)
            .orderBy('tag.normalizedName')
            .execute();

          const tagsByBook = new Map<number, Tag[]>();
          for (const { bookId, id, name } of rows) {
            tagsByBook.set(bookId, [...(tagsByBook.get(bookId) ?? []), { id, name }]);
          }
          return tagsByBook;
        },
        { errorHandlers: {} }
      );
    },
  };

  /** Each book's averages and number of reviews, as a table `stats` that the query joins. */
  function withRatingStats() {
    return db.with('stats', (statsQuery) =>
      statsQuery
        .selectFrom('book_review')
        .select([
          'book_review.bookId',
          sql<number>`count(*)::int`.as('reviewCount'),
          sql<number>`sum(overall)::int`.as('overallSum'),
          ...REVIEW_SCALES.map((scale) =>
            sql<number | null>`avg(${sql.ref(scale)})::float8`.as(`${scale}Average`)
          ),
        ])
        .groupBy('book_review.bookId')
    );
  }

  function matchingBooks(filters: BookFilters) {
    const eb = expressionBuilder<DB, 'book'>();
    const bookCondition = filterCondition(filters, {
      query: (query) => {
        const contains = `%${escapeLike(query)}%`;
        return eb.or([
          eb('book.searchText', 'like', contains),
          sql<boolean>`${query} <% book."searchText"`,
        ]);
      },
      areas: (areas) => (areas.length === 0 ? undefined : eb('book.area', 'in', areas)),
      tagIds: (tagIds) =>
        tagIds.length === 0
          ? undefined
          : eb(
              'book.id',
              'in',
              eb
                .selectFrom('book_tag_xref')
                .select('book_tag_xref.bookId')
                .where('book_tag_xref.tagId', 'in', tagIds)
                .groupBy('book_tag_xref.bookId')
                .having(sql`count(*)`, '=', tagIds.length)
            ),
      scoreRanges: (scoreRanges) =>
        scoreRanges.length === 0
          ? undefined
          : eb.and(scoreRanges.map((scoreRange) => withinScoreRange(scoreRange))),
      publishedFrom: (publishedFrom) => eb('book.firstPublishYear', '>=', publishedFrom),
      publishedTo: (publishedTo) => eb('book.firstPublishYear', '<=', publishedTo),
    });

    return withRatingStats()
      .selectFrom('book')
      .leftJoin('stats', 'stats.bookId', 'book.id')
      .where(bookCondition);
  }
}

const RATING_COLUMNS = [
  sql<number | null>`stats."overallAverage"`.as('overallAverage'),
  sql<number>`coalesce(stats."reviewCount", 0)`.as('reviewCount'),
];

/**
 * The reviewed books first, the best rated first: each book's sum of overall scores, with
 * CATALOG_AVERAGE_WEIGHT reviews of the catalog's average added, divided by its number of reviews
 * with those added. Then the books with more reviews.
 */
const ratingOrder = sql`
  stats."reviewCount" is null,
  (
    ${sql.lit(CATALOG_AVERAGE_WEIGHT)}
      * (select coalesce(avg(overall), ${sql.lit(MIDDLE_SCORE)}) from book_review)
      + coalesce(stats."overallSum", 0)
  ) / (${sql.lit(CATALOG_AVERAGE_WEIGHT)} + coalesce(stats."reviewCount", 0)) desc,
  stats."reviewCount" desc nulls last
`;

/** The sort keys of each order, before the title and the id that settle ties. */
function sortKeysByOrder(query: string | undefined): Record<BookOrder, RawBuilder<unknown>[]> {
  const closestTitlesFirst =
    query === undefined
      ? []
      : [
          sql`lower(book.title) = ${query} desc`,
          sql`lower(book.title) like ${`${escapeLike(query)}%`} desc`,
          sql`word_similarity(${query}, book."searchText") desc`,
        ];

  return {
    relevance: [...closestTitlesFirst, ratingOrder],
    rating: [ratingOrder],
    reviews: [sql`coalesce(stats."reviewCount", 0) desc`, ratingOrder],
    newest: [sql`${sql.ref('book.firstPublishYear')} desc nulls last`, ratingOrder],
    title: [],
  };
}

/**
 * Whether the book's average on the range's scale is within the range. A book without scores on
 * the scale has a null average, which no comparison keeps.
 */
function withinScoreRange({ scale, min, max }: ScoreRange) {
  const average = sql.ref(`stats.${scale}Average`);
  return filterCondition(
    { min, max },
    {
      min: (min) => sql<boolean>`${average} >= ${min}`,
      max: (max) => sql<boolean>`${average} <= ${max}`,
    }
  );
}

/** A book of a list, with the average of its overall scores and how many reviews it has. */
export type ListedBook = StoredBook & { overallAverage: number | null; reviewCount: number };

export type BookPage = { books: ListedBook[]; total: number };

export type BookCounts = {
  areas: { area: BookArea; bookCount: number; topBook: ListedBook | null }[];
  tags: { tag: Tag; bookCount: number }[];
};

type StoredBook = CatalogBook & { id: number };

import { sql } from 'kysely';
import { BaseRepo, escapeLike } from '../../lib/repo/index.ts';
import type { Tag } from '../tag/index.ts';
import {
  BOOK_AREAS,
  REVIEW_SCALES,
  type BookArea,
  type BookFilters,
  type BookOrder,
  type CatalogBook,
  type RatingSummary,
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

type StoredBook = CatalogBook & { id: number };

/** A book of a list, with the average of its overall scores and how many reviews it has. */
export type ListedBook = StoredBook & { overallAverage: number | null; reviewCount: number };

export type BookPage = { books: ListedBook[]; total: number };

export type BookCounts = {
  areas: { area: BookArea; bookCount: number; topBook: ListedBook | null }[];
  tags: { tag: Tag; bookCount: number }[];
};

class BookRepo extends BaseRepo<'book'> {
  constructor() {
    super('book');
  }

  findIdByKey(openLibraryKey: string) {
    return this.read(async () => {
      const found = await this.db
        .selectFrom('book')
        .select('id')
        .where('openLibraryKey', '=', openLibraryKey)
        .executeTakeFirst();
      return found?.id;
    });
  }

  findByKey(openLibraryKey: string) {
    return this.read<StoredBook | undefined>(async () => {
      const found = await this.db
        .selectFrom('book')
        .select(['book.id', ...CATALOG_COLUMNS])
        .where('openLibraryKey', '=', openLibraryKey)
        .executeTakeFirst();
      return found && { ...found, area: found.area as BookArea };
    });
  }

  /** The book's tags, by name. */
  findTags(bookId: number) {
    return this.read<Tag[]>(() =>
      this.db
        .selectFrom('book_tag_xref')
        .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
        .select(['tag.id', 'tag.name'])
        .where('book_tag_xref.bookId', '=', bookId)
        .orderBy('tag.normalizedName')
        .execute()
    );
  }

  /**
   * A page of the books that match every filter, and how many match in all. `query` is normalized
   * as searchQuerySchema leaves it; a book matches it when its title or authors contain it, or
   * when pg_trgm finds it close to a part of them (`<%`). `relevance` without a query orders as
   * `rating`.
   */
  search(filters: BookFilters, order: BookOrder, limit: number, offset: number) {
    return this.read<BookPage>(async () => {
      const matching = this.matchingBooks(filters);

      const counted = await matching
        .select(sql<number>`count(*)::int`.as('total'))
        .executeTakeFirstOrThrow();

      let page = matching.select(['book.id', ...CATALOG_COLUMNS, ...RATING_COLUMNS]);
      const { query } = filters;
      if (order === 'relevance' && query !== undefined) {
        const startsWith = `${escapeLike(query)}%`;
        page = page
          .orderBy(sql`lower(book.title) = ${query}`, 'desc')
          .orderBy(sql`lower(book.title) like ${startsWith}`, 'desc')
          .orderBy(sql`word_similarity(${query}, book."searchText")`, 'desc');
      }
      if (order === 'reviews') page = page.orderBy(sql`coalesce(stats."reviewCount", 0)`, 'desc');
      if (order === 'newest') {
        page = page.orderBy('book.firstPublishYear', (direction) => direction.desc().nullsLast());
      }
      if (order !== 'title') page = page.orderBy(ratingOrder);

      const rows = await page
        .orderBy('book.title')
        .orderBy('book.id')
        .limit(limit)
        .offset(offset)
        .execute();
      return { books: rows.map(toListedBook), total: counted.total };
    });
  }

  /**
   * For each area, the books of the area that match the other filters, and the best rated of them;
   * for each tag, the books that match every filter and have the tag.
   */
  count(filters: BookFilters) {
    return this.read<BookCounts>(async () => {
      const byArea = await this.matchingBooks({ ...filters, areas: [] })
        .select(['book.area', sql<number>`count(*)::int`.as('bookCount')])
        .groupBy('book.area')
        .execute();

      const byTag = await this.matchingBooks(filters)
        .innerJoin('book_tag_xref', 'book_tag_xref.bookId', 'book.id')
        .innerJoin('tag', 'tag.id', 'book_tag_xref.tagId')
        .select(['tag.id', 'tag.name', sql<number>`count(*)::int`.as('bookCount')])
        .groupBy(['tag.id', 'tag.name'])
        .orderBy('bookCount', 'desc')
        .orderBy('tag.normalizedName')
        .execute();

      // The best rated book of each area: the first row of each area, in the order of `rating`.
      const topBooks = await this.matchingBooks({ ...filters, areas: [] })
        .distinctOn('book.area')
        .select(['book.id', ...CATALOG_COLUMNS, ...RATING_COLUMNS])
        .orderBy('book.area')
        .orderBy(ratingOrder)
        .orderBy('book.title')
        .orderBy('book.id')
        .execute();

      const areaCounts = new Map(byArea.map((row) => [row.area, row.bookCount]));
      const topBookOfArea = new Map(topBooks.map((book) => [book.area, toListedBook(book)]));
      return {
        areas: BOOK_AREAS.map((area) => ({
          area,
          bookCount: areaCounts.get(area) ?? 0,
          topBook: topBookOfArea.get(area) ?? null,
        })),
        tags: byTag.map(({ id, name, bookCount }) => ({ tag: { id, name }, bookCount })),
      };
    });
  }

  /** The scores of the book's reviews on each scale. */
  findRatingSummary(bookId: number) {
    return this.read<RatingSummary>(async () => {
      const row = await this.db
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
    });
  }

  /**
   * The books that the user hasn't reviewed, those with the most tags among the user's interests
   * first, then as `rating` orders them.
   */
  recommend(userId: number, limit: number) {
    return this.read<ListedBook[]>(async () => {
      const rows = await this.withRatingStats()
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
      return rows.map(({ matchCount: _matchCount, ...row }) => toListedBook(row));
    });
  }

  /** The tags of each book that are among the user's interests, by name. */
  findTagsAmongInterests(userId: number, bookIds: number[]) {
    return this.read<Map<number, Tag[]>>(async () => {
      if (bookIds.length === 0) return new Map<number, Tag[]>();

      const rows = await this.db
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
    });
  }

  /** Each book's averages and number of reviews, as a table `stats` that the query joins. */
  private withRatingStats() {
    return this.db.with('stats', (db) =>
      db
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

  private matchingBooks(filters: BookFilters) {
    let matching = this.withRatingStats()
      .selectFrom('book')
      .leftJoin('stats', 'stats.bookId', 'book.id');

    const { query, areas, tagIds, scoreRanges, publishedFrom, publishedTo } = filters;
    if (query !== undefined) {
      const contains = `%${escapeLike(query)}%`;
      matching = matching.where((eb) =>
        eb.or([
          eb('book.searchText', 'like', contains),
          sql<boolean>`${query} <% book."searchText"`,
        ])
      );
    }
    if (areas.length > 0) matching = matching.where('book.area', 'in', areas);
    if (tagIds.length > 0) {
      matching = matching.where('book.id', 'in', (eb) =>
        eb
          .selectFrom('book_tag_xref')
          .select('book_tag_xref.bookId')
          .where('book_tag_xref.tagId', 'in', tagIds)
          .groupBy('book_tag_xref.bookId')
          .having(sql`count(*)`, '=', tagIds.length)
      );
    }
    // A book without scores on the scale has a null average, which no comparison keeps.
    for (const { scale, min, max } of scoreRanges) {
      const average = sql.ref(`stats.${scale}Average`);
      if (min !== undefined) matching = matching.where(sql<boolean>`${average} >= ${min}`);
      if (max !== undefined) matching = matching.where(sql<boolean>`${average} <= ${max}`);
    }
    if (publishedFrom !== undefined) {
      matching = matching.where('book.firstPublishYear', '>=', publishedFrom);
    }
    if (publishedTo !== undefined) {
      matching = matching.where('book.firstPublishYear', '<=', publishedTo);
    }
    return matching;
  }
}

export const bookRepo = new BookRepo();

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

/** The table's CHECK allows only the areas. */
function toListedBook<T extends { area: string }>(row: T): T & { area: BookArea } {
  return { ...row, area: row.area as BookArea };
}

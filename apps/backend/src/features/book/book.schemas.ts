import {
  repeatedParam,
  rowIdParamSchema,
  rowIdSchema,
  searchQuerySchema,
} from '@library-community/service-lib';
import { z } from 'zod';
import type { Tag } from '../tag/index.ts';
import type { UserWithAvatar } from '../user/index.ts';
import { BOOK_AREAS, type BookArea } from './book-area.ts';

/** The scales a review scores a book on; only the overall score is required. */
export const REVIEW_SCALES = [
  'overall',
  'difficulty',
  'depth',
  'relevance',
  'applicability',
  'timeliness',
] as const;

export const BOOK_ORDERS = ['relevance', 'rating', 'reviews', 'newest', 'title'] as const;

/** An Open Library work's key, such as OL17618370W. */
export const bookKeySchema = z.string().regex(/^OL\d+W$/, 'Choose a book from the search.');

export const bookAreaSchema = z.enum(BOOK_AREAS);

const averageScoreParam = z.coerce.number().min(1).max(5).optional();

const bookFiltersSchema = z.object({
  query: searchQuerySchema.shape.query.optional(),
  area: repeatedParam(bookAreaSchema),
  tagId: repeatedParam(rowIdParamSchema),
  overallMin: averageScoreParam,
  overallMax: averageScoreParam,
  difficultyMin: averageScoreParam,
  difficultyMax: averageScoreParam,
  depthMin: averageScoreParam,
  depthMax: averageScoreParam,
  relevanceMin: averageScoreParam,
  relevanceMax: averageScoreParam,
  applicabilityMin: averageScoreParam,
  applicabilityMax: averageScoreParam,
  timelinessMin: averageScoreParam,
  timelinessMax: averageScoreParam,
  publishedFrom: z.coerce.number().int().optional(),
  publishedTo: z.coerce.number().int().optional(),
});

/** The filters of `GET /books` and `GET /books/counts`, as the repo takes them. */
export const bookFiltersQuerySchema = bookFiltersSchema.transform(toBookFilters);

export const bookListQuerySchema = bookFiltersSchema
  .extend({
    sort: z.enum(BOOK_ORDERS).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .transform(({ sort, limit, offset, ...filters }) => ({
    filters: toBookFilters(filters),
    sort,
    limit,
    offset,
  }));

export const reviewPageQuerySchema = z.object({
  before: rowIdParamSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** The books that catalog-service sends for the backend's copy, with the catalog's ids. */
export const copiedBooksSchema = z.object({
  books: z
    .array(
      z.object({
        id: rowIdSchema,
        openLibraryKey: bookKeySchema,
        title: z.string().min(1),
        authorNames: z.array(z.string()),
        firstPublishYear: z.number().int().nullable(),
        coverId: z.number().int().nullable(),
        area: bookAreaSchema,
      })
    )
    .min(1)
    .max(1000),
});

export const recommendationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

const SCORE = 'Choose a score from 1 to 5.';
const scoreSchema = z.number().int(SCORE).min(1, SCORE).max(5, SCORE);
const optionalScoreSchema = scoreSchema.nullable().default(null);

export const bookReviewDraftSchema = z.object({
  scores: z.object({
    overall: scoreSchema,
    difficulty: optionalScoreSchema,
    depth: optionalScoreSchema,
    relevance: optionalScoreSchema,
    applicability: optionalScoreSchema,
    timeliness: optionalScoreSchema,
  }),
  text: z.string().trim().max(2000, 'Write up to 2000 characters.').default(''),
});

export function toBook({ coverId, ...book }: CatalogBook): Book {
  const coverUrl = coverId === null ? null : `https://covers.openlibrary.org/b/id/${coverId}-M.jpg`;
  return { ...book, coverUrl };
}

/** The title and the authors, lowercased and with their runs of whitespace collapsed. */
export function searchTextOf({
  title,
  authorNames,
}: Pick<CatalogBook, 'title' | 'authorNames'>): string {
  return [title, ...authorNames].join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

function toBookFilters(params: z.output<typeof bookFiltersSchema>): BookFilters {
  const scoreRanges: ScoreRange[] = [];
  for (const scale of REVIEW_SCALES) {
    const min = params[`${scale}Min`];
    const max = params[`${scale}Max`];
    if (min !== undefined || max !== undefined) scoreRanges.push({ scale, min, max });
  }

  return {
    query: params.query,
    areas: params.area,
    tagIds: params.tagId,
    scoreRanges,
    publishedFrom: params.publishedFrom,
    publishedTo: params.publishedTo,
  };
}

export type ReviewScale = (typeof REVIEW_SCALES)[number];

export type BookOrder = (typeof BOOK_ORDERS)[number];

/** A book as the API answers it. */
export type Book = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverUrl: string | null;
  area: BookArea;
};

/** The scores that a book's reviews give on one scale. */
export type ScaleSummary = { average: number | null; count: number };

export type RatingSummary = Record<ReviewScale, ScaleSummary>;

/** A book of a list, with the average of its overall scores. */
export type BookListItem = Book & { rating: ScaleSummary };

export type BookList = { books: BookListItem[]; total: number };

export type BookCountList = {
  areas: { area: BookArea; bookCount: number; topBook: BookListItem | null }[];
  tags: { tag: Tag; bookCount: number }[];
};

export type ReviewScores = { overall: number } & Record<
  Exclude<ReviewScale, 'overall'>,
  number | null
>;

export type BookReview = {
  id: number;
  reviewer: UserWithAvatar;
  scores: ReviewScores;
  text: string;
  createdAt: Date;
  updatedAt: Date;
};

export type BookDetails = Book & {
  tags: Tag[];
  ratingSummary: RatingSummary;
  myReview: BookReview | null;
};

export type BookRecommendation = { book: BookListItem; matchingTags: Tag[] };

/** A book of the catalog with its id, as the backend's copy stores it. */
export type CopiedBook = CatalogBook & { id: number };

/** A book as the book table stores it. */
export type CatalogBook = {
  openLibraryKey: string;
  title: string;
  authorNames: string[];
  firstPublishYear: number | null;
  coverId: number | null;
  area: BookArea;
};

/** The lowest and the highest average score that a filter keeps on one scale. */
export type ScoreRange = { scale: ReviewScale; min: number | undefined; max: number | undefined };

export type BookFilters = {
  query: string | undefined;
  areas: BookArea[];
  tagIds: number[];
  scoreRanges: ScoreRange[];
  publishedFrom: number | undefined;
  publishedTo: number | undefined;
};

export type BookReviewDraft = z.output<typeof bookReviewDraftSchema>;

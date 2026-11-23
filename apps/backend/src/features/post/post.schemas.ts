import { z } from 'zod';
import { repeatedParam } from '../../lib/repeated-param.ts';
import { rowIdParamSchema, rowIdSchema } from '../../lib/row-id.ts';
import { searchQuerySchema } from '../../lib/search-query.ts';
import { bookAreaSchema, bookKeySchema, type Book, type BookArea } from '../book/index.ts';
import { imageIdSchema, type Image } from '../image/index.ts';
import { tagNameSchema, type Tag } from '../tag/index.ts';
import type { UserWithAvatar } from '../user/index.ts';
import { VISIBILITIES, type Visibility } from './visibility.ts';

export const MISSING_TITLE_MESSAGE = 'Write a title.';

/**
 * A post as its author writes it, and as an edit replaces it. Whether it may go without a title
 * depends on whether it's a repost, which the post service checks for an edit.
 */
export const postDraftSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Write 1 to 150 characters.')
    .max(150, 'Write 1 to 150 characters.')
    .nullable()
    .default(null),
  summary: z
    .string()
    .trim()
    .max(300, 'Write up to 300 characters.')
    .transform((summary) => summary || null)
    .nullable()
    .default(null),
  body: z.string().trim().max(10000, 'Write up to 10000 characters.').default(''),
  coverImageId: imageIdSchema.nullable().default(null),
  bookKey: bookKeySchema.nullable().default(null),
  tags: z.array(tagNameSchema).max(5, 'Add up to 5 tags.').default([]),
  visibility: z.enum(VISIBILITIES).default('public'),
});

/** A new post, with a title, or a repost of another post. */
export const newPostSchema = postDraftSchema
  .extend({ repostOfId: rowIdSchema.nullable().default(null) })
  .refine((post) => post.title !== null || post.repostOfId !== null, {
    message: MISSING_TITLE_MESSAGE,
    path: ['title'],
  });

/** Node gives a request's header names in lowercase. */
export const newPostHeadersSchema = z.object({ 'idempotency-key': z.uuid() });

export const FEED_PERIODS = ['day', 'week', 'month', 'year', 'all'] as const;

export const POST_TYPES = ['original', 'repost'] as const;

const pageLimitSchema = z.coerce.number().int().min(1).max(50).default(20);

const postFiltersSchema = z.object({
  query: searchQuerySchema.shape.query.optional(),
  tagId: repeatedParam(rowIdParamSchema),
  bookKey: bookKeySchema.optional(),
  area: repeatedParam(bookAreaSchema),
  limit: pageLimitSchema,
});

const wallFiltersSchema = postFiltersSchema.omit({ query: true, limit: true }).extend({
  visibility: repeatedParam(z.enum(VISIBILITIES)),
  type: z.enum(POST_TYPES).optional(),
});

export const wallQuerySchema = wallFiltersSchema
  .extend({ before: rowIdParamSchema.optional(), limit: pageLimitSchema })
  .transform(toWallPage);

export const wallCountsQuerySchema = wallFiltersSchema.transform(toWallPage);

export const followingFeedQuerySchema = postFiltersSchema
  .extend({
    period: z.enum(FEED_PERIODS).default('all'),
    before: rowIdParamSchema.optional(),
  })
  .transform(toPostPage);

export const trendingFeedQuerySchema = postFiltersSchema
  .extend({
    period: z.enum(FEED_PERIODS).default('week'),
    rankedAt: z.iso
      .datetime({ offset: true })
      .transform((rankedAt) => new Date(rankedAt))
      .optional(),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .transform(toPostPage);

/** The wall's filters, named as the repo takes them, apart from the page. */
function toWallPage<T extends z.output<typeof wallFiltersSchema>>({ visibility, ...filters }: T) {
  return { ...toPostPage(filters), visibilities: visibility };
}

/** The filters, named as the repo takes them, apart from the page. */
function toPostPage<T extends MatchFilters>({ query, tagId, bookKey, area, ...page }: T) {
  const match: PostMatch = { query, tagIds: tagId, bookKey, areas: area };
  return { match, ...page };
}

export type PostDraft = z.output<typeof postDraftSchema>;

/** A draft's fields as a post stores them: its book by id, and its tags by their ids. */
export type PostFields = {
  visibility: Visibility;
  title: string | null;
  summary: string | null;
  body: string;
  coverImageId: string | null;
  bookId: number | null;
  tagIds: number[];
};

export type NewPost = z.output<typeof newPostSchema>;

export type FeedPeriod = (typeof FEED_PERIODS)[number];

export type PostType = (typeof POST_TYPES)[number];

/** What the filters of a wall or a feed keep: the posts that match every one given. */
export type PostMatch = {
  /** Normalized as `post.searchText` is. */
  query: string | undefined;
  tagIds: number[];
  bookKey: string | undefined;
  areas: BookArea[];
};

export type WallPage = z.output<typeof wallQuerySchema>;

export type WallFilters = z.output<typeof wallCountsQuerySchema>;

export type FollowingFeedPage = z.output<typeof followingFeedQuerySchema>;

export type TrendingFeedPage = z.output<typeof trendingFeedQuerySchema>;

export type Post = {
  id: number;
  author: UserWithAvatar;
  visibility: Visibility;
  /** Null only for a repost. */
  title: string | null;
  summary: string | null;
  body: string;
  coverImage: Image | null;
  book: Book | null;
  tags: Tag[];
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isRepost: boolean;
  /** Never a repost itself; null for a repost whose post is gone or private since. */
  repostOf: Post | null;
  repostCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type Wall = { posts: Post[]; nextBefore: number | null };

/** How many posts of a wall each tag and each book would list. */
export type WallCounts = {
  tags: { tag: Tag; postCount: number }[];
  books: { book: Book; postCount: number }[];
};

export type FollowingFeed = Wall;

export type TrendingFeed = { posts: Post[]; rankedAt: Date; nextOffset: number | null };

/** `isReplayed` when an earlier request with the same idempotency key published the post. */
export type PublishedPost = { post: Post; isReplayed: boolean };

type MatchFilters = Pick<
  z.output<typeof postFiltersSchema>,
  'query' | 'tagId' | 'bookKey' | 'area'
>;

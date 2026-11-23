import { expressionBuilder, sql } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import type { BookArea } from '../book/book-area.ts';
import { toBook, type Book } from '../book/book.schemas.ts';
import { imageFromJoin } from '../image/image.schemas.ts';
import type { Tag } from '../tag/index.ts';
import type { PostFields } from './post.repo.ts';
import type { FeedPeriod, Post, PostDraft, PostType } from './post.schemas.ts';
import type { Visibility } from './visibility.ts';

export function isRepostOfType(type: PostType | undefined): boolean | undefined {
  return type === undefined ? undefined : type === 'repost';
}

/** When a period that ends at `end` starts; `all` has no start. */
export function periodStart(period: FeedPeriod, end: Date): Date | undefined {
  const start = new Date(end);
  switch (period) {
    case 'day':
      start.setUTCDate(start.getUTCDate() - 1);
      return start;
    case 'week':
      start.setUTCDate(start.getUTCDate() - 7);
      return start;
    case 'month':
      start.setUTCMonth(start.getUTCMonth() - 1);
      return start;
    case 'year':
      start.setUTCFullYear(start.getUTCFullYear() - 1);
      return start;
    case 'all':
      return undefined;
    default: {
      const unhandled: never = period;
      throw new Error('Unhandled feed period', { cause: unhandled });
    }
  }
}

export function fieldsOf(draft: PostDraft, tags: Tag[], bookId: number | null): PostFields {
  return {
    visibility: draft.visibility,
    title: draft.title,
    summary: draft.summary,
    body: draft.body,
    coverImageId: draft.coverImageId,
    bookId,
    tagIds: tags.map((tag) => tag.id),
  };
}

export const LIKE_COUNT = sql<number>`(select count(*)::int from content_like_xref l where l."contentId" = content.id)`;

export const COMMENT_COUNT = sql<number>`(select count(*)::int from comment c where c."contentId" = content.id)`;

export const REPOST_COUNT = sql<number>`(select count(*)::int from post r where r."repostOfId" = content.id)`;

/**
 * Whether `viewerId` may read the content: a public one, their own, or one for the followers of a
 * user they follow.
 */
export function readableBy(viewerId: number) {
  const eb = expressionBuilder<DB, 'content'>();
  const followedIds = eb
    .selectFrom('user_follow_xref')
    .select('user_follow_xref.followedId')
    .where('user_follow_xref.followerId', '=', viewerId);

  return eb.or([
    eb('content.visibility', '=', 'public'),
    eb('content.authorId', '=', viewerId),
    eb.and([
      eb('content.visibility', '=', 'followers'),
      eb('content.authorId', 'in', followedIds),
    ]),
  ]);
}

type PostRow = {
  id: number;
  authorId: number;
  authorName: string;
  avatarId: string | null;
  avatarWidth: number | null;
  avatarHeight: number | null;
  visibility: Visibility;
  title: string | null;
  summary: string | null;
  body: string;
  coverId: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  bookKey: string | null;
  bookTitle: string | null;
  bookAuthorNames: string[] | null;
  bookFirstPublishYear: number | null;
  bookCoverId: number | null;
  bookArea: BookArea | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isRepost: boolean;
  repostOfId: number | null;
  repostCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export function toPost(row: PostRow, tags: Tag[], repostOf: Post | null): Post {
  return {
    id: row.id,
    author: {
      id: row.authorId,
      name: row.authorName,
      avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
    },
    visibility: row.visibility,
    title: row.title,
    summary: row.summary,
    body: row.body,
    coverImage: imageFromJoin(row.coverId, row.coverWidth, row.coverHeight),
    book: bookOf(row),
    tags,
    likeCount: row.likeCount,
    commentCount: row.commentCount,
    likedByMe: row.likedByMe,
    isRepost: row.isRepost,
    repostOf,
    repostCount: row.repostCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The left join leaves the book's columns null when the post is about no book. */
function bookOf(row: PostRow): Book | null {
  if (row.bookKey === null || row.bookTitle === null || row.bookArea === null) return null;
  return toBook({
    openLibraryKey: row.bookKey,
    title: row.bookTitle,
    authorNames: row.bookAuthorNames ?? [],
    firstPublishYear: row.bookFirstPublishYear,
    coverId: row.bookCoverId,
    area: row.bookArea,
  });
}

export function originalIdsOf(rows: { repostOfId: number | null }[]): number[] {
  return rows.flatMap((row) => (row.repostOfId === null ? [] : [row.repostOfId]));
}

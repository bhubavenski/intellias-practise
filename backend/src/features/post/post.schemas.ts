import { z } from 'zod';
import { rowIdParamSchema, rowIdSchema } from '../../lib/row-id.ts';
import { bookKeySchema, type Book } from '../book/index.ts';
import { imageIdSchema, type Image } from '../image/index.ts';
import { tagNameSchema, type Tag } from '../tag/index.ts';
import type { User } from '../user/index.ts';

export const VISIBILITIES = ['public', 'private'] as const;

export type Visibility = (typeof VISIBILITIES)[number];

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

export type PostDraft = z.output<typeof postDraftSchema>;

/** A new post, with a title, or a repost of another post. */
export const newPostSchema = postDraftSchema
  .extend({ repostOfId: rowIdSchema.nullable().default(null) })
  .refine((post) => post.title !== null || post.repostOfId !== null, {
    message: MISSING_TITLE_MESSAGE,
    path: ['title'],
  });

export type NewPost = z.output<typeof newPostSchema>;

export const wallQuerySchema = z.object({
  before: rowIdParamSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type WallPage = z.output<typeof wallQuerySchema>;

export type PostAuthor = User & { avatar: Image | null };

export type Post = {
  id: number;
  author: PostAuthor;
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

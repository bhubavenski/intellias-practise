import { z } from 'zod';
import { rowIdParamSchema, rowIdSchema } from '../../lib/row-id.ts';
import { bookKeySchema, type Book } from '../book/index.ts';
import { imageIdSchema, type Image } from '../image/index.ts';
import { tagNameSchema, type Tag } from '../tag/index.ts';
import type { User } from '../user/index.ts';

export const VISIBILITIES = ['public', 'private'] as const;

export type Visibility = (typeof VISIBILITIES)[number];

export const EMPTY_POST_MESSAGE = 'Write a text or add a cover.';

/**
 * A post as its author writes it, and as an edit replaces it. Whether it may be empty depends on
 * whether it's a repost, which the post service checks for an edit.
 */
export const postDraftSchema = z.object({
  text: z.string().trim().max(5000, 'Write up to 5000 characters.'),
  coverImageId: imageIdSchema.nullable().default(null),
  bookKey: bookKeySchema.nullable().default(null),
  tags: z.array(tagNameSchema).max(5, 'Add up to 5 tags.').default([]),
  visibility: z.enum(VISIBILITIES).default('public'),
});

export type PostDraft = z.output<typeof postDraftSchema>;

/** A new post: a text, a cover, or a repost of another post. */
export const newPostSchema = postDraftSchema
  .extend({ repostOfId: rowIdSchema.nullable().default(null) })
  .refine((post) => post.text !== '' || post.coverImageId !== null || post.repostOfId !== null, {
    message: EMPTY_POST_MESSAGE,
    path: ['text'],
  });

export type NewPost = z.output<typeof newPostSchema>;

export const wallQuerySchema = z.object({
  before: rowIdParamSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type WallPage = z.output<typeof wallQuerySchema>;

export type Post = {
  id: number;
  author: User;
  visibility: Visibility;
  text: string;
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

import { z } from 'zod';
import { rowIdParamSchema } from '../../lib/row-id.ts';
import { bookKeySchema, type Book } from '../book/index.ts';
import { imageIdSchema, type Image } from '../image/index.ts';
import { tagNameSchema, type Tag } from '../tag/index.ts';
import type { User } from '../user/index.ts';

export const VISIBILITIES = ['public', 'private'] as const;

export type Visibility = (typeof VISIBILITIES)[number];

export const postDraftSchema = z
  .object({
    text: z.string().trim().max(5000, 'Write up to 5000 characters.'),
    coverImageId: imageIdSchema.nullable().default(null),
    bookKey: bookKeySchema.nullable().default(null),
    tags: z.array(tagNameSchema).max(5, 'Add up to 5 tags.').default([]),
    visibility: z.enum(VISIBILITIES).default('public'),
  })
  .refine((draft) => draft.text !== '' || draft.coverImageId !== null, {
    message: 'Write a text or add a cover.',
    path: ['text'],
  });

export type PostDraft = z.output<typeof postDraftSchema>;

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
  createdAt: Date;
  updatedAt: Date;
};

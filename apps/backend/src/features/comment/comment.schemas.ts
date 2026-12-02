import { rowIdParamSchema, rowIdSchema } from '@library-community/service-lib';
import { z } from 'zod';
import type { UserWithAvatar } from '../user/index.ts';

const TEXT_LENGTH = 'Write 1 to 2000 characters.';

export const commentDraftSchema = z.object({
  text: z.string().trim().min(1, TEXT_LENGTH).max(2000, TEXT_LENGTH),
  parentCommentId: rowIdSchema.nullable().default(null),
});

export const commentEditSchema = commentDraftSchema.pick({ text: true });

export const commentPageSchema = z.object({
  after: rowIdParamSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CommentDraft = z.output<typeof commentDraftSchema>;

export type CommentEdit = z.output<typeof commentEditSchema>;

export type CommentPage = z.output<typeof commentPageSchema>;

export type Comment = {
  id: number;
  postId: number;
  author: UserWithAvatar;
  text: string;
  parentCommentId: number | null;
  replyCount: number;
  likeCount: number;
  likedByMe: boolean;
  createdAt: Date;
};

/** Where a comment is: the content it's on, and the comment it replies to. */
export type CommentPlacement = { contentId: number; parentCommentId: number | null };

export type Comments = { comments: Comment[]; nextAfter: number | null };

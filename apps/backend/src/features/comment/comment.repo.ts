import { expressionBuilder, sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, filterCondition } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/image.schemas.ts';
import type { Comment, CommentPlacement } from './comment.schemas.ts';

export function createCommentRepo(db: Kysely<DB>) {
  const { run, write } = createRepoHelpers('comment');

  return {
    async create(comment: NewComment) {
      const inserted = await write(() =>
        db.insertInto('comment').values(comment).returning('id').executeTakeFirstOrThrow()
      );
      return inserted.map(({ id }) => id);
    },

    findPlacement(id: number) {
      return run<CommentPlacement | undefined>(() =>
        db
          .selectFrom('comment')
          .select(['contentId', 'parentCommentId'])
          .where('id', '=', id)
          .executeTakeFirst()
      );
    },

    findAuthorId(id: number) {
      return run<number | undefined>(async () => {
        const row = await db
          .selectFrom('comment')
          .select('authorId')
          .where('id', '=', id)
          .executeTakeFirst();
        return row?.authorId;
      });
    },

    updateText(id: number, text: string) {
      return run<void>(async () => {
        await db.updateTable('comment').set({ text }).where('id', '=', id).execute();
      });
    },

    /** Its replies and likes go with it. */
    delete(id: number) {
      return run(async () => {
        await db.deleteFrom('comment').where('id', '=', id).execute();
      });
    },

    /** The oldest first. */
    findComments({ viewerId, limit, ...filters }: CommentFilter) {
      return run<Comment[]>(async () => {
        if (filters.ids?.length === 0) return [];

        const eb = expressionBuilder<DB, 'comment'>();
        const commentCondition = filterCondition(filters, {
          ids: (ids) => eb('comment.id', 'in', ids),
          contentId: (contentId) => eb('comment.contentId', '=', contentId),
          parentCommentId: (parentCommentId) =>
            parentCommentId === null
              ? eb('comment.parentCommentId', 'is', null)
              : eb('comment.parentCommentId', '=', parentCommentId),
          after: (after) => eb('comment.id', '>', after),
        });

        const rows = await db
          .selectFrom('comment')
          .innerJoin('user', 'user.id', 'comment.authorId')
          .leftJoin('image as avatar', 'avatar.id', 'user.avatarImageId')
          .select([
            'comment.id',
            'comment.contentId',
            'comment.authorId',
            'user.name as authorName',
            'avatar.id as avatarId',
            'avatar.width as avatarWidth',
            'avatar.height as avatarHeight',
            'comment.text',
            'comment.parentCommentId',
            'comment.createdAt',
            sql<number>`(select count(*)::int from comment r where r."parentCommentId" = comment.id)`.as(
              'replyCount'
            ),
            sql<number>`(select count(*)::int from comment_like_xref l where l."commentId" = comment.id)`.as(
              'likeCount'
            ),
            sql<boolean>`exists(select 1 from comment_like_xref l where l."commentId" = comment.id and l."userId" = ${viewerId})`.as(
              'likedByMe'
            ),
          ])
          .where(commentCondition)
          .orderBy('comment.id')
          .limit(limit ?? null)
          .execute();
        return rows.map(
          (row): Comment => ({
            id: row.id,
            postId: row.contentId,
            author: {
              id: row.authorId,
              name: row.authorName,
              avatar: imageFromJoin(row.avatarId, row.avatarWidth, row.avatarHeight),
            },
            text: row.text,
            parentCommentId: row.parentCommentId,
            replyCount: row.replyCount,
            likeCount: row.likeCount,
            likedByMe: row.likedByMe,
            createdAt: row.createdAt,
          })
        );
      });
    },
  };
}

/** The comments that `viewerId` sees, with their counts and whether the viewer likes them. */
export type CommentFilter = {
  viewerId: number;
  ids?: number[] | undefined;
  contentId?: number | undefined;
  /** `null` for the comments on the content, an id for the replies to that comment. */
  parentCommentId?: number | null | undefined;
  /** Only the comments newer than this one. */
  after?: number | undefined;
  limit?: number | undefined;
};

type NewComment = CommentPlacement & { authorId: number; text: string };

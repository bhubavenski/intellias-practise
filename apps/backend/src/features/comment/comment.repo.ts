import { filterCondition } from '@library-community/service-lib';
import { expressionBuilder, sql, type Kysely } from 'kysely';
import type { DB } from '../../db/generated/schema.generated.ts';
import { createRepoHelpers, type DbErrorHandlers } from '../../lib/repo/index.ts';
import { imageFromJoin } from '../image/image.schemas.ts';
import { POST_NOT_FOUND } from '../post/post.errors.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { UNKNOWN_COMMENT } from './comment.errors.ts';
import type { Comment, CommentPlacement } from './comment.schemas.ts';

export function createCommentRepo(db: Kysely<DB>) {
  const { run } = createRepoHelpers('comment');

  return {
    async create(comment: NewComment) {
      const inserted = await run(
        () => db.insertInto('comment').values(comment).returning('id').executeTakeFirstOrThrow(),
        { errorHandlers: mapCreateErrors() }
      );
      return inserted.map(({ id }) => id);
    },

    findPlacement(id: number) {
      return run(
        () =>
          db
            .selectFrom('comment')
            .select(['contentId', 'parentCommentId'])
            .where('id', '=', id)
            .executeTakeFirst(),
        { errorHandlers: {} }
      );
    },

    findAuthorId(id: number) {
      return run(
        async () => {
          const row = await db
            .selectFrom('comment')
            .select('authorId')
            .where('id', '=', id)
            .executeTakeFirst();
          return row?.authorId;
        },
        { errorHandlers: {} }
      );
    },

    updateText(id: number, text: string) {
      return run(
        async () => {
          await db.updateTable('comment').set({ text }).where('id', '=', id).execute();
        },
        { errorHandlers: {} }
      );
    },

    /** Its replies and likes go with it. */
    delete(id: number) {
      return run(
        async () => {
          await db.deleteFrom('comment').where('id', '=', id).execute();
        },
        { errorHandlers: {} }
      );
    },

    /** The oldest first. */
    findComments({ viewerId, limit, ...filters }: CommentFilter) {
      return run(
        async () => {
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
        },
        { errorHandlers: {} }
      );
    },
  };
}

function mapCreateErrors() {
  return {
    FOREIGN_KEY_VIOLATION: (violation) => {
      switch (violation.column) {
        // The author was deleted after their token was issued.
        case 'authorId':
          return USER_NOT_FOUND;
        // The post was deleted after it was read.
        case 'contentId':
          return POST_NOT_FOUND;
        // The comment replied to was deleted after it was read.
        case 'parentCommentId':
          return UNKNOWN_COMMENT;
        default: {
          const unhandled: never = violation.column;
          throw new Error('Unhandled foreign key', { cause: unhandled });
        }
      }
    },
  } satisfies DbErrorHandlers<'comment'>;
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

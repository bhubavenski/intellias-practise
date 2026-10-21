import { sql } from 'kysely';
import { BaseRepo } from '../../lib/repo/index.ts';
import type { Comment, CommentPlacement } from './comment.schemas.ts';

type NewComment = CommentPlacement & { authorId: number; text: string };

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

class CommentRepo extends BaseRepo<'comment'> {
  constructor() {
    super('comment');
  }

  async create(comment: NewComment) {
    const inserted = await this.write(() =>
      this.db.insertInto('comment').values(comment).returning('id').executeTakeFirstOrThrow()
    );
    return inserted.map(({ id }) => id);
  }

  findPlacement(id: number) {
    return this.read<CommentPlacement | undefined>(() =>
      this.db
        .selectFrom('comment')
        .select(['contentId', 'parentCommentId'])
        .where('id', '=', id)
        .executeTakeFirst()
    );
  }

  findAuthorId(id: number) {
    return this.read<number | undefined>(async () => {
      const row = await this.db
        .selectFrom('comment')
        .select('authorId')
        .where('id', '=', id)
        .executeTakeFirst();
      return row?.authorId;
    });
  }

  updateText(id: number, text: string) {
    return this.read<void>(async () => {
      await this.db.updateTable('comment').set({ text }).where('id', '=', id).execute();
    });
  }

  /** Its replies and likes go with it. */
  delete(id: number) {
    return this.remove(async () => {
      await this.db.deleteFrom('comment').where('id', '=', id).execute();
    });
  }

  /** The oldest first. */
  findComments({ viewerId, ids, contentId, parentCommentId, after, limit }: CommentFilter) {
    return this.read<Comment[]>(async () => {
      if (ids?.length === 0) return [];

      let query = this.db
        .selectFrom('comment')
        .innerJoin('user', 'user.id', 'comment.authorId')
        .select([
          'comment.id',
          'comment.contentId',
          'comment.authorId',
          'user.name as authorName',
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
        .orderBy('comment.id');

      if (ids !== undefined) query = query.where('comment.id', 'in', ids);
      if (contentId !== undefined) query = query.where('comment.contentId', '=', contentId);
      if (parentCommentId === null) query = query.where('comment.parentCommentId', 'is', null);
      if (typeof parentCommentId === 'number') {
        query = query.where('comment.parentCommentId', '=', parentCommentId);
      }
      if (after !== undefined) query = query.where('comment.id', '>', after);
      if (limit !== undefined) query = query.limit(limit);

      const rows = await query.execute();
      return rows.map(({ contentId: postId, authorId, authorName, ...comment }): Comment => ({
        ...comment,
        postId,
        author: { id: authorId, name: authorName },
      }));
    });
  }
}

export const commentRepo = new CommentRepo();

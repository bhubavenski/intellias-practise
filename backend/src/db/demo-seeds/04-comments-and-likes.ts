import type { Knex } from 'knex';
import { DEMO_COMMENTS, DEMO_POST_LIKES } from '../demo-data/conversations.ts';
import {
  findDemoPosts,
  findDemoReaderIds,
  hoursAfter,
  idOf,
  postKeyOf,
  refuseInProduction,
} from '../demo-data/lookups.ts';

/** Replaces the demo readers' comments, replies and likes on the demo posts. */
export async function seed(knex: Knex): Promise<void> {
  refuseInProduction();

  await knex.transaction(async (trx) => {
    const readerIds = await findDemoReaderIds(trx);
    const userIds = [...readerIds.values()];
    const posts = await findDemoPosts(trx);

    await trx('comment').whereIn('authorId', userIds).delete();
    await trx('content_like_xref').whereIn('userId', userIds).delete();

    for (const comment of DEMO_COMMENTS) {
      const post = posts.get(postKeyOf(comment.post));
      if (post === undefined) {
        throw new Error(`Could not find the post "${postKeyOf(comment.post)}" to comment on`);
      }

      const createdAt = hoursAfter(post.createdAt, comment.hoursAfterPost);
      const commentId = await insertComment(trx, {
        contentId: post.id,
        authorId: idOf(readerIds, comment.author, 'reader'),
        parentCommentId: null,
        text: comment.text,
        createdAt,
      });
      await likeComment(trx, readerIds, commentId, comment.likedBy, createdAt);

      for (const [index, reply] of comment.replies.entries()) {
        const repliedAt = hoursAfter(createdAt, index + 1);
        const replyId = await insertComment(trx, {
          contentId: post.id,
          authorId: idOf(readerIds, reply.author, 'reader'),
          parentCommentId: commentId,
          text: reply.text,
          createdAt: repliedAt,
        });
        await likeComment(trx, readerIds, replyId, reply.likedBy, repliedAt);
      }
    }

    for (const { post: ref, likedBy } of DEMO_POST_LIKES) {
      const post = posts.get(postKeyOf(ref));
      if (post === undefined)
        throw new Error(`Could not find the post "${postKeyOf(ref)}" to like`);

      await trx('content_like_xref').insert(
        likedBy.map((name, index) => ({
          userId: idOf(readerIds, name, 'reader'),
          contentId: post.id,
          createdAt: hoursAfter(post.createdAt, index + 1),
        }))
      );
    }
  });
}

type NewComment = {
  contentId: number;
  authorId: number;
  parentCommentId: number | null;
  text: string;
  createdAt: Date;
};

async function insertComment(knex: Knex, comment: NewComment): Promise<number> {
  const [row]: { id: number }[] = await knex('comment').insert(comment).returning('id');
  return row!.id;
}

async function likeComment(
  knex: Knex,
  readerIds: Map<string, number>,
  commentId: number,
  likedBy: string[],
  commentedAt: Date
) {
  if (likedBy.length === 0) return;

  await knex('comment_like_xref').insert(
    likedBy.map((name, index) => ({
      userId: idOf(readerIds, name, 'reader'),
      commentId,
      createdAt: hoursAfter(commentedAt, index + 1),
    }))
  );
}

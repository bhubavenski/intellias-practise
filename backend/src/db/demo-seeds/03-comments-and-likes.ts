import type { Kysely } from 'kysely';
import { DEMO_COMMENTS, DEMO_POST_LIKES } from '../demo-data/conversations.ts';
import {
  findDemoPosts,
  findDemoReaderIds,
  hoursAfter,
  idOf,
  postKeyOf,
  refuseInProduction,
} from '../demo-data/lookups.ts';
import type { DB } from '../generated/schema.generated.ts';

/** Replaces the demo readers' comments, replies and likes on the demo posts. */
export async function seed(db: Kysely<DB>): Promise<void> {
  refuseInProduction();

  await db.transaction().execute(async (trx) => {
    const readerIds = await findDemoReaderIds(trx);
    const userIds = [...readerIds.values()];
    const posts = await findDemoPosts(trx);

    await trx.deleteFrom('comment').where('authorId', 'in', userIds).execute();
    await trx.deleteFrom('content_like_xref').where('userId', 'in', userIds).execute();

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

      await trx
        .insertInto('content_like_xref')
        .values(
          likedBy.map((name, index) => ({
            userId: idOf(readerIds, name, 'reader'),
            contentId: post.id,
            createdAt: hoursAfter(post.createdAt, index + 1),
          }))
        )
        .execute();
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

async function insertComment(db: Kysely<DB>, comment: NewComment): Promise<number> {
  const row = await db
    .insertInto('comment')
    .values(comment)
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

async function likeComment(
  db: Kysely<DB>,
  readerIds: Map<string, number>,
  commentId: number,
  likedBy: string[],
  commentedAt: Date
) {
  if (likedBy.length === 0) return;

  await db
    .insertInto('comment_like_xref')
    .values(
      likedBy.map((name, index) => ({
        userId: idOf(readerIds, name, 'reader'),
        commentId,
        createdAt: hoursAfter(commentedAt, index + 1),
      }))
    )
    .execute();
}

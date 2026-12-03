import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { createAppWithFakes } from '../../../../test/app-with-fakes.ts';
import { makeRegistration } from '../../../../test/users.ts';

let app: App;
let ivan: SignedUp;
let maria: SignedUp;

async function signUp(name: string): Promise<SignedUp> {
  const response = await request(app).post('/register').send(makeRegistration(name));
  return { id: response.body.user.id, accessToken: response.body.accessToken };
}

function as(user: SignedUp, test: request.Test) {
  return test.set('Authorization', `Bearer ${user.accessToken}`);
}

async function publish(user: SignedUp, draft: object): Promise<number> {
  const response = await as(user, request(app).post('/posts'))
    .set('Idempotency-Key', randomUUID())
    .send(draft);
  return response.body.post.id;
}

async function commentOn(user: SignedUp, postId: number, draft: object) {
  return as(user, request(app).post(`/posts/${postId}/comments`)).send(draft);
}

beforeEach(async () => {
  app = createAppWithFakes();
  ivan = await signUp('ivan');
  maria = await signUp('maria');
});

describe('commenting', () => {
  test('stores a comment and a reply, lists each in its place, and counts both on the post', async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });

    const comment = await commentOn(maria, postId, {
      text: 'The chapter on names is the best one.',
    });
    const reply = await commentOn(ivan, postId, {
      text: 'Agreed',
      parentCommentId: comment.body.comment.id,
    });

    const comments = await as(maria, request(app).get(`/posts/${postId}/comments`));
    const replies = await as(
      maria,
      request(app).get(`/comments/${comment.body.comment.id}/replies`)
    );
    const post = await as(maria, request(app).get(`/posts/${postId}`));
    expect(comment.status).toBe(201);
    expect(reply.status).toBe(201);
    expect(comments.body).toEqual({
      comments: [{ ...comment.body.comment, replyCount: 1 }],
      nextAfter: null,
    });
    expect(replies.body).toEqual({ comments: [reply.body.comment], nextAfter: null });
    expect(post.body.post.commentCount).toBe(2);
  });

  test('answers 422 REPLY_TO_REPLY to a reply to a reply', async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });
    const comment = await commentOn(maria, postId, { text: 'First' });
    const reply = await commentOn(ivan, postId, {
      text: 'A reply',
      parentCommentId: comment.body.comment.id,
    });

    const response = await commentOn(maria, postId, {
      text: 'A reply to the reply',
      parentCommentId: reply.body.comment.id,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('REPLY_TO_REPLY');
  });

  test("answers 422 UNKNOWN_COMMENT to a reply to another post's comment", async () => {
    const firstPost = await publish(ivan, { title: 'First' });
    const secondPost = await publish(ivan, { title: 'Second' });
    const comment = await commentOn(maria, firstPost, { text: 'On the first' });

    const response = await commentOn(maria, secondPost, {
      text: 'A reply',
      parentCommentId: comment.body.comment.id,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('UNKNOWN_COMMENT');
  });

  test('pages through the comments, the oldest first', async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });
    const ids = [];
    for (const text of ['a', 'b', 'c']) {
      ids.push((await commentOn(maria, postId, { text })).body.comment.id);
    }

    const firstPage = await as(
      maria,
      request(app).get(`/posts/${postId}/comments`).query({ limit: 2 })
    );
    const secondPage = await as(
      maria,
      request(app)
        .get(`/posts/${postId}/comments`)
        .query({ limit: 2, after: firstPage.body.nextAfter })
    );

    expect(firstPage.body.comments.map((comment: { id: number }) => comment.id)).toEqual([
      ids[0],
      ids[1],
    ]);
    expect(secondPage.body.comments.map((comment: { id: number }) => comment.id)).toEqual([ids[2]]);
    expect(secondPage.body.nextAfter).toBeNull();
  });
});

describe('editing a comment', () => {
  test('stores the new text, keeps the likes, and shows it in the list', async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });
    const comment = await commentOn(maria, postId, { text: 'Agreed' });
    const commentId = comment.body.comment.id;
    await as(ivan, request(app).put(`/comments/${commentId}/like`));

    const edited = await as(maria, request(app).put(`/comments/${commentId}`)).send({
      text: ' Changed my mind ',
    });

    const listed = await as(maria, request(app).get(`/posts/${postId}/comments`));
    expect(edited.status).toBe(200);
    expect(edited.body.comment).toMatchObject({
      id: commentId,
      text: 'Changed my mind',
      likeCount: 1,
    });
    expect(listed.body.comments).toEqual([edited.body.comment]);
  });

  test("answers 403 NOT_COMMENT_AUTHOR to editing and deleting another user's comment, and changes nothing", async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });
    const comment = await commentOn(maria, postId, { text: 'Agreed' });
    const commentId = comment.body.comment.id;

    const edited = await as(ivan, request(app).put(`/comments/${commentId}`)).send({
      text: 'Hijacked',
    });
    const deleted = await as(ivan, request(app).delete(`/comments/${commentId}`));

    const listed = await as(maria, request(app).get(`/posts/${postId}/comments`));
    expect([edited.status, deleted.status]).toEqual([403, 403]);
    expect(edited.body.code).toBe('NOT_COMMENT_AUTHOR');
    expect(listed.body.comments).toMatchObject([{ text: 'Agreed' }]);
  });

  test('answers 404 COMMENT_NOT_FOUND to editing a comment that is gone', async () => {
    const response = await as(maria, request(app).put('/comments/999')).send({ text: 'Agreed' });

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('COMMENT_NOT_FOUND');
  });
});

describe('deleting a comment', () => {
  test('deletes it with its replies, and takes them off the count of the post', async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });
    const comment = await commentOn(maria, postId, { text: 'Agreed' });
    const commentId = comment.body.comment.id;
    await commentOn(ivan, postId, { text: 'Thanks', parentCommentId: commentId });

    const deleted = await as(maria, request(app).delete(`/comments/${commentId}`));

    const listed = await as(maria, request(app).get(`/posts/${postId}/comments`));
    const post = await as(maria, request(app).get(`/posts/${postId}`));
    expect(deleted.status).toBe(204);
    expect(listed.body.comments).toEqual([]);
    expect(post.body.post.commentCount).toBe(0);
  });
});

describe("another user's private post", () => {
  test('answers 404 to listing, writing and replying to its comments, and to liking them', async () => {
    const postId = await publish(ivan, { title: 'Only for me', visibility: 'private' });
    const ownComment = await commentOn(ivan, postId, { text: 'A note to myself' });
    const commentId = ownComment.body.comment.id;

    const listed = await as(maria, request(app).get(`/posts/${postId}/comments`));
    const written = await commentOn(maria, postId, { text: 'Can I?' });
    const replies = await as(maria, request(app).get(`/comments/${commentId}/replies`));
    const liked = await as(maria, request(app).put(`/comments/${commentId}/like`));

    expect(ownComment.status).toBe(201);
    expect([listed.status, written.status, replies.status, liked.status]).toEqual([
      404, 404, 404, 404,
    ]);
    expect(listed.body.code).toBe('POST_NOT_FOUND');
    expect(replies.body.code).toBe('COMMENT_NOT_FOUND');
  });
});

describe('liking a comment', () => {
  test("counts a like once however often it's given, and takes it back", async () => {
    const postId = await publish(ivan, { title: 'Finished Clean Code' });
    const comment = await commentOn(maria, postId, { text: 'Agreed' });
    const commentId = comment.body.comment.id;

    await as(ivan, request(app).put(`/comments/${commentId}/like`));
    await as(ivan, request(app).put(`/comments/${commentId}/like`));
    const liked = await as(ivan, request(app).get(`/posts/${postId}/comments`));
    await as(ivan, request(app).delete(`/comments/${commentId}/like`));
    const unliked = await as(ivan, request(app).get(`/posts/${postId}/comments`));

    expect(liked.body.comments[0]).toMatchObject({ likeCount: 1, likedByMe: true });
    expect(unliked.body.comments[0]).toMatchObject({ likeCount: 0, likedByMe: false });
  });
});

type App = ReturnType<typeof createAppWithFakes>;
type SignedUp = { id: number; accessToken: string };

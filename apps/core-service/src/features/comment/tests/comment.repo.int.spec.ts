import { beforeEach, describe, expect, test } from 'vitest';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { commentLikeRepo, commentRepo, postRepo, userRepo } from '../../../../test/repos.ts';
import { POST_NOT_FOUND } from '../../post/post.errors.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { COMMENT_NOT_FOUND, UNKNOWN_COMMENT } from '../comment.errors.ts';

let ivanId: number;
let mariaId: number;
let postId: number;

beforeEach(async () => {
  ivanId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
  mariaId = (await userRepo.create(makeNewUser('maria')))._unsafeUnwrap().id;
  postId = (
    await postRepo.create({
      authorId: ivanId,
      visibility: 'public',
      title: 'Finished Clean Code',
      summary: null,
      body: '',
      cover: null,
      bookId: null,
      tagIds: [],
    })
  )._unsafeUnwrap();
});

async function comment(authorId: number, text: string, parentCommentId: number | null = null) {
  return (
    await commentRepo.create({ contentId: postId, authorId, parentCommentId, text })
  )._unsafeUnwrap();
}

async function findComments(...args: Parameters<typeof commentRepo.findComments>) {
  return (await commentRepo.findComments(...args))._unsafeUnwrap();
}

describe('create, then findComments', () => {
  test('stores a comment with its author, and counts its replies and likes', async () => {
    const id = await comment(mariaId, 'The chapter on names is the best one.');
    await comment(ivanId, 'Agreed', id);
    await commentLikeRepo.like(ivanId, id);

    expect(await findComments({ viewerId: ivanId, ids: [id] })).toEqual([
      {
        id,
        postId,
        author: { id: mariaId, name: 'maria', avatar: null },
        text: 'The chapter on names is the best one.',
        parentCommentId: null,
        replyCount: 1,
        likeCount: 1,
        likedByMe: true,
        createdAt: expect.any(Date),
      },
    ]);
  });

  test.each([
    { key: 'contentId', error: POST_NOT_FOUND, change: () => ({ contentId: postId + 1 }) },
    { key: 'authorId', error: USER_NOT_FOUND, change: () => ({ authorId: mariaId + 1 }) },
    { key: 'parentCommentId', error: UNKNOWN_COMMENT, change: () => ({ parentCommentId: 999 }) },
  ])('returns $error.type for a $key that no row has', async ({ error, change }) => {
    const result = await commentRepo.create({
      contentId: postId,
      authorId: mariaId,
      parentCommentId: null,
      text: 'Agreed',
      ...change(),
    });

    expect(result._unsafeUnwrapErr()).toEqual(error);
  });
});

describe('findComments', () => {
  test('finds no comment for an empty list of ids', async () => {
    await comment(mariaId, 'The chapter on names is the best one.');

    expect(await findComments({ viewerId: ivanId, ids: [] })).toEqual([]);
  });

  test("returns the author's avatar", async () => {
    const portrait = await insertImageRow(mariaId);
    await db
      .updateTable('user')
      .set({ avatarImageId: portrait.id })
      .where('id', '=', mariaId)
      .execute();
    const id = await comment(mariaId, 'The chapter on names is the best one.');

    const [found] = await findComments({ viewerId: ivanId, ids: [id] });
    expect(found?.author).toEqual({
      id: mariaId,
      name: 'maria',
      avatar: { id: portrait.id, width: 1600, height: 900 },
    });
  });

  test("lists a post's comments without their replies, the oldest first", async () => {
    const first = await comment(mariaId, 'First');
    await comment(ivanId, 'A reply', first);
    const second = await comment(ivanId, 'Second');

    const found = await findComments({
      viewerId: ivanId,
      contentId: postId,
      parentCommentId: null,
    });

    expect(found.map((found) => found.id)).toEqual([first, second]);
  });

  test("lists a comment's replies, the oldest first", async () => {
    const parent = await comment(mariaId, 'First');
    const firstReply = await comment(ivanId, 'A reply', parent);
    const secondReply = await comment(mariaId, 'Another', parent);

    const found = await findComments({ viewerId: ivanId, parentCommentId: parent });

    expect(found.map((found) => found.id)).toEqual([firstReply, secondReply]);
  });

  test('returns only the comments newer than `after`, at most `limit`', async () => {
    const ids = [];
    for (const text of ['a', 'b', 'c', 'd']) ids.push(await comment(mariaId, text));

    const found = await findComments({
      viewerId: ivanId,
      contentId: postId,
      parentCommentId: null,
      after: ids[0],
      limit: 2,
    });

    expect(found.map((found) => found.id)).toEqual([ids[1], ids[2]]);
  });
});

describe('findPlacement', () => {
  test('returns the post and the parent of a reply', async () => {
    const parent = await comment(mariaId, 'First');
    const reply = await comment(ivanId, 'A reply', parent);

    expect((await commentRepo.findPlacement(reply))._unsafeUnwrap()).toEqual({
      contentId: postId,
      parentCommentId: parent,
    });
  });
});

describe('findAuthorId', () => {
  test('returns the id of the comment author, and undefined for an id no comment has', async () => {
    const id = await comment(mariaId, 'First');

    expect((await commentRepo.findAuthorId(id))._unsafeUnwrap()).toBe(mariaId);
    expect((await commentRepo.findAuthorId(id + 1))._unsafeUnwrap()).toBeUndefined();
  });
});

describe('updateText', () => {
  test('replaces the text of that comment only', async () => {
    const id = await comment(mariaId, 'First');
    const other = await comment(mariaId, 'Second');

    await commentRepo.updateText(id, 'Changed my mind');

    const found = await findComments({ viewerId: ivanId, ids: [id, other] });
    expect(found.map(({ text }) => text)).toEqual(['Changed my mind', 'Second']);
  });
});

describe('likes', () => {
  test("counts a like once however often it's given, and takes it back", async () => {
    const id = await comment(mariaId, 'First');
    await commentLikeRepo.like(ivanId, id);
    await commentLikeRepo.like(ivanId, id);
    const [liked] = await findComments({ viewerId: ivanId, ids: [id] });

    await commentLikeRepo.unlike(ivanId, id);

    const [unliked] = await findComments({ viewerId: ivanId, ids: [id] });
    expect(liked).toMatchObject({ likeCount: 1, likedByMe: true });
    expect(unliked).toMatchObject({ likeCount: 0, likedByMe: false });
  });

  test('returns COMMENT_NOT_FOUND for a like of a comment that does not exist', async () => {
    const result = await commentLikeRepo.like(ivanId, 999);

    expect(result._unsafeUnwrapErr()).toEqual(COMMENT_NOT_FOUND);
  });

  test('returns USER_NOT_FOUND for a like by a user that does not exist', async () => {
    const id = await comment(mariaId, 'First');

    const result = await commentLikeRepo.like(mariaId + 1, id);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });
});

describe('deleting', () => {
  test('deleting a comment deletes its replies and likes, and keeps its siblings', async () => {
    const parent = await comment(mariaId, 'First');
    const sibling = await comment(mariaId, 'Second');
    await comment(ivanId, 'A reply', parent);
    await commentLikeRepo.like(ivanId, parent);

    await commentRepo.delete(parent);

    const found = await findComments({ viewerId: ivanId, contentId: postId });
    expect(found.map(({ id }) => id)).toEqual([sibling]);
  });

  test('deleting a post deletes its comments and their replies', async () => {
    const parent = await comment(mariaId, 'First');
    await comment(ivanId, 'A reply', parent);

    await postRepo.delete(postId);

    expect(await findComments({ viewerId: ivanId, contentId: postId })).toEqual([]);
  });

  test('deleting a user deletes their comments, with the replies to them', async () => {
    const parent = await comment(mariaId, 'First');
    await comment(ivanId, 'A reply', parent);

    await userRepo.delete(mariaId);

    expect(await findComments({ viewerId: ivanId, contentId: postId })).toEqual([]);
  });
});

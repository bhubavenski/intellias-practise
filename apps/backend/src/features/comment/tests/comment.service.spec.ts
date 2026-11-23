import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import type { InvalidRef } from '../../../lib/repo/index.ts';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { Comment } from '../comment.schemas.ts';
import { createCommentService, type CommentDeps, type CommentService } from '../comment.service.ts';

const ivanId = 1;
const mariaId = 2;
const postId = 101;

function makeComment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: 501,
    postId,
    author: { id: mariaId, name: 'maria', avatar: null },
    text: 'Agreed',
    parentCommentId: null,
    replyCount: 0,
    likeCount: 0,
    likedByMe: false,
    createdAt: new Date('2026-10-19T10:05:00Z'),
    ...overrides,
  };
}

function invalidRef<K extends string>(key: K): InvalidRef<K> {
  return {
    type: 'INVALID_REF',
    entity: 'comment',
    key,
    cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
  };
}

let deps: { [K in keyof CommentDeps]: Mocked<CommentDeps[K]> };
let commentService: CommentService;

beforeEach(() => {
  deps = {
    commentRepo: {
      create: vi.fn(async () => ok(501)),
      findPlacement: vi.fn(async () => ok({ contentId: postId, parentCommentId: null })),
      findAuthorId: vi.fn(async () => ok(mariaId)),
      findComments: vi.fn(async () => ok([makeComment()])),
      updateText: vi.fn(async () => ok(undefined)),
      delete: vi.fn(async () => ok(undefined)),
    },
    commentLikeRepo: {
      like: vi.fn(async () => ok(undefined)),
      unlike: vi.fn(async () => ok(undefined)),
    },
    postService: { checkPostReadable: vi.fn(async () => ok(undefined)) },
  };
  commentService = createCommentService(deps);
});

describe('createComment', () => {
  test('stores a comment on a post the author may read, and returns it as stored', async () => {
    const result = await commentService.createComment(postId, mariaId, {
      text: 'Agreed',
      parentCommentId: null,
    });

    expect(result._unsafeUnwrap()).toEqual(makeComment());
    expect(deps.postService.checkPostReadable).toHaveBeenCalledWith(postId, mariaId);
    expect(deps.commentRepo.create).toHaveBeenCalledExactlyOnceWith({
      contentId: postId,
      authorId: mariaId,
      parentCommentId: null,
      text: 'Agreed',
    });
  });

  test('returns POST_NOT_FOUND for a post the author may not read, without storing', async () => {
    deps.postService.checkPostReadable.mockImplementation(async () =>
      err({ type: 'POST_NOT_FOUND' })
    );

    const result = await commentService.createComment(postId, mariaId, {
      text: 'Agreed',
      parentCommentId: null,
    });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
    expect(deps.commentRepo.create).not.toHaveBeenCalled();
  });

  test('stores a reply to a comment on the same post', async () => {
    await commentService.createComment(postId, ivanId, { text: 'Thanks', parentCommentId: 501 });

    expect(deps.commentRepo.findPlacement).toHaveBeenCalledWith(501);
    expect(deps.commentRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ parentCommentId: 501 })
    );
  });

  test('returns REPLY_TO_REPLY for a reply to a reply, without storing', async () => {
    deps.commentRepo.findPlacement.mockImplementation(async () =>
      ok({ contentId: postId, parentCommentId: 500 })
    );

    const result = await commentService.createComment(postId, ivanId, {
      text: 'Thanks',
      parentCommentId: 501,
    });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'REPLY_TO_REPLY' });
    expect(deps.commentRepo.create).not.toHaveBeenCalled();
  });

  test.each([
    { placement: { contentId: 102, parentCommentId: null }, what: "another post's comment" },
    { placement: undefined, what: 'an id that no comment has' },
  ])('returns UNKNOWN_COMMENT for a reply to $what', async ({ placement }) => {
    deps.commentRepo.findPlacement.mockImplementation(async () => ok(placement));

    const result = await commentService.createComment(postId, ivanId, {
      text: 'Thanks',
      parentCommentId: 501,
    });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_COMMENT' });
  });

  test.each([
    { key: 'authorId', error: 'USER_NOT_FOUND', when: 'the author was deleted' },
    { key: 'contentId', error: 'POST_NOT_FOUND', when: 'the post was deleted' },
    { key: 'parentCommentId', error: 'UNKNOWN_COMMENT', when: 'the parent was deleted' },
  ] as const)('returns $error when $when after the checks', async ({ key, error }) => {
    deps.commentRepo.create.mockImplementation(async () => err(invalidRef(key)));

    const result = await commentService.createComment(postId, mariaId, {
      text: 'Agreed',
      parentCommentId: null,
    });

    expect(result._unsafeUnwrapErr()).toEqual({ type: error });
  });
});

describe('replaceComment', () => {
  test('stores the new text of the own comment, and returns the comment as stored', async () => {
    deps.commentRepo.findComments.mockImplementation(async () =>
      ok([makeComment({ text: 'Changed my mind' })])
    );

    const result = await commentService.replaceComment(501, mariaId, { text: 'Changed my mind' });

    expect(result._unsafeUnwrap()).toEqual(makeComment({ text: 'Changed my mind' }));
    expect(deps.commentRepo.updateText).toHaveBeenCalledExactlyOnceWith(501, 'Changed my mind');
    expect(deps.commentRepo.findComments).toHaveBeenCalledWith({ viewerId: mariaId, ids: [501] });
  });

  test("returns NOT_COMMENT_AUTHOR for another user's comment, without storing", async () => {
    const result = await commentService.replaceComment(501, ivanId, { text: 'Changed my mind' });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_COMMENT_AUTHOR' });
    expect(deps.commentRepo.updateText).not.toHaveBeenCalled();
  });

  test('returns COMMENT_NOT_FOUND for a comment on a post the editor may not read, without storing', async () => {
    deps.postService.checkPostReadable.mockImplementation(async () =>
      err({ type: 'POST_NOT_FOUND' })
    );

    const result = await commentService.replaceComment(501, mariaId, { text: 'Changed my mind' });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'COMMENT_NOT_FOUND' });
    expect(deps.commentRepo.updateText).not.toHaveBeenCalled();
  });

  test('returns COMMENT_NOT_FOUND for an id that no comment has', async () => {
    deps.commentRepo.findPlacement.mockImplementation(async () => ok(undefined));

    const result = await commentService.replaceComment(501, mariaId, { text: 'Changed my mind' });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'COMMENT_NOT_FOUND' });
  });
});

describe('deleteComment', () => {
  test('deletes the own comment', async () => {
    const result = await commentService.deleteComment(501, mariaId);

    expect(result.isOk()).toBe(true);
    expect(deps.commentRepo.delete).toHaveBeenCalledExactlyOnceWith(501);
  });

  test("returns NOT_COMMENT_AUTHOR for another user's comment, without deleting", async () => {
    const result = await commentService.deleteComment(501, ivanId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_COMMENT_AUTHOR' });
    expect(deps.commentRepo.delete).not.toHaveBeenCalled();
  });

  test('returns COMMENT_NOT_FOUND for a comment on a post the editor may not read, without deleting', async () => {
    deps.postService.checkPostReadable.mockImplementation(async () =>
      err({ type: 'POST_NOT_FOUND' })
    );

    const result = await commentService.deleteComment(501, mariaId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'COMMENT_NOT_FOUND' });
    expect(deps.commentRepo.delete).not.toHaveBeenCalled();
  });
});

describe('getCommentsBy', () => {
  test("asks for one more than the page of the post's comments, and gives nextAfter", async () => {
    deps.commentRepo.findComments.mockImplementation(async () =>
      ok([makeComment({ id: 1 }), makeComment({ id: 2 }), makeComment({ id: 3 })])
    );

    const result = await commentService.getCommentsBy(postId, ivanId, { after: 0, limit: 2 });

    expect(result._unsafeUnwrap()).toEqual({
      comments: [makeComment({ id: 1 }), makeComment({ id: 2 })],
      nextAfter: 2,
    });
    expect(deps.commentRepo.findComments).toHaveBeenCalledWith({
      viewerId: ivanId,
      contentId: postId,
      parentCommentId: null,
      after: 0,
      limit: 3,
    });
  });

  test('returns POST_NOT_FOUND for a post the viewer may not read, without listing', async () => {
    deps.postService.checkPostReadable.mockImplementation(async () =>
      err({ type: 'POST_NOT_FOUND' })
    );

    const result = await commentService.getCommentsBy(postId, mariaId, { limit: 20 });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
    expect(deps.commentRepo.findComments).not.toHaveBeenCalled();
  });
});

describe('getRepliesBy', () => {
  test("lists the comment's replies", async () => {
    await commentService.getRepliesBy(501, ivanId, { limit: 20 });

    expect(deps.commentRepo.findComments).toHaveBeenCalledWith({
      viewerId: ivanId,
      parentCommentId: 501,
      after: undefined,
      limit: 21,
    });
  });

  test('returns COMMENT_NOT_FOUND for a comment on a post the viewer may not read', async () => {
    deps.postService.checkPostReadable.mockImplementation(async () =>
      err({ type: 'POST_NOT_FOUND' })
    );

    const result = await commentService.getRepliesBy(501, mariaId, { limit: 20 });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'COMMENT_NOT_FOUND' });
  });

  test('returns COMMENT_NOT_FOUND for an id that no comment has', async () => {
    deps.commentRepo.findPlacement.mockImplementation(async () => ok(undefined));

    const result = await commentService.getRepliesBy(501, mariaId, { limit: 20 });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'COMMENT_NOT_FOUND' });
  });
});

describe('likeComment and unlikeComment', () => {
  test("adds and removes the user's like of a comment they may read", async () => {
    await commentService.likeComment(501, ivanId);
    await commentService.unlikeComment(501, ivanId);

    expect(deps.commentLikeRepo.like).toHaveBeenCalledExactlyOnceWith(ivanId, 501);
    expect(deps.commentLikeRepo.unlike).toHaveBeenCalledExactlyOnceWith(ivanId, 501);
  });

  test('returns COMMENT_NOT_FOUND for a comment on a post the user may not read', async () => {
    deps.postService.checkPostReadable.mockImplementation(async () =>
      err({ type: 'POST_NOT_FOUND' })
    );

    const result = await commentService.likeComment(501, mariaId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'COMMENT_NOT_FOUND' });
    expect(deps.commentLikeRepo.like).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user was deleted after their token was issued', async () => {
    deps.commentLikeRepo.like.mockImplementation(async () => err(invalidRef('userId')));

    const result = await commentService.likeComment(501, ivanId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

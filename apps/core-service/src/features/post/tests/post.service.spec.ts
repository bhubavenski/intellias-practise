import { err, ok } from 'neverthrow';
import { afterEach, beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import { IMAGE_SERVICE_UNAVAILABLE } from '../../image-client/image-client.errors.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { IDEMPOTENCY_KEY_TAKEN, IMAGE_IN_USE } from '../post.errors.ts';
import type { PostForPermissionCheck } from '../post.repo.ts';
import type {
  FeedPeriod,
  NewPost,
  Post,
  PostDraft,
  PostMatch,
  PostType,
  WallPage,
} from '../post.schemas.ts';
import { createPostService, type PostDeps, type PostService } from '../post.service.ts';

const ivanId = 1;
const mariaId = 2;
const law = { id: 10, name: 'Law' };
const coverId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';
const newCoverId = '7d3c1e2a-1b4f-4c8e-9a6d-5e2f3b4c5d6e';
const idempotencyKey = '8e03978e-40d5-43e8-bc93-6894a57f9324';
const noMatch: PostMatch = { query: undefined, tagIds: [], bookKey: undefined, areas: [] };

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 101,
    author: { id: ivanId, name: 'ivan', avatar: null },
    visibility: 'public',
    title: 'Finished Clean Code',
    summary: null,
    body: '',
    coverImage: null,
    book: null,
    tags: [],
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    isRepost: false,
    repostOf: null,
    repostCount: 0,
    createdAt: new Date('2026-10-19T09:30:00Z'),
    updatedAt: new Date('2026-10-19T09:30:00Z'),
    ...overrides,
  };
}

function makeDraft(overrides: Partial<PostDraft> = {}): PostDraft {
  return {
    title: 'Finished Clean Code',
    summary: null,
    body: '',
    coverImageId: null,
    bookKey: null,
    tags: [],
    visibility: 'public',
    ...overrides,
  };
}

function makeNewPost(overrides: Partial<NewPost> = {}): NewPost {
  return { ...makeDraft(), repostOfId: null, ...overrides };
}

function makePostForPermissionCheck(
  overrides: Partial<PostForPermissionCheck> = {}
): PostForPermissionCheck {
  return {
    authorId: ivanId,
    visibility: 'public',
    isReadableByViewer: true,
    coverImageId: null,
    isRepost: false,
    repostOfId: null,
    ...overrides,
  };
}

let deps: { [K in keyof PostDeps]: Mocked<PostDeps[K]> };
let postService: PostService;

beforeEach(() => {
  deps = {
    postRepo: {
      create: vi.fn(async () => ok(101)),
      update: vi.fn(async () => ok(undefined)),
      delete: vi.fn(async () => ok(undefined)),
      findPostForPermissionCheck: vi.fn(async () => ok(makePostForPermissionCheck())),
      findPostIdByIdempotencyKey: vi.fn(async () => ok(undefined)),
      findPosts: vi.fn(async () => ok([makePost()])),
      findTrendingPosts: vi.fn(async () => ok([makePost()])),
      countWallPosts: vi.fn(async () => ok({ tags: [{ tag: law, postCount: 2 }], books: [] })),
    },
    userService: { getUserBy: vi.fn(async () => ok({ id: ivanId, name: 'ivan' })) },
    tagService: { findOrCreateTags: vi.fn(async () => ok([law])) },
    imageService: {
      getOwnImageBy: vi.fn(async (imageId: string, ownerId: number) =>
        ok({ id: imageId, ownerId, width: 1600, height: 900 })
      ),
      deleteImage: vi.fn(async () => {}),
    },
    bookService: { getBookIdBy: vi.fn(async () => ok(5)) },
    contentLikeRepo: {
      like: vi.fn(async () => ok(undefined)),
      unlike: vi.fn(async () => ok(undefined)),
    },
  };
  postService = createPostService(deps);
});

describe('createPost', () => {
  test("stores the draft with its tags' ids, and returns the post as stored", async () => {
    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ tags: ['law'] })
    );

    expect(result._unsafeUnwrap()).toEqual({ post: makePost(), isReplayed: false });
    expect(deps.tagService.findOrCreateTags).toHaveBeenCalledWith(['law']);
    expect(deps.postRepo.create).toHaveBeenCalledWith({
      authorId: ivanId,
      visibility: 'public',
      title: 'Finished Clean Code',
      summary: null,
      body: '',
      cover: null,
      bookId: null,
      tagIds: [law.id],
      repostOfId: null,
      idempotencyKey,
    });
    expect(deps.postRepo.findPosts).toHaveBeenCalledWith({ viewerId: ivanId, postIds: [101] });
  });

  test('returns the post that an earlier request with the key published, and stores nothing', async () => {
    deps.postRepo.findPostIdByIdempotencyKey.mockImplementation(async () => ok(101));

    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ title: 'Changed after the first request', coverImageId: coverId })
    );

    expect(result._unsafeUnwrap()).toEqual({ post: makePost(), isReplayed: true });
    expect(deps.postRepo.findPostIdByIdempotencyKey).toHaveBeenCalledWith(ivanId, idempotencyKey);
    expect(deps.imageService.getOwnImageBy).not.toHaveBeenCalled();
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test('returns the post of another request with the key when storing finds the key taken', async () => {
    deps.postRepo.findPostIdByIdempotencyKey
      .mockImplementationOnce(async () => ok(undefined))
      .mockImplementationOnce(async () => ok(101));
    deps.postRepo.create.mockImplementation(async () => err(IDEMPOTENCY_KEY_TAKEN));

    const result = await postService.createPost(ivanId, idempotencyKey, makeNewPost());

    expect(result._unsafeUnwrap()).toEqual({ post: makePost(), isReplayed: true });
  });

  test('throws when storing finds the key taken but no post of the author has it', async () => {
    deps.postRepo.findPostIdByIdempotencyKey.mockImplementation(async () => ok(undefined));
    deps.postRepo.create.mockImplementation(async () => err(IDEMPOTENCY_KEY_TAKEN));

    await expect(postService.createPost(ivanId, idempotencyKey, makeNewPost())).rejects.toThrow(
      'The idempotency key is taken, but no post of the author has it'
    );
  });

  test('stores as the cover the image of the author’s that media-service answers', async () => {
    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ coverImageId: coverId })
    );

    expect(result.isOk()).toBe(true);
    expect(deps.imageService.getOwnImageBy).toHaveBeenCalledWith(coverId, ivanId);
    expect(deps.postRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ cover: { id: coverId, ownerId: ivanId, width: 1600, height: 900 } })
    );
  });

  test("returns UNKNOWN_IMAGE for a cover that isn't the author's image, without storing", async () => {
    deps.imageService.getOwnImageBy.mockImplementation(async () => err({ type: 'UNKNOWN_IMAGE' }));

    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ coverImageId: coverId })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test("returns IMAGE_SERVICE_UNAVAILABLE when media-service can't check the cover, without storing", async () => {
    deps.imageService.getOwnImageBy.mockImplementation(async () => err(IMAGE_SERVICE_UNAVAILABLE));

    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ coverImageId: coverId })
    );

    expect(result._unsafeUnwrapErr()).toEqual(IMAGE_SERVICE_UNAVAILABLE);
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test("stores the id of the catalog's book with the draft's key", async () => {
    await postService.createPost(ivanId, idempotencyKey, makeNewPost({ bookKey: 'OL17618370W' }));

    expect(deps.bookService.getBookIdBy).toHaveBeenCalledWith('OL17618370W');
    expect(deps.postRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: ivanId, bookId: 5, repostOfId: null, idempotencyKey })
    );
  });

  test('returns UNKNOWN_BOOK for a key the catalog has no book for, without storing', async () => {
    deps.bookService.getBookIdBy.mockImplementation(async () => err({ type: 'UNKNOWN_BOOK' }));

    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ bookKey: 'OL1W' })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_BOOK' });
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the author was deleted after their token was issued', async () => {
    deps.postRepo.create.mockImplementation(async () => err(USER_NOT_FOUND));

    const result = await postService.createPost(ivanId, idempotencyKey, makeNewPost());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('getPostBy', () => {
  test('returns the post that the viewer may read', async () => {
    const result = await postService.getPostBy(101, mariaId);

    expect(result._unsafeUnwrap()).toEqual(makePost());
    expect(deps.postRepo.findPosts).toHaveBeenCalledWith({ viewerId: mariaId, postIds: [101] });
  });

  test('returns POST_NOT_FOUND when the repo finds no post the viewer may read', async () => {
    deps.postRepo.findPosts.mockImplementation(async () => ok([]));

    expect((await postService.getPostBy(101, mariaId))._unsafeUnwrapErr()).toEqual({
      type: 'POST_NOT_FOUND',
    });
  });
});

describe('createPost, reposting', () => {
  const originalId = 90;

  test('reposts a public post that the author may read, with or without a title', async () => {
    await postService.createPost(
      mariaId,
      idempotencyKey,
      makeNewPost({ title: null, repostOfId: originalId })
    );

    expect(deps.postRepo.findPostForPermissionCheck).toHaveBeenCalledWith(originalId, mariaId);
    expect(deps.postRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        authorId: mariaId,
        title: null,
        repostOfId: originalId,
        idempotencyKey,
      })
    );
  });

  test('reposts a post for followers that the author may read', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ visibility: 'followers' }))
    );

    await postService.createPost(mariaId, idempotencyKey, makeNewPost({ repostOfId: originalId }));

    expect(deps.postRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: mariaId, repostOfId: originalId, idempotencyKey })
    );
  });

  test('reposts the original of a repost', async () => {
    const repost = makePostForPermissionCheck({ isRepost: true, repostOfId: originalId });
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async (postId) =>
      ok(postId === 91 ? repost : makePostForPermissionCheck())
    );

    await postService.createPost(mariaId, idempotencyKey, makeNewPost({ repostOfId: 91 }));

    expect(deps.postRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ authorId: mariaId, repostOfId: originalId, idempotencyKey })
    );
  });

  test('returns UNKNOWN_POST for a post the author may not read, without storing', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ visibility: 'followers', isReadableByViewer: false }))
    );

    const result = await postService.createPost(
      mariaId,
      idempotencyKey,
      makeNewPost({ repostOfId: originalId })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_POST' });
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test('returns NOT_REPOSTABLE for the author’s own private post', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ visibility: 'private' }))
    );

    const result = await postService.createPost(
      ivanId,
      idempotencyKey,
      makeNewPost({ repostOfId: originalId })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_REPOSTABLE' });
  });

  test('returns NOT_REPOSTABLE for a repost whose original was deleted, which emptied its repostOfId', async () => {
    const repost = makePostForPermissionCheck({ isRepost: true, repostOfId: null });
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () => ok(repost));

    const result = await postService.createPost(
      mariaId,
      idempotencyKey,
      makeNewPost({ repostOfId: 91 })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_REPOSTABLE' });
  });

  test.each([
    { original: undefined, what: 'whose original is gone' },
    {
      original: makePostForPermissionCheck({ visibility: 'private' }),
      what: "whose original is the author's own private post",
    },
    {
      original: makePostForPermissionCheck({ visibility: 'followers', isReadableByViewer: false }),
      what: "whose original is for the followers of a user the author doesn't follow",
    },
  ])('returns NOT_REPOSTABLE for a repost $what', async ({ original }) => {
    const repost = makePostForPermissionCheck({ isRepost: true, repostOfId: originalId });
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async (postId) =>
      ok(postId === 91 ? repost : original)
    );

    const result = await postService.createPost(
      mariaId,
      idempotencyKey,
      makeNewPost({ repostOfId: 91 })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_REPOSTABLE' });
  });
});

describe('changePost', () => {
  test('returns MISSING_TITLE for an edit that clears the title of a post', async () => {
    const result = await postService.changePost(101, ivanId, { title: null });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'MISSING_TITLE' });
    expect(deps.postRepo.update).not.toHaveBeenCalled();
  });

  test('lets an edit clear the title of a repost', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ isRepost: true, repostOfId: 90 }))
    );

    const result = await postService.changePost(101, ivanId, { title: null });

    expect(result.isOk()).toBe(true);
  });

  test('changes only the fields that the edit has, and returns the post as stored', async () => {
    const result = await postService.changePost(101, ivanId, { visibility: 'private' });

    expect(result._unsafeUnwrap()).toEqual(makePost());
    expect(deps.postRepo.update).toHaveBeenCalledExactlyOnceWith(101, { visibility: 'private' });
    expect(deps.tagService.findOrCreateTags).not.toHaveBeenCalled();
    expect(deps.bookService.getBookIdBy).not.toHaveBeenCalled();
    expect(deps.imageService.getOwnImageBy).not.toHaveBeenCalled();
  });

  test('stores the changed book by its id, and the changed tags by their ids', async () => {
    await postService.changePost(101, ivanId, { bookKey: 'OL17618370W', tags: ['law'] });

    expect(deps.postRepo.update).toHaveBeenCalledExactlyOnceWith(101, {
      bookId: 5,
      tagIds: [law.id],
    });
  });

  test('stores a removed book as null, without looking it up', async () => {
    await postService.changePost(101, ivanId, { bookKey: null });

    expect(deps.postRepo.update).toHaveBeenCalledExactlyOnceWith(101, { bookId: null });
    expect(deps.bookService.getBookIdBy).not.toHaveBeenCalled();
  });

  test("returns NOT_POST_AUTHOR for another user's public post, without changing it", async () => {
    const result = await postService.changePost(101, mariaId, { body: 'Notes' });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_POST_AUTHOR' });
    expect(deps.postRepo.update).not.toHaveBeenCalled();
  });

  test("returns POST_NOT_FOUND for another user's private post, so that it isn't told", async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ visibility: 'private', isReadableByViewer: false }))
    );

    const result = await postService.changePost(101, mariaId, { body: 'Notes' });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
  });

  test('returns POST_NOT_FOUND for an id nobody has', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () => ok(undefined));

    const result = await postService.changePost(101, ivanId, { body: 'Notes' });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
  });

  test('deletes the cover that the edit replaces, once the post is updated', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );

    await postService.changePost(101, ivanId, { coverImageId: newCoverId });

    expect(deps.imageService.getOwnImageBy).toHaveBeenCalledExactlyOnceWith(newCoverId, ivanId);
    expect(deps.postRepo.update).toHaveBeenCalledExactlyOnceWith(101, {
      cover: { id: newCoverId, ownerId: ivanId, width: 1600, height: 900 },
    });
    expect(deps.imageService.deleteImage).toHaveBeenCalledExactlyOnceWith(coverId);
    expect(deps.postRepo.update.mock.invocationCallOrder[0]).toBeLessThan(
      deps.imageService.deleteImage.mock.invocationCallOrder[0]!
    );
  });

  test('deletes the cover that the edit removes', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );

    await postService.changePost(101, ivanId, { coverImageId: null });

    expect(deps.postRepo.update).toHaveBeenCalledExactlyOnceWith(101, { cover: null });
    expect(deps.imageService.deleteImage).toHaveBeenCalledExactlyOnceWith(coverId);
  });

  test('keeps the cover that the edit sends again', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );

    await postService.changePost(101, ivanId, { coverImageId: coverId });

    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });

  test('keeps the cover that the edit leaves out', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );

    await postService.changePost(101, ivanId, { title: 'Halfway through Clean Code' });

    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });

  test('keeps the old cover when the new one is taken', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );
    deps.postRepo.update.mockImplementation(async () => err(IMAGE_IN_USE));

    const result = await postService.changePost(101, ivanId, { coverImageId: newCoverId });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_IN_USE' });
    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });

  test("returns IMAGE_SERVICE_UNAVAILABLE when media-service can't check the new cover, and keeps the old one", async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );
    deps.imageService.getOwnImageBy.mockImplementation(async () => err(IMAGE_SERVICE_UNAVAILABLE));

    const result = await postService.changePost(101, ivanId, { coverImageId: newCoverId });

    expect(result._unsafeUnwrapErr()).toEqual(IMAGE_SERVICE_UNAVAILABLE);
    expect(deps.postRepo.update).not.toHaveBeenCalled();
    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });
});

describe('likePost', () => {
  test("adds the user's like to a post they may read", async () => {
    const result = await postService.likePost(101, mariaId);

    expect(result.isOk()).toBe(true);
    expect(deps.contentLikeRepo.like).toHaveBeenCalledExactlyOnceWith(mariaId, 101);
  });

  test("returns POST_NOT_FOUND for another user's private post, without liking it", async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ visibility: 'private', isReadableByViewer: false }))
    );

    const result = await postService.likePost(101, mariaId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
    expect(deps.contentLikeRepo.like).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user was deleted after their token was issued', async () => {
    deps.contentLikeRepo.like.mockImplementation(async () => err(USER_NOT_FOUND));

    const result = await postService.likePost(101, mariaId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('unlikePost', () => {
  test("removes the user's like from a post they may read", async () => {
    const result = await postService.unlikePost(101, mariaId);

    expect(result.isOk()).toBe(true);
    expect(deps.contentLikeRepo.unlike).toHaveBeenCalledExactlyOnceWith(mariaId, 101);
  });
});

describe('checkPostReadable', () => {
  test('is ok for a post that the repo finds readable by the viewer', async () => {
    const result = await postService.checkPostReadable(101, mariaId);

    expect(result.isOk()).toBe(true);
    expect(deps.postRepo.findPostForPermissionCheck).toHaveBeenCalledWith(101, mariaId);
  });

  test('returns POST_NOT_FOUND for a post that the repo finds unreadable by the viewer', async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ visibility: 'followers', isReadableByViewer: false }))
    );

    expect((await postService.checkPostReadable(101, mariaId))._unsafeUnwrapErr()).toEqual({
      type: 'POST_NOT_FOUND',
    });
  });
});

describe('deletePost', () => {
  test("deletes the author's post and its cover", async () => {
    deps.postRepo.findPostForPermissionCheck.mockImplementation(async () =>
      ok(makePostForPermissionCheck({ coverImageId: coverId }))
    );

    const result = await postService.deletePost(101, ivanId);

    expect(result.isOk()).toBe(true);
    expect(deps.postRepo.delete).toHaveBeenCalledExactlyOnceWith(101);
    expect(deps.imageService.deleteImage).toHaveBeenCalledExactlyOnceWith(coverId);
  });

  test("returns NOT_POST_AUTHOR for another user's post, without deleting it", async () => {
    const result = await postService.deletePost(101, mariaId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_POST_AUTHOR' });
    expect(deps.postRepo.delete).not.toHaveBeenCalled();
  });
});

describe('getPostsBy', () => {
  function makeWallPage(overrides: Partial<WallPage> = {}): WallPage {
    return { match: noMatch, visibilities: [], before: undefined, limit: 20, ...overrides };
  }

  test('asks for one post more than the page, and gives the last one’s id as nextBefore', async () => {
    deps.postRepo.findPosts.mockImplementation(async () =>
      ok([makePost({ id: 30 }), makePost({ id: 20 }), makePost({ id: 10 })])
    );

    const result = await postService.getPostsBy(
      ivanId,
      mariaId,
      makeWallPage({ before: 40, limit: 2 })
    );

    expect(result._unsafeUnwrap()).toEqual({
      posts: [makePost({ id: 30 }), makePost({ id: 20 })],
      nextBefore: 20,
    });
    expect(deps.postRepo.findPosts).toHaveBeenCalledWith({
      viewerId: mariaId,
      authorId: ivanId,
      match: noMatch,
      visibilities: [],
      isRepost: undefined,
      beforePostId: 40,
      limit: 3,
    });
  });

  test('passes the tags, the book, the areas and the visibilities to the repo', async () => {
    const match: PostMatch = {
      ...noMatch,
      tagIds: [law.id],
      bookKey: 'OL17618370W',
      areas: ['architecture'],
    };

    await postService.getPostsBy(
      ivanId,
      ivanId,
      makeWallPage({ match, visibilities: ['followers', 'private'] })
    );

    expect(deps.postRepo.findPosts).toHaveBeenCalledWith(
      expect.objectContaining({ match, visibilities: ['followers', 'private'] })
    );
  });

  test.each<{ type: PostType; isRepost: boolean }>([
    { type: 'original', isRepost: false },
    { type: 'repost', isRepost: true },
  ])('asks for the posts with isRepost $isRepost for the type $type', async ({ type, isRepost }) => {
    await postService.getPostsBy(ivanId, mariaId, makeWallPage({ type }));

    expect(deps.postRepo.findPosts).toHaveBeenCalledWith(expect.objectContaining({ isRepost }));
  });

  test('gives nextBefore null on the last page', async () => {
    deps.postRepo.findPosts.mockImplementation(async () => ok([makePost({ id: 30 })]));

    const result = await postService.getPostsBy(ivanId, mariaId, makeWallPage({ limit: 2 }));

    expect(result._unsafeUnwrap().nextBefore).toBeNull();
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without listing', async () => {
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await postService.getPostsBy(3, mariaId, makeWallPage());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.postRepo.findPosts).not.toHaveBeenCalled();
  });
});

describe('countUserPosts', () => {
  test("counts the posts of the user's wall that the viewer may read, by the filters", async () => {
    const match: PostMatch = { ...noMatch, tagIds: [law.id] };

    const result = await postService.countUserPosts(ivanId, mariaId, {
      match,
      visibilities: ['followers'],
      type: 'original',
    });

    expect(result._unsafeUnwrap()).toEqual({ tags: [{ tag: law, postCount: 2 }], books: [] });
    expect(deps.postRepo.countWallPosts).toHaveBeenCalledExactlyOnceWith({
      viewerId: mariaId,
      authorId: ivanId,
      match,
      visibilities: ['followers'],
      isRepost: false,
    });
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without counting', async () => {
    deps.userService.getUserBy.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await postService.countUserPosts(3, mariaId, {
      match: noMatch,
      visibilities: [],
      type: undefined,
    });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.postRepo.countWallPosts).not.toHaveBeenCalled();
  });
});

describe('the feeds', () => {
  const now = new Date('2026-10-20T12:00:00.000Z');

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('getFollowingFeedBy', () => {
    test('asks for the posts of the users the viewer follows, one more than the page, and gives the last one’s id as nextBefore', async () => {
      deps.postRepo.findPosts.mockImplementation(async () =>
        ok([makePost({ id: 30 }), makePost({ id: 20 }), makePost({ id: 10 })])
      );
      const match: PostMatch = { ...noMatch, query: 'refactor', tagIds: [law.id] };

      const result = await postService.getFollowingFeedBy(mariaId, {
        match,
        period: 'all',
        before: 40,
        limit: 2,
      });

      expect(result._unsafeUnwrap()).toEqual({
        posts: [makePost({ id: 30 }), makePost({ id: 20 })],
        nextBefore: 20,
      });
      expect(deps.postRepo.findPosts).toHaveBeenCalledExactlyOnceWith({
        viewerId: mariaId,
        followerId: mariaId,
        match,
        publishedSince: undefined,
        beforePostId: 40,
        limit: 3,
      });
    });

    test('gives nextBefore null on the last page', async () => {
      deps.postRepo.findPosts.mockImplementation(async () => ok([makePost({ id: 30 })]));

      const result = await postService.getFollowingFeedBy(mariaId, {
        match: noMatch,
        period: 'all',
        before: undefined,
        limit: 2,
      });

      expect(result._unsafeUnwrap().nextBefore).toBeNull();
    });

    test.each<{ period: FeedPeriod; since: string }>([
      { period: 'day', since: '2026-10-19T12:00:00.000Z' },
      { period: 'week', since: '2026-10-13T12:00:00.000Z' },
      { period: 'month', since: '2026-09-20T12:00:00.000Z' },
      { period: 'year', since: '2025-10-20T12:00:00.000Z' },
    ])('keeps the posts published since $since for the period $period', async ({ period, since }) => {
      await postService.getFollowingFeedBy(mariaId, {
        match: noMatch,
        period,
        before: undefined,
        limit: 20,
      });

      expect(deps.postRepo.findPosts).toHaveBeenCalledWith(
        expect.objectContaining({ publishedSince: new Date(since) })
      );
    });
  });

  describe('getTrendingFeedBy', () => {
    test('ranks the posts up to now on the first page, and gives now as rankedAt', async () => {
      const result = await postService.getTrendingFeedBy(mariaId, {
        match: noMatch,
        period: 'week',
        rankedAt: undefined,
        offset: 0,
        limit: 20,
      });

      expect(result._unsafeUnwrap()).toEqual({
        posts: [makePost()],
        rankedAt: now,
        nextOffset: null,
      });
      expect(deps.postRepo.findTrendingPosts).toHaveBeenCalledExactlyOnceWith({
        viewerId: mariaId,
        match: noMatch,
        publishedSince: new Date('2026-10-13T12:00:00.000Z'),
        rankedAt: now,
        offset: 0,
        limit: 21,
      });
    });

    test('counts the period back from the first page’s rankedAt on the next pages', async () => {
      const rankedAt = new Date('2026-10-20T09:00:00.000Z');

      const result = await postService.getTrendingFeedBy(mariaId, {
        match: noMatch,
        period: 'day',
        rankedAt,
        offset: 20,
        limit: 20,
      });

      expect(result._unsafeUnwrap().rankedAt).toEqual(rankedAt);
      expect(deps.postRepo.findTrendingPosts).toHaveBeenCalledWith(
        expect.objectContaining({
          publishedSince: new Date('2026-10-19T09:00:00.000Z'),
          rankedAt,
          offset: 20,
        })
      );
    });

    test('gives the offset after the page as nextOffset when there are more posts', async () => {
      deps.postRepo.findTrendingPosts.mockImplementation(async () =>
        ok([makePost({ id: 30 }), makePost({ id: 20 }), makePost({ id: 10 })])
      );

      const result = await postService.getTrendingFeedBy(mariaId, {
        match: noMatch,
        period: 'all',
        rankedAt: undefined,
        offset: 4,
        limit: 2,
      });

      expect(result._unsafeUnwrap()).toMatchObject({
        posts: [makePost({ id: 30 }), makePost({ id: 20 })],
        nextOffset: 6,
      });
      expect(deps.postRepo.findTrendingPosts).toHaveBeenCalledWith(
        expect.objectContaining({ publishedSince: undefined })
      );
    });
  });
});

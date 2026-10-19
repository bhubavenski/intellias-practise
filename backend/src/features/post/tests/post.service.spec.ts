import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { PostAccess } from '../post.repo.ts';
import type { NewPost, Post, PostDraft } from '../post.schemas.ts';
import { createPostService, type PostDeps, type PostService } from '../post.service.ts';

const ivanId = 1;
const mariaId = 2;
const law = { id: 10, name: 'Law' };
const coverId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';
const newCoverId = '7d3c1e2a-1b4f-4c8e-9a6d-5e2f3b4c5d6e';

function makePost(overrides: Partial<Post> = {}): Post {
  return {
    id: 101,
    author: { id: ivanId, name: 'ivan' },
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

function makeAccess(overrides: Partial<PostAccess> = {}): PostAccess {
  return {
    authorId: ivanId,
    visibility: 'public',
    coverImageId: null,
    isRepost: false,
    repostOfId: null,
    ...overrides,
  };
}

function dbError() {
  return new DatabaseError('constraint violated', 0, 'error');
}

let deps: { [K in keyof PostDeps]: Mocked<PostDeps[K]> };
let postService: PostService;

beforeEach(() => {
  deps = {
    postRepo: {
      create: vi.fn(async () => ok(101)),
      update: vi.fn(async () => ok(undefined)),
      delete: vi.fn(async () => ok(undefined)),
      findAccess: vi.fn(async () => ok(makeAccess())),
      findPosts: vi.fn(async () => ok([makePost()])),
    },
    userService: { getUserById: vi.fn(async () => ok({ id: ivanId, name: 'ivan' })) },
    tagService: { findOrCreateTags: vi.fn(async () => ok([law])) },
    imageService: {
      getImage: vi.fn(async () =>
        ok({ id: coverId, ownerId: ivanId, width: 1600, height: 900, sizeBytes: 1 })
      ),
      deleteImage: vi.fn(async () => {}),
    },
    bookService: { findOrStoreBook: vi.fn(async () => ok(5)) },
    contentLikeRepo: {
      like: vi.fn(async () => ok(undefined)),
      unlike: vi.fn(async () => ok(undefined)),
    },
  };
  postService = createPostService(deps);
});

describe('createPost', () => {
  test("stores the draft with its tags' ids, and returns the post as stored", async () => {
    const result = await postService.createPost(ivanId, makeNewPost({ tags: ['law'] }));

    expect(result._unsafeUnwrap()).toEqual(makePost());
    expect(deps.tagService.findOrCreateTags).toHaveBeenCalledWith(['law']);
    expect(deps.postRepo.create).toHaveBeenCalledWith(
      ivanId,
      {
        visibility: 'public',
        title: 'Finished Clean Code',
        summary: null,
        body: '',
        coverImageId: null,
        bookId: null,
        tagIds: [law.id],
      },
      null
    );
    expect(deps.postRepo.findPosts).toHaveBeenCalledWith({ viewerId: ivanId, ids: [101] });
  });

  test('takes as the cover an image of the author’s', async () => {
    const result = await postService.createPost(ivanId, makeNewPost({ coverImageId: coverId }));

    expect(result.isOk()).toBe(true);
    expect(deps.imageService.getImage).toHaveBeenCalledWith(coverId);
  });

  test("returns UNKNOWN_IMAGE for another user's image as the cover, without storing", async () => {
    deps.imageService.getImage.mockImplementation(async () =>
      ok({ id: coverId, ownerId: mariaId, width: 1, height: 1, sizeBytes: 1 })
    );

    const result = await postService.createPost(ivanId, makeNewPost({ coverImageId: coverId }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test('returns UNKNOWN_IMAGE for a cover id that no image has', async () => {
    deps.imageService.getImage.mockImplementation(async () => err({ type: 'IMAGE_NOT_FOUND' }));

    const result = await postService.createPost(ivanId, makeNewPost({ coverImageId: coverId }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_IMAGE' });
  });

  test("stores the id of the draft's book, found or stored by its key", async () => {
    await postService.createPost(ivanId, makeNewPost({ bookKey: 'OL17618370W' }));

    expect(deps.bookService.findOrStoreBook).toHaveBeenCalledWith('OL17618370W');
    expect(deps.postRepo.create).toHaveBeenCalledWith(
      ivanId,
      expect.objectContaining({ bookId: 5 }),
      null
    );
  });

  test.each(['UNKNOWN_BOOK', 'BOOK_CATALOG_UNAVAILABLE'] as const)(
    'returns %s from the book service, without storing',
    async (error) => {
      deps.bookService.findOrStoreBook.mockImplementation(async () => err({ type: error }));

      const result = await postService.createPost(ivanId, makeNewPost({ bookKey: 'OL1W' }));

      expect(result._unsafeUnwrapErr()).toEqual({ type: error });
      expect(deps.postRepo.create).not.toHaveBeenCalled();
    }
  );

  test("returns IMAGE_IN_USE when the cover's unique key is taken", async () => {
    deps.postRepo.create.mockImplementation(async () =>
      err({ type: 'DUPLICATE_KEY', entity: 'post', key: 'coverImageId', cause: dbError() })
    );

    const result = await postService.createPost(ivanId, makeNewPost({ coverImageId: coverId }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_IN_USE' });
  });

  test('returns USER_NOT_FOUND when the author was deleted after their token was issued', async () => {
    deps.postRepo.create.mockImplementation(async () =>
      err({ type: 'INVALID_REF', entity: 'content', key: 'authorId', cause: dbError() })
    );

    const result = await postService.createPost(ivanId, makeNewPost());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('getPost', () => {
  test('returns the post that the viewer may read', async () => {
    const result = await postService.getPost(101, mariaId);

    expect(result._unsafeUnwrap()).toEqual(makePost());
    expect(deps.postRepo.findPosts).toHaveBeenCalledWith({ viewerId: mariaId, ids: [101] });
  });

  test('returns POST_NOT_FOUND when the repo finds no post the viewer may read', async () => {
    deps.postRepo.findPosts.mockImplementation(async () => ok([]));

    expect((await postService.getPost(101, mariaId))._unsafeUnwrapErr()).toEqual({
      type: 'POST_NOT_FOUND',
    });
  });
});

describe('createPost, reposting', () => {
  const originalId = 90;

  test('reposts a public post that the author may read, with or without a title', async () => {
    await postService.createPost(mariaId, makeNewPost({ title: null, repostOfId: originalId }));

    expect(deps.postRepo.findAccess).toHaveBeenCalledWith(originalId);
    expect(deps.postRepo.create).toHaveBeenCalledWith(
      mariaId,
      expect.objectContaining({ title: null }),
      originalId
    );
  });

  test('reposts the original of a repost', async () => {
    deps.postRepo.findAccess.mockImplementation(async (id) =>
      ok(id === 91 ? makeAccess({ isRepost: true, repostOfId: originalId }) : makeAccess())
    );

    await postService.createPost(mariaId, makeNewPost({ repostOfId: 91 }));

    expect(deps.postRepo.create).toHaveBeenCalledWith(mariaId, expect.anything(), originalId);
  });

  test('returns UNKNOWN_POST for a post the author may not read, without storing', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ visibility: 'private' }))
    );

    const result = await postService.createPost(mariaId, makeNewPost({ repostOfId: originalId }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'UNKNOWN_POST' });
    expect(deps.postRepo.create).not.toHaveBeenCalled();
  });

  test('returns NOT_REPOSTABLE for the author’s own private post', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ visibility: 'private' }))
    );

    const result = await postService.createPost(ivanId, makeNewPost({ repostOfId: originalId }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_REPOSTABLE' });
  });

  test.each([
    { original: undefined, what: 'whose original is gone' },
    { original: makeAccess({ visibility: 'private' }), what: 'whose original is private now' },
  ])('returns NOT_REPOSTABLE for a repost $what', async ({ original }) => {
    deps.postRepo.findAccess.mockImplementation(async (id) =>
      ok(id === 91 ? makeAccess({ isRepost: true, repostOfId: originalId }) : original)
    );

    const result = await postService.createPost(mariaId, makeNewPost({ repostOfId: 91 }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_REPOSTABLE' });
  });

  test('returns NOT_REPOSTABLE when the original is deleted after it was checked', async () => {
    deps.postRepo.create.mockImplementation(async () =>
      err({ type: 'INVALID_REF', entity: 'post', key: 'repostOfId', cause: dbError() })
    );

    const result = await postService.createPost(mariaId, makeNewPost({ repostOfId: originalId }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_REPOSTABLE' });
  });
});

describe('replacePost', () => {
  test('returns MISSING_TITLE for an edit that leaves a post without a title', async () => {
    const result = await postService.replacePost(101, ivanId, makeDraft({ title: null }));

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'MISSING_TITLE' });
    expect(deps.postRepo.update).not.toHaveBeenCalled();
  });

  test('lets an edit leave a repost without a title', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ isRepost: true, repostOfId: 90 }))
    );

    const result = await postService.replacePost(101, ivanId, makeDraft({ title: null }));

    expect(result.isOk()).toBe(true);
  });

  test('replaces the fields of the author’s post, and returns it as stored', async () => {
    const result = await postService.replacePost(101, ivanId, makeDraft({ visibility: 'private' }));

    expect(result.isOk()).toBe(true);
    expect(deps.postRepo.update).toHaveBeenCalledWith(
      101,
      expect.objectContaining({ visibility: 'private' })
    );
  });

  test("returns NOT_POST_AUTHOR for another user's public post, without changing it", async () => {
    const result = await postService.replacePost(101, mariaId, makeDraft());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'NOT_POST_AUTHOR' });
    expect(deps.postRepo.update).not.toHaveBeenCalled();
  });

  test("returns POST_NOT_FOUND for another user's private post, so that it isn't told", async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ visibility: 'private' }))
    );

    const result = await postService.replacePost(101, mariaId, makeDraft());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
  });

  test('returns POST_NOT_FOUND for an id nobody has', async () => {
    deps.postRepo.findAccess.mockImplementation(async () => ok(undefined));

    const result = await postService.replacePost(101, ivanId, makeDraft());

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
  });

  test('deletes the cover that the edit replaces, once the post is updated', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ coverImageId: coverId }))
    );

    await postService.replacePost(101, ivanId, makeDraft({ coverImageId: newCoverId }));

    expect(deps.imageService.deleteImage).toHaveBeenCalledExactlyOnceWith(coverId);
    expect(deps.postRepo.update.mock.invocationCallOrder[0]).toBeLessThan(
      deps.imageService.deleteImage.mock.invocationCallOrder[0]!
    );
  });

  test('deletes the cover that the edit removes', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ coverImageId: coverId }))
    );

    await postService.replacePost(101, ivanId, makeDraft({ coverImageId: null }));

    expect(deps.imageService.deleteImage).toHaveBeenCalledExactlyOnceWith(coverId);
  });

  test('keeps the cover that the edit keeps', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ coverImageId: coverId }))
    );

    await postService.replacePost(101, ivanId, makeDraft({ coverImageId: coverId }));

    expect(deps.imageService.deleteImage).not.toHaveBeenCalled();
  });

  test('keeps the old cover when the new one is taken', async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ coverImageId: coverId }))
    );
    deps.postRepo.update.mockImplementation(async () =>
      err({ type: 'DUPLICATE_KEY', entity: 'post', key: 'coverImageId', cause: dbError() })
    );

    const result = await postService.replacePost(
      101,
      ivanId,
      makeDraft({ coverImageId: newCoverId })
    );

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'IMAGE_IN_USE' });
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
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ visibility: 'private' }))
    );

    const result = await postService.likePost(101, mariaId);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'POST_NOT_FOUND' });
    expect(deps.contentLikeRepo.like).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user was deleted after their token was issued', async () => {
    deps.contentLikeRepo.like.mockImplementation(async () =>
      err({ type: 'INVALID_REF', entity: 'content_like_xref', key: 'userId', cause: dbError() })
    );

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
  test("is ok for another user's public post, and the author's private one", async () => {
    expect((await postService.checkPostReadable(101, mariaId)).isOk()).toBe(true);
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ visibility: 'private' }))
    );
    expect((await postService.checkPostReadable(101, ivanId)).isOk()).toBe(true);
  });

  test("returns POST_NOT_FOUND for another user's private post", async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ visibility: 'private' }))
    );

    expect((await postService.checkPostReadable(101, mariaId))._unsafeUnwrapErr()).toEqual({
      type: 'POST_NOT_FOUND',
    });
  });
});

describe('deletePost', () => {
  test("deletes the author's post and its cover", async () => {
    deps.postRepo.findAccess.mockImplementation(async () =>
      ok(makeAccess({ coverImageId: coverId }))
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

describe('listUserPosts', () => {
  test('asks for one post more than the page, and gives the last one’s id as nextBefore', async () => {
    deps.postRepo.findPosts.mockImplementation(async () =>
      ok([makePost({ id: 30 }), makePost({ id: 20 }), makePost({ id: 10 })])
    );

    const result = await postService.listUserPosts(ivanId, mariaId, { before: 40, limit: 2 });

    expect(result._unsafeUnwrap()).toEqual({
      posts: [makePost({ id: 30 }), makePost({ id: 20 })],
      nextBefore: 20,
    });
    expect(deps.postRepo.findPosts).toHaveBeenCalledWith({
      viewerId: mariaId,
      authorId: ivanId,
      before: 40,
      limit: 3,
    });
  });

  test('gives nextBefore null on the last page', async () => {
    deps.postRepo.findPosts.mockImplementation(async () => ok([makePost({ id: 30 })]));

    const result = await postService.listUserPosts(ivanId, mariaId, {
      before: undefined,
      limit: 2,
    });

    expect(result._unsafeUnwrap().nextBefore).toBeNull();
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without listing', async () => {
    deps.userService.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await postService.listUserPosts(3, mariaId, { before: undefined, limit: 20 });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.postRepo.findPosts).not.toHaveBeenCalled();
  });
});

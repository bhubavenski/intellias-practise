import type { Result } from 'neverthrow';
import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import { insertBooks, makeCatalogBook } from '../../../../test/books.ts';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import type { OwnedImage } from '../../image/index.ts';
import type { Tag } from '../../tag/index.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import {
  IDEMPOTENCY_KEY_TAKEN,
  IMAGE_IN_USE,
  NOT_REPOSTABLE,
  POST_NOT_FOUND,
} from '../post.errors.ts';
import type { WallFilter } from '../post.repo.ts';
import type { Post, PostFields, PostMatch } from '../post.schemas.ts';
import { contentLikeRepo, postRepo, tagRepo, userRepo } from '../../../../test/repos.ts';

const idempotencyKey = '8e03978e-40d5-43e8-bc93-6894a57f9324';

let ivanId: number;
let mariaId: number;
let law: Tag;
let ethics: Tag;

beforeEach(async () => {
  ivanId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
  mariaId = (await userRepo.create(makeNewUser('maria')))._unsafeUnwrap().id;
  [law, ethics] = (await tagRepo.findOrCreateByNames(['Law', 'Ethics']))._unsafeUnwrap() as [
    Tag,
    Tag,
  ];
});

function makeFields(overrides: Partial<PostFields> = {}): PostFields {
  return {
    visibility: 'public',
    title: 'Finished Clean Code',
    summary: 'On names',
    body: 'The chapter on names changed how I review code.',
    cover: null,
    bookId: null,
    tagIds: [],
    ...overrides,
  };
}

async function createUserId(name: string) {
  return (await userRepo.create(makeNewUser(name)))._unsafeUnwrap().id;
}

async function follow(followerId: number, followedId: number) {
  await db.insertInto('user_follow_xref').values({ followerId, followedId }).execute();
}

async function createPost(authorId: number, overrides: Partial<PostFields> = {}) {
  return (await postRepo.create({ authorId, ...makeFields(overrides) }))._unsafeUnwrap();
}

/** An image that media-service keeps, and that core-service has no copy of yet. */
function makeUncopiedImage(ownerId: number): OwnedImage {
  return { id: randomUUID(), ownerId, width: 1600, height: 900 };
}

function findImageRow(imageId: string) {
  return db
    .selectFrom('image')
    .select(['id', 'ownerId', 'width', 'height'])
    .where('id', '=', imageId)
    .executeTakeFirst();
}

async function findPosts(...args: Parameters<typeof postRepo.findPosts>) {
  return (await postRepo.findPosts(...args))._unsafeUnwrap();
}

async function countRows(table: 'content' | 'post' | 'content_tag_xref') {
  const { count } = await db
    .selectFrom(table)
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .executeTakeFirstOrThrow();
  return Number(count);
}

describe('create, then findPosts', () => {
  test('stores the post with its author, cover and tags in their order', async () => {
    const cover = await insertImageRow(ivanId);

    const id = await createPost(ivanId, { cover, tagIds: [ethics.id, law.id] });

    expect(await findPosts({ viewerId: ivanId, postIds: [id] })).toEqual([
      {
        id,
        author: { id: ivanId, name: 'ivan', avatar: null },
        visibility: 'public',
        title: 'Finished Clean Code',
        summary: 'On names',
        body: 'The chapter on names changed how I review code.',
        coverImage: { id: cover.id, width: 1600, height: 900 },
        book: null,
        tags: [ethics, law],
        likeCount: 0,
        commentCount: 0,
        likedByMe: false,
        isRepost: false,
        repostOf: null,
        repostCount: 0,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      },
    ]);
  });

  test("shows the author's avatar", async () => {
    const portrait = await insertImageRow(ivanId);
    await db
      .updateTable('user')
      .set({ avatarImageId: portrait.id })
      .where('id', '=', ivanId)
      .execute();

    const id = await createPost(ivanId);

    const [post] = await findPosts({ viewerId: mariaId, postIds: [id] });
    expect(post?.author).toEqual({
      id: ivanId,
      name: 'ivan',
      avatar: { id: portrait.id, width: 1600, height: 900 },
    });
  });

  test('shows the book the post is about, with its cover from Open Library', async () => {
    const [bookId] = await insertBooks([
      makeCatalogBook({ openLibraryKey: 'OL17618370W', area: 'architecture' }),
    ]);

    const id = await createPost(ivanId, { bookId: bookId! });

    const [post] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(post?.book).toEqual({
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
      area: 'architecture',
    });
  });

  test('returns IMAGE_IN_USE for another post’s cover, and writes nothing', async () => {
    const cover = await insertImageRow(ivanId);
    await createPost(ivanId, { cover });

    const result = await postRepo.create({ authorId: ivanId, ...makeFields({ cover }) });

    expect(result._unsafeUnwrapErr()).toEqual(IMAGE_IN_USE);
    expect(await countRows('content')).toBe(1);
  });

  test('creates the copy of a cover that core-service has none of, with the post', async () => {
    const cover = makeUncopiedImage(ivanId);

    const id = await createPost(ivanId, { cover });

    const [post] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(post?.coverImage).toEqual({ id: cover.id, width: 1600, height: 900 });
    expect(await findImageRow(cover.id)).toEqual(cover);
  });

  test('creates no copy of the cover when the post is not created', async () => {
    const cover = makeUncopiedImage(ivanId);
    const originalId = await createPost(ivanId);
    await postRepo.delete(originalId);

    const result = await postRepo.create({
      authorId: ivanId,
      ...makeFields({ cover }),
      repostOfId: originalId,
    });

    expect(result._unsafeUnwrapErr()).toEqual(NOT_REPOSTABLE);
    expect(await findImageRow(cover.id)).toBeUndefined();
  });

  test('returns NOT_REPOSTABLE for a repost of a post that is gone, and writes nothing', async () => {
    const originalId = await createPost(ivanId);
    await postRepo.delete(originalId);

    const result = await postRepo.create({
      authorId: mariaId,
      ...makeFields(),
      repostOfId: originalId,
    });

    expect(result._unsafeUnwrapErr()).toEqual(NOT_REPOSTABLE);
    expect(await countRows('content')).toBe(0);
  });

  test('returns USER_NOT_FOUND for an author that does not exist, and writes nothing', async () => {
    const result = await postRepo.create({
      authorId: mariaId + 1,
      ...makeFields({ tagIds: [law.id] }),
    });

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
    expect(await countRows('content')).toBe(0);
    expect(await countRows('content_tag_xref')).toBe(0);
  });

  test("returns IDEMPOTENCY_KEY_TAKEN for a second post with the author's key, and writes nothing", async () => {
    await postRepo.create({ authorId: ivanId, ...makeFields(), idempotencyKey });

    const result = await postRepo.create({ authorId: ivanId, ...makeFields(), idempotencyKey });

    expect(result._unsafeUnwrapErr()).toEqual(IDEMPOTENCY_KEY_TAKEN);
    expect(await countRows('content')).toBe(1);
  });
});

describe('findPostIdByIdempotencyKey', () => {
  test("finds the author's post by its idempotency key, and none for another author with the key", async () => {
    const id = (
      await postRepo.create({ authorId: ivanId, ...makeFields(), idempotencyKey })
    )._unsafeUnwrap();

    const ivans = await postRepo.findPostIdByIdempotencyKey(ivanId, idempotencyKey);
    const marias = await postRepo.findPostIdByIdempotencyKey(mariaId, idempotencyKey);

    expect(ivans._unsafeUnwrap()).toBe(id);
    expect(marias._unsafeUnwrap()).toBeUndefined();
  });
});

describe('findPosts', () => {
  test("shows another user's public post, and hides their private one", async () => {
    const publicId = await createPost(ivanId);
    await createPost(ivanId, { visibility: 'private' });

    const found = await findPosts({ viewerId: mariaId, authorId: ivanId });

    expect(found.map((post) => post.id)).toEqual([publicId]);
  });

  test('shows the author their own private post', async () => {
    const privateId = await createPost(ivanId, { visibility: 'private' });

    const found = await findPosts({ viewerId: ivanId, authorId: ivanId });

    expect(found.map((post) => post.id)).toEqual([privateId]);
  });

  test("shows a post for followers to its author and to the author's followers only", async () => {
    const petarId = await createUserId('petar');
    await follow(mariaId, ivanId);
    const forFollowersId = await createPost(ivanId, { visibility: 'followers' });

    const idsSeenBy = async (viewerId: number) =>
      (await findPosts({ viewerId, authorId: ivanId })).map((post) => post.id);

    expect(await idsSeenBy(ivanId)).toEqual([forFollowersId]);
    expect(await idsSeenBy(mariaId)).toEqual([forFollowersId]);
    expect(await idsSeenBy(petarId)).toEqual([]);
  });

  test("lists one author's posts, the newest first", async () => {
    const first = await createPost(ivanId);
    await createPost(mariaId);
    const second = await createPost(ivanId);

    const found = await findPosts({ viewerId: mariaId, authorId: ivanId });

    expect(found.map((post) => post.id)).toEqual([second, first]);
  });

  test('returns only the posts older than `beforePostId`, at most `limit`', async () => {
    const ids = [];
    for (let n = 0; n < 4; n++) ids.push(await createPost(ivanId));

    const found = await findPosts({
      viewerId: ivanId,
      authorId: ivanId,
      beforePostId: ids[3],
      limit: 2,
    });

    expect(found.map((post) => post.id)).toEqual([ids[2], ids[1]]);
  });

  test("keeps the posts of any of the visibilities, by the repost's own visibility", async () => {
    await createPost(ivanId);
    const forFollowersId = await createPost(ivanId, { visibility: 'followers' });
    const privateId = await createPost(ivanId, { visibility: 'private' });
    const publicOriginalId = await createPost(mariaId);
    const privateRepostId = (
      await postRepo.create({
        authorId: ivanId,
        ...makeFields({ visibility: 'private' }),
        repostOfId: publicOriginalId,
      })
    )._unsafeUnwrap();

    const found = await findPosts({
      viewerId: ivanId,
      authorId: ivanId,
      visibilities: ['followers', 'private'],
    });

    expect(found.map((post) => post.id)).toEqual([privateRepostId, privateId, forFollowersId]);
  });

  test('keeps only the reposts for isRepost true, and only the originals for false', async () => {
    const originalId = await createPost(ivanId);
    const repostId = (
      await postRepo.create({
        authorId: ivanId,
        ...makeFields(),
        repostOfId: await createPost(mariaId),
      })
    )._unsafeUnwrap();

    const idsWith = async (isRepost: boolean) =>
      (await findPosts({ viewerId: ivanId, authorId: ivanId, isRepost })).map((post) => post.id);

    expect(await idsWith(true)).toEqual([repostId]);
    expect(await idsWith(false)).toEqual([originalId]);
  });

  test('finds nothing for no ids, without a query', async () => {
    await createPost(ivanId);

    expect(await findPosts({ viewerId: ivanId, postIds: [] })).toEqual([]);
  });
});

describe('countWallPosts', () => {
  const noMatch: PostMatch = { query: undefined, tagIds: [], bookKey: undefined, areas: [] };
  let cleanCodeId: number;
  let kotlinId: number;

  beforeEach(async () => {
    [cleanCodeId, kotlinId] = (await insertBooks([
      makeCatalogBook({ openLibraryKey: 'OL17618370W', title: 'Clean Code' }),
      makeCatalogBook({ title: 'Kotlin in Action', area: 'languages' }),
    ])) as [number, number];
  });

  async function countIvansWall(filter: Partial<WallFilter> = {}) {
    const counts = await postRepo.countWallPosts({
      viewerId: mariaId,
      authorId: ivanId,
      match: noMatch,
      visibilities: [],
      isRepost: undefined,
      ...filter,
    });
    const { tags, books } = counts._unsafeUnwrap();
    return {
      tags: tags.map(({ tag, postCount }) => [tag.name, postCount]),
      books: books.map(({ book, postCount }) => [book.title, postCount]),
    };
  }

  test('counts the posts of each tag and of each book on the wall, the most first', async () => {
    await createPost(ivanId, { tagIds: [law.id, ethics.id], bookId: cleanCodeId });
    await createPost(ivanId, { tagIds: [law.id], bookId: cleanCodeId });
    await createPost(ivanId, { bookId: kotlinId });
    await createPost(mariaId, { tagIds: [ethics.id], bookId: kotlinId });

    expect(await countIvansWall()).toEqual({
      tags: [
        ['Law', 2],
        ['Ethics', 1],
      ],
      books: [
        ['Clean Code', 2],
        ['Kotlin in Action', 1],
      ],
    });
  });

  test("counts a repost by its original's tags and book", async () => {
    const mariasPost = await createPost(mariaId, { tagIds: [ethics.id], bookId: kotlinId });
    await postRepo.create({ authorId: ivanId, ...makeFields(), repostOfId: mariasPost });

    expect(await countIvansWall()).toEqual({
      tags: [['Ethics', 1]],
      books: [['Kotlin in Action', 1]],
    });
  });

  test('counts the tags of the posts that match every filter, and the books of the posts that match the filters other than the book', async () => {
    await createPost(ivanId, { tagIds: [law.id, ethics.id], bookId: cleanCodeId });
    await createPost(ivanId, { tagIds: [law.id], bookId: kotlinId });
    await createPost(ivanId, { tagIds: [ethics.id], bookId: kotlinId });

    const counts = await countIvansWall({
      match: { ...noMatch, tagIds: [law.id], bookKey: 'OL17618370W' },
    });

    expect(counts).toEqual({
      tags: [
        ['Ethics', 1],
        ['Law', 1],
      ],
      books: [
        ['Clean Code', 1],
        ['Kotlin in Action', 1],
      ],
    });
  });

  test('leaves out the posts the viewer may not read, and the posts of another visibility or type', async () => {
    await createPost(ivanId, { tagIds: [law.id], visibility: 'private' });
    await createPost(ivanId, { tagIds: [ethics.id], visibility: 'followers' });
    await follow(mariaId, ivanId);
    await postRepo.create({
      authorId: ivanId,
      ...makeFields({ tagIds: [law.id] }),
      repostOfId: await createPost(mariaId),
    });

    const everyReadable = await countIvansWall();
    const originalsForFollowers = await countIvansWall({
      visibilities: ['followers'],
      isRepost: false,
    });

    expect(everyReadable.tags).toEqual([
      ['Ethics', 1],
      ['Law', 1],
    ]);
    expect(originalsForFollowers.tags).toEqual([['Ethics', 1]]);
  });
});

describe('update', () => {
  test("changes the post's title, summary, body, cover, tags and visibility, and moves updatedAt", async () => {
    const id = await createPost(ivanId, { tagIds: [law.id] });
    const [before] = await findPosts({ viewerId: ivanId, postIds: [id] });
    const cover = await insertImageRow(ivanId);

    await postRepo.update(id, {
      visibility: 'private',
      title: 'Halfway through',
      summary: null,
      body: '',
      cover,
      bookId: null,
      tagIds: [ethics.id],
    });

    const [after] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(after).toMatchObject({
      visibility: 'private',
      title: 'Halfway through',
      summary: null,
      body: '',
      coverImage: { id: cover.id },
      tags: [ethics],
      createdAt: before!.createdAt,
    });
    expect(after!.updatedAt.getTime()).toBeGreaterThan(before!.updatedAt.getTime());
  });

  test('changes only the title, and keeps the fields that the changes leave out', async () => {
    const id = await createPost(ivanId, { visibility: 'followers', tagIds: [law.id] });

    await postRepo.update(id, { title: 'Halfway through' });

    const [after] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(after).toMatchObject({
      title: 'Halfway through',
      summary: 'On names',
      body: 'The chapter on names changed how I review code.',
      visibility: 'followers',
      tags: [law],
    });
  });

  test("moves updatedAt for changes that leave the post's own fields as they are", async () => {
    const id = await createPost(ivanId, { tagIds: [law.id] });
    const [before] = await findPosts({ viewerId: ivanId, postIds: [id] });

    const result = await postRepo.update(id, { tagIds: [] });

    const [after] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(result.isOk()).toBe(true);
    expect(after).toMatchObject({ title: 'Finished Clean Code', tags: [] });
    expect(after!.updatedAt.getTime()).toBeGreaterThan(before!.updatedAt.getTime());
  });

  test('creates the copy of a new cover that core-service has none of, with the change', async () => {
    const id = await createPost(ivanId);
    const cover = makeUncopiedImage(ivanId);

    await postRepo.update(id, { cover });

    const [post] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(post?.coverImage).toEqual({ id: cover.id, width: 1600, height: 900 });
    expect(await findImageRow(cover.id)).toEqual(cover);
  });

  test('returns IMAGE_IN_USE for another post’s cover, and keeps the post', async () => {
    const cover = await insertImageRow(ivanId);
    await createPost(ivanId, { cover });
    const id = await createPost(ivanId, { title: 'Before' });

    const result = await postRepo.update(id, { title: 'After', cover });

    const [post] = await findPosts({ viewerId: ivanId, postIds: [id] });
    expect(result._unsafeUnwrapErr()).toEqual(IMAGE_IN_USE);
    expect(post).toMatchObject({ title: 'Before', coverImage: null });
  });
});

describe('findPostForPermissionCheck', () => {
  test("returns the post's author, visibility, whether the viewer may read it, its cover and what it reposts", async () => {
    const cover = await insertImageRow(ivanId);
    const originalId = await createPost(mariaId);
    const id = (
      await postRepo.create({
        authorId: ivanId,
        ...makeFields({ visibility: 'private', cover }),
        repostOfId: originalId,
      })
    )._unsafeUnwrap();

    expect((await postRepo.findPostForPermissionCheck(id, ivanId))._unsafeUnwrap()).toEqual({
      authorId: ivanId,
      visibility: 'private',
      isReadableByViewer: true,
      coverImageId: cover.id,
      isRepost: true,
      repostOfId: originalId,
    });
  });

  test("tells that a post for followers is readable by its author and the author's followers only", async () => {
    const petarId = await createUserId('petar');
    await follow(mariaId, ivanId);
    const id = await createPost(ivanId, { visibility: 'followers' });

    const isReadableBy = async (viewerId: number) =>
      (await postRepo.findPostForPermissionCheck(id, viewerId))._unsafeUnwrap()?.isReadableByViewer;

    expect(await isReadableBy(ivanId)).toBe(true);
    expect(await isReadableBy(mariaId)).toBe(true);
    expect(await isReadableBy(petarId)).toBe(false);
  });

  test("tells that a private post is readable by its author only, also when the viewer follows them", async () => {
    await follow(mariaId, ivanId);
    const id = await createPost(ivanId, { visibility: 'private' });

    const isReadableBy = async (viewerId: number) =>
      (await postRepo.findPostForPermissionCheck(id, viewerId))._unsafeUnwrap()?.isReadableByViewer;

    expect(await isReadableBy(ivanId)).toBe(true);
    expect(await isReadableBy(mariaId)).toBe(false);
  });

  test('finds nothing for an id nobody has', async () => {
    expect((await postRepo.findPostForPermissionCheck(1, ivanId))._unsafeUnwrap()).toBeUndefined();
  });
});

describe('reposts', () => {
  test('shows the reposted post inside the repost, and counts the original’s reposts', async () => {
    const originalId = await createPost(ivanId);

    const repostId = (
      await postRepo.create({
        authorId: mariaId,
        ...makeFields({ title: null, body: 'Read this' }),
        repostOfId: originalId,
      })
    )._unsafeUnwrap();

    const [repost] = await findPosts({ viewerId: mariaId, postIds: [repostId] });
    const [original] = await findPosts({ viewerId: mariaId, postIds: [originalId] });
    expect(repost).toMatchObject({
      isRepost: true,
      title: null,
      body: 'Read this',
      repostOf: { id: originalId, author: { id: ivanId }, isRepost: false, repostCount: 1 },
    });
    expect(original?.repostCount).toBe(1);
  });

  test('keeps a repost whose original is deleted, as a repost without its original', async () => {
    const originalId = await createPost(ivanId);
    const repostId = (
      await postRepo.create({
        authorId: mariaId,
        ...makeFields({ title: null, body: '' }),
        repostOfId: originalId,
      })
    )._unsafeUnwrap();

    await postRepo.delete(originalId);

    expect((await findPosts({ viewerId: mariaId, postIds: [repostId] }))[0]).toMatchObject({
      isRepost: true,
      repostOf: null,
    });
  });

  test('hides from the viewer an original made private since', async () => {
    const originalId = await createPost(ivanId);
    const repostId = (
      await postRepo.create({ authorId: mariaId, ...makeFields(), repostOfId: originalId })
    )._unsafeUnwrap();

    await postRepo.update(originalId, makeFields({ visibility: 'private' }));

    const [asMaria] = await findPosts({ viewerId: mariaId, postIds: [repostId] });
    const [asIvan] = await findPosts({ viewerId: ivanId, postIds: [repostId] });
    expect(asMaria?.repostOf).toBeNull();
    expect(asIvan?.repostOf?.id).toBe(originalId);
  });

  test("shows a public repost of a post for followers without the original to a user who doesn't follow its author", async () => {
    const petarId = await createUserId('petar');
    await follow(mariaId, ivanId);
    const originalId = await createPost(ivanId, { visibility: 'followers' });
    const repostId = (
      await postRepo.create({ authorId: mariaId, ...makeFields(), repostOfId: originalId })
    )._unsafeUnwrap();

    const [asMaria] = await findPosts({ viewerId: mariaId, postIds: [repostId] });
    const [asPetar] = await findPosts({ viewerId: petarId, postIds: [repostId] });
    expect(asMaria?.repostOf?.id).toBe(originalId);
    expect(asPetar).toMatchObject({ isRepost: true, repostOf: null });
  });
});

describe('likes and comments', () => {
  test('counts the likes, and tells the viewer whether they like the post', async () => {
    const id = await createPost(ivanId);
    await contentLikeRepo.like(mariaId, id);
    await contentLikeRepo.like(mariaId, id);
    await contentLikeRepo.like(ivanId, id);
    await contentLikeRepo.unlike(ivanId, id);

    const [asMaria] = await findPosts({ viewerId: mariaId, postIds: [id] });
    const [asIvan] = await findPosts({ viewerId: ivanId, postIds: [id] });

    expect(asMaria).toMatchObject({ likeCount: 1, likedByMe: true });
    expect(asIvan).toMatchObject({ likeCount: 1, likedByMe: false });
  });

  test('counts the comments with their replies', async () => {
    const id = await createPost(ivanId);
    const { id: commentId } = await db
      .insertInto('comment')
      .values({ contentId: id, authorId: mariaId, text: 'Agreed' })
      .returning('id')
      .executeTakeFirstOrThrow();
    await db
      .insertInto('comment')
      .values({ contentId: id, authorId: ivanId, parentCommentId: commentId, text: 'Thanks' })
      .execute();

    const [post] = await findPosts({ viewerId: ivanId, postIds: [id] });

    expect(post?.commentCount).toBe(2);
  });

  test('returns USER_NOT_FOUND for a like by a user that does not exist', async () => {
    const id = await createPost(ivanId);

    const result = await contentLikeRepo.like(mariaId + 1, id);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
  });

  test('returns POST_NOT_FOUND for a like of a post that is gone', async () => {
    const id = await createPost(ivanId);
    await postRepo.delete(id);

    const result = await contentLikeRepo.like(mariaId, id);

    expect(result._unsafeUnwrapErr()).toEqual(POST_NOT_FOUND);
  });
});

describe('deleting', () => {
  test('delete removes the post and its tags, and keeps the tags in the catalog', async () => {
    const id = await createPost(ivanId, { tagIds: [law.id] });

    await postRepo.delete(id);

    expect(await countRows('post')).toBe(0);
    expect(await countRows('content_tag_xref')).toBe(0);
    expect((await tagRepo.search('law', 10))._unsafeUnwrap()).toEqual([law]);
  });

  test('deleting a user deletes their posts', async () => {
    await createPost(ivanId, { tagIds: [law.id] });

    await userRepo.delete(ivanId);

    expect(await countRows('content')).toBe(0);
    expect(await countRows('post')).toBe(0);
  });
});

describe('the feeds', () => {
  const rankedAt = new Date('2026-10-20T12:00:00.000Z');
  const noMatch: PostMatch = { query: undefined, tagIds: [], bookKey: undefined, areas: [] };
  let petarId: number;

  beforeEach(async () => {
    petarId = await createUserId('petar');
  });

  async function publishHoursBeforeRanking(id: number, hours: number) {
    const createdAt = new Date(rankedAt.getTime() - hours * 60 * 60 * 1000);
    await db.updateTable('content').set({ createdAt }).where('id', '=', id).execute();
  }

  async function comment(contentId: number, authorId: number) {
    await db.insertInto('comment').values({ contentId, authorId, text: 'Agreed' }).execute();
  }

  async function repost(authorId: number, originalId: number) {
    const fields = makeFields({ title: null, summary: null, body: '' });
    return (await postRepo.create({ authorId, ...fields, repostOfId: originalId }))._unsafeUnwrap();
  }

  async function idsOf(posts: Promise<Result<Post[], never>>) {
    return (await posts)._unsafeUnwrap().map((post) => post.id);
  }

  describe('findPosts, followerId', () => {
    test("keeps the public posts and the posts for followers of the users the user follows, without their private ones or the user's own", async () => {
      await follow(ivanId, mariaId);
      const mariasPublicPost = await createPost(mariaId);
      const mariasPostForFollowers = await createPost(mariaId, { visibility: 'followers' });
      await createPost(mariaId, { visibility: 'private' });
      await createPost(petarId);
      await createPost(ivanId);

      const ids = await idsOf(postRepo.findPosts({ viewerId: ivanId, followerId: ivanId }));

      expect(ids).toEqual([mariasPostForFollowers, mariasPublicPost]);
    });

    test('keeps the reposts of the users the user follows', async () => {
      await follow(ivanId, mariaId);
      const petarsPost = await createPost(petarId);
      const mariasRepost = await repost(mariaId, petarsPost);

      const ids = await idsOf(postRepo.findPosts({ viewerId: ivanId, followerId: ivanId }));

      expect(ids).toEqual([mariasRepost]);
    });
  });

  describe('findPosts, match', () => {
    async function findMatching(match: Partial<PostMatch>) {
      return idsOf(postRepo.findPosts({ viewerId: ivanId, match: { ...noMatch, ...match } }));
    }

    test.each<{ query: string; where: string }>([
      { query: 'clean code', where: 'in the title' },
      { query: 'naming things', where: 'in the summary' },
      { query: 'review code', where: 'in the body' },
      { query: 'chapter on', where: 'across a line break of the body' },
      { query: 'finishd', where: 'with a typo in the title' },
      { query: 'namng things', where: 'with a typo in the summary' },
    ])('finds the post by "$query" $where', async ({ query }) => {
      const id = await createPost(mariaId, {
        title: 'Finished Clean Code',
        summary: 'Naming things well',
        body: 'The chapter\non names changed how I review code.',
      });
      await createPost(mariaId, { title: 'Kotlin', summary: null, body: 'Coroutines' });

      expect(await findMatching({ query })).toEqual([id]);
    });

    test('leaves out a post whose body is only close to the query', async () => {
      await createPost(mariaId, {
        title: 'Zero to One',
        summary: null,
        body: 'The chapter on clean technology describes why many green startups failed.',
      });

      expect(await findMatching({ query: 'clean cod' })).toEqual([]);
    });

    test('keeps the posts that have all of the tags', async () => {
      const both = await createPost(mariaId, { tagIds: [law.id, ethics.id] });
      await createPost(mariaId, { tagIds: [law.id] });

      expect(await findMatching({ tagIds: [law.id, ethics.id] })).toEqual([both]);
    });

    test('keeps the posts about the book, or about a book of any of the areas', async () => {
      const [cleanCodeId, kotlinId, flutterId] = await insertBooks([
        makeCatalogBook({ openLibraryKey: 'OL17618370W', area: 'architecture' }),
        makeCatalogBook({ title: 'Kotlin in Action', area: 'languages' }),
        makeCatalogBook({ title: 'Flutter in Action', area: 'mobile' }),
      ]) as [number, number, number];
      const aboutCleanCode = await createPost(mariaId, { bookId: cleanCodeId });
      const aboutKotlin = await createPost(mariaId, { bookId: kotlinId });
      const aboutFlutter = await createPost(mariaId, { bookId: flutterId });
      await createPost(mariaId);

      expect(await findMatching({ bookKey: 'OL17618370W' })).toEqual([aboutCleanCode]);
      expect(await findMatching({ areas: ['languages', 'mobile'] })).toEqual([
        aboutFlutter,
        aboutKotlin,
      ]);
    });

    test('keeps a repost whose original matches', async () => {
      const original = await createPost(petarId, { title: 'Finished Clean Code' });
      const mariasRepost = await repost(mariaId, original);

      expect(await findMatching({ query: 'clean code' })).toEqual([mariasRepost, original]);
    });

    test("leaves out a repost whose original matches only in another user's private post", async () => {
      const original = await createPost(petarId, { title: 'Finished Clean Code' });
      await repost(mariaId, original);
      await postRepo.update(
        original,
        makeFields({ title: 'Finished Clean Code', visibility: 'private' })
      );

      expect(await findMatching({ query: 'clean code' })).toEqual([]);
    });

    test("leaves out a matching post for the followers of a user the viewer doesn't follow", async () => {
      await createPost(petarId, { title: 'Finished Clean Code', visibility: 'followers' });

      expect(await findMatching({ query: 'clean code' })).toEqual([]);
    });
  });

  describe('findPosts, publishedSince', () => {
    test('keeps the posts published at or after the time', async () => {
      const recent = await createPost(mariaId);
      const old = await createPost(mariaId);
      await publishHoursBeforeRanking(recent, 1);
      await publishHoursBeforeRanking(old, 25);
      const dayBefore = new Date(rankedAt.getTime() - 24 * 60 * 60 * 1000);

      const ids = await idsOf(postRepo.findPosts({ viewerId: ivanId, publishedSince: dayBefore }));

      expect(ids).toEqual([recent]);
    });
  });

  describe('findTrendingPosts', () => {
    function findTrending(filter: Partial<Parameters<typeof postRepo.findTrendingPosts>[0]> = {}) {
      return idsOf(
        postRepo.findTrendingPosts({
          viewerId: ivanId,
          match: noMatch,
          publishedSince: undefined,
          rankedAt,
          offset: 0,
          limit: 20,
          ...filter,
        })
      );
    }

    test('puts a new post with a few likes before an old one with many', async () => {
      const newWithOneLike = await createPost(mariaId);
      const oldWithTenLikes = await createPost(mariaId);
      await publishHoursBeforeRanking(newWithOneLike, 1);
      await publishHoursBeforeRanking(oldWithTenLikes, 48);
      await contentLikeRepo.like(ivanId, newWithOneLike);
      for (let liker = 0; liker < 10; liker += 1) {
        const likerId = await createUserId(`reader-${liker}`);
        await contentLikeRepo.like(likerId, oldWithTenLikes);
      }

      expect(await findTrending()).toEqual([newWithOneLike, oldWithTenLikes]);
    });

    test('counts a comment as two likes and a repost as three', async () => {
      const withTwoLikes = await createPost(mariaId);
      const withTwoComments = await createPost(mariaId);
      const withOneRepost = await createPost(mariaId);
      for (const id of [withTwoLikes, withTwoComments, withOneRepost]) {
        await publishHoursBeforeRanking(id, 5);
      }
      await contentLikeRepo.like(ivanId, withTwoLikes);
      await contentLikeRepo.like(petarId, withTwoLikes);
      await comment(withTwoComments, ivanId);
      await comment(withTwoComments, petarId);
      const petarsRepost = await repost(petarId, withOneRepost);
      await publishHoursBeforeRanking(petarsRepost, 1);

      expect(await findTrending()).toEqual([withTwoComments, withOneRepost, withTwoLikes]);
    });

    test('puts the newer of two posts without likes, comments or reposts first', async () => {
      const newer = await createPost(mariaId);
      const older = await createPost(mariaId);
      await publishHoursBeforeRanking(newer, 1);
      await publishHoursBeforeRanking(older, 5);

      expect(await findTrending()).toEqual([newer, older]);
    });

    test('leaves out reposts, the posts for followers and private ones, also of a user the viewer follows, and the posts published after rankedAt', async () => {
      await follow(ivanId, mariaId);
      const shown = await createPost(mariaId);
      const forFollowers = await createPost(mariaId, { visibility: 'followers' });
      const privatePost = await createPost(mariaId, { visibility: 'private' });
      const petarsRepost = await repost(petarId, shown);
      const afterRanking = await createPost(mariaId);
      for (const id of [shown, forFollowers, privatePost, petarsRepost]) {
        await publishHoursBeforeRanking(id, 1);
      }
      await publishHoursBeforeRanking(afterRanking, -1);

      expect(await findTrending()).toEqual([shown]);
    });

    test("keeps the viewer's own posts and the posts of the users they follow", async () => {
      await follow(ivanId, mariaId);
      const ivansPost = await createPost(ivanId);
      const mariasPost = await createPost(mariaId);
      const petarsPost = await createPost(petarId);
      for (const id of [ivansPost, mariasPost, petarsPost]) await publishHoursBeforeRanking(id, 1);

      expect(await findTrending()).toEqual([petarsPost, mariasPost, ivansPost]);
    });

    test('keeps the posts that match and were published since the time, a page at a time', async () => {
      const ids: number[] = [];
      for (const hours of [1, 2, 3, 30]) {
        const id = await createPost(mariaId, { tagIds: [law.id] });
        await publishHoursBeforeRanking(id, hours);
        ids.push(id);
      }
      await publishHoursBeforeRanking(await createPost(mariaId), 1);
      const dayBefore = new Date(rankedAt.getTime() - 24 * 60 * 60 * 1000);
      const match: PostMatch = { ...noMatch, tagIds: [law.id] };

      const secondPage = await findTrending({
        match,
        publishedSince: dayBefore,
        offset: 1,
        limit: 1,
      });

      expect(secondPage).toEqual([ids[1]]);
    });
  });
});

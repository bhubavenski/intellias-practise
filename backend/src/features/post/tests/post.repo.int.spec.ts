import { beforeEach, describe, expect, test } from 'vitest';
import { insertBooks, makeCatalogBook } from '../../../../test/books.ts';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { tagRepo, type Tag } from '../../tag/index.ts';
import { userRepo } from '../../user/index.ts';
import { contentLikeRepo } from '../content-like.repo.ts';
import { postRepo, type PostFields } from '../post.repo.ts';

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
    coverImageId: null,
    bookId: null,
    tagIds: [],
    ...overrides,
  };
}

async function createPost(authorId: number, overrides: Partial<PostFields> = {}) {
  return (await postRepo.create(authorId, makeFields(overrides)))._unsafeUnwrap();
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

    const id = await createPost(ivanId, { coverImageId: cover.id, tagIds: [ethics.id, law.id] });

    expect(await findPosts({ viewerId: ivanId, ids: [id] })).toEqual([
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

    const [post] = await findPosts({ viewerId: mariaId, ids: [id] });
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

    const [post] = await findPosts({ viewerId: ivanId, ids: [id] });
    expect(post?.book).toEqual({
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
      area: 'architecture',
    });
  });

  test('returns DUPLICATE_KEY on coverImageId for another post’s cover, and writes nothing', async () => {
    const cover = await insertImageRow(ivanId);
    await createPost(ivanId, { coverImageId: cover.id });

    const result = await postRepo.create(ivanId, makeFields({ coverImageId: cover.id }));

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'DUPLICATE_KEY', key: 'coverImageId' });
    expect(await countRows('content')).toBe(1);
  });

  test('returns INVALID_REF on authorId for an author that does not exist, and writes nothing', async () => {
    const result = await postRepo.create(mariaId + 1, makeFields({ tagIds: [law.id] }));

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'authorId' });
    expect(await countRows('content')).toBe(0);
    expect(await countRows('content_tag_xref')).toBe(0);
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

  test("lists one author's posts, the newest first", async () => {
    const first = await createPost(ivanId);
    await createPost(mariaId);
    const second = await createPost(ivanId);

    const found = await findPosts({ viewerId: mariaId, authorId: ivanId });

    expect(found.map((post) => post.id)).toEqual([second, first]);
  });

  test('returns only the posts older than `before`, at most `limit`', async () => {
    const ids = [];
    for (let n = 0; n < 4; n++) ids.push(await createPost(ivanId));

    const found = await findPosts({ viewerId: ivanId, authorId: ivanId, before: ids[3], limit: 2 });

    expect(found.map((post) => post.id)).toEqual([ids[2], ids[1]]);
  });

  test('finds nothing for no ids, without a query', async () => {
    await createPost(ivanId);

    expect(await findPosts({ viewerId: ivanId, ids: [] })).toEqual([]);
  });
});

describe('update', () => {
  test("replaces the post's title, summary, body, cover, tags and visibility, and moves updatedAt", async () => {
    const id = await createPost(ivanId, { tagIds: [law.id] });
    const [before] = await findPosts({ viewerId: ivanId, ids: [id] });
    const cover = await insertImageRow(ivanId);

    await postRepo.update(id, {
      visibility: 'private',
      title: 'Halfway through',
      summary: null,
      body: '',
      coverImageId: cover.id,
      bookId: null,
      tagIds: [ethics.id],
    });

    const [after] = await findPosts({ viewerId: ivanId, ids: [id] });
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
});

describe('findAccess', () => {
  test("returns the post's author, visibility, cover and what it reposts", async () => {
    const cover = await insertImageRow(ivanId);
    const originalId = await createPost(mariaId);
    const id = (
      await postRepo.create(
        ivanId,
        makeFields({ visibility: 'private', coverImageId: cover.id }),
        originalId
      )
    )._unsafeUnwrap();

    expect((await postRepo.findAccess(id))._unsafeUnwrap()).toEqual({
      authorId: ivanId,
      visibility: 'private',
      coverImageId: cover.id,
      isRepost: true,
      repostOfId: originalId,
    });
  });

  test('finds nothing for an id nobody has', async () => {
    expect((await postRepo.findAccess(1))._unsafeUnwrap()).toBeUndefined();
  });
});

describe('reposts', () => {
  test('shows the reposted post inside the repost, and counts the original’s reposts', async () => {
    const originalId = await createPost(ivanId);

    const repostId = (
      await postRepo.create(mariaId, makeFields({ title: null, body: 'Read this' }), originalId)
    )._unsafeUnwrap();

    const [repost] = await findPosts({ viewerId: mariaId, ids: [repostId] });
    const [original] = await findPosts({ viewerId: mariaId, ids: [originalId] });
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
      await postRepo.create(mariaId, makeFields({ title: null, body: '' }), originalId)
    )._unsafeUnwrap();

    await postRepo.delete(originalId);

    expect((await findPosts({ viewerId: mariaId, ids: [repostId] }))[0]).toMatchObject({
      isRepost: true,
      repostOf: null,
    });
  });

  test('hides from the viewer an original made private since', async () => {
    const originalId = await createPost(ivanId);
    const repostId = (await postRepo.create(mariaId, makeFields(), originalId))._unsafeUnwrap();

    await postRepo.update(originalId, makeFields({ visibility: 'private' }));

    const [asMaria] = await findPosts({ viewerId: mariaId, ids: [repostId] });
    const [asIvan] = await findPosts({ viewerId: ivanId, ids: [repostId] });
    expect(asMaria?.repostOf).toBeNull();
    expect(asIvan?.repostOf?.id).toBe(originalId);
  });
});

describe('likes and comments', () => {
  test('counts the likes, and tells the viewer whether they like the post', async () => {
    const id = await createPost(ivanId);
    await contentLikeRepo.like(mariaId, id);
    await contentLikeRepo.like(mariaId, id);
    await contentLikeRepo.like(ivanId, id);
    await contentLikeRepo.unlike(ivanId, id);

    const [asMaria] = await findPosts({ viewerId: mariaId, ids: [id] });
    const [asIvan] = await findPosts({ viewerId: ivanId, ids: [id] });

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

    const [post] = await findPosts({ viewerId: ivanId, ids: [id] });

    expect(post?.commentCount).toBe(2);
  });

  test('returns INVALID_REF on userId for a like by a user that does not exist', async () => {
    const id = await createPost(ivanId);

    const result = await contentLikeRepo.like(mariaId + 1, id);

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'userId' });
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

import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { db } from '../../../db/db.ts';
import { createAppWithFakes } from '../../../../test/app-with-fakes.ts';
import { insertBooks, makeCatalogBook } from '../../../../test/books.ts';
import { createFakeImageClient, type FakeImageClient } from '../../../../test/fake-image-client.ts';
import { makeRegistration } from '../../../../test/users.ts';

// The database pool has 10 connections: the lock takes one, and each held request keeps one
const REQUESTS_AT_ONCE = 5;

let app: App;
let imageClient: FakeImageClient;
let ivan: SignedUp;
let maria: SignedUp;

async function signUp(name: string): Promise<SignedUp> {
  const response = await request(app).post('/register').send(makeRegistration(name));
  return { id: response.body.user.id, accessToken: response.body.accessToken };
}

function as(user: SignedUp, test: request.Test) {
  return test.set('Authorization', `Bearer ${user.accessToken}`);
}

/** The id of an image of the user's that media-service keeps. */
function uploadCover(user: SignedUp): string {
  return imageClient.addUploadedImage(user.id).id;
}

function publishRequest(user: SignedUp, idempotencyKey: string = randomUUID()) {
  return as(user, request(app).post('/posts')).set('Idempotency-Key', idempotencyKey);
}

async function publish(user: SignedUp, draft: object) {
  const response = await publishRequest(user).send(draft);
  expect(response.status, 'publishing the test post').toBe(201);
  return response.body.post;
}

/**
 * Sends `count` requests while a lock on `table` lets them read it and holds their inserts, and
 * releases them once all of them wait, so that every request reads the table before any writes.
 */
async function sendWithInsertsHeld(
  table: string,
  count: number,
  makeRequestFn: () => request.Test
): Promise<request.Response[]> {
  const sent = await db.transaction().execute(async (trx) => {
    await sql`lock table ${sql.table(table)} in share mode`.execute(trx);
    // supertest sends a request only once something waits for its answer
    const answers = Array.from({ length: count }, () =>
      makeRequestFn().then((response) => response)
    );
    await waitForHeldInserts(table, count);
    return answers;
  });
  return Promise.all(sent);
}

async function waitForHeldInserts(table: string, count: number): Promise<void> {
  await expect
    .poll(
      async () => {
        const held = await sql<{ count: number }>`
          select count(*)::int as count from pg_locks
          where relation = ${table}::regclass and not granted`.execute(db);
        return held.rows[0]?.count;
      },
      { timeout: 5000 }
    )
    .toBe(count);
}

beforeEach(async () => {
  imageClient = createFakeImageClient();
  app = createAppWithFakes(imageClient);
  ivan = await signUp('ivan');
  maria = await signUp('maria');
});

describe('publishing', () => {
  test('publishes a post with a summary, a body, a cover and tags, which another user reads', async () => {
    const coverImageId = uploadCover(ivan);

    const published = await publish(ivan, {
      title: 'Finished Clean Code',
      summary: 'On names',
      body: 'The chapter on names changed how I review code.',
      coverImageId,
      tags: ['Software Craftsmanship', 'software  craftsmanship', 'Refactoring'],
    });
    const read = await as(maria, request(app).get(`/posts/${published.id}`));

    expect(read.status).toBe(200);
    expect(read.body.post).toEqual(published);
    expect(published).toMatchObject({
      author: { id: ivan.id, name: 'ivan' },
      visibility: 'public',
      title: 'Finished Clean Code',
      summary: 'On names',
      body: 'The chapter on names changed how I review code.',
      coverImage: { id: coverImageId, width: 800, height: 600 },
      tags: [{ name: 'Software Craftsmanship' }, { name: 'Refactoring' }],
    });
  });

  test("answers 422 UNKNOWN_IMAGE for another user's image as the cover", async () => {
    const coverImageId = uploadCover(maria);

    const response = await publishRequest(ivan).send({
      title: 'Notes',
      coverImageId,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('UNKNOWN_IMAGE');
  });

  test('answers 409 IMAGE_IN_USE for a cover that another post shows', async () => {
    const coverImageId = uploadCover(ivan);
    await publish(ivan, { title: 'First', coverImageId });

    const response = await publishRequest(ivan).send({
      title: 'Second',
      coverImageId,
    });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('IMAGE_IN_USE');
  });
});

describe('publishing again with the same Idempotency-Key', () => {
  test('publishes one post and answers it to every request with the key, when all of them look the key up before any stores the post', async () => {
    const idempotencyKey = randomUUID();

    const answers = await sendWithInsertsHeld('content', REQUESTS_AT_ONCE, () =>
      publishRequest(ivan, idempotencyKey).send({ title: 'Sent many times at once' })
    );
    const wall = await as(ivan, request(app).get(`/users/${ivan.id}/posts`));

    expect(answers.map((answer) => answer.status)).toEqual(Array(REQUESTS_AT_ONCE).fill(201));
    expect(
      answers.filter((answer) => answer.headers['idempotent-replayed'] === undefined)
    ).toHaveLength(1);
    expect(new Set(answers.map((answer) => answer.body.post.id)).size).toBe(1);
    expect(wall.body.posts).toHaveLength(1);
  });

  test('answers 201 with the post, not 409 IMAGE_IN_USE, to a repeat with its key and cover, and keeps one post', async () => {
    const coverImageId = uploadCover(ivan);
    const idempotencyKey = randomUUID();
    const draft = { title: 'Finished Clean Code', coverImageId };
    const first = await publishRequest(ivan, idempotencyKey).send(draft);

    const repeated = await publishRequest(ivan, idempotencyKey).send(draft);
    const wall = await as(ivan, request(app).get(`/users/${ivan.id}/posts`));

    expect(repeated.status).toBe(201);
    expect(repeated.headers['idempotent-replayed']).toBe('true');
    expect(repeated.body.post).toEqual(first.body.post);
    expect(wall.body.posts).toHaveLength(1);
  });

  test('answers the post as the first request published it to a repeat with another title', async () => {
    const idempotencyKey = randomUUID();
    await publishRequest(ivan, idempotencyKey).send({ title: 'Finished Clean Code' });

    const repeated = await publishRequest(ivan, idempotencyKey).send({ title: 'Clean Code, done' });

    expect(repeated.status).toBe(201);
    expect(repeated.body.post.title).toBe('Finished Clean Code');
  });

  test('publishes a new post for a key that another user already published with', async () => {
    const idempotencyKey = randomUUID();
    const ivansPost = await publishRequest(ivan, idempotencyKey).send({ title: 'Notes' });

    const mariasPost = await publishRequest(maria, idempotencyKey).send({ title: 'Notes' });

    expect(mariasPost.status).toBe(201);
    expect(mariasPost.headers['idempotent-replayed']).toBeUndefined();
    expect(mariasPost.body.post.id).not.toBe(ivansPost.body.post.id);
    expect(mariasPost.body.post.author.id).toBe(maria.id);
  });
});

describe('a post about a book', () => {
  test("shows the catalog's book, which another user's post links too", async () => {
    await insertBooks([makeCatalogBook({ openLibraryKey: 'OL17618370W', area: 'architecture' })]);

    const first = await publish(ivan, { title: 'Started it', bookKey: 'OL17618370W' });
    const second = await publish(maria, { title: 'Me too', bookKey: 'OL17618370W' });

    expect(first.book).toEqual({
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverUrl: 'https://covers.openlibrary.org/b/id/8065615-M.jpg',
      area: 'architecture',
    });
    expect(second.book).toEqual(first.book);
  });

  test('answers 422 UNKNOWN_BOOK for a key the catalog has no book for', async () => {
    const response = await publishRequest(ivan).send({
      title: 'Notes',
      bookKey: 'OL1W',
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('UNKNOWN_BOOK');
  });
});

describe('visibility', () => {
  test("answers 404 POST_NOT_FOUND for another user's private post, and 200 to its author", async () => {
    const published = await publish(ivan, { title: 'Only for me', visibility: 'private' });

    const asMaria = await as(maria, request(app).get(`/posts/${published.id}`));
    const asIvan = await as(ivan, request(app).get(`/posts/${published.id}`));

    expect(asMaria.status).toBe(404);
    expect(asMaria.body.code).toBe('POST_NOT_FOUND');
    expect(asIvan.status).toBe(200);
  });

  test("answers 200 for a post for followers to a user who follows its author, and 404 POST_NOT_FOUND to one who doesn't", async () => {
    const petar = await signUp('petar');
    await as(maria, request(app).put(`/users/${ivan.id}/follow`));
    const published = await publish(ivan, { title: 'For my readers', visibility: 'followers' });

    const asMaria = await as(maria, request(app).get(`/posts/${published.id}`));
    const asPetar = await as(petar, request(app).get(`/posts/${published.id}`));

    expect(asMaria.status).toBe(200);
    expect(asMaria.body.post.visibility).toBe('followers');
    expect(asPetar.status).toBe(404);
    expect(asPetar.body.code).toBe('POST_NOT_FOUND');
  });

  test("answers 404 POST_NOT_FOUND to an edit of another user's private post", async () => {
    const published = await publish(ivan, { title: 'Only for me', visibility: 'private' });

    const response = await as(maria, request(app).patch(`/posts/${published.id}`)).send({
      title: 'x',
    });

    expect(response.status).toBe(404);
  });
});

describe('editing', () => {
  test('changes the title, summary, body, cover, tags and visibility, and deletes the cover it replaces', async () => {
    const oldCover = uploadCover(ivan);
    const published = await publish(ivan, { title: 'Started Clean Code', coverImageId: oldCover });
    const newCover = uploadCover(ivan);

    const edited = await as(ivan, request(app).patch(`/posts/${published.id}`)).send({
      title: 'Finished Clean Code',
      summary: 'On names',
      body: 'The chapter on names changed how I review code.',
      coverImageId: newCover,
      tags: ['Refactoring'],
      visibility: 'private',
    });

    expect(edited.status).toBe(200);
    expect(edited.body.post).toMatchObject({
      title: 'Finished Clean Code',
      summary: 'On names',
      body: 'The chapter on names changed how I review code.',
      coverImage: { id: newCover },
      tags: [{ name: 'Refactoring' }],
      visibility: 'private',
      createdAt: published.createdAt,
    });
    expect(edited.body.post.updatedAt > published.updatedAt).toBe(true);
    expect(imageClient.images.has(oldCover)).toBe(false);
    expect(imageClient.images.has(newCover)).toBe(true);
  });

  test('keeps the fields that the edit leaves out, and the cover with them', async () => {
    const cover = uploadCover(ivan);
    const published = await publish(ivan, {
      title: 'Started Clean Code',
      body: 'Notes on names',
      coverImageId: cover,
      tags: ['Refactoring'],
      visibility: 'followers',
    });

    const edited = await as(ivan, request(app).patch(`/posts/${published.id}`)).send({
      title: 'Finished Clean Code',
    });

    expect(edited.status).toBe(200);
    expect(edited.body.post).toMatchObject({
      title: 'Finished Clean Code',
      body: 'Notes on names',
      coverImage: { id: cover },
      tags: [{ name: 'Refactoring' }],
      visibility: 'followers',
    });
    expect(imageClient.images.has(cover)).toBe(true);
  });

  test("answers 403 NOT_POST_AUTHOR to an edit of another user's public post, and keeps it", async () => {
    const published = await publish(ivan, { title: 'Finished Clean Code' });

    const response = await as(maria, request(app).patch(`/posts/${published.id}`)).send({
      title: 'Mine',
    });
    const read = await as(maria, request(app).get(`/posts/${published.id}`));

    expect(response.status).toBe(403);
    expect(read.body.post.title).toBe('Finished Clean Code');
  });
});

describe('reposts', () => {
  test('reposts a post with a body of its own, and a repost of the repost reposts the original', async () => {
    const original = await publish(ivan, { title: 'Finished Clean Code' });

    const quote = await publish(maria, { body: 'Read this', repostOfId: original.id });
    const repostOfQuote = await publish(ivan, { repostOfId: quote.id });

    const read = await as(maria, request(app).get(`/posts/${original.id}`));
    expect(quote).toMatchObject({
      isRepost: true,
      title: null,
      body: 'Read this',
      repostOf: { id: original.id },
    });
    expect(repostOfQuote.repostOf.id).toBe(original.id);
    expect(read.body.post.repostCount).toBe(2);
  });

  test("answers 422 NOT_REPOSTABLE to a repost of the user's own private post", async () => {
    const hidden = await publish(ivan, { title: 'Only for me', visibility: 'private' });

    const response = await publishRequest(ivan).send({
      repostOfId: hidden.id,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('NOT_REPOSTABLE');
  });

  test("reposts another user's post for followers when the user follows them", async () => {
    await as(maria, request(app).put(`/users/${ivan.id}/follow`));
    const forFollowers = await publish(ivan, { title: 'For my readers', visibility: 'followers' });

    const repost = await publish(maria, { repostOfId: forFollowers.id });

    expect(repost.repostOf.id).toBe(forFollowers.id);
  });

  test("answers 422 UNKNOWN_POST to a repost of another user's private post", async () => {
    const hidden = await publish(ivan, { title: 'Only for me', visibility: 'private' });

    const response = await publishRequest(maria).send({
      repostOfId: hidden.id,
    });

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('UNKNOWN_POST');
  });

  test('keeps a repost when its original is deleted, without the original', async () => {
    const original = await publish(ivan, { title: 'Finished Clean Code' });
    const repost = await publish(maria, { repostOfId: original.id });

    await as(ivan, request(app).delete(`/posts/${original.id}`));

    const read = await as(maria, request(app).get(`/posts/${repost.id}`));
    expect(read.body.post).toMatchObject({ isRepost: true, repostOf: null });
  });

  test('lets an edit clear the title of a repost, and keeps what it reposts', async () => {
    const original = await publish(ivan, { title: 'Finished Clean Code' });
    const repost = await publish(maria, { title: 'Read this', repostOfId: original.id });

    const edited = await as(maria, request(app).patch(`/posts/${repost.id}`)).send({
      title: null,
      body: 'Still worth it',
    });

    expect(edited.status).toBe(200);
    expect(edited.body.post).toMatchObject({
      title: null,
      body: 'Still worth it',
      repostOf: { id: original.id },
    });
  });

  test("answers 400 INVALID_BODY to an edit that clears the title of a post that isn't a repost", async () => {
    const published = await publish(ivan, { title: 'Finished Clean Code' });

    const response = await as(ivan, request(app).patch(`/posts/${published.id}`)).send({
      title: null,
      body: 'Notes',
    });

    expect(response.status).toBe(400);
    expect(response.body.issues).toEqual([expect.objectContaining({ path: ['title'] })]);
  });
});

describe('likes', () => {
  test("counts a like once however often it's given, and tells each user whether they like the post", async () => {
    const published = await publish(ivan, { title: 'Finished Clean Code' });

    await as(maria, request(app).put(`/posts/${published.id}/like`));
    await as(maria, request(app).put(`/posts/${published.id}/like`));

    const asMaria = await as(maria, request(app).get(`/posts/${published.id}`));
    const asIvan = await as(ivan, request(app).get(`/posts/${published.id}`));
    expect(asMaria.body.post).toMatchObject({ likeCount: 1, likedByMe: true });
    expect(asIvan.body.post).toMatchObject({ likeCount: 1, likedByMe: false });
  });

  test("counts a reader's like once when all of their likes reach the database at the same moment", async () => {
    const published = await publish(ivan, { title: 'Finished Clean Code' });

    const answers = await sendWithInsertsHeld('content_like_xref', REQUESTS_AT_ONCE, () =>
      as(maria, request(app).put(`/posts/${published.id}/like`))
    );
    const read = await as(maria, request(app).get(`/posts/${published.id}`));

    expect(answers.map((answer) => answer.status)).toEqual(Array(REQUESTS_AT_ONCE).fill(204));
    expect(read.body.post).toMatchObject({ likeCount: 1, likedByMe: true });
  });

  test('takes a like back', async () => {
    const published = await publish(ivan, { title: 'Finished Clean Code' });
    await as(maria, request(app).put(`/posts/${published.id}/like`));

    const response = await as(maria, request(app).delete(`/posts/${published.id}/like`));

    expect(response.status).toBe(204);
    const read = await as(maria, request(app).get(`/posts/${published.id}`));
    expect(read.body.post).toMatchObject({ likeCount: 0, likedByMe: false });
  });

  test("answers 404 POST_NOT_FOUND to a like of another user's private post", async () => {
    const published = await publish(ivan, { title: 'Only for me', visibility: 'private' });

    const response = await as(maria, request(app).put(`/posts/${published.id}/like`));

    expect(response.status).toBe(404);
  });
});

describe('deleting', () => {
  test('deletes the post and its cover', async () => {
    const coverImageId = uploadCover(ivan);
    const published = await publish(ivan, { title: 'Finished Clean Code', coverImageId });

    const deleted = await as(ivan, request(app).delete(`/posts/${published.id}`));

    expect(deleted.status).toBe(204);
    expect((await as(ivan, request(app).get(`/posts/${published.id}`))).status).toBe(404);
    expect(imageClient.images.has(coverImageId)).toBe(false);
  });

  test("answers 403 NOT_POST_AUTHOR to a delete of another user's post, and keeps it", async () => {
    const published = await publish(ivan, { title: 'Finished Clean Code' });

    const response = await as(maria, request(app).delete(`/posts/${published.id}`));

    expect(response.status).toBe(403);
    expect((await as(maria, request(app).get(`/posts/${published.id}`))).status).toBe(200);
  });
});

describe('the wall', () => {
  test("pages through a user's public posts, the newest first, and leaves out the private ones", async () => {
    const first = await publish(ivan, { title: 'First' });
    await publish(ivan, { title: 'Private', visibility: 'private' });
    const second = await publish(ivan, { title: 'Second' });
    const third = await publish(ivan, { title: 'Third' });

    const firstPage = await as(
      maria,
      request(app).get(`/users/${ivan.id}/posts`).query({ limit: 2 })
    );
    const secondPage = await as(
      maria,
      request(app)
        .get(`/users/${ivan.id}/posts`)
        .query({ limit: 2, before: firstPage.body.nextBefore })
    );

    expect(firstPage.body.posts.map((post: { id: number }) => post.id)).toEqual([
      third.id,
      second.id,
    ]);
    expect(firstPage.body.nextBefore).toBe(second.id);
    expect(secondPage.body).toEqual({ posts: [first], nextBefore: null });
  });

  test('shows the author their own private posts', async () => {
    const hidden = await publish(ivan, { title: 'Private', visibility: 'private' });

    const wall = await as(ivan, request(app).get(`/users/${ivan.id}/posts`));

    expect(wall.body.posts).toEqual([hidden]);
  });

  test("filters the author's wall by a tag, a visibility and the type", async () => {
    await publish(ivan, { title: 'Public', tags: ['Refactoring'] });
    const privateTagged = await publish(ivan, {
      title: 'Private',
      tags: ['Refactoring'],
      visibility: 'private',
    });
    await publish(ivan, { title: 'Private, untagged', visibility: 'private' });
    const mariasPost = await publish(maria, { title: 'Finished Clean Code' });
    const repost = await publish(ivan, { repostOfId: mariasPost.id });
    const wallIds = async (filters: Record<string, string>) => {
      const wall = await as(ivan, request(app).get(`/users/${ivan.id}/posts`).query(filters));
      return wall.body.posts.map((post: { id: number }) => post.id);
    };

    const tagId = String(privateTagged.tags[0].id);

    expect(await wallIds({ tagId, visibility: 'private' })).toEqual([privateTagged.id]);
    expect(await wallIds({ type: 'repost' })).toEqual([repost.id]);
  });

  test("GET /users/:id/posts/counts counts the posts of each of the wall's tags that match the filters", async () => {
    const refactoring = await publish(ivan, {
      title: 'Refactoring',
      tags: ['Refactoring', 'Java'],
    });
    await publish(ivan, { title: 'Testing', tags: ['Java'] });
    const refactoringId = String(refactoring.tags[0].id);

    const counts = await as(
      maria,
      request(app).get(`/users/${ivan.id}/posts/counts`).query({ tagId: refactoringId })
    );

    expect(counts.status).toBe(200);
    expect(counts.body).toEqual({
      tags: [
        { tag: { id: expect.any(Number), name: 'Java' }, postCount: 1 },
        { tag: refactoring.tags[0], postCount: 1 },
      ],
      books: [],
    });
  });

  test('answers 404 USER_NOT_FOUND for a user that does not exist', async () => {
    const response = await as(ivan, request(app).get(`/users/${maria.id + 1}/posts`));

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('USER_NOT_FOUND');
  });
});

describe('the feeds', () => {
  test('GET /feed/following lists the posts of the users followed with PUT /users/:id/follow, a page at a time', async () => {
    const petar = await signUp('petar');
    await as(ivan, request(app).put(`/users/${maria.id}/follow`));
    await as(ivan, request(app).put(`/users/${petar.id}/follow`));
    const mariasPost = await publish(maria, { title: 'Finished Clean Code' });
    const petarsPost = await publish(petar, { title: 'Refactoring, again' });
    await publish(ivan, { title: 'My own post' });

    const firstPage = await as(ivan, request(app).get('/feed/following').query({ limit: '1' }));
    const secondPage = await as(
      ivan,
      request(app).get('/feed/following').query({ limit: '1', before: firstPage.body.nextBefore })
    );

    expect(firstPage.body).toEqual({ posts: [petarsPost], nextBefore: petarsPost.id });
    expect(secondPage.body).toEqual({ posts: [mariasPost], nextBefore: null });
  });

  test('GET /feed/trending lists every user’s posts by likes, and filters them by text', async () => {
    const liked = await publish(maria, { title: 'Finished Clean Code' });
    const notLiked = await publish(ivan, { title: 'Clean Architecture' });
    await publish(ivan, { title: 'Kotlin coroutines' });
    await as(ivan, request(app).put(`/posts/${liked.id}/like`));

    const response = await as(ivan, request(app).get('/feed/trending').query({ query: 'clean' }));

    expect(response.status).toBe(200);
    expect(response.body.posts.map((post: { id: number }) => post.id)).toEqual([
      liked.id,
      notLiked.id,
    ]);
    expect(response.body.nextOffset).toBeNull();
    expect(new Date(response.body.rankedAt).getTime()).not.toBeNaN();
  });
});

type App = ReturnType<typeof createAppWithFakes>;
type SignedUp = { id: number; accessToken: string };

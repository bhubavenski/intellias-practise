import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import request from 'supertest';
import { beforeEach, describe, expect, test } from 'vitest';
import { createAppWithFakes } from '../../../test/app-with-fakes.ts';
import { insertImageRow } from '../../../test/images-db.ts';
import { tagRepo } from '../../../test/repos.ts';
import { db } from '../db.ts';
import type { CoverStore } from '../demo-data/cover-store.ts';
import { DEMO_COMMENTS, DEMO_POST_LIKES } from '../demo-data/conversations.ts';
import { DEMO_POSTS, DEMO_REPOSTS } from '../demo-data/posts.ts';
import { DEMO_PASSWORD, DEMO_READERS } from '../demo-data/readers.ts';
import { seed as seedReaders } from '../demo-seeds/01-readers.ts';
import { seedPosts } from '../demo-seeds/02-posts.ts';
import { seed as seedCommentsAndLikes } from '../demo-seeds/03-comments-and-likes.ts';
import { seed as seedTags } from '../seeds/tags.ts';

let coverStore: FakeCoverStore;

/** media-service's covers in memory: the ids of the ones it keeps. */
function createFakeCoverStore(): FakeCoverStore {
  const imageIds = new Set<string>();

  return {
    imageIds,
    async upload() {
      const image = { id: randomUUID(), width: 1600, height: 900 };
      imageIds.add(image.id);
      return image;
    },
    async delete(imageId) {
      imageIds.delete(imageId);
    },
  };
}

beforeEach(() => {
  coverStore = createFakeCoverStore();
});

/** The names of ivan's followed authors, which the profile shows; the other authors get theirs. */
const AUTHOR_NAMES: Record<string, string> = {
  OL2653686A: 'Robert C. Martin',
  OL235459A: 'Kent Beck',
};

/**
 * The copies of the authors that the demo readers follow, which catalog-service's seed saves in
 * core-service, without the rest.
 */
async function seedFollowedAuthors() {
  const keys = [...new Set(DEMO_READERS.flatMap((reader) => reader.followedAuthorKeys))];
  await db
    .insertInto('author')
    .values(
      keys.map((openLibraryKey, index) => ({
        id: index + 1,
        openLibraryKey,
        name: AUTHOR_NAMES[openLibraryKey] ?? `Author ${openLibraryKey}`,
        topWork: null,
      }))
    )
    .execute();
}

/**
 * The tags of the demo readers' interests that the tags seed doesn't have, such as Clean code, which
 * catalog-service's seed creates as the books' topics through `POST /internal/tags`.
 */
async function seedTopicTags() {
  const names = [...new Set(DEMO_READERS.flatMap((reader) => reader.interests))];
  (await tagRepo.findOrCreateByNames(names))._unsafeUnwrap();
}

/** The copies of the books that the demo posts are about, as catalog-service's seed saves them. */
async function seedPostedBooks() {
  const keys = [
    ...new Set(DEMO_POSTS.flatMap((post) => (post.bookKey === null ? [] : [post.bookKey]))),
  ];
  await db
    .insertInto('book')
    .values(
      keys.map((openLibraryKey, index) => ({
        id: index + 1,
        openLibraryKey,
        title: `Book ${openLibraryKey}`,
        authorNames: [],
        firstPublishYear: null,
        coverId: null,
        area: 'architecture',
      }))
    )
    .execute();
}


/** A demo reader's id, and an access token from signing in with the demo password. */
async function signInAsDemoReader(app: ReturnType<typeof createAppWithFakes>, name: string) {
  const { id } = await db
    .selectFrom('user')
    .select('id')
    .where('name', '=', name)
    .executeTakeFirstOrThrow();
  const response = await request(app).post('/signin').send({ name, password: DEMO_PASSWORD });
  return { id, accessToken: response.body.accessToken as string };
}

function findUserByName(name: string) {
  return db.selectFrom('user').select('id').where('name', '=', name).executeTakeFirst();
}

async function runDemoSeeds() {
  await seedReaders(db);
  await seedPosts(db, coverStore);
  await seedCommentsAndLikes(db);
}

async function countRows(table: string): Promise<number> {
  const { rows } = await sql<{ count: string }>`select count(*) from ${sql.table(table)}`.execute(db);
  return Number(rows[0]!.count);
}

async function countAllRows() {
  const tables = [
    'user',
    'user_social_link',
    'user_tag_xref',
    'user_author_xref',
    'book',
    'image',
    'content',
    'post',
    'content_tag_xref',
    'comment',
    'comment_like_xref',
    'content_like_xref',
  ];
  const counts = await Promise.all(tables.map(countRows));
  return Object.fromEntries(tables.map((table, index) => [table, counts[index]]));
}

const COMMENT_COUNT = DEMO_COMMENTS.reduce(
  (count, comment) => count + 1 + comment.replies.length,
  0
);
const COVER_COUNT = DEMO_POSTS.filter((post) => post.cover !== null).length;

describe('the demo seeds', () => {
  test("stops the posts' seed with an error when the readers' seed hasn't run", async () => {
    await expect(seedPosts(db, coverStore)).rejects.toThrow(
      'Could not find the demo readers: run the readers seed before it first'
    );
  });

  // Each test runs all the demo seeds, and some run them twice
  describe('after the tags and the copies of the authors and the books', { timeout: 15_000 }, () => {
    beforeEach(async () => {
      await seedTags(db);
      await seedTopicTags();
      await seedFollowedAuthors();
      await seedPostedBooks();
    });

    test('lets every demo reader log in with the demo password', async () => {
      await runDemoSeeds();
      const app = createAppWithFakes();

      for (const { name } of DEMO_READERS) {
        const response = await request(app).post('/signin').send({ name, password: DEMO_PASSWORD });
        expect(response.status, name).toBe(200);
      }
    });

    test("shows a reader's bio, links, interests and followed authors on the profile, in order", async () => {
      await runDemoSeeds();
      const app = createAppWithFakes();
      const reader = await signInAsDemoReader(app, 'ivan');

      const response = await request(app)
        .get(`/users/${reader.id}/profile`)
        .set('Authorization', `Bearer ${reader.accessToken}`);

      const { profile } = response.body;
      expect({
        bio: profile.bio,
        interests: profile.interests.map((tag: { name: string }) => tag.name),
        followedAuthors: profile.followedAuthors.map((author: { name: string }) => author.name),
        socialLinks: profile.socialLinks,
      }).toEqual({
        bio: DEMO_READERS.find((reader) => reader.name === 'ivan')?.bio,
        interests: [
          'Software engineering',
          'Testing',
          'Software architecture',
          'Clean code',
          'Java',
        ],
        followedAuthors: ['Robert C. Martin', 'Kent Beck'],
        socialLinks: {
          linkedin: 'https://www.linkedin.com/in/ivan-petrov',
          x: 'https://x.com/ivan_petrov',
        },
      });
    });

    test('fills every table of the readers, the posts and the conversations, and stores the covers', async () => {
      await runDemoSeeds();

      expect(await countAllRows()).toMatchObject({
        user: DEMO_READERS.length,
        content: DEMO_POSTS.length + DEMO_REPOSTS.length,
        post: DEMO_POSTS.length + DEMO_REPOSTS.length,
        image: COVER_COUNT,
        comment: COMMENT_COUNT,
        content_like_xref: DEMO_POST_LIKES.reduce((count, like) => count + like.likedBy.length, 0),
      });
      expect(coverStore.imageIds.size).toBe(COVER_COUNT);
    });

    test("shows a repost on its author's wall with the post it reposts", async () => {
      await runDemoSeeds();
      const app = createAppWithFakes();
      const reader = await signInAsDemoReader(app, 'elena');

      const response = await request(app)
        .get(`/users/${reader.id}/posts`)
        .set('Authorization', `Bearer ${reader.accessToken}`);

      const repost = response.body.posts.find((post: { isRepost: boolean }) => post.isRepost);
      expect(repost.repostOf.title).toBe('What Clean Code still gets right');
    });

    test('keeps one copy of every row and cover when run again', async () => {
      await runDemoSeeds();
      const firstRun = await countAllRows();

      await runDemoSeeds();

      expect(await countAllRows()).toEqual(firstRun);
      expect(coverStore.imageIds.size).toBe(COVER_COUNT);
    });

    test('runs again after a demo reader put an image of their own on their avatar and cover', async () => {
      await runDemoSeeds();
      const ivan = await findUserByName('ivan');
      const image = await insertImageRow(ivan!.id);
      await db
        .updateTable('user')
        .set({ avatarImageId: image.id, coverImageId: image.id })
        .where('id', '=', ivan!.id)
        .execute();

      await runDemoSeeds();

      const ivanAfter = await db
        .selectFrom('user')
        .select(['avatarImageId', 'coverImageId'])
        .where('id', '=', ivan!.id)
        .executeTakeFirstOrThrow();
      expect(ivanAfter).toEqual({ avatarImageId: null, coverImageId: null });
      const imageAfter = await db.selectFrom('image').select('id').where('id', '=', image.id);
      expect(await imageAfter.executeTakeFirst()).toBeUndefined();
    });

    test("keeps a reader's account and the users who aren't demo readers when run again", async () => {
      await runDemoSeeds();
      const ivanBefore = await findUserByName('ivan');
      await db
        .insertInto('user')
        .values({ name: 'teodor', password: 'hash', email: 'teodor@example.com' })
        .execute();

      await runDemoSeeds();

      const ivanAfter = await findUserByName('ivan');
      expect(ivanAfter?.id).toBe(ivanBefore?.id);
      expect(await findUserByName('teodor')).toBeDefined();
    });
  });

  test('fails with a message to run the tags seed first when it has not run', async () => {
    await seedFollowedAuthors();

    await expect(seedReaders(db)).rejects.toThrow(
      'Could not find the tag "software engineering": run the seeds before it first'
    );
  });
});

type FakeCoverStore = CoverStore & { imageIds: Set<string> };

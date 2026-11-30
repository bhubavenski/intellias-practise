import type { ObjectStorage } from '@library-community/service-lib';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import type { Kysely } from 'kysely';
import { objectKeyOf, STORED_TYPE, toStoredImage } from '../../features/image/image.utils.ts';
import { objectStorage } from '../../storage.ts';
import {
  findDemoPosts,
  findDemoReaderIds,
  hoursAgo,
  idOf,
  postKeyOf,
} from '../demo-data/lookups.ts';
import { DEMO_POSTS, DEMO_REPOSTS } from '../demo-data/posts.ts';
import type { DB } from '../generated/schema.generated.ts';

const COVERS_DIRECTORY = new URL('../demo-data/covers/', import.meta.url);

export async function seed(db: Kysely<DB>): Promise<void> {
  await objectStorage.ensureBucket();
  await seedPosts(db, objectStorage);
}

/**
 * Replaces the demo readers' posts, reposts and covers. Their likes and comments go with them, so
 * the comments seed runs after this one.
 */
export async function seedPosts(db: Kysely<DB>, storage: ObjectStorage): Promise<void> {
  const readerIds = await findDemoReaderIds(db);
  await deleteDemoContent(db, storage, [...readerIds.values()]);

  const bookIds = await findBookIds(db);
  const tagIds = await findTagIds(db);

  for (const post of DEMO_POSTS) {
    const authorId = idOf(readerIds, post.author, 'reader');
    const createdAt = hoursAgo(post.daysAgo * 24);
    const coverImageId = post.cover ? await storeCover(db, storage, authorId, post.cover) : null;
    const bookId = post.bookKey === null ? null : idOf(bookIds, post.bookKey, 'book');

    const contentId = await insertContent(db, {
      authorId,
      visibility: post.visibility,
      bookId,
      createdAt,
    });
    await db
      .insertInto('post')
      .values({
        contentId,
        title: post.title,
        summary: post.summary,
        body: post.body,
        coverImageId,
        isRepost: false,
      })
      .execute();

    const tags = post.tags.map((name, position) => ({
      contentId,
      tagId: idOf(tagIds, name.toLowerCase(), 'tag'),
      position,
    }));
    if (tags.length > 0) await db.insertInto('content_tag_xref').values(tags).execute();
  }

  const posts = await findDemoPosts(db);
  for (const repost of DEMO_REPOSTS) {
    const original = posts.get(postKeyOf(repost.repostOf));
    if (original === undefined) {
      throw new Error(`Could not find the post "${postKeyOf(repost.repostOf)}" to repost`);
    }

    const contentId = await insertContent(db, {
      authorId: idOf(readerIds, repost.author, 'reader'),
      visibility: 'public',
      bookId: null,
      createdAt: hoursAgo(repost.daysAgo * 24),
    });
    await db
      .insertInto('post')
      .values({
        contentId,
        title: null,
        summary: null,
        body: repost.body,
        coverImageId: null,
        repostOfId: original.id,
        isRepost: true,
      })
      .execute();
  }
}

/** The posts first, so that no post still shows a cover when the covers are deleted. */
async function deleteDemoContent(db: Kysely<DB>, storage: ObjectStorage, userIds: number[]) {
  await db.deleteFrom('content').where('authorId', 'in', userIds).execute();

  const images = await db.selectFrom('image').select('id').where('ownerId', 'in', userIds).execute();
  await db.deleteFrom('image').where('ownerId', 'in', userIds).execute();
  for (const { id } of images) await storage.delete(objectKeyOf(id));
}

async function insertContent(db: Kysely<DB>, content: NewContent): Promise<number> {
  const row = await db
    .insertInto('content')
    .values({ ...content, kind: 'post', updatedAt: content.createdAt })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

/**
 * Stores the photo as the upload stores an image: re-encoded as a WebP under its id, with its row.
 * The image repo isn't used, since the seeds run as TypeScript without compiling it.
 */
async function storeCover(db: Kysely<DB>, storage: ObjectStorage, ownerId: number, cover: string) {
  const id = randomUUID();
  const image = await toStoredImage(await fs.readFile(new URL(cover, COVERS_DIRECTORY)));
  if (image === undefined) throw new Error(`Could not decode the cover "${cover}"`);

  await storage.put(objectKeyOf(id), image.data, STORED_TYPE);
  await db
    .insertInto('image')
    .values({
      id,
      ownerId,
      width: image.width,
      height: image.height,
      sizeBytes: image.data.length,
    })
    .execute();
  return id;
}

async function findBookIds(db: Kysely<DB>): Promise<Map<string, number>> {
  const keys = DEMO_POSTS.flatMap((post) => (post.bookKey === null ? [] : [post.bookKey]));
  const rows = await db
    .selectFrom('book')
    .select(['id', 'openLibraryKey'])
    .where('openLibraryKey', 'in', keys)
    .execute();
  return new Map(rows.map((row) => [row.openLibraryKey, row.id]));
}

async function findTagIds(db: Kysely<DB>): Promise<Map<string, number>> {
  const names = DEMO_POSTS.flatMap((post) => post.tags).map((name) => name.toLowerCase());
  const rows = await db
    .selectFrom('tag')
    .select(['id', 'normalizedName'])
    .where('normalizedName', 'in', names)
    .execute();
  return new Map(rows.map((row) => [row.normalizedName!, row.id]));
}

type NewContent = {
  authorId: number;
  visibility: 'public' | 'private';
  bookId: number | null;
  createdAt: Date;
};

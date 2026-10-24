import { randomUUID } from 'node:crypto';
import type { Kysely } from 'kysely';
import sharp from 'sharp';
import { objectKeyOf, STORED_TYPE } from '../../features/image/image.service.ts';
import type { ObjectStorage } from '../../lib/object-storage.ts';
import { objectStorage } from '../../storage.ts';
import {
  findDemoPosts,
  findDemoReaderIds,
  hoursAgo,
  idOf,
  postKeyOf,
  refuseInProduction,
} from '../demo-data/lookups.ts';
import { DEMO_POSTS, DEMO_REPOSTS, type DemoCover } from '../demo-data/posts.ts';
import type { DB } from '../generated/schema.generated.ts';

const COVER_WIDTH = 1600;
const COVER_HEIGHT = 900;

export async function seed(db: Kysely<DB>): Promise<void> {
  refuseInProduction();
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

type NewContent = {
  authorId: number;
  visibility: 'public' | 'private';
  bookId: number | null;
  createdAt: Date;
};

async function insertContent(db: Kysely<DB>, content: NewContent): Promise<number> {
  const row = await db
    .insertInto('content')
    .values({ ...content, kind: 'post', updatedAt: content.createdAt })
    .returning('id')
    .executeTakeFirstOrThrow();
  return row.id;
}

/**
 * Stores the cover as the upload stores an image: a WebP under its id, with its row. The repos and
 * the image service aren't used, since the seeds run as TypeScript without compiling it.
 */
async function storeCover(db: Kysely<DB>, storage: ObjectStorage, ownerId: number, cover: DemoCover) {
  const id = randomUUID();
  const file = await drawCover(cover);
  await storage.put(objectKeyOf(id), file, STORED_TYPE);
  await db
    .insertInto('image')
    .values({
      id,
      ownerId,
      width: COVER_WIDTH,
      height: COVER_HEIGHT,
      sizeBytes: file.length,
    })
    .execute();
  return id;
}

/** A diagonal gradient with a shelf of books, drawn without text, so it needs no fonts. */
function drawCover({ from, to }: DemoCover): Promise<Buffer> {
  const books = [180, 260, 320, 420, 480, 560]
    .map((x, index) => {
      const height = 260 + ((index * 70) % 180);
      return `<rect x="${x}" y="${720 - height}" width="${50 + (index % 2) * 20}" height="${height}" rx="6" fill="#fff" fill-opacity="${0.18 + (index % 3) * 0.1}"/>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${COVER_WIDTH}" height="${COVER_HEIGHT}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    ${books}
    <rect x="140" y="720" width="520" height="14" rx="4" fill="#fff" fill-opacity="0.45"/>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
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

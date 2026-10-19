import { randomUUID } from 'node:crypto';
import type { Knex } from 'knex';
import sharp from 'sharp';
import { objectKeyOf, STORED_TYPE } from '../../features/image/image.service.ts';
import type { ObjectStorage } from '../../lib/object-storage.ts';
import { objectStorage } from '../../storage.ts';
import { DEMO_BOOKS } from '../demo-data/books.ts';
import {
  findDemoPosts,
  findDemoReaderIds,
  hoursAgo,
  idOf,
  postKeyOf,
  refuseInProduction,
} from '../demo-data/lookups.ts';
import { DEMO_POSTS, DEMO_REPOSTS, type DemoCover } from '../demo-data/posts.ts';

const COVER_WIDTH = 1600;
const COVER_HEIGHT = 900;

export async function seed(knex: Knex): Promise<void> {
  refuseInProduction();
  await objectStorage.ensureBucket();
  await seedPosts(knex, objectStorage);
}

/**
 * Replaces the demo readers' posts, reposts and covers. Their likes and comments go with them, so
 * the comments seed runs after this one.
 */
export async function seedPosts(knex: Knex, storage: ObjectStorage): Promise<void> {
  const readerIds = await findDemoReaderIds(knex);
  await deleteDemoContent(knex, storage, [...readerIds.values()]);

  const bookIds = await findBookIds(knex);
  const tagIds = await findTagIds(knex);

  for (const post of DEMO_POSTS) {
    const authorId = idOf(readerIds, post.author, 'reader');
    const createdAt = hoursAgo(post.daysAgo * 24);
    const coverImageId = post.cover ? await storeCover(knex, storage, authorId, post.cover) : null;
    const bookId = post.bookKey === null ? null : idOf(bookIds, post.bookKey, 'book');

    const contentId = await insertContent(knex, {
      authorId,
      visibility: post.visibility,
      bookId,
      createdAt,
    });
    await knex('post').insert({
      contentId,
      title: post.title,
      summary: post.summary,
      body: post.body,
      coverImageId,
      isRepost: false,
    });

    const tags = post.tags.map((name, position) => ({
      contentId,
      tagId: idOf(tagIds, name.toLowerCase(), 'tag'),
      position,
    }));
    if (tags.length > 0) await knex('content_tag_xref').insert(tags);
  }

  const posts = await findDemoPosts(knex);
  for (const repost of DEMO_REPOSTS) {
    const original = posts.get(postKeyOf(repost.repostOf));
    if (original === undefined) {
      throw new Error(`Could not find the post "${postKeyOf(repost.repostOf)}" to repost`);
    }

    const contentId = await insertContent(knex, {
      authorId: idOf(readerIds, repost.author, 'reader'),
      visibility: 'public',
      bookId: null,
      createdAt: hoursAgo(repost.daysAgo * 24),
    });
    await knex('post').insert({
      contentId,
      title: null,
      summary: null,
      body: repost.body,
      coverImageId: null,
      repostOfId: original.id,
      isRepost: true,
    });
  }
}

/** The posts first, so that no post still shows a cover when the covers are deleted. */
async function deleteDemoContent(knex: Knex, storage: ObjectStorage, userIds: number[]) {
  await knex('content').whereIn('authorId', userIds).delete();

  const images: { id: string }[] = await knex('image').select('id').whereIn('ownerId', userIds);
  await knex('image').whereIn('ownerId', userIds).delete();
  for (const { id } of images) await storage.delete(objectKeyOf(id));
}

type NewContent = {
  authorId: number;
  visibility: 'public' | 'private';
  bookId: number | null;
  createdAt: Date;
};

async function insertContent(knex: Knex, content: NewContent): Promise<number> {
  const [row]: { id: number }[] = await knex('content')
    .insert({ ...content, kind: 'post', updatedAt: content.createdAt })
    .returning('id');
  return row!.id;
}

/**
 * Stores the cover as the upload stores an image: a WebP under its id, with its row. The repos and
 * the image service aren't used, since knex runs the seeds as TypeScript without compiling them.
 */
async function storeCover(knex: Knex, storage: ObjectStorage, ownerId: number, cover: DemoCover) {
  const id = randomUUID();
  const file = await drawCover(cover);
  await storage.put(objectKeyOf(id), file, STORED_TYPE);
  await knex('image').insert({
    id,
    ownerId,
    width: COVER_WIDTH,
    height: COVER_HEIGHT,
    sizeBytes: file.length,
  });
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

async function findBookIds(knex: Knex): Promise<Map<string, number>> {
  const keys = DEMO_BOOKS.map((book) => book.openLibraryKey);
  const rows: { id: number; openLibraryKey: string }[] = await knex('book')
    .select('id', 'openLibraryKey')
    .whereIn('openLibraryKey', keys);
  return new Map(rows.map((row) => [row.openLibraryKey, row.id]));
}

async function findTagIds(knex: Knex): Promise<Map<string, number>> {
  const names = DEMO_POSTS.flatMap((post) => post.tags).map((name) => name.toLowerCase());
  const rows: { id: number; normalizedName: string }[] = await knex('tag')
    .select('id', 'normalizedName')
    .whereIn('normalizedName', names);
  return new Map(rows.map((row) => [row.normalizedName, row.id]));
}

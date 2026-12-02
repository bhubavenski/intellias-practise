import { Kysely, PostgresDialect, sql, WithSchemaPlugin } from 'kysely';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { insertBooks, makeCatalogBook } from '../../../test/books.ts';
import { CONFIG } from '../../config.ts';
import { db } from '../db.ts';
import { importBackendCatalog, type BackendDb } from '../import-backend-catalog.ts';

/** The backend's tables that the import reads, in a schema of their own in the test database. */
const backendDb = new Kysely<BackendDb>({
  dialect: new PostgresDialect({
    pool: new Pool({
      host: CONFIG.DB_HOST,
      port: CONFIG.DB_PORT,
      database: CONFIG.DB_NAME,
      user: CONFIG.DB_USERNAME,
      password: CONFIG.DB_PASSWORD,
    }),
  }),
  plugins: [new WithSchemaPlugin('backend')],
});

const portraitId = '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01';

beforeAll(async () => {
  await sql`drop schema if exists backend cascade`.execute(db);
  await sql`create schema backend`.execute(db);
  await sql`
    create table backend.author (
      id integer primary key, "openLibraryKey" text not null, name text not null, "topWork" text
    );
    create table backend.book (
      id integer primary key, "openLibraryKey" text not null, title text not null,
      "authorNames" text[] not null, "firstPublishYear" integer, "coverId" integer,
      area text not null, "searchText" text not null
    );
    create table backend.tag (id integer primary key, name text not null);
    create table backend.book_tag_xref ("bookId" integer not null, "tagId" integer not null);
    create table backend.image (id uuid primary key, width integer not null, height integer not null);
    create table backend."user" (id integer primary key, name text not null, "avatarImageId" uuid);
    create table backend.book_review (
      id integer primary key, "userId" integer not null, "bookId" integer not null,
      overall smallint not null, difficulty smallint, depth smallint, relevance smallint,
      applicability smallint, timeliness smallint, text text not null,
      "createdAt" timestamptz not null, "updatedAt" timestamptz not null
    );
  `.execute(db);
});

beforeEach(async () => {
  await sql`
    truncate backend.author, backend.book, backend.tag, backend.book_tag_xref, backend.image,
      backend."user", backend.book_review
  `.execute(db);
  await backendDb
    .insertInto('author')
    .values({ id: 31, openLibraryKey: 'OL2653686A', name: 'Robert C. Martin', topWork: null })
    .execute();
  await backendDb
    .insertInto('book')
    .values({
      id: 12,
      openLibraryKey: 'OL17618370W',
      title: 'Clean Code',
      authorNames: ['Robert C. Martin'],
      firstPublishYear: 2008,
      coverId: 8065615,
      area: 'architecture',
      searchText: 'clean code robert c. martin',
    })
    .execute();
  await backendDb
    .insertInto('tag')
    .values([
      { id: 4, name: 'Clean code' },
      { id: 5, name: 'Law' },
    ])
    .execute();
  await backendDb.insertInto('book_tag_xref').values({ bookId: 12, tagId: 4 }).execute();
  await backendDb.insertInto('image').values({ id: portraitId, width: 400, height: 400 }).execute();
  await backendDb
    .insertInto('user')
    .values([
      { id: 7, name: 'ivan', avatarImageId: portraitId },
      { id: 8, name: 'maria', avatarImageId: null },
    ])
    .execute();
  const reviewedAt = new Date('2026-10-12T09:30:00.000Z');
  await backendDb
    .insertInto('book_review')
    .values({
      id: 40,
      userId: 7,
      bookId: 12,
      overall: 5,
      difficulty: 2,
      depth: null,
      relevance: null,
      applicability: null,
      timeliness: null,
      text: 'Read it twice.',
      createdAt: reviewedAt,
      updatedAt: reviewedAt,
    })
    .execute();
});

afterAll(async () => {
  await backendDb.destroy();
  await sql`drop schema backend cascade`.execute(db);
});

test("copies the backend's catalog with its ids: the books' tags and the reviewers only", async () => {
  const summary = await importBackendCatalog(backendDb, db, 'backend');

  expect(summary).toEqual({ authors: 1, books: 1, tags: 1, bookTags: 1, users: 1, reviews: 1 });
  expect(await db.selectFrom('tag').select(['id', 'name']).execute()).toEqual([
    { id: 4, name: 'Clean code' },
  ]);
  expect(await db.selectFrom('user').selectAll().execute()).toEqual([
    { id: 7, name: 'ivan', avatarImageId: portraitId, avatarWidth: 400, avatarHeight: 400 },
  ]);
  expect(await db.selectFrom('book_review').select(['id', 'userId', 'bookId']).execute()).toEqual(
    [{ id: 40, userId: 7, bookId: 12 }]
  );
});

test('copies nothing again on a second run', async () => {
  await importBackendCatalog(backendDb, db, 'backend');

  const summary = await importBackendCatalog(backendDb, db, 'backend');

  expect(summary).toEqual({ authors: 0, books: 0, tags: 0, bookTags: 0, users: 0, reviews: 0 });
});

test('gives a new book an id after the copied ones', async () => {
  await importBackendCatalog(backendDb, db, 'backend');

  const [newBookId] = await insertBooks([makeCatalogBook()]);

  expect(newBookId).toBe(13);
});

test('copies nothing from a backend database without the reviews table', async () => {
  await sql`alter table backend.book_review rename to book_review_gone`.execute(db);

  try {
    const summary = await importBackendCatalog(backendDb, db, 'backend');

    expect(summary).toEqual({ authors: 0, books: 0, tags: 0, bookTags: 0, users: 0, reviews: 0 });
    expect(await db.selectFrom('book').select('id').execute()).toEqual([]);
  } finally {
    await sql`alter table backend.book_review_gone rename to book_review`.execute(db);
  }
});

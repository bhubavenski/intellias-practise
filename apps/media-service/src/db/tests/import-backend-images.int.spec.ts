import { Kysely, PostgresDialect, sql, WithSchemaPlugin } from 'kysely';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import {
  createFakeObjectStorage,
  type FakeObjectStorage,
} from '../../../test/fake-object-storage.ts';
import { CONFIG } from '../../config.ts';
import { objectKeyOf } from '../../features/image/image.utils.ts';
import { db } from '../db.ts';
import { importBackendImages, type BackendDb } from '../import-backend-images.ts';

/** The backend's `image` table, in a schema of its own in the test database. */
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

let storage: FakeObjectStorage;

/** A row in the backend's table, and a file of `fileBytes` bytes unless it's `undefined`. */
async function storeBackendImage(fileBytes: number | undefined): Promise<string> {
  const id = randomUUID();
  await backendDb.insertInto('image').values({ id, ownerId: 7, width: 1600, height: 900 }).execute();
  if (fileBytes !== undefined) {
    await storage.put(objectKeyOf(id), Buffer.alloc(fileBytes), 'image/webp');
  }
  return id;
}

function findMediaImages() {
  return db
    .selectFrom('image')
    .select(['id', 'ownerId', 'width', 'height', 'sizeBytes'])
    .orderBy('sizeBytes')
    .execute();
}

beforeAll(async () => {
  await sql`create schema if not exists backend`.execute(db);
  await sql`
    create table if not exists backend.image (
      id uuid primary key,
      "ownerId" integer not null,
      width integer not null,
      height integer not null
    )
  `.execute(db);
});

beforeEach(async () => {
  await sql`truncate backend.image`.execute(db);
  storage = createFakeObjectStorage();
});

afterAll(async () => {
  await backendDb.destroy();
  await sql`drop schema backend cascade`.execute(db);
});

test("creates a row for each of the backend's images, with the size of its file", async () => {
  const smallId = await storeBackendImage(120_000);
  const largeId = await storeBackendImage(480_000);

  const summary = await importBackendImages(backendDb, db, storage);

  expect(summary).toEqual({ createdCount: 2, skippedImageIds: [] });
  expect(await findMediaImages()).toEqual([
    { id: smallId, ownerId: 7, width: 1600, height: 900, sizeBytes: 120_000 },
    { id: largeId, ownerId: 7, width: 1600, height: 900, sizeBytes: 480_000 },
  ]);
});

test('keeps the rows that media-service has, so that a second run creates none', async () => {
  const imageId = await storeBackendImage(120_000);
  await importBackendImages(backendDb, db, storage);
  await storage.put(objectKeyOf(imageId), Buffer.alloc(999), 'image/webp');

  const summary = await importBackendImages(backendDb, db, storage);

  expect(summary).toEqual({ createdCount: 0, skippedImageIds: [] });
  expect(await findMediaImages()).toEqual([expect.objectContaining({ sizeBytes: 120_000 })]);
});

test('skips an image whose file is gone, and names it in the summary', async () => {
  const goneId = await storeBackendImage(undefined);
  const keptId = await storeBackendImage(120_000);

  const summary = await importBackendImages(backendDb, db, storage);

  expect(summary).toEqual({ createdCount: 1, skippedImageIds: [goneId] });
  expect(await findMediaImages()).toEqual([expect.objectContaining({ id: keptId })]);
});

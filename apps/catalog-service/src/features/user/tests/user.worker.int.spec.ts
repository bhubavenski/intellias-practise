import { CATALOG_SERVICE_QUEUE, type EventPayloads } from '@library-community/service-lib';
import { Queue, type Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { insertBooks, insertReviews, makeCatalogBook } from '../../../../test/books.ts';
import { createFakeCoreServiceClient } from '../../../../test/fake-core-service-client.ts';
import { userRepo } from '../../../../test/repos.ts';
import { insertUserCopy } from '../../../../test/users.ts';
import { CONFIG } from '../../../config.ts';
import { db } from '../../../db/db.ts';
import { createUserService } from '../user.service.ts';
import { createUserWorker } from '../user.worker.ts';

const connection = new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null });
const portrait = { id: '0b7e2f4e-6f6c-4a5e-9d55-3c1f2a8b9e01', width: 400, height: 400 };

let eventQueue: Queue;
let userWorker: Worker;

beforeEach(() => {
  // Under a prefix of the test's own, so that no other test's jobs are in it.
  const prefix = `test-${randomUUID()}`;
  eventQueue = new Queue(CATALOG_SERVICE_QUEUE, { connection, prefix });
  const userService = createUserService({ userRepo, coreServiceClient: createFakeCoreServiceClient() });
  userWorker = createUserWorker(userService, { connection, prefix });
});

afterEach(async () => {
  await userWorker.close();
  await eventQueue.obliterate({ force: true });
  await eventQueue.close();
});

afterAll(async () => {
  await connection.quit();
});

async function sendEvent<Type extends 'user.changed' | 'user.deleted'>(
  type: Type,
  payload: EventPayloads[Type],
  jobId: string
) {
  const job = await eventQueue.add(type, payload, { jobId });
  await vi.waitFor(async () => expect(await job.getState()).toBe('completed'), {
    timeout: 5_000,
  });
}

function findUserCopies() {
  return db
    .selectFrom('user')
    .select(['id', 'name', 'avatarImageId', 'avatarWidth', 'avatarHeight'])
    .orderBy('id')
    .execute();
}

test("updates a copied user's avatar when user.changed comes", async () => {
  await insertUserCopy({ id: 7, name: 'ivan', avatar: null });

  await sendEvent('user.changed', { userId: 7, name: 'ivan', avatar: portrait }, 'outbox-1');

  expect(await findUserCopies()).toEqual([
    { id: 7, name: 'ivan', avatarImageId: portrait.id, avatarWidth: 400, avatarHeight: 400 },
  ]);
});

test('copies no user for a user.changed of a user without a review', async () => {
  await sendEvent('user.changed', { userId: 7, name: 'ivan', avatar: portrait }, 'outbox-1');

  expect(await findUserCopies()).toEqual([]);
});

test("fails an event of a type it doesn't read, such as one that a newer core-service sends", async () => {
  const job = await eventQueue.add('user.renamed', { userId: 7 }, { jobId: 'outbox-1' });

  await vi.waitFor(async () => expect(await job.getState()).toBe('failed'), { timeout: 5_000 });
  expect((await eventQueue.getJob('outbox-1'))?.failedReason).toBe('Unhandled event');
});

test("deletes a deleted user's copy and reviews, and keeps another user's", async () => {
  await insertUserCopy({ id: 7, name: 'ivan', avatar: null });
  await insertUserCopy({ id: 8, name: 'maria', avatar: null });
  const [bookId] = await insertBooks([makeCatalogBook()]);
  await insertReviews([
    { userId: 7, bookId: bookId!, scores: { overall: 5 } },
    { userId: 8, bookId: bookId!, scores: { overall: 4 } },
  ]);

  await sendEvent('user.deleted', { userId: 7 }, 'outbox-1');

  expect((await findUserCopies()).map((user) => user.id)).toEqual([8]);
  const reviews = await db.selectFrom('book_review').select('userId').execute();
  expect(reviews).toEqual([{ userId: 8 }]);
});

test('finishes a user.deleted that comes again, and deletes nothing else', async () => {
  await insertUserCopy({ id: 7, name: 'ivan', avatar: null });
  await insertUserCopy({ id: 8, name: 'maria', avatar: null });
  await sendEvent('user.deleted', { userId: 7 }, 'outbox-1');

  await sendEvent('user.deleted', { userId: 7 }, 'outbox-1-again');

  expect((await findUserCopies()).map((user) => user.id)).toEqual([8]);
});

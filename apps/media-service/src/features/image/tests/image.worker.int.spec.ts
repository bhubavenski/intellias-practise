import { MEDIA_SERVICE_QUEUE } from '@library-community/service-lib';
import { Queue, type Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  createFakeObjectStorage,
  type FakeObjectStorage,
} from '../../../../test/fake-object-storage.ts';
import { imageRepo } from '../../../../test/repos.ts';
import { CONFIG } from '../../../config.ts';
import { createImageService } from '../image.service.ts';
import { objectKeyOf } from '../image.utils.ts';
import { createImageWorker } from '../image.worker.ts';

const connection = new Redis(CONFIG.REDIS_URL, { maxRetriesPerRequest: null });

let objectStorage: FakeObjectStorage;
let eventQueue: Queue;
let imageWorker: Worker;

beforeEach(() => {
  // Under a prefix of the test's own, so that no other test's jobs are in it.
  const prefix = `test-${randomUUID()}`;
  objectStorage = createFakeObjectStorage();
  eventQueue = new Queue(MEDIA_SERVICE_QUEUE, { connection, prefix });
  const imageService = createImageService({ imageRepo, objectStorage });
  imageWorker = createImageWorker(imageService, { connection, prefix });
});

afterEach(async () => {
  await imageWorker.close();
  await eventQueue.obliterate({ force: true });
  await eventQueue.close();
});

afterAll(async () => {
  await connection.quit();
});

/** An uploaded image of the owner's: its row, and its file. */
async function storeImage(ownerId: number): Promise<string> {
  const image = { id: randomUUID(), ownerId, width: 1600, height: 900, sizeBytes: 3 };
  (await imageRepo.create(image))._unsafeUnwrap();
  await objectStorage.put(objectKeyOf(image.id), Buffer.from('abc'), 'image/webp');
  return image.id;
}

async function sendUserDeleted(userId: number, jobId: string, attempts = 1) {
  const job = await eventQueue.add(
    'user.deleted',
    { userId },
    { jobId, attempts, backoff: { type: 'fixed', delay: 10 } }
  );
  await vi.waitFor(async () => expect(await job.getState()).toBe('completed'), {
    timeout: 5_000,
  });
}

test("deletes the rows and the files of a deleted user's images, and keeps another user's", async () => {
  await storeImage(7);
  await storeImage(7);
  const othersImageId = await storeImage(8);

  await sendUserDeleted(7, 'outbox-1');

  expect((await imageRepo.findIdsByOwner(7))._unsafeUnwrap()).toEqual([]);
  expect((await imageRepo.findIdsByOwner(8))._unsafeUnwrap()).toEqual([othersImageId]);
  expect([...objectStorage.objects.keys()]).toEqual([objectKeyOf(othersImageId)]);
});

test('finishes the same event when it comes again, and deletes nothing else', async () => {
  await storeImage(7);
  const othersImageId = await storeImage(8);
  await sendUserDeleted(7, 'outbox-1');

  await sendUserDeleted(7, 'outbox-1-again');

  expect((await imageRepo.findIdsByOwner(8))._unsafeUnwrap()).toEqual([othersImageId]);
});

test("fails an event of a type it doesn't read, such as one that a newer core-service sends", async () => {
  const job = await eventQueue.add('user.renamed', { userId: 7 }, { jobId: 'outbox-1' });

  await vi.waitFor(async () => expect(await job.getState()).toBe('failed'), { timeout: 5_000 });
  expect((await eventQueue.getJob('outbox-1'))?.failedReason).toBe('Unhandled event');
});

test('tries the event again when a file cannot be deleted, and deletes the images then', async () => {
  const imageId = await storeImage(7);
  vi.spyOn(objectStorage, 'delete').mockRejectedValueOnce(new Error('MinIO is down'));

  await sendUserDeleted(7, 'outbox-1', 2);

  expect((await imageRepo.findIdsByOwner(7))._unsafeUnwrap()).toEqual([]);
  expect(objectStorage.objects.has(objectKeyOf(imageId))).toBe(false);
});

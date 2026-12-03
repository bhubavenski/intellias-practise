import { createS3ObjectStorage } from '@library-community/service-lib';
import { randomUUID } from 'node:crypto';
import { text } from 'node:stream/consumers';
import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../config.ts';

const objectStorage = createObjectStorageOf('object-storage-test');

function createObjectStorageOf(bucket: string, secretKey = CONFIG.STORAGE_SECRET_KEY) {
  return createS3ObjectStorage({
    endpoint: CONFIG.STORAGE_ENDPOINT,
    accessKey: CONFIG.STORAGE_ACCESS_KEY,
    secretKey,
    bucket,
  });
}

beforeAll(async () => {
  await objectStorage.ensureBucket();
});

test('reads back a stored object, with its content type and size', async () => {
  const key = randomUUID();

  await objectStorage.put(key, Buffer.from('a cover'), 'image/webp');
  const stored = await objectStorage.get(key);

  expect(stored).toMatchObject({ contentType: 'image/webp', size: 7 });
  expect(await text(stored!.body)).toBe('a cover');
});

test('finds no object for a key that was never stored', async () => {
  expect(await objectStorage.get(randomUUID())).toBeUndefined();
});

test('finds no object once it is deleted', async () => {
  const key = randomUUID();
  await objectStorage.put(key, Buffer.from('a cover'), 'image/webp');

  await objectStorage.delete(key);

  expect(await objectStorage.get(key)).toBeUndefined();
});

test('keeps the objects of a bucket that ensureBucket finds', async () => {
  const key = randomUUID();
  await objectStorage.put(key, Buffer.from('a cover'), 'image/webp');

  await objectStorage.ensureBucket();

  expect(await objectStorage.get(key)).toBeDefined();
});

test('ensureBucket creates a bucket that does not exist yet, which then stores objects', async () => {
  const newBucketStorage = createObjectStorageOf(`object-storage-test-${randomUUID()}`);
  const key = randomUUID();

  await newBucketStorage.ensureBucket();
  await newBucketStorage.put(key, Buffer.from('a cover'), 'image/webp');

  expect(await newBucketStorage.get(key)).toBeDefined();
});

test('ensureBucket throws the 403 of a storage that refuses the secret key', async () => {
  const wrongKeyStorage = createObjectStorageOf('object-storage-test', 'not-the-secret-key');

  await expect(wrongKeyStorage.ensureBucket()).rejects.toMatchObject({
    $metadata: { httpStatusCode: 403 },
  });
});

test('get throws for a bucket that does not exist, instead of finding no object', async () => {
  const missingBucketStorage = createObjectStorageOf(`object-storage-test-${randomUUID()}`);

  await expect(missingBucketStorage.get(randomUUID())).rejects.toMatchObject({
    name: 'NoSuchBucket',
  });
});

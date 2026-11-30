import { createS3ObjectStorage } from '@library-community/service-lib';
import { randomUUID } from 'node:crypto';
import { text } from 'node:stream/consumers';
import { beforeAll, expect, test } from 'vitest';
import { CONFIG } from '../../config.ts';

const objectStorage = createS3ObjectStorage({
  endpoint: CONFIG.STORAGE_ENDPOINT,
  accessKey: CONFIG.STORAGE_ACCESS_KEY,
  secretKey: CONFIG.STORAGE_SECRET_KEY,
  bucket: 'object-storage-test',
});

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

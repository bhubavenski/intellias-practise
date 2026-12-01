import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { imageRepo } from '../../../../test/repos.ts';
import type { StoredImage } from '../image.schemas.ts';

function makeStoredImage(ownerId: number): StoredImage {
  return { id: randomUUID(), ownerId, width: 1600, height: 900, sizeBytes: 120_000 };
}

test('finds an image by id once it is created', async () => {
  const image = makeStoredImage(7);

  await imageRepo.create(image);

  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toEqual(image);
});

test('finds no image for an id nobody has', async () => {
  expect((await imageRepo.findById(randomUUID()))._unsafeUnwrap()).toBeUndefined();
});

test('deletes an image', async () => {
  const image = makeStoredImage(7);
  await imageRepo.create(image);

  await imageRepo.delete(image.id);

  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toBeUndefined();
});

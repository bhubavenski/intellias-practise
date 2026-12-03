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

test("finds the ids of an owner's images, and of no other owner's", async () => {
  const first = makeStoredImage(7);
  const second = makeStoredImage(7);
  await imageRepo.create(first);
  await imageRepo.create(second);
  await imageRepo.create(makeStoredImage(8));

  const imageIds = (await imageRepo.findIdsByOwner(7))._unsafeUnwrap();

  expect(imageIds.sort()).toEqual([first.id, second.id].sort());
});

test("deletes an owner's images, and keeps another owner's", async () => {
  const othersImage = makeStoredImage(8);
  await imageRepo.create(makeStoredImage(7));
  await imageRepo.create(othersImage);

  await imageRepo.deleteByOwner(7);

  expect((await imageRepo.findIdsByOwner(7))._unsafeUnwrap()).toEqual([]);
  expect((await imageRepo.findById(othersImage.id))._unsafeUnwrap()).toEqual(othersImage);
});

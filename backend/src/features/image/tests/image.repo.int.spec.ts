import { randomUUID } from 'node:crypto';
import { beforeEach, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { userRepo } from '../../user/index.ts';
import { imageRepo } from '../image.repo.ts';
import type { StoredImage } from '../image.schemas.ts';

let ownerId: number;

beforeEach(async () => {
  ownerId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
});

function makeStoredImage(owner: number): StoredImage {
  return { id: randomUUID(), ownerId: owner, width: 1600, height: 900, sizeBytes: 120_000 };
}

test('finds an image by id once it is created', async () => {
  const image = makeStoredImage(ownerId);

  await imageRepo.create(image);

  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toEqual(image);
});

test('finds no image for an id nobody has', async () => {
  expect((await imageRepo.findById(randomUUID()))._unsafeUnwrap()).toBeUndefined();
});

test('returns INVALID_REF on ownerId for an owner that does not exist', async () => {
  const result = await imageRepo.create(makeStoredImage(ownerId + 1));

  expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'ownerId' });
});

test("deleting a user deletes their images' rows", async () => {
  const image = makeStoredImage(ownerId);
  await imageRepo.create(image);

  await userRepo.delete(ownerId);

  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toBeUndefined();
});

import { randomUUID } from 'node:crypto';
import { beforeEach, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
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

test('deletes an image', async () => {
  const image = makeStoredImage(ownerId);
  await imageRepo.create(image);

  await imageRepo.delete(image.id);

  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toBeUndefined();
});

test("returns IN_USE by post for a post's cover, and keeps it", async () => {
  const image = makeStoredImage(ownerId);
  await imageRepo.create(image);
  const { id: contentId } = await db
    .insertInto('content')
    .values({ authorId: ownerId, kind: 'post', visibility: 'public' })
    .returning('id')
    .executeTakeFirstOrThrow();
  await db
    .insertInto('post')
    .values({ contentId, title: 'Finished Clean Code', body: '', coverImageId: image.id })
    .execute();

  const result = await imageRepo.delete(image.id);

  expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'IN_USE', by: 'post' });
  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toEqual(image);
});

test("deleting a user deletes their images' rows", async () => {
  const image = makeStoredImage(ownerId);
  await imageRepo.create(image);

  await userRepo.delete(ownerId);

  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toBeUndefined();
});

test("returns IN_USE by user for a user's avatar, and keeps it", async () => {
  const image = makeStoredImage(ownerId);
  await imageRepo.create(image);
  await db.updateTable('user').set('avatarImageId', image.id).where('id', '=', ownerId).execute();

  const result = await imageRepo.delete(image.id);

  expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'IN_USE', by: 'user' });
  expect((await imageRepo.findById(image.id))._unsafeUnwrap()).toEqual(image);
});

test('deleting a user deletes the rows of the images that are their avatar and cover', async () => {
  const avatar = makeStoredImage(ownerId);
  const cover = makeStoredImage(ownerId);
  await imageRepo.create(avatar);
  await imageRepo.create(cover);
  await db
    .updateTable('user')
    .set({ avatarImageId: avatar.id, coverImageId: cover.id })
    .where('id', '=', ownerId)
    .execute();

  const deleted = await userRepo.delete(ownerId);

  expect(deleted._unsafeUnwrap()).toBe(true);
  expect((await imageRepo.findById(avatar.id))._unsafeUnwrap()).toBeUndefined();
  expect((await imageRepo.findById(cover.id))._unsafeUnwrap()).toBeUndefined();
});

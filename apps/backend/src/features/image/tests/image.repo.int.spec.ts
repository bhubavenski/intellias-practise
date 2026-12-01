import { randomUUID } from 'node:crypto';
import { beforeEach, expect, test } from 'vitest';
import { makeNewUser } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';
import { IMAGE_STILL_SHOWN } from '../image.errors.ts';
import type { OwnedImage } from '../image.schemas.ts';
import { imageRepo, userRepo } from '../../../../test/repos.ts';

let ownerId: number;

beforeEach(async () => {
  ownerId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
});

function makeOwnedImage(owner: number): OwnedImage {
  return { id: randomUUID(), ownerId: owner, width: 1600, height: 900 };
}

function findImageRow(imageId: string) {
  return db
    .selectFrom('image')
    .select(['id', 'ownerId', 'width', 'height'])
    .where('id', '=', imageId)
    .executeTakeFirst();
}

test('creates the copy of an image', async () => {
  const image = makeOwnedImage(ownerId);

  await imageRepo.create(image);

  expect(await findImageRow(image.id)).toEqual(image);
});

test('keeps the row of an image that has one, so that creating it again changes nothing', async () => {
  const image = makeOwnedImage(ownerId);
  await imageRepo.create(image);

  const result = await imageRepo.create({ ...image, width: 800 });

  expect(result.isOk()).toBe(true);
  expect(await findImageRow(image.id)).toEqual(image);
});

test('returns USER_NOT_FOUND for an owner that does not exist', async () => {
  const result = await imageRepo.create(makeOwnedImage(ownerId + 1));

  expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
});

test('deletes an image', async () => {
  const image = makeOwnedImage(ownerId);
  await imageRepo.create(image);

  await imageRepo.delete(image.id);

  expect(await findImageRow(image.id)).toBeUndefined();
});

test("returns IMAGE_STILL_SHOWN for a post's cover, and keeps it", async () => {
  const image = makeOwnedImage(ownerId);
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

  expect(result._unsafeUnwrapErr()).toEqual(IMAGE_STILL_SHOWN);
  expect(await findImageRow(image.id)).toEqual(image);
});

test("deleting a user deletes their images' rows", async () => {
  const image = makeOwnedImage(ownerId);
  await imageRepo.create(image);

  await userRepo.delete(ownerId);

  expect(await findImageRow(image.id)).toBeUndefined();
});

test("returns IMAGE_STILL_SHOWN for a user's avatar, and keeps it", async () => {
  const image = makeOwnedImage(ownerId);
  await imageRepo.create(image);
  await db.updateTable('user').set('avatarImageId', image.id).where('id', '=', ownerId).execute();

  const result = await imageRepo.delete(image.id);

  expect(result._unsafeUnwrapErr()).toEqual(IMAGE_STILL_SHOWN);
  expect(await findImageRow(image.id)).toEqual(image);
});

test('deleting a user deletes the rows of the images that are their avatar and cover', async () => {
  const avatar = makeOwnedImage(ownerId);
  const cover = makeOwnedImage(ownerId);
  await imageRepo.create(avatar);
  await imageRepo.create(cover);
  await db
    .updateTable('user')
    .set({ avatarImageId: avatar.id, coverImageId: cover.id })
    .where('id', '=', ownerId)
    .execute();

  const deleted = await userRepo.delete(ownerId);

  expect(deleted._unsafeUnwrap()).toBe(true);
  expect(await findImageRow(avatar.id)).toBeUndefined();
  expect(await findImageRow(cover.id)).toBeUndefined();
});

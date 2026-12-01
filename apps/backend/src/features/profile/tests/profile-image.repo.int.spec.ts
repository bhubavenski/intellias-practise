import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { profileImageRepo, userRepo } from '../../../../test/repos.ts';
import { db } from '../../../db/db.ts';
import type { OwnedImage } from '../../image/index.ts';
import { USER_NOT_FOUND } from '../../user/user.errors.ts';

let userId: number;

beforeEach(async () => {
  userId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
});

/** An image that media-service keeps, and that the backend has no copy of yet. */
function makeUncopiedImage(ownerId: number): OwnedImage {
  return { id: randomUUID(), ownerId, width: 400, height: 400 };
}

function findImageRow(imageId: string) {
  return db
    .selectFrom('image')
    .select(['id', 'ownerId', 'width', 'height'])
    .where('id', '=', imageId)
    .executeTakeFirst();
}

describe('findByUser', () => {
  test('returns null for the avatar and the cover of a user without them', async () => {
    const result = await profileImageRepo.findByUser(userId);

    expect(result._unsafeUnwrap()).toEqual({ avatar: null, cover: null });
  });

  test('returns the avatar and the cover with their sizes', async () => {
    const avatar = await insertImageRow(userId);
    const cover = await insertImageRow(userId);
    await profileImageRepo.replaceForUser(userId, 'avatar', avatar);
    await profileImageRepo.replaceForUser(userId, 'cover', cover);

    const result = await profileImageRepo.findByUser(userId);

    expect(result._unsafeUnwrap()).toEqual({
      avatar: { id: avatar.id, width: avatar.width, height: avatar.height },
      cover: { id: cover.id, width: cover.width, height: cover.height },
    });
  });

  test('returns undefined for a user that does not exist', async () => {
    const result = await profileImageRepo.findByUser(userId + 1);

    expect(result._unsafeUnwrap()).toBeUndefined();
  });
});

describe('replaceForUser', () => {
  test('returns a null replacedImageId for the first image', async () => {
    const avatar = await insertImageRow(userId);

    const result = await profileImageRepo.replaceForUser(userId, 'avatar', avatar);

    expect(result._unsafeUnwrap()).toEqual({ replacedImageId: null });
  });

  test('returns the id of the image it replaced, and leaves the other slot', async () => {
    const [oldAvatar, newAvatar, cover] = await Promise.all([
      insertImageRow(userId),
      insertImageRow(userId),
      insertImageRow(userId),
    ]);
    await profileImageRepo.replaceForUser(userId, 'avatar', oldAvatar);
    await profileImageRepo.replaceForUser(userId, 'cover', cover);

    const result = await profileImageRepo.replaceForUser(userId, 'avatar', newAvatar);

    expect(result._unsafeUnwrap()).toEqual({ replacedImageId: oldAvatar.id });
    const images = (await profileImageRepo.findByUser(userId))._unsafeUnwrap();
    expect(images?.avatar?.id).toBe(newAvatar.id);
    expect(images?.cover?.id).toBe(cover.id);
  });

  test('removes the image for a null id', async () => {
    const cover = await insertImageRow(userId);
    await profileImageRepo.replaceForUser(userId, 'cover', cover);

    const result = await profileImageRepo.replaceForUser(userId, 'cover', null);

    expect(result._unsafeUnwrap()).toEqual({ replacedImageId: cover.id });
    expect((await profileImageRepo.findByUser(userId))._unsafeUnwrap()?.cover).toBeNull();
  });

  test('returns undefined for a user that does not exist', async () => {
    const result = await profileImageRepo.replaceForUser(userId + 1, 'avatar', null);

    expect(result._unsafeUnwrap()).toBeUndefined();
  });

  test('creates the copy of an image that the backend has none of, with the avatar', async () => {
    const avatar = makeUncopiedImage(userId);

    await profileImageRepo.replaceForUser(userId, 'avatar', avatar);

    const images = (await profileImageRepo.findByUser(userId))._unsafeUnwrap();
    expect(images?.avatar).toEqual({ id: avatar.id, width: 400, height: 400 });
    expect(await findImageRow(avatar.id)).toEqual(avatar);
  });

  test('returns USER_NOT_FOUND for an image of a user that does not exist, and creates no copy', async () => {
    const avatar = makeUncopiedImage(userId + 1);

    const result = await profileImageRepo.replaceForUser(userId + 1, 'avatar', avatar);

    expect(result._unsafeUnwrapErr()).toEqual(USER_NOT_FOUND);
    expect(await findImageRow(avatar.id)).toBeUndefined();
  });
});

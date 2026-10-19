import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, test } from 'vitest';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser } from '../../../../test/users.ts';
import { userRepo } from '../../user/index.ts';
import { profileImageRepo } from '../profile-image.repo.ts';

let userId: number;

beforeEach(async () => {
  userId = (await userRepo.create(makeNewUser('ivan')))._unsafeUnwrap().id;
});

describe('findByUser', () => {
  test('returns null for the avatar and the cover of a user without them', async () => {
    const result = await profileImageRepo.findByUser(userId);

    expect(result._unsafeUnwrap()).toEqual({ avatar: null, cover: null });
  });

  test('returns the avatar and the cover with their sizes', async () => {
    const avatar = await insertImageRow(userId);
    const cover = await insertImageRow(userId);
    await profileImageRepo.replaceForUser(userId, 'avatar', avatar.id);
    await profileImageRepo.replaceForUser(userId, 'cover', cover.id);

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

    const result = await profileImageRepo.replaceForUser(userId, 'avatar', avatar.id);

    expect(result._unsafeUnwrap()).toEqual({ replacedImageId: null });
  });

  test('returns the id of the image it replaced, and leaves the other slot', async () => {
    const [oldAvatar, newAvatar, cover] = await Promise.all([
      insertImageRow(userId),
      insertImageRow(userId),
      insertImageRow(userId),
    ]);
    await profileImageRepo.replaceForUser(userId, 'avatar', oldAvatar.id);
    await profileImageRepo.replaceForUser(userId, 'cover', cover.id);

    const result = await profileImageRepo.replaceForUser(userId, 'avatar', newAvatar.id);

    expect(result._unsafeUnwrap()).toEqual({ replacedImageId: oldAvatar.id });
    const images = (await profileImageRepo.findByUser(userId))._unsafeUnwrap();
    expect(images?.avatar?.id).toBe(newAvatar.id);
    expect(images?.cover?.id).toBe(cover.id);
  });

  test('removes the image for a null id', async () => {
    const cover = await insertImageRow(userId);
    await profileImageRepo.replaceForUser(userId, 'cover', cover.id);

    const result = await profileImageRepo.replaceForUser(userId, 'cover', null);

    expect(result._unsafeUnwrap()).toEqual({ replacedImageId: cover.id });
    expect((await profileImageRepo.findByUser(userId))._unsafeUnwrap()?.cover).toBeNull();
  });

  test('returns undefined for a user that does not exist', async () => {
    const result = await profileImageRepo.replaceForUser(userId + 1, 'avatar', null);

    expect(result._unsafeUnwrap()).toBeUndefined();
  });

  test('returns INVALID_REF on avatarImageId for an id that no image has, and keeps the avatar', async () => {
    const avatar = await insertImageRow(userId);
    await profileImageRepo.replaceForUser(userId, 'avatar', avatar.id);

    const result = await profileImageRepo.replaceForUser(userId, 'avatar', randomUUID());

    expect(result._unsafeUnwrapErr()).toMatchObject({ type: 'INVALID_REF', key: 'avatarImageId' });
    expect((await profileImageRepo.findByUser(userId))._unsafeUnwrap()?.avatar?.id).toBe(avatar.id);
  });
});

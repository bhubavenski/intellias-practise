import { describe, expect, test } from 'vitest';
import { insertImageRow } from '../../../../test/images-db.ts';
import { makeNewUser, uniqueEmail } from '../../../../test/users.ts';
import { db } from '../../../db/db.ts';
import { postRepo, userRepo } from '../../../../test/repos.ts';
import { EMAIL_TAKEN, NAME_TAKEN } from '../user.errors.ts';

const user = { name: 'ivan', password: 'hash', email: 'Ivan.Petrov@Example.com' };

describe('create', () => {
  test('saves the user and returns its id and name, without the password hash', async () => {
    const result = await userRepo.create(user);

    expect(result.isOk() && result.value).toEqual({ id: 1, name: user.name });
  });

  test('returns NAME_TAKEN for a taken name', async () => {
    await userRepo.create(user);

    const result = await userRepo.create({ ...user, email: uniqueEmail() });

    expect(result.isErr() && result.error).toEqual(NAME_TAKEN);
  });

  test('returns NAME_TAKEN when both the name and the email are taken', async () => {
    await userRepo.create(user);

    const result = await userRepo.create(user);

    expect(result.isErr() && result.error).toEqual(NAME_TAKEN);
  });

  test('returns EMAIL_TAKEN for a taken email written in another case', async () => {
    await userRepo.create(user);

    const result = await userRepo.create({
      ...user,
      name: 'maria',
      email: 'ivan.petrov@example.com',
    });

    expect(result.isErr() && result.error).toEqual(EMAIL_TAKEN);
  });
});

describe('findByName', () => {
  test('returns the user with this name, with the password hash', async () => {
    await userRepo.create(user);

    const result = await userRepo.findByName('ivan');

    expect(result.isOk() && result.value).toEqual({
      id: 1,
      name: user.name,
      password: user.password,
    });
  });

  test('returns undefined for an unknown name', async () => {
    const result = await userRepo.findByName('nobody');

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('findById', () => {
  test('returns the user with this id, without the password hash', async () => {
    await userRepo.create(user);

    const result = await userRepo.findById(1);

    expect(result.isOk() && result.value).toEqual({ id: 1, name: user.name });
  });

  test('returns undefined for an unknown id', async () => {
    const result = await userRepo.findById(1);

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('findAccountById', () => {
  test('returns the email as it was written, private until the user makes it public', async () => {
    await userRepo.create(user);

    const result = await userRepo.findAccountById(1);

    expect(result.isOk() && result.value).toEqual({
      id: 1,
      name: user.name,
      email: 'Ivan.Petrov@Example.com',
      emailIsPublic: false,
      avatar: null,
    });
  });

  test('returns the avatar with its size', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    const avatar = await insertImageRow(id);
    await db.updateTable('user').set('avatarImageId', avatar.id).where('id', '=', id).execute();

    const result = await userRepo.findAccountById(id);

    expect(result._unsafeUnwrap()?.avatar).toEqual({
      id: avatar.id,
      width: avatar.width,
      height: avatar.height,
    });
  });

  test('returns undefined for an unknown id', async () => {
    const result = await userRepo.findAccountById(1);

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('updateEmail', () => {
  async function accountEmail(id: number) {
    const account = (await userRepo.findAccountById(id))._unsafeUnwrap();
    return { email: account?.email, emailIsPublic: account?.emailIsPublic };
  }

  test('replaces the email and whether it is public, and returns true', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();

    const result = await userRepo.updateEmail(id, { email: 'ivan@example.org', isPublic: true });

    expect(result.isOk() && result.value).toBe(true);
    expect(await accountEmail(id)).toEqual({ email: 'ivan@example.org', emailIsPublic: true });
  });

  test('lets a user change the case of their own email', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    const sameEmail = { email: 'ivan.petrov@example.com', isPublic: false };

    const result = await userRepo.updateEmail(id, sameEmail);

    expect(result.isOk() && result.value).toBe(true);
    expect(await accountEmail(id)).toEqual({ email: sameEmail.email, emailIsPublic: false });
  });

  test("returns EMAIL_TAKEN for another user's email in another case, and changes nothing", async () => {
    await userRepo.create(user);
    const { id: mariaId } = (
      await userRepo.create({ name: 'maria', password: 'hash', email: 'maria@example.com' })
    )._unsafeUnwrap();
    const ivansEmail = { email: 'IVAN.PETROV@example.com', isPublic: true };

    const result = await userRepo.updateEmail(mariaId, ivansEmail);

    expect(result.isErr() && result.error).toEqual(EMAIL_TAKEN);
    expect(await accountEmail(mariaId)).toEqual({ email: 'maria@example.com', emailIsPublic: false });
  });

  test('returns false for an unknown id', async () => {
    const result = await userRepo.updateEmail(1, { email: 'ivan@example.org', isPublic: true });

    expect(result.isOk() && result.value).toBe(false);
  });
});

describe('findPasswordHashById', () => {
  test('returns the password hash of the user with this id', async () => {
    await userRepo.create(user);

    const result = await userRepo.findPasswordHashById(1);

    expect(result.isOk() && result.value).toBe(user.password);
  });

  test('returns undefined for an unknown id', async () => {
    const result = await userRepo.findPasswordHashById(1);

    expect(result.isOk() && result.value).toBeUndefined();
  });
});

describe('delete', () => {
  const anotherUser = makeNewUser('maria');
  const expiresAt = new Date('2030-01-01T00:00:00Z');

  test('deletes the user with this id and returns true, and keeps the other users', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    await userRepo.create(anotherUser);

    const result = await userRepo.delete(id);

    expect(result.isOk() && result.value).toBe(true);
    expect(await db.selectFrom('user').select('name').execute()).toEqual([{ name: 'maria' }]);
  });

  test('returns false for an unknown id', async () => {
    const result = await userRepo.delete(1);

    expect(result.isOk() && result.value).toBe(false);
  });

  test('writes an unsent user.deleted event for the deleted user', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();

    await userRepo.delete(id);

    expect(
      await db.selectFrom('outbox_event').select(['type', 'payload', 'sentAt']).execute()
    ).toEqual([{ type: 'user.deleted', payload: { userId: id }, sentAt: null }]);
  });

  test('writes no event for an unknown id', async () => {
    await userRepo.delete(1);

    expect(await db.selectFrom('outbox_event').select('id').execute()).toEqual([]);
  });

  test("deletes the user's refresh tokens with them, and keeps the other users' tokens", async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    const { id: anotherId } = (await userRepo.create(anotherUser))._unsafeUnwrap();
    await db
      .insertInto('refresh_token')
      .values([
        { id: 'token-1', userId: id, expiresAt },
        { id: 'token-2', userId: id, expiresAt },
        { id: 'token-3', userId: anotherId, expiresAt },
      ])
      .execute();

    await userRepo.delete(id);

    expect(await db.selectFrom('refresh_token').select(['id', 'userId']).execute()).toEqual([
      { id: 'token-3', userId: anotherId },
    ]);
  });

  test('deletes a user whose post has a cover, with the post and the cover, and returns true', async () => {
    const { id } = (await userRepo.create(user))._unsafeUnwrap();
    const cover = await insertImageRow(id);
    (
      await postRepo.create({
        authorId: id,
        visibility: 'public',
        title: 'Finished Clean Code',
        summary: null,
        body: '',
        cover,
        bookId: null,
        tagIds: [],
      })
    )._unsafeUnwrap();

    const result = await userRepo.delete(id);

    expect(result.isOk() && result.value).toBe(true);
    expect(await db.selectFrom('post').select('contentId').execute()).toEqual([]);
    expect(await db.selectFrom('image').select('id').execute()).toEqual([]);
  });
});

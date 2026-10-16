import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { InvalidRef } from '../../../lib/repo/index.ts';
import { createProfileService, type ProfileDeps, type ProfileService } from '../profile.service.ts';
import type { SocialLinks } from '../profile.schemas.ts';

const user = { id: 1, name: 'ivan' };
const law = { id: 10, name: 'Law' };
const ethics = { id: 11, name: 'Ethics' };
const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: null,
};

function invalidUserRef(): InvalidRef<'userId'> {
  return {
    type: 'INVALID_REF',
    entity: 'user_social_link',
    key: 'userId',
    cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
  };
}

let deps: { [K in keyof ProfileDeps]: Mocked<ProfileDeps[K]> };
let service: ProfileService;

beforeEach(() => {
  deps = {
    users: { getUserById: vi.fn(async () => ok(user)) },
    tags: { findOrCreateTags: vi.fn(async () => ok([law, ethics])) },
    socialLinks: {
      findByUser: vi.fn(async () => ok(links)),
      replaceForUser: vi.fn(async () => ok(undefined)),
    },
    interests: {
      findByUser: vi.fn(async () => ok([law])),
      replaceForUser: vi.fn(async () => ok(undefined)),
    },
  };
  service = createProfileService(deps);
});

describe('getProfile', () => {
  test('returns the user with their interests and social links', async () => {
    const result = await service.getProfile(1);

    expect(result._unsafeUnwrap()).toEqual({ user, interests: [law], socialLinks: links });
    expect(deps.users.getUserById).toHaveBeenCalledWith(1);
    expect(deps.interests.findByUser).toHaveBeenCalledWith(1);
    expect(deps.socialLinks.findByUser).toHaveBeenCalledWith(1);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without reading the sections', async () => {
    deps.users.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.getProfile(2);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.interests.findByUser).not.toHaveBeenCalled();
    expect(deps.socialLinks.findByUser).not.toHaveBeenCalled();
  });
});

describe('replaceInterests', () => {
  test("replaces the user's interests with the names' tags, in their order, and returns them", async () => {
    const result = await service.replaceInterests(1, ['Law', 'Ethics']);

    expect(result._unsafeUnwrap()).toEqual([law, ethics]);
    expect(deps.tags.findOrCreateTags).toHaveBeenCalledWith(['Law', 'Ethics']);
    expect(deps.interests.replaceForUser).toHaveBeenCalledWith(1, [law.id, ethics.id]);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without creating tags', async () => {
    deps.users.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.replaceInterests(2, ['Law']);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.tags.findOrCreateTags).not.toHaveBeenCalled();
    expect(deps.interests.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    deps.interests.replaceForUser.mockImplementation(async () => err(invalidUserRef()));

    const result = await service.replaceInterests(1, ['Law']);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

describe('replaceSocialLinks', () => {
  test("replaces the user's links and returns them", async () => {
    const result = await service.replaceSocialLinks(1, links);

    expect(result._unsafeUnwrap()).toEqual(links);
    expect(deps.socialLinks.replaceForUser).toHaveBeenCalledWith(1, links);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without writing', async () => {
    deps.users.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.replaceSocialLinks(2, { linkedin: null, x: null });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(deps.socialLinks.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    deps.socialLinks.replaceForUser.mockImplementation(async () => err(invalidUserRef()));

    const result = await service.replaceSocialLinks(1, links);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

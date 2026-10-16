import { err, ok } from 'neverthrow';
import { DatabaseError } from 'pg';
import { beforeEach, describe, expect, test, vi, type Mocked } from 'vitest';
import type { InvalidRef } from '../../../lib/repo/index.ts';
import {
  createProfileService,
  type ProfileService,
  type ProfileUsers,
  type SocialLinkRepo,
} from '../profile.service.ts';
import type { SocialLinks } from '../profile.schemas.ts';

const user = { id: 1, name: 'ivan' };
const links: SocialLinks = {
  linkedin: 'https://www.linkedin.com/in/ivan-petrov',
  x: null,
};

let users: Mocked<ProfileUsers>;
let socialLinks: Mocked<SocialLinkRepo>;
let service: ProfileService;

beforeEach(() => {
  users = { getUserById: vi.fn(async () => ok(user)) };
  socialLinks = {
    findByUser: vi.fn(async () => ok(links)),
    replaceForUser: vi.fn(async () => ok(undefined)),
  };
  service = createProfileService(users, socialLinks);
});

describe('getProfile', () => {
  test('returns the user with their social links', async () => {
    const result = await service.getProfile(1);

    expect(result._unsafeUnwrap()).toEqual({ user, socialLinks: links });
    expect(users.getUserById).toHaveBeenCalledWith(1);
    expect(socialLinks.findByUser).toHaveBeenCalledWith(1);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without reading links', async () => {
    users.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.getProfile(2);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(socialLinks.findByUser).not.toHaveBeenCalled();
  });
});

describe('replaceSocialLinks', () => {
  test("replaces the user's links and returns them", async () => {
    const result = await service.replaceSocialLinks(1, links);

    expect(result._unsafeUnwrap()).toEqual(links);
    expect(socialLinks.replaceForUser).toHaveBeenCalledWith(1, links);
  });

  test('returns USER_NOT_FOUND for a user that does not exist, without writing', async () => {
    users.getUserById.mockImplementation(async () => err({ type: 'USER_NOT_FOUND' }));

    const result = await service.replaceSocialLinks(2, { linkedin: null, x: null });

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
    expect(socialLinks.replaceForUser).not.toHaveBeenCalled();
  });

  test('returns USER_NOT_FOUND when the user is deleted after the check', async () => {
    const invalidRef: InvalidRef<'userId'> = {
      type: 'INVALID_REF',
      entity: 'user_social_link',
      key: 'userId',
      cause: new DatabaseError('insert violates foreign key constraint', 0, 'error'),
    };
    socialLinks.replaceForUser.mockImplementation(async () => err(invalidRef));

    const result = await service.replaceSocialLinks(1, links);

    expect(result._unsafeUnwrapErr()).toEqual({ type: 'USER_NOT_FOUND' });
  });
});

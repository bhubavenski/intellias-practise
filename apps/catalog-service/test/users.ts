import type { UserWithInterests } from '../src/features/core-service-client/index.ts';
import type { UserWithAvatar } from '../src/features/user/index.ts';
import { userRepo } from './repos.ts';

/** A user as core-service answers them, without an avatar or interests unless given. */
export function makeCoreServiceUser(
  id: number,
  name: string,
  fields: Partial<UserWithInterests> = {}
): UserWithInterests {
  return { id, name, avatar: null, interestTagIds: [], ...fields };
}

/** Adds the user to the catalog's copy, as a first review would. */
export async function insertUserCopy(user: UserWithAvatar): Promise<void> {
  (await userRepo.save([user]))._unsafeUnwrap();
}

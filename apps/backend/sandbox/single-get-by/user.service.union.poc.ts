/**
 * One signature that takes any of the queries, and an `if` per key inside.
 *
 * + The least code: no extra types or names, and nothing to cast.
 * + `OneOf` rejects two keys at once, also from a variable, not only from a literal.
 * - The return type is the same for every query: `getUserBy({ id })` says it can fail with
 *   EMAIL_HIDDEN too, so a caller handles an error that can't happen. Fine while every lookup
 *   returns and fails the same way.
 * - A new lookup needs a new branch, and nothing reminds you to add it: the last branch takes
 *   what's left.
 */
import type { Result } from 'neverthrow';
import { expectTypeOf } from 'vitest';
import type { ServiceError } from '../../src/lib/service-error.ts';
import {
  getUserByAge,
  getUserByEmail,
  getUserById,
  getUserByName,
  type EmailHidden,
  type User,
  type UserNotFound,
  type UserQuery,
} from './shared.ts';

export function createUserService() {
  return {
    async getUserBy(query: UserQuery): Promise<Result<User, UserNotFound | EmailHidden>> {
      if (query.id !== undefined) return getUserById(query.id);
      if (query.name !== undefined) return getUserByName(query.name);
      if (query.email !== undefined) return getUserByEmail(query.email);
      return getUserByAge(query.age);
    },
  };
}

export async function usage(userService: UserService, queryFromForm: UserQuery): Promise<void> {
  // By id: the type lists EMAIL_HIDDEN too, though only the email lookup returns it.
  const byId = await userService.getUserBy({ id: 1 });
  expectTypeOf(byId).toEqualTypeOf<Result<User, UserNotFound | EmailHidden>>();
  if (byId.isErr()) {
    switch (byId.error.type) {
      case 'USER_NOT_FOUND':
        console.log('No such id');
        break;
      case 'EMAIL_HIDDEN':
        console.log("Can't happen for an id, but the switch has to handle it");
        break;
      default: {
        const unhandled: never = byId.error;
        throw new Error('Unhandled error', { cause: unhandled });
      }
    }
  }

  const byName = await userService.getUserBy({ name: 'maria' });
  if (byName.isOk()) expectTypeOf(byName.value).toEqualTypeOf<User>();

  // A query that's known only at runtime: the same type as any other.
  const fromForm = await userService.getUserBy(queryFromForm);
  expectTypeOf(fromForm).toEqualTypeOf<Result<User, UserNotFound | EmailHidden>>();
}

export async function checkTypes(userService: UserService): Promise<void> {
  // @ts-expect-error: two keys at once
  await userService.getUserBy({ id: 1, name: 'ivan' });

  const twoKeys = { id: 1, name: 'ivan' };
  // @ts-expect-error: two keys at once, from a variable
  await userService.getUserBy(twoKeys);

  expectTypeOf<ServiceError<UserService>>().toEqualTypeOf<UserNotFound | EmailHidden>();
}

type UserService = ReturnType<typeof createUserService>;

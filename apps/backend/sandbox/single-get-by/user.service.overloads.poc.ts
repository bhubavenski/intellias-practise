/**
 * A signature per query, each with its own return type, and one for any query last.
 *
 * + `getUserBy({ id })` returns only what the id lookup can: no EMAIL_HIDDEN to handle.
 * + ServiceError still finds every error: it reads the last signature, the one for any query.
 * - Each query's types are written twice: in its own signature and in the last one, which has to
 *   list every error by hand. Forget one there and ServiceError loses it without a word; see
 *   `WithoutLastSignature` below.
 * - `{ id: number }` alone lets a variable with an id and a name through. Writing each signature
 *   with `OneOf`'s member instead (`Extract<UserQuery, { id: number }>`) closes that.
 * - Overloads can't be written on an object literal's method, so `getUserBy` is a function
 *   declared next to the object.
 */
import type { ServiceError } from '@library-community/service-lib';
import type { Result } from 'neverthrow';
import { expectTypeOf } from 'vitest';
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
  return { getUserBy };

  function getUserBy(query: { id: number }): Promise<Result<User, UserNotFound>>;
  function getUserBy(query: { name: string }): Promise<Result<User, UserNotFound>>;
  function getUserBy(query: { email: string }): Promise<Result<User, UserNotFound | EmailHidden>>;
  function getUserBy(query: { age: number }): Promise<Result<User, UserNotFound>>;
  function getUserBy(query: UserQuery): Promise<Result<User, UserNotFound | EmailHidden>>;
  async function getUserBy(query: UserQuery): Promise<Result<User, UserNotFound | EmailHidden>> {
    if (query.id !== undefined) return getUserById(query.id);
    if (query.name !== undefined) return getUserByName(query.name);
    if (query.email !== undefined) return getUserByEmail(query.email);
    return getUserByAge(query.age);
  }
}

export async function usage(userService: UserService, queryFromForm: UserQuery): Promise<void> {
  // By id: only USER_NOT_FOUND.
  const byId = await userService.getUserBy({ id: 1 });
  expectTypeOf(byId).toEqualTypeOf<Result<User, UserNotFound>>();
  // @ts-expect-error: the id lookup can't hide an email, so this case can't happen
  if (byId.isErr() && byId.error.type === 'EMAIL_HIDDEN') console.log('unreachable');

  // By email: EMAIL_HIDDEN can come back, and the switch has to handle it.
  const byEmail = await userService.getUserBy({ email: 'ivan@example.com' });
  if (byEmail.isErr()) {
    switch (byEmail.error.type) {
      case 'USER_NOT_FOUND':
        console.log('No such email');
        break;
      case 'EMAIL_HIDDEN':
        console.log('The user hides their email');
        break;
      default: {
        const unhandled: never = byEmail.error;
        throw new Error('Unhandled error', { cause: unhandled });
      }
    }
  }

  // A query that's known only at runtime: the last signature, with every error.
  const fromForm = await userService.getUserBy(queryFromForm);
  expectTypeOf(fromForm).toEqualTypeOf<Result<User, UserNotFound | EmailHidden>>();
}

export async function checkTypes(userService: UserService): Promise<void> {
  // @ts-expect-error: two keys at once
  await userService.getUserBy({ id: 1, name: 'ivan' });

  const twoKeys = { id: 1, name: 'ivan' };
  // Compiles: `{ id: number }` takes it, and the name is ignored.
  await userService.getUserBy(twoKeys);

  expectTypeOf<ServiceError<UserService>>().toEqualTypeOf<UserNotFound | EmailHidden>();
  expectTypeOf<ServiceError<WithoutLastSignature>>().toEqualTypeOf<EmailHidden>();
}

type UserService = ReturnType<typeof createUserService>;

type WithoutLastSignature = {
  getUserBy(query: { id: number }): Promise<Result<User, UserNotFound>>;
  getUserBy(query: { email: string }): Promise<Result<User, EmailHidden>>;
};

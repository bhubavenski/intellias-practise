/**
 * A table from each query's key to the function that looks it up. `getUserBy` finds the key and
 * calls the function; its types are read from the table.
 *
 * + A new lookup is one line in the table: the query type, the return types and ServiceError
 *   follow from it.
 * + `getUserBy({ id })` returns only what getUserById can, with no signature written by hand.
 * - The body needs casts: the compiler can't tell which key a query has at runtime, so it doesn't
 *   check that the key and its function go together. A test has to.
 * - The types are the hardest of the three to read: a reader goes through `QueryKey` and
 *   `ReturnType` to see what a call returns. The editor shows the result on hover, though.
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
  type OneOf,
  type User,
  type UserNotFound,
} from './shared.ts';

const lookups = {
  id: getUserById,
  name: getUserByName,
  email: getUserByEmail,
  age: getUserByAge,
};

export function createUserService() {
  return { getUserBy };

  function getUserBy<Query extends UserQuery>(
    query: Query
  ): ReturnType<Lookups[QueryKey<Query>]> {

    const [key] = Object.keys(query) as [QueryKey<Query>];
    
    const lookup = lookups[key] as unknown as (
      value: unknown
    ) => ReturnType<Lookups[QueryKey<Query>]>;
    
    return lookup(query[key]);
  }
}

export async function usage(
  userService: UserService,
  queryFromForm: UserQuery
): Promise<void> {
  // By id: only USER_NOT_FOUND, as getUserById returns.
  const byId = await userService.getUserBy({ id: 1 });
  expectTypeOf(byId).toEqualTypeOf<Result<User, UserNotFound>>();
  // @ts-expect-error: the id lookup can't hide an email, so this can't happen
  if (byId.isErr() && byId.error.type === 'EMAIL_HIDDEN') console.log('no');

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

  // A query that's known only at runtime: any lookup's result.
  const fromForm = await userService.getUserBy(queryFromForm);
  expectTypeOf(fromForm).toEqualTypeOf<
    Result<User, UserNotFound> | Result<User, UserNotFound | EmailHidden>
  >();
}

export async function checkTypes(userService: UserService): Promise<void> {
  // @ts-expect-error: two keys at once
  await userService.getUserBy({ id: 1, name: 'ivan' });

  const twoKeys = { id: 1, name: 'ivan' };
  // @ts-expect-error: two keys at once, from a variable
  await userService.getUserBy(twoKeys);

  expectTypeOf<ServiceError<UserService>>().toEqualTypeOf<
    UserNotFound | EmailHidden
  >();
}

export type UserQuery = OneOf<{
  [Key in keyof Lookups]: Parameters<Lookups[Key]>[0];
}>;

type Lookups = typeof lookups;

/** The key that a query has: `'id'` for `{ id: 1 }`, every key for a `UserQuery`. */
type QueryKey<Query> = keyof Query & keyof Lookups;

type UserService = ReturnType<typeof createUserService>;

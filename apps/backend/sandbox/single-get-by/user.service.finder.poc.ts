/**
 * The registry variant, with its types and its dispatch moved into `defineFinder` (finder.ts). The
 * service only says which mixes of filters are special:
 *
 * + Declarative: a chain of `on` calls, each one line, after the generic lookup.
 * + Free: a special lookup replaces the generic one (email), or builds on it (name).
 * + Every call gets the type of the lookup it reaches, and ServiceError every error.
 * + Two lookups for the same keys, in any order, don't compile.
 * + Nothing in the service is cast or typed by hand: the casts are in finder.ts, once, behind
 *   its tests.
 * - finder.ts is code to own: its types are involved, and a bug there reaches every finder.
 * - `.build()` ends the chain, so that the finder is a plain function, simple to fake in a test.
 */
import type { Result } from 'neverthrow';
import { expectTypeOf } from 'vitest';
import type { ServiceError } from '../../src/lib/service-error.ts';
import { defineFinder, type SomeOf } from './finder.ts';
import {
  getUserByEmail,
  getUserByNameAndAge,
  getUserMatching,
  type EmailHidden,
  type ManyUsersMatch,
  type User,
  type UserFilters,
  type UserNotFound,
} from './shared.ts';

export function createUserService() {
  const getUserBy = defineFinder<UserFilters>()
    .generic(getUserMatching)
    .on(['email'], ({ email }) => getUserByEmail(email))
    .on(['email'], ({ email }) => getUserByEmail(email))
    .on(['name', 'age'], ({ name, age }) => getUserByNameAndAge(name, age))
    .on(['name'], ({ name }, generic) => generic({ name: name.toLowerCase() }))
    .build();

  return { getUserBy };
}

type UserService = ReturnType<typeof createUserService>;

export async function usage(
  userService: UserService,
  queryFromForm: SomeOf<UserFilters>,
  emailOrNameAndAge: { email: string } | { name: string; age: number }
): Promise<void> {
  // No lookup of its own: the generic one, so only USER_NOT_FOUND.
  const byId = await userService.getUserBy({ id: 1 });
  expectTypeOf(byId).toEqualTypeOf<Result<User, UserNotFound>>();
  // @ts-expect-error: the generic lookup can't hide an email, so this case can't happen
  if (byId.isErr() && byId.error.type === 'EMAIL_HIDDEN') console.log('unreachable');

  // A mix with no lookup of its own: the generic one too.
  const byNameAndEmail = await userService.getUserBy({
    name: 'maria',
    email: 'maria@example.com',
  });
  expectTypeOf(byNameAndEmail).toEqualTypeOf<Result<User, UserNotFound>>();

  // The email lookup replaces the generic one: EMAIL_HIDDEN can come back.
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

  // The name and age lookup, with the keys in another order.
  const byAgeAndName = await userService.getUserBy({ age: 30, name: 'ivan' });
  expectTypeOf(byAgeAndName).toEqualTypeOf<Result<User, UserNotFound | ManyUsersMatch>>();

  // The name lookup builds on the generic one, so it returns what the generic one does.
  const byName = await userService.getUserBy({ name: 'MARIA' });
  expectTypeOf(byName).toEqualTypeOf<Result<User, UserNotFound>>();

  // A query known only at runtime: any lookup's result.
  const fromForm = await userService.getUserBy(queryFromForm);
  expectTypeOf(fromForm.isErr() ? fromForm.error : null).toEqualTypeOf<
    UserNotFound | EmailHidden | ManyUsersMatch | null
  >();

  // A query that is one of two shapes: the result of either lookup.
  const fromEither = await userService.getUserBy(emailOrNameAndAge);
  expectTypeOf(fromEither.isErr() ? fromEither.error : null).toEqualTypeOf<
    UserNotFound | EmailHidden | ManyUsersMatch | null
  >();
}

export async function checkTypes(userService: UserService): Promise<void> {
  // @ts-expect-error: no filter
  await userService.getUserBy({});

  // @ts-expect-error: a key that no filter has
  await userService.getUserBy({ name: 'ivan', nme: 'ivan' });

  // @ts-expect-error: a filter of the wrong type
  await userService.getUserBy({ age: '30' });

  defineFinder<UserFilters>()
    .generic(getUserMatching)
    .on(['name', 'age'], ({ name, age }) => getUserByNameAndAge(name, age))
    // @ts-expect-error: the same keys as the lookup above, in another order
    .on(['age', 'name'], (query, generic) => generic(query));

  defineFinder<UserFilters>()
    .generic(getUserMatching)
    // @ts-expect-error: a key that no filter has
    .on(['nme'], (query, generic) => generic(query));

  expectTypeOf<ServiceError<UserService>>().toEqualTypeOf<
    UserNotFound | EmailHidden | ManyUsersMatch
  >();
}

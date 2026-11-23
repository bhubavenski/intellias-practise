
/**
 * Any mix of filters: `getUserBy({ name: 'ivan', age: 30 })`. One generic lookup takes every mix;
 * a list of specific lookups takes over for the mixes that need logic of their own. Each entry
 * names its keys once, and its function's query is typed from them:
 *
 *   on(['email'], ({ email }) => getUserByEmail(email)),
 *   on(['name', 'age'], ({ name, age }) => getUserByNameAndAge(name, age)),
 *
 * `getUserBy` calls the entry whose keys are exactly the query's, in any order, or else the
 * generic lookup. Its return type is read the same way, from the list.
 *
 * + Declarative: the list is the whole description of what's special. It's the YAML of a code
 *   generator, written in TypeScript, so its types are checked and nothing is generated.
 * + A new mix costs nothing until it needs its own logic; then it's one line, and its callers get
 *   its return type and errors by themselves.
 * + ServiceError gets every error of every lookup.
 * - The types (`LookupOf`, `OptionalKeys`) are the most involved of the variants. They're written
 *   once, though, and a service only writes its list.
 * - A query built at runtime (`UserQuery`, not a literal) can be any mix, so it gets every
 *   lookup's return type and errors.
 * - The body casts, as the facade's does: the compiler doesn't check that the entry it finds at
 *   runtime is the one the types picked. A test has to.
 */
import type { Result } from 'neverthrow';
import { expectTypeOf } from 'vitest';
import type { ServiceError } from '../../src/lib/service-error.ts';
import {
  getUserByEmail,
  getUserByNameAndAge,
  getUserMatching,
  type EmailHidden,
  type ManyUsersMatch,
  type SomeOf,
  type User,
  type UserFilters,
  type UserNotFound,
} from './shared.ts';

type FilterKey = keyof UserFilters;

/** A lookup that takes over from the generic one for a query with exactly these keys. */
function on<const Keys extends readonly FilterKey[], Return>(
  keys: Keys,
  lookup: (query: Pick<UserFilters, Keys[number]>) => Return
): { keys: Keys; lookup: (query: Pick<UserFilters, Keys[number]>) => Return } {
  return { keys, lookup };
}

const genericLookup = getUserMatching;
//{ ['email'], ({ email }) => getUserByEmail(email)) }
// можем да избягваме конкретни имена като getUserByEmail, getUserByNameAndAge и да ползваме имена като getUserBy1, getUserBy2 и просто да се ръководим от този речник specificLookups, който да ни казва за какво е функцията, но даже няма и нужда да го гледаме, понеже по аргумнетите й ще разберем за какво отговаря
const specificLookups = [
  on(['email'], ({ email }) => getUserByEmail(email)),
  on(['name', 'age'], ({ name, age }) => getUserByNameAndAge(name, age)),
] as const;

type Entry = { keys: readonly FilterKey[]; lookup: (query: never) => unknown };

type SameKeys<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/** The first entry whose keys are exactly the query's, or else the generic lookup. */
type LookupOf<Query, Entries> = Entries extends readonly [
  infer First extends Entry,
  ...infer Rest,
]
  ? SameKeys<keyof Query, First['keys'][number]> extends true
    ? First['lookup']
    : LookupOf<Query, Rest>
  : typeof genericLookup;

/** The keys a query may or may not have: none for a literal, every one for a `UserQuery`. */
type OptionalKeys<Query> = {
  [Key in keyof Query]-?: {} extends Pick<Query, Key> ? Key : never;
}[keyof Query];

type AnyLookup = (typeof specificLookups)[number]['lookup'] | typeof genericLookup;

type ResultOf<Query> = ReturnType<
  [OptionalKeys<Query>] extends [never] ? LookupOf<Query, typeof specificLookups> : AnyLookup
>;

export type UserQuery = SomeOf<UserFilters>;

/** Keeps a key that no filter has, like `nme`, out of a query. */
type OnlyFilterKeys<Query> = { [Key in Exclude<keyof Query, FilterKey>]: never };

export function createUserService() {
  return { getUserBy };

  function getUserBy<Query extends UserQuery>(
    query: Query & OnlyFilterKeys<Query>
  ): ResultOf<Query> {
    const keys = Object.keys(query);
    const specific = specificLookups.find((entry) => hasSameKeys(entry.keys, keys));
    const lookup = (specific?.lookup ?? genericLookup) as unknown as (
      query: UserQuery
    ) => ResultOf<Query>;
    return lookup(query);
  }
}

function hasSameKeys(entryKeys: readonly string[], queryKeys: string[]): boolean {
  return (
    entryKeys.length === queryKeys.length && entryKeys.every((key) => queryKeys.includes(key))
  );
}

type UserService = ReturnType<typeof createUserService>;

export async function usage(userService: UserService, queryFromForm: UserQuery): Promise<void> {
  // One filter, no entry: the generic lookup, so only USER_NOT_FOUND.
  const byId = await userService.getUserBy({ id: 1 });
  expectTypeOf(byId).toEqualTypeOf<Result<User, UserNotFound>>();

  // Two filters, no entry: the generic lookup too.
  const byNameAndEmail = await userService.getUserBy({
    name: 'maria',
    email: 'maria@example.com',
  });
  expectTypeOf(byNameAndEmail).toEqualTypeOf<Result<User, UserNotFound>>();

  // The email entry: EMAIL_HIDDEN can come back, and the switch has to handle it.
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

  // @ts-expect-error: the id lookup can't hide an email, so this case can't happen
  if (byId.isErr() && byId.error.type === 'EMAIL_HIDDEN') console.log('unreachable');

  // The name and age entry, with the keys in another order.
  const byAgeAndName = await userService.getUserBy({ age: 30, name: 'ivan' });
  expectTypeOf(byAgeAndName).toEqualTypeOf<Result<User, UserNotFound | ManyUsersMatch>>();

  // A query that's known only at runtime: any lookup's result.
  const fromForm = await userService.getUserBy(queryFromForm);
  expectTypeOf(fromForm.isErr() ? fromForm.error : null).toEqualTypeOf<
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

  expectTypeOf<ServiceError<UserService>>().toEqualTypeOf<
    UserNotFound | EmailHidden | ManyUsersMatch
  >();
}

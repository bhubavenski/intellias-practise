/**
 * A repo whose one `findBy` is a finder: `createUserLookups` writes the lookups' SQL,
 * `createUserFinder` puts them together with `defineFinder`, and `createUserRepo` hands the built
 * finder out as `findBy`.
 *
 * + One method name for every lookup, and the chain of `on` calls lists the filters that have a
 *   lookup of their own.
 * + Each call's type is the result of the lookup it reaches, with that lookup's errors.
 * + The generic lookup writes its SQL from the query's keys, so a new filter needs only its column
 *   in `COLUMN_BY_FILTER`, and TypeScript asks for it.
 * + A test fakes each lookup with `vi.fn()` and builds `findBy` with `createUserFinder`, so the
 *   chain of `on` calls exists only once, and the test sees which lookup a query reached.
 * - The lookups take a type and a factory of their own: `UserLookups` and `createUserLookups`.
 */
import assert from 'node:assert';
import { err, ok, type Result } from 'neverthrow';
import { escapeIdentifier, type Pool } from 'pg';
import { defineFinder } from '../single-get-by/finder.ts';

export const EMAIL_HIDDEN: EmailHidden = { type: 'EMAIL_HIDDEN' };

const USER_COLUMNS = '"id", "name", "age", "email", "city", "emailIsPublic"';

const USERS_PER_PAGE = 20;

const COLUMNS: Record<keyof UserFilters, string> = {
  name: 'name',
  age: 'age',
  email: 'email',
  city: 'city',
};

const COLUMN_BY_FILTER: ReadonlyMap<string, string> = new Map(Object.entries(COLUMNS));

export function createUserLookups(db: Pool) {
  return { genericFindBy, findByName, findByAge, findByEmail, findByCity };

  /** The users whose every given column equals the query's value. */
  async function genericFindBy(query: Partial<UserFilters>): Promise<Result<User[], never>> {
    const condition = toEqualityCondition(query, COLUMN_BY_FILTER);
    const found = await db.query<User>(
      `select ${USER_COLUMNS} from "user" where ${condition.text} order by "id"`,
      condition.values
    );
    return ok(found.rows);
  }

  /** Names are compared without case. */
  async function findByName(query: Pick<UserFilters, 'name'>): Promise<Result<User[], never>> {
    const found = await db.query<User>(
      `select ${USER_COLUMNS} from "user" where lower("name") = lower($1) order by "id"`,
      [query.name]
    );
    return ok(found.rows);
  }

  async function findByAge(query: Pick<UserFilters, 'age'>): Promise<Result<UserPage, never>> {
    const found = await db.query<User>(
      `select ${USER_COLUMNS} from "user" where "age" = $1 order by "name", "id" limit $2`,
      [query.age, USERS_PER_PAGE]
    );
    const counted = await db.query<{ total: number }>(
      'select count(*)::int as "total" from "user" where "age" = $1',
      [query.age]
    );
    return ok({ users: found.rows, total: counted.rows[0]?.total ?? 0 });
  }

  /** Emails are compared without case, and a user who hides their email is `EMAIL_HIDDEN`. */
  async function findByEmail(
    query: Pick<UserFilters, 'email'>
  ): Promise<Result<User | undefined, EmailHidden>> {
    const found = await db.query<User>(
      `select ${USER_COLUMNS} from "user" where lower("email") = lower($1)`,
      [query.email]
    );
    const user = found.rows[0];
    if (user === undefined) return ok(undefined);
    return user.emailIsPublic ? ok(user) : err(EMAIL_HIDDEN);
  }

  /** Ignores the spaces around the city's name. */
  function findByCity(query: Pick<UserFilters, 'city'>): Promise<Result<User[], never>> {
    return genericFindBy({ city: query.city.trim() });
  }
}

export function createUserFinder(userLookups: UserLookups) {
  return defineFinder<UserFilters>()
    .generic(userLookups.genericFindBy)
    .on(['name'], userLookups.findByName)
    .on(['age'], userLookups.findByAge)
    .on(['email'], userLookups.findByEmail)
    .on(['city'], userLookups.findByCity)
    .build();
}

export function createUserRepo(db: Pool) {
  return { findBy: createUserFinder(createUserLookups(db)) };
}

/**
 * `"name" = $1 and "age" = $2` with the values `['Ivan', 30]` for `{ name: 'Ivan', age: 30 }`. A
 * filter set to `undefined` adds no condition, and with no conditions at all the text is `true`.
 */
function toEqualityCondition(
  filters: object,
  columnByFilter: ReadonlyMap<string, string>
): SqlCondition {
  const conditions: string[] = [];
  const values: unknown[] = [];
  for (const [filter, value] of Object.entries(filters)) {
    if (value === undefined) continue;
    const column = columnByFilter.get(filter);
    assert(column !== undefined, `No column for the filter "${filter}"`);
    values.push(value);
    conditions.push(`${escapeIdentifier(column)} = $${values.length}`);
  }
  const text = conditions.length === 0 ? 'true' : conditions.join(' and ');
  return { text, values };
}

export type User = {
  id: number;
  name: string;
  age: number;
  email: string;
  city: string;
  emailIsPublic: boolean;
};

export type UserFilters = Pick<User, 'name' | 'age' | 'email' | 'city'>;

/** The first users of an age, and how many users have that age. */
export type UserPage = { users: User[]; total: number };

/** The user exists, but doesn't let others find them by email. */
export type EmailHidden = { type: 'EMAIL_HIDDEN' };

export type UserLookups = ReturnType<typeof createUserLookups>;

export type UserRepo = ReturnType<typeof createUserRepo>;

type SqlCondition = { text: string; values: unknown[] };

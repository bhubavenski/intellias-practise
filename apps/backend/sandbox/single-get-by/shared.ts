import { err, ok, type Result } from 'neverthrow';

export type User = { id: number; name: string; email: string; age: number; emailIsPublic: boolean };

export type UserFilters = Pick<User, 'id' | 'name' | 'email' | 'age'>;

export type UserNotFound = { type: 'USER_NOT_FOUND' };

/** The user exists, but doesn't let others find them by email. */
export type EmailHidden = { type: 'EMAIL_HIDDEN' };

/** More than one user has the name and the age. */
export type ManyUsersMatch = { type: 'MANY_USERS_MATCH' };

export const USER_NOT_FOUND: UserNotFound = { type: 'USER_NOT_FOUND' };

export const EMAIL_HIDDEN: EmailHidden = { type: 'EMAIL_HIDDEN' };

export const MANY_USERS_MATCH: ManyUsersMatch = { type: 'MANY_USERS_MATCH' };

const USERS: User[] = [
  { id: 1, name: 'ivan', email: 'ivan@example.com', age: 30, emailIsPublic: false },
  { id: 2, name: 'maria', email: 'maria@example.com', age: 30, emailIsPublic: true },
  { id: 3, name: 'ivan', email: 'ivan.petrov@example.com', age: 30, emailIsPublic: true },
  { id: 4, name: 'ivan', email: 'ivan.georgiev@example.com', age: 41, emailIsPublic: true },
];

/** Exactly one of T's keys: `{ id: 1 }` or `{ name: 'ivan' }`, never `{ id: 1, name: 'ivan' }`. */
export type OneOf<T> = {
  [K in keyof T]: Pick<T, K> & { [Other in Exclude<keyof T, K>]?: never };
}[keyof T];

/** One or more of T's keys: `{ name: 'ivan' }`, `{ name: 'ivan', age: 30 }`, never `{}`. */
export type SomeOf<T> = { [K in keyof T]: Pick<T, K> & Partial<Omit<T, K>> }[keyof T];

export type UserQuery = OneOf<UserFilters>;

export async function getUserById(id: number): Promise<Result<User, UserNotFound>> {
  return getUserMatching({ id });
}

export async function getUserByName(name: string): Promise<Result<User, UserNotFound>> {
  return getUserMatching({ name });
}

export async function getUserByAge(age: number): Promise<Result<User, UserNotFound>> {
  return getUserMatching({ age });
}

export async function getUserByEmail(
  email: string
): Promise<Result<User, UserNotFound | EmailHidden>> {
  const user = USERS.find((candidate) => candidate.email === email);
  if (user === undefined) return err(USER_NOT_FOUND);
  return user.emailIsPublic ? ok(user) : err(EMAIL_HIDDEN);
}

export async function getUserByNameAndAge(
  name: string,
  age: number
): Promise<Result<User, UserNotFound | ManyUsersMatch>> {
  const [user, ...others] = USERS.filter(
    (candidate) => candidate.name === name && candidate.age === age
  );
  if (user === undefined) return err(USER_NOT_FOUND);
  return others.length === 0 ? ok(user) : err(MANY_USERS_MATCH);
}

/** The first user whose every given field is equal to the filter's. */
export async function getUserMatching(
  filters: Partial<UserFilters>
): Promise<Result<User, UserNotFound>> {
  const entries = Object.entries(filters) as [keyof UserFilters, unknown][];
  const user = USERS.find((candidate) =>
    entries.every(([key, value]) => candidate[key] === value)
  );
  return user ? ok(user) : err(USER_NOT_FOUND);
}

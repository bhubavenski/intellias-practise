import type { CreateUser } from '../src/features/user/user.schemas.ts';

let emailCount = 0;

/** A new address on every call, so that the users a test creates never share one. */
export function uniqueEmail(): string {
  emailCount += 1;
  return `reader-${emailCount}@example.com`;
}

/** A user for `userRepo.create`, which stores the password as the hash it's given. */
export function makeNewUser(name: string): CreateUser {
  return { name, password: 'hash', email: uniqueEmail() };
}

export function makeRegistration(name: string): CreateUser {
  return { name, password: 'secret-1', email: uniqueEmail() };
}

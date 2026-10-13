import type { DatabaseError } from "pg";

/** `key` is undefined when the violated constraint isn't one the repo method expects. */
export type DuplicateKey<K extends string = string> = {
  type: 'DUPLICATE_KEY';
  entity: string;
  key: K | undefined;
  cause: DatabaseError;
};

/** `key` is undefined when the foreign key isn't one the repo method expects. */
export type InvalidRef<K extends string = string> = {
  type: 'INVALID_REF';
  entity: string;
  key: K | undefined;
  cause: DatabaseError;
};

/** `by` is undefined when the referencing table isn't one the repo method expects. */
export type InUse<B extends string = string> = {
  type: 'IN_USE';
  entity: string;
  by: B | undefined;
  cause: DatabaseError;
};

/** Unexpected failures aren't RepoErrors: they're thrown. */
export type RepoError = DuplicateKey | InvalidRef | InUse;

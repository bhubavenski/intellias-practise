import type { DatabaseError } from "pg";

/** A unique constraint was violated on `key`; undefined when the repo method didn't expect it. */
export type DuplicateKey<K extends string = string> = {
  type: 'DUPLICATE_KEY';
  entity: string;
  key: K | undefined;
  cause: DatabaseError;
};

/** Foreign key `key` points to a missing row; undefined when the repo method didn't expect it. */
export type InvalidRef<K extends string = string> = {
  type: 'INVALID_REF';
  entity: string;
  key: K | undefined;
  cause: DatabaseError;
};

/** The row is still referenced from table `by`, so it can't be deleted. */
export type InUse<B extends string = string> = {
  type: 'IN_USE';
  entity: string;
  by: B | undefined;
  cause: DatabaseError;
};

/** An expected error a repo method returns in its Result; unexpected ones are thrown. */
export type RepoError = DuplicateKey | InvalidRef | InUse;
